import { test } from "node:test";
import assert from "node:assert/strict";
import { LAYOUT_BAND_COLOR } from "@score3ly/imaging";
import { checkStavesAnswer, type CheckedStaves, type StavesAnswer, type SystemAnswer } from "@score3ly/prompts";
import {
  applyStavesAnswer,
  applySystemAnswer,
  layout2StageKey,
  notFiveLinesError,
  onPage,
  proposedState,
  runsFirstLayout,
  severelySkewed,
  type Snapper,
  type Staff,
  stavesAsJudged,
  storedStaves,
  type SystemState,
} from "./layout2.ts";
import { layoutStageKey } from "./layout.ts";
import { BAND_COLORS, bandColorError, bandColorName, bandRgb, DEFAULT_BAND_COLOR, hexOf, layout2ConfigOf } from "./layoutConfig.ts";
import { STEPS } from "./steps.ts";

// ---------------------------------------------------------------------------------------------------------------------
// The version and the config.

test("stages started under the first design keep running it; planned and new ones run layout@2", () => {
  assert.equal(runsFirstLayout(null), false);
  assert.equal(runsFirstLayout(3), true);
  assert.equal(runsFirstLayout(1), true);
  assert.equal(runsFirstLayout(4), false);
});

test("the band colour: one of the presets, magenta by default, the drawings' default; read from the stored config, checked", () => {
  assert.equal(DEFAULT_BAND_COLOR, "magenta");
  assert.deepEqual(bandRgb(DEFAULT_BAND_COLOR), LAYOUT_BAND_COLOR);
  assert.equal(hexOf(bandRgb("cyan")), "#b9ffff");
  assert.equal(bandColorName("cyan"), "cyan");
  assert.deepEqual(Object.keys(BAND_COLORS), ["magenta", "cyan", "green", "blue", "orange", "red"]);
  assert.deepEqual(layout2ConfigOf(null), { modelConfigId: "", bandColor: "magenta" });
  assert.deepEqual(layout2ConfigOf({ modelConfigId: "opus", bandColor: "orange" }), { modelConfigId: "opus", bandColor: "orange" });
  assert.equal(layout2ConfigOf({ bandColor: "#ff82ff" }).bandColor, DEFAULT_BAND_COLOR);
  assert.equal(layout2ConfigOf({ bandColor: "toString" }).bandColor, DEFAULT_BAND_COLOR);
  assert.equal(bandColorError("blue"), null);
  assert.notEqual(bandColorError("yellow"), null);
  const { fields, check } = STEPS.layout.config!;
  assert.deepEqual(fields.map((f) => [f.key, f.kind]), [["modelConfigId", "modelConfig"], ["bandColor", "swatches"]]);
  assert.deepEqual(fields[1].options!.map((o) => o.label), ["Magenta", "Cyan", "Green", "Blue", "Orange", "Red"]);
  // Each swatch the preset's colour as it looks on white paper (multiplied over white: its own rgb).
  assert.deepEqual(fields[1].options!.map((o) => o.color), Object.values(BAND_COLORS).map((c) => hexOf(c.rgb)));
  const context = { pageCount: null, modelConfigs: [{ id: "opus", name: "Opus", deleted: false, unsupported: false }], laterLlmStages: 0 };
  assert.equal(check({ modelConfigId: "opus", bandColor: "magenta" }, context), null);
  assert.equal(check({ modelConfigId: "", bandColor: "magenta" }, context), "Pick a model config.");
  assert.notEqual(check({ modelConfigId: "opus", bandColor: "#ff82ff" }, context), null);
});

test("the stage key is the new version's, and holds the band colour", async () => {
  const input = (bandColor: string) => ({
    config: { modelConfigId: "a", bandColor },
    promptVersion: 1,
    model: { provider: "fake", model: "fake", effort: null },
    imageRecipe: { limit: { maxLongEdge: 2576, maxPixels: 3_750_000 } },
    pages: [{ pageImageKey: "k".repeat(64), linesSha256: null }],
  });
  const a = await layout2StageKey(input("magenta"));
  assert.notEqual(a, await layout2StageKey(input("cyan")));
  assert.equal(a, await layout2StageKey({ ...input("magenta"), config: { modelConfigId: "another config", bandColor: "magenta" } }));
  const { bandColor: _, ...first } = input("magenta").config;
  assert.notEqual(a, await layoutStageKey({ ...input("magenta"), config: first }));
});

// ---------------------------------------------------------------------------------------------------------------------
// Phase 1.

const staff = (center: number, confirmed = true): Staff => ({ center, height: 0.04, angle: 0.1, confirmed, lines: 5 });
const DRAWN = [staff(0.1), staff(0.2), staff(0.35), staff(0.6)];

const answer = (fields: Partial<StavesAnswer>): CheckedStaves => {
  const checked = checkStavesAnswer(
    {
      staves: DRAWN.map((_, i) => ({ n: i + 1, verdict: "good", y: -1, lines: 5 })),
      missing: [],
      systems: [["1", "2"], ["3", "4"]],
      severelySkewed: false,
      satisfied: false,
      note: "",
      ...fields,
    },
    DRAWN,
  );
  assert.ok(!("problem" in checked), JSON.stringify(checked));
  return checked;
};

test("phase 1: code drops what isn't a staff, searches near off and missing staves, keeps what it can't find", async () => {
  const checked = answer({
    staves: [
      { n: 1, verdict: "good", y: -1, lines: 5 },
      { n: 2, verdict: "notStaff", y: -1, lines: 0 },
      { n: 3, verdict: "off", y: 0.33, lines: 5 },
      { n: 4, verdict: "good", y: -1, lines: 5 },
    ],
    missing: [{ y: 0.15, lines: 5 }, { y: 0.5, lines: 5 }],
    systems: [["1", "m1"], ["3", "m2", "4"]],
  });
  const seeds: number[][] = [];
  const { staves, systems, actions } = await applyStavesAnswer(DRAWN, checked, async (s) => {
    seeds.push(s);
    // Band 3's staff found a little above where the model said; the first missing one found; the second not.
    return [{ center: 0.332, height: 0.042, angle: 0.2 }, { center: 0.151, height: 0.038, angle: 0.1 }, null];
  });
  assert.deepEqual(seeds, [[0.33, 0.15, 0.5]]);
  assert.deepEqual(staves.map((s) => [s.center, s.confirmed]), [[0.1, true], [0.151, true], [0.332, true], [0.5, false], [0.6, true]]);
  // The unconfirmed staff: the usual height and angle of the staves code found.
  assert.equal(staves[3].height, 0.04);
  assert.equal(staves[3].angle, 0.1);
  assert.deepEqual(systems, [[0, 1], [2, 3, 4]]);
  assert.deepEqual(actions, [
    { kind: "kept", staff: "1", now: 1 },
    { kind: "removed", staff: "2" },
    { kind: "found", staff: "3", given: 0.33, found: 0.332, now: 3 },
    { kind: "kept", staff: "4", now: 5 },
    { kind: "found", staff: "m1", given: 0.15, found: 0.151, now: 2 },
    { kind: "notFound", staff: "m2", given: 0.5, now: 4 },
  ]);
  assert.deepEqual(
    storedStaves(staves, systems).map((s) => [s.system, s.confirmed]),
    [[1, true], [1, true], [2, true], [2, false], [2, true]],
  );
});

test("phase 1: a staff the model judges off twice at one place is skipped by the next search; another found, or none", async () => {
  // Three rounds on one page of two staves; the model keeps pointing at the second, a little below code's staff.
  const page = [staff(0.2), staff(0.465)];
  const off = (y: number) => {
    const fields = { staves: [{ n: 1, verdict: "good", y: -1, lines: 5 }, { n: 2, verdict: "off", y, lines: 5 }], missing: [], systems: [["1", "2"]] };
    return checkStavesAnswer({ ...fields, severelySkewed: false, satisfied: false, note: "" }, page) as CheckedStaves;
  };
  const excluded: number[][] = [];
  // The page's staves near 0.47: code's at 0.465, unless skipped; then one at 0.49 (round 2) or none (round 3).
  const search = (other: number | null) => async (seeds: number[], exclude: number[]) => {
    excluded.push(exclude);
    return seeds.map(() => (exclude.some((x) => Math.abs(x - 0.465) <= 0.02) ? (other === null ? null : { center: other, height: 0.04, angle: 0.1 }) : { center: 0.465, height: 0.04, angle: 0.1 }));
  };
  // Round 1: judged off once; the search finds the same staff again.
  const r1 = await applyStavesAnswer(page, off(0.47), search(0.49));
  assert.deepEqual(excluded.pop(), []);
  assert.deepEqual(r1.rejected, [{ center: 0.465, height: 0.04, times: 1 }]);
  assert.deepEqual(r1.actions[1], { kind: "found", staff: "2", given: 0.47, found: 0.465, now: 2 });
  // Round 2: judged off again (renumbered staves are matched by position): the search skips it and finds another.
  const r2 = await applyStavesAnswer(r1.staves, off(0.471), search(0.49), r1.rejected);
  assert.deepEqual(excluded.pop(), [0.465]);
  assert.deepEqual(r2.actions[1], { kind: "offAgain", staff: "2", rejected: 0.465, given: 0.471, found: 0.49, now: 2 });
  assert.equal(r2.staves[1].center, 0.49);
  // Round 2 again, nothing else near: the staff keeps the model's position, unconfirmed.
  const r2b = await applyStavesAnswer(r1.staves, off(0.471), search(null), r1.rejected);
  assert.deepEqual(r2b.actions[1], { kind: "offAgain", staff: "2", rejected: 0.465, given: 0.471, found: null, now: 2 });
  assert.deepEqual([r2b.staves[1].center, r2b.staves[1].confirmed], [0.471, false]);
  // Round 3, the staff found in round 2 (more than half a staff's height away) judged off once: 0.465 is still skipped,
  // and 0.49 remembered once.
  const r3 = await applyStavesAnswer(r2.staves, off(0.47), search(null), r2.rejected);
  assert.deepEqual(excluded.pop(), [0.465]);
  assert.deepEqual(r3.rejected, [{ center: 0.465, height: 0.04, times: 2 }, { center: 0.49, height: 0.04, times: 1 }]);
  assert.equal(r3.actions[1].kind, "notFound");
  // An unconfirmed band judged off isn't remembered: code didn't offer it.
  const r4 = await applyStavesAnswer(r2b.staves, off(0.47), search(null), r2b.rejected);
  assert.deepEqual(r4.rejected, r2b.rejected);
});

test("phase 1: a satisfied answer keeps the bands as drawn, in the model's systems", () => {
  const { staves, systems } = stavesAsJudged(DRAWN, answer({ systems: [["3", "4"], ["1", "2"]], satisfied: true }));
  assert.equal(staves.length, 4);
  assert.deepEqual(systems, [[0, 1], [2, 3]]);
});

test("phase 1: a staff without five lines fails the stage, saying which", () => {
  const checked = answer({ staves: DRAWN.map((_, i) => ({ n: i + 1, verdict: "good", y: -1, lines: i === 2 ? 1 : 5 })), missing: [{ y: 0.8, lines: 3 }], systems: [["1", "2"], ["3", "4", "m1"]] });
  assert.deepEqual(checked.notFiveLines, ["3", "m1"]);
  assert.equal(
    notFiveLinesError(2, checked),
    "Page 2: staff 3 has 1 line, a staff the model added (m1) has 3 lines. The app can only transcribe music on staves of five lines.",
  );
});

// ---------------------------------------------------------------------------------------------------------------------
// Phase 2: how snapping follows the model.

// A strip with printed strokes spanning the system at these positions (fractions of its width): a bar line snaps to the
// stroke nearest the position within 0.01 (skipping excluded ones and, with a side, those not on that side of `from`);
// the right edge to a stroke's right side, 0.002 right of it.
function snapper(strokes: number[], options: { finalAt?: number; inner?: number[] } = {}): Snapper & { asked: unknown[] } {
  const asked: unknown[] = [];
  const pick = (positions: number[], x: number, o: { exclude?: number[]; side?: 1 | -1; from?: number } = {}) => {
    const candidates = positions.filter(
      (p) =>
        Math.abs(p - x) <= 0.01 &&
        !(o.exclude ?? []).some((e) => Math.abs(e - p) < 0.001) &&
        (!o.side || Math.sign(p - (o.from ?? x)) === o.side),
    );
    return candidates.sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0] ?? null;
  };
  return {
    asked,
    staffSpace: 0.006,
    barLine: (x, o) => (asked.push(["barLine", x, o]), pick(strokes, x, o)),
    rightEdge: (x, o) => (asked.push(["rightEdge", x, o]), pick(strokes.map((s) => s + 0.002), x, o)),
    // A stroke at the old edge with staff lines going on beyond it: one of `inner`.
    oldEdge: (x) => (options.inner ?? []).find((p) => Math.abs(p - x) <= 0.005) ?? null,
  };
}

const STROKES = [0.1, 0.3, 0.304, 0.5, 0.7, 0.9];
const START = proposedState({ box: { left: 0.1, right: 0.902, top: 0.2, bottom: 0.8 }, barLines: [0.3, 0.5, 0.7], end: "stroke" });
const systemAnswer = (fields: Partial<SystemAnswer>): SystemAnswer => ({
  box: { left: 0.1, right: 0.902, top: 0.2, bottom: 0.8 },
  rightExact: false,
  barLines: [1, 2, 3].map((n) => ({ n, verdict: "good", x: -1, exact: false })),
  missing: [],
  satisfied: false,
  note: "",
  ...fields,
});
const off = (n: number, x: number, exact = false) => ({ n, verdict: "off" as const, x, exact });
const good = (n: number) => ({ n, verdict: "good" as const, x: -1, exact: false });

test("phase 2: a big move snaps to the stroke near the model's position", () => {
  const { state, actions } = applySystemAnswer(START, systemAnswer({ barLines: [good(1), off(2, 0.6), good(3)] }), snapper([...STROKES, 0.603]));
  assert.deepEqual(state.barLines.map((l) => l.x), [0.3, 0.603, 0.7]);
  assert.deepEqual(actions, [{ kind: "snapped", line: { barLine: 2 }, given: 0.6, to: 0.603, now: 2 }]);
});

test("phase 2: a small correction of a snapped position rejects that stroke and takes the next one the way the model moved", () => {
  // Bar line 1 was snapped to 0.3; the model moves it right a little: the stroke at 0.304 is the next that way.
  const first = applySystemAnswer(START, systemAnswer({ barLines: [off(1, 0.302), good(2), good(3)] }), snapper(STROKES));
  assert.deepEqual(first.state.barLines[0], { x: 0.304, snapped: true, rejected: [0.3] });
  assert.deepEqual(first.actions, [{ kind: "corrected", line: { barLine: 1 }, snapped: 0.3, given: 0.302, to: 0.304, now: 1 }]);
  // Moved left a little from 0.304: the stroke at 0.3 was rejected, and there is none further left nearby: kept as
  // given, the rejected positions remembered.
  const second = applySystemAnswer(first.state, systemAnswer({ barLines: [off(1, 0.301), good(2), good(3)] }), snapper(STROKES));
  assert.deepEqual(second.state.barLines[0], { x: 0.301, snapped: false, rejected: [0.3, 0.304] });
  assert.deepEqual(second.actions, [{ kind: "corrected", line: { barLine: 1 }, snapped: 0.304, given: 0.301, to: null, now: 1 }]);
  // A big move later still skips the rejected strokes: none left near 0.302, so the position is kept.
  const third = applySystemAnswer(second.state, systemAnswer({ barLines: [off(1, 0.295), good(2), good(3)] }), snapper(STROKES));
  assert.deepEqual(third.state.barLines[0], { x: 0.295, snapped: false, rejected: [0.3, 0.304] });
  assert.equal(third.actions[0].kind, "kept");
});

test("phase 2: a position marked exact is never snapped", () => {
  const s = snapper(STROKES);
  const { state, actions } = applySystemAnswer(START, systemAnswer({ barLines: [good(1), off(2, 0.501, true), good(3)], box: { left: 0.1, right: 0.899, top: 0.2, bottom: 0.8 }, rightExact: true }), s);
  assert.equal(state.barLines[1].x, 0.501);
  assert.equal(state.box.right, 0.899);
  assert.deepEqual(actions.map((a) => a.kind), ["kept", "kept"]);
  assert.deepEqual(s.asked, []);
});

test("phase 2: a bar line the model adds starts with no rejected positions; one judged no bar line goes", () => {
  const { state, actions } = applySystemAnswer(START, systemAnswer({ barLines: [good(1), { n: 2, verdict: "notBarLine", x: -1, exact: false }, good(3)], missing: [{ x: 0.4, exact: false }, { x: 0.892, exact: false }] }), snapper(STROKES));
  assert.deepEqual(state.barLines, [
    { x: 0.3, snapped: true, rejected: [] },
    { x: 0.4, snapped: false, rejected: [] },
    { x: 0.7, snapped: true, rejected: [] },
    { x: 0.9, snapped: true, rejected: [] },
  ]);
  assert.deepEqual(actions, [
    { kind: "removed", barLine: 2, x: 0.5 },
    { kind: "kept", line: { missing: 1 }, given: 0.4, why: "noLine", now: 2 },
    { kind: "snapped", line: { missing: 2 }, given: 0.892, to: 0.9, now: 4 },
  ]);
});

test("phase 2: the right edge goes onto the final bar line's right side, by the same rules", () => {
  const state: SystemState = { ...START, box: { ...START.box, right: 0.85 }, right: { snapped: false, rejected: [] } };
  // A big move out to the real final bar line.
  const moved = applySystemAnswer(state, systemAnswer({ box: { left: 0.1, right: 0.9, top: 0.2, bottom: 0.8 } }), snapper(STROKES));
  assert.equal(moved.state.box.right, 0.902);
  assert.deepEqual(moved.state.right, { snapped: true, rejected: [] });
  assert.deepEqual(moved.actions, [{ kind: "snapped", line: { edge: "right" }, given: 0.9, to: 0.902 }]);
  // A small correction of the snapped edge: rejected, and nothing further that way: kept as given.
  const corrected = applySystemAnswer(moved.state, systemAnswer({ box: { left: 0.1, right: 0.904, top: 0.2, bottom: 0.8 } }), snapper(STROKES));
  assert.equal(corrected.state.box.right, 0.904);
  assert.deepEqual(corrected.state.right, { snapped: false, rejected: [0.902] });
  // The other edges as given, never snapped; an unchanged right edge isn't touched.
  const edges = applySystemAnswer(START, systemAnswer({ box: { left: 0.08, right: 0.902, top: 0.15, bottom: 0.85 } }), snapper(STROKES));
  assert.deepEqual(edges.state.box, { left: 0.08, right: 0.902, top: 0.15, bottom: 0.85 });
  assert.deepEqual(edges.actions, []);
});

test("phase 2: an old edge the box moved more than 0.02 past becomes a bar line, where a stroke with staff lines beyond it lies", () => {
  // What code took for the final bar line, at 0.75, is a bar line inside the system: the model moves the edge out.
  const state: SystemState = { ...START, box: { ...START.box, right: 0.752 } };
  const answer = systemAnswer({ box: { left: 0.1, right: 0.9, top: 0.2, bottom: 0.8 } });
  const { state: next, actions } = applySystemAnswer(state, answer, snapper([...STROKES, 0.75], { inner: [0.75] }));
  assert.deepEqual(next.barLines.map((l) => l.x), [0.3, 0.5, 0.7, 0.75]);
  assert.deepEqual(actions.at(-1), { kind: "oldEdge", edge: "right", from: 0.752, to: 0.902, at: 0.75, now: 4 });
  // Listed by the model too: not twice.
  const listed = applySystemAnswer(state, { ...answer, missing: [{ x: 0.75, exact: false }] }, snapper([...STROKES, 0.75], { inner: [0.75] }));
  assert.deepEqual(listed.state.barLines.map((l) => l.x), [0.3, 0.5, 0.7, 0.75]);
  assert.equal(listed.actions.filter((a) => a.kind === "oldEdge").length, 0);
  // Widened by less than 0.02 (to take in the same thick final bar line), or no stroke with lines beyond it: nothing.
  const near = applySystemAnswer({ ...START, box: { ...START.box, right: 0.89 } }, answer, snapper(STROKES, { inner: [0.89] }));
  assert.equal(near.state.barLines.length, 3);
  const none = applySystemAnswer(state, answer, snapper([...STROKES, 0.75]));
  assert.equal(none.state.barLines.length, 3);
  // The left edge moved out past a stroke inside the system too.
  const left = applySystemAnswer({ ...START, box: { ...START.box, left: 0.2 } }, systemAnswer({}), snapper(STROKES, { inner: [0.2] }));
  assert.deepEqual(left.state.barLines.map((l) => l.x), [0.2, 0.3, 0.5, 0.7]);
});

test("phase 2: bar lines that end up at one place are one", () => {
  const { state, actions } = applySystemAnswer(START, systemAnswer({ missing: [{ x: 0.501, exact: false }] }), snapper(STROKES));
  assert.deepEqual(state.barLines.map((l) => l.x), [0.3, 0.5, 0.7]);
  assert.deepEqual(actions, [{ kind: "snapped", line: { missing: 1 }, given: 0.501, to: 0.5, now: 2 }]);
});

test("phase 2: code's proposal is kept within the strip, and starts snapped", () => {
  const state = proposedState({ box: { left: -0.001, right: 1.0004, top: 0.1, bottom: 0.9 }, barLines: [0.5], end: "lines" });
  assert.deepEqual(state.box, { left: 0, right: 1, top: 0.1, bottom: 0.9 });
  assert.deepEqual(state.right, { snapped: false, rejected: [] });
  assert.deepEqual(state.barLines, [{ x: 0.5, snapped: true, rejected: [] }]);
});

test("a system's layout on its strip, moved onto the straightened page", () => {
  // A strip from row 300 to 700 of a page 2000 rows high.
  const layout = onPage({ box: { left: 0.1, right: 0.9, top: 0.25, bottom: 0.75 }, barLines: [0.5, 0.3, 0.101, 0.7] }, { y: 300, height: 400, pageHeight: 2000 });
  assert.deepEqual(layout, { box: { left: 0.1, right: 0.9, top: 0.2, bottom: 0.3 }, barLines: [0.3, 0.5, 0.7] });
});

test("a page is severely skewed when code or the model says so", () => {
  const staff = (angle: number, confirmed = true): Staff => ({ center: 0.5, height: 0.05, angle, confirmed, lines: 5 });
  const lines = { lines: [{}] };
  assert.equal(severelySkewed([staff(1.5), staff(-2)], lines, false), false, "leaning, but not more than 2°");
  assert.equal(severelySkewed([staff(2.1)], lines, false), true, "a staff leaning more than 2°");
  assert.equal(severelySkewed([staff(-2.5, false)], lines, false), false, "an unconfirmed staff's angle isn't measured");
  assert.equal(severelySkewed([staff(0)], { lines: [] }, false), true, "no lines: not straightened");
  assert.equal(severelySkewed([staff(0)], { lines: [], atLimit: true }, false), true, "at the search's limit");
  assert.equal(severelySkewed([], { lines: [] }, false), false, "a page without staves");
  assert.equal(severelySkewed([staff(0)], null, false), false, "no skew analysis");
  assert.equal(severelySkewed([staff(0)], lines, true), true, "the model says so");
});
