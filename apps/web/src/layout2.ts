// The `layout` step's second design, `layout@2` (docs/stages/layout.md): what doesn't need the browser
// or the model. Its runner is runLayout2.ts; what it computes on the page's pixels, in a Web Worker, is layout2Detect.ts.
// - Phase 1, per page: code's staves are drawn as bands; the model judges them, gives the ones code missed and groups
//   them into systems (applyStavesAnswer: code searches again near the model's positions).
// - Phase 2, per system: code proposes the box and the bar lines on the system's strip; the model judges them, and code
//   moves its positions onto the printed strokes, remembering per line which strokes the model rejected
//   (applySystemAnswer).
// Positions are fractions of the page straightened as `skew_analysis`'s lines decide (phase 1), or of the system's strip
// cut from it, the full width (phase 2): one frame, nothing rotated further.

import { type Box, clamp, type LayoutSystem, MIN_BAR_LINE_GAP, normalizeBarLines, roundTo } from "@score3ly/core";
import type { SizeLimit, StaffToDraw, SystemToDraw } from "@score3ly/imaging";
import { LAYOUT2_ROUNDS, type CheckedStaves, type StaffAction, type SystemAction, type SystemAnswer, type SystemLine } from "@score3ly/prompts";
import { llmStageKey, type LlmStageConfig } from "./llmStageKey.ts";
import { LAYOUT2_VERSION } from "./layoutConfig.ts";

// The step's version and which design a stage runs: in layoutConfig.ts, which steps.ts reads for the artifacts.
export { LAYOUT2_VERSION, runsFirstLayout } from "./layoutConfig.ts";

// The stage key (§5.2, llmStageKey.ts): the step, its version, the band colour (a setting beside the model config), the
// prompts' version, the model, the images' recipe (the operations' versions, the drawings', the detection's, and the
// deskew decision's: the stage decides the angles), per page the page image's recipe key and the stored lines it is
// straightened by, and the number of rounds.
export function layout2StageKey(input: {
  config: LlmStageConfig;
  promptVersion: number;
  model: unknown;
  imageRecipe: unknown;
  pages: { pageImageKey: string; linesSha256: string | null }[];
}): Promise<string> {
  return llmStageKey("layout", LAYOUT2_VERSION, { ...input, rounds: LAYOUT2_ROUNDS });
}

// ---------------------------------------------------------------------------------------------------------------------
// What is stored (docs/stages/layout.md, "Its outputs"): three kinds of output.
// - `layout`, per page (`p<n>`): the first design's format (PageLayout, layout.ts) and nothing else, which everything
//   after `layout` reads unchanged (the systems on the straightened page).
// - `layout_staves`, per page (`p<n>`): phase 1's result (PageStaves), for the artifact "Staves" (the model's last
//   drawing, made again from it) and for later experiments (each staff's angle).
// - `layout_system`, per system (`p<n>/s<k>`): phase 2's result (SystemDetail), for the artifact "Systems".
// The types' names: in layoutConfig.ts, which steps.ts reads for the artifacts.

// A staff of the page, on the straightened page: its middle line's row where it crosses the page's vertical middle, the
// distance from its top line to its bottom line (fractions of the page's height), its angle in degrees, its number of
// lines (as the model counted them), its system on the page (from 1: the model's grouping), and whether code found it
// (else it is where the model said, at the usual height).
export type Layout2Staff = { center: number; height: number; angle: number; lines: number; system: number; confirmed: boolean };

// What the drawings of both phases are made again with: the page's angle (it was straightened by it, or not at all),
// the images' size limit (the model's provider's) and the colour of the bands ("#rrggbb").
export type DrawingBase = { angle: number | null; limit: SizeLimit; bandColor: string };

// A page's `layout_staves`: phase 1's staves and the model's systems (each staff's `system`), its rounds, whether it is
// flagged for a person, with the model's note, the model's answer whether the page is severely skewed (from its last
// round; the page's `layout` says whether it is, by code or the model), and its last drawing: its bands, numbered in
// this order, and where they run (fractions of the page's width; null: the whole width).
export type PageStaves = DrawingBase & {
  staves: Layout2Staff[];
  rounds: number;
  flagged: boolean;
  note: string;
  modelSeverelySkewed: boolean;
  drawn: StaffToDraw[];
  music: { from: number; to: number } | null;
};

// A system's `layout_system`, as phase 2 left it: its strip (fractions of the straightened page's height, the full
// width; half a pixel inside its first and last rows, as its image's recipe crops it: layout2Detect.ts), the layout
// drawn in its last round (fractions of the strip: what the model last saw), its rounds, and whether it is flagged for a
// person, with the model's note.
export type SystemDetail = DrawingBase & { strip: { top: number; bottom: number }; drawn: SystemToDraw; rounds: number; flagged: boolean; note: string };

// A staff code found leaning more than this on the straightened page (degrees) makes the page severely skewed: upright
// boxes can't hold its systems well (about 70 px across a system 2000 px wide). Clearly more than the drift of a page
// that isn't flat (docs/stages/pages.md: 0.1° to 0.45° between one page's lines).
export const SEVERE_SKEW = 2;

// ---------------------------------------------------------------------------------------------------------------------
// Phase 1: the staves.

// A staff as phase 1 works with it, on the straightened page.
export type Staff = { center: number; height: number; angle: number; confirmed: boolean; lines: number };

// The error of a call for a page the worker doesn't have open (pageImageWorker.ts, `layoutOpen`).
export const NOT_OPEN = "The page being laid out isn't open in the worker.";

// A staff found on the page (layout2Detect.ts), moved onto the straightened page.
export type FoundStaff = { center: number; height: number; angle: number };

// The height of an unconfirmed staff when no staff gives one: about a staff on a page of piano music.
export const DEFAULT_STAFF_HEIGHT = 0.035;

const median = (xs: number[]) => {
  const sorted = [...xs].sort((a, b) => a - b);
  const n = sorted.length;
  return n === 0 ? null : n % 2 ? sorted[n >> 1] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
};

// The usual staff of the page: the median height and angle of the staves code found.
function usualStaff(staves: { height: number; angle: number; confirmed: boolean }[]): { height: number; angle: number } {
  const confirmed = staves.filter((s) => s.confirmed);
  return { height: median(confirmed.map((s) => s.height)) ?? DEFAULT_STAFF_HEIGHT, angle: median(confirmed.map((s) => s.angle)) ?? 0 };
}

// Phase 1's memory of the staves code offered that the model judged off (docs/stages/layout.md, phase 1): where each
// was drawn (on the straightened page), its height, and how many times it was judged off there. Matched by position,
// never by number (the bands are numbered afresh every round); one judged off twice is skipped by every later search.
export type RejectedStaff = { center: number; height: number; times: number };

// The positions the searches skip: the staves judged off at least twice.
export const skippedStaves = (rejected: RejectedStaff[]): number[] => rejected.filter((r) => r.times >= 2).map((r) => r.center);

// What code does with the model's answer (docs/stages/layout.md): drops what isn't a staff, keeps the
// good ones, searches again near each staff the model says is off or missing (`search`: the staff found near each
// position, or null, skipping the staves at about the `exclude`d positions), and keeps a staff it can't confirm at the
// model's position, at the usual height, unconfirmed. A band code found (confirmed) that the model judges off is
// remembered in `rejected` (carried from round to round); judged off again at about the same place, the search skips
// it. The staves come out top to bottom, numbered afresh for the next drawing, with the model's systems as lists of
// their indexes, top to bottom; the actions say in the answer's terms what code did, for the history.
export async function applyStavesAnswer(
  drawn: Staff[],
  answer: CheckedStaves,
  search: (seeds: number[], exclude: number[]) => Promise<(FoundStaff | null)[]>,
  rejected: RejectedStaff[] = [],
): Promise<{ staves: Staff[]; systems: number[][]; actions: StaffAction[]; rejected: RejectedStaff[] }> {
  const offs = answer.staves.filter((s) => s.verdict === "off");
  // The memory, with this answer's verdicts: the bands judged off a second time, by number, with where they were drawn.
  const memory = rejected.map((r) => ({ ...r }));
  const again = new Map<number, number>();
  for (const s of offs) {
    const band = drawn[s.n - 1];
    if (!band.confirmed) continue;
    const known = memory.find((r) => Math.abs(r.center - band.center) <= Math.max(r.height, band.height) / 2);
    if (!known) memory.push({ center: band.center, height: band.height, times: 1 });
    else if (++known.times >= 2) again.set(s.n, band.center);
  }
  const seeds = [...offs.map((s) => s.y), ...answer.missing.map((m) => m.y)];
  const found = seeds.length ? await search(seeds, skippedStaves(memory)) : [];
  const usual = usualStaff([...drawn, ...found.filter((f): f is FoundStaff => f !== null).map((f) => ({ ...f, confirmed: true }))]);
  // The staves by the answer's references ("3", "m1"), and what code did with each, `now` filled in below.
  const byRef = new Map<string, Staff>();
  const pending: { ref: string; staff: Staff | null; action: StaffAction }[] = [];
  const placed = (ref: string, given: number, f: FoundStaff | null, lines: number, angle: number, skipped?: number) => {
    const staff: Staff = f ? { ...f, confirmed: true, lines } : { center: given, height: usual.height, angle, confirmed: false, lines };
    byRef.set(ref, staff);
    const action: StaffAction =
      skipped !== undefined
        ? { kind: "offAgain", staff: ref, rejected: skipped, given, found: f ? f.center : null, now: 0 }
        : f
          ? { kind: "found", staff: ref, given, found: f.center, now: 0 }
          : { kind: "notFound", staff: ref, given, now: 0 };
    pending.push({ ref, staff, action });
  };
  let k = 0;
  for (const s of answer.staves) {
    const ref = String(s.n);
    const band = drawn[s.n - 1];
    if (s.verdict === "notStaff") pending.push({ ref, staff: null, action: { kind: "removed", staff: ref } });
    else if (s.verdict === "good") {
      const staff = { ...band, lines: s.lines };
      byRef.set(ref, staff);
      pending.push({ ref, staff, action: { kind: "kept", staff: ref, now: 0 } });
    } else placed(ref, s.y, found[k++], s.lines, band.angle, again.get(s.n));
  }
  answer.missing.forEach((m, i) => placed(`m${i + 1}`, m.y, found[k++], m.lines, usual.angle));
  const staves = [...byRef.values()].sort((a, b) => a.center - b.center);
  const index = (ref: string) => staves.indexOf(byRef.get(ref)!);
  const actions = pending.map(({ staff, action }) => ("now" in action ? { ...action, now: staves.indexOf(staff!) + 1 } : action));
  const systems = answer.systems
    .map((system) => system.map(index).sort((a, b) => a - b))
    .sort((a, b) => a[0] - b[0]);
  return { staves, systems, actions, rejected: memory };
}

// The staves of a satisfied answer: the bands as drawn, with the number of lines the model counted, in its systems.
export function stavesAsJudged(drawn: Staff[], answer: CheckedStaves): { staves: Staff[]; systems: number[][] } {
  const staves = drawn.map((s, i) => ({ ...s, lines: answer.staves[i]?.lines ?? s.lines }));
  const systems = answer.systems.map((system) => system.map((ref) => Number(ref) - 1).sort((a, b) => a - b)).sort((a, b) => a[0] - b[0]);
  return { staves, systems };
}

// The staves as drawn: their positions, and "?" for those code didn't find.
export const stavesToDraw = (staves: Staff[]): StaffToDraw[] =>
  staves.map((s) => ({ center: s.center, height: s.height, angle: s.angle, confirmed: s.confirmed }));

// The staves as stored, each with its system (from 1). A staff in no system can't be: the check refuses such answers.
export function storedStaves(staves: Staff[], systems: number[][]): Layout2Staff[] {
  return staves.map((s, i) => ({
    center: roundTo(s.center, 5),
    height: roundTo(s.height, 5),
    angle: roundTo(s.angle, 3),
    lines: s.lines,
    system: systems.findIndex((system) => system.includes(i)) + 1,
    confirmed: s.confirmed,
  }));
}

// Whether the page is severely skewed (docs/stages/layout.md, "Severely skewed"): when code or the model says so. Code
// does when a page with staves couldn't be straightened (`skew_analysis` or `fix_skew` gave it no lines, or its angle
// was at the search's limit, which reports none), or a staff it found still leans by more than SEVERE_SKEW once the
// page is straightened; the model, in phase 1's last answer. A page without staves (a cover) is never severely skewed
// by code, nor one without a skew analysis (`skew` null).
export function severelySkewed(staves: Staff[], skew: { lines: unknown[]; atLimit?: boolean } | null, model: boolean): boolean {
  const unstraightened = staves.length > 0 && skew !== null && (skew.lines.length === 0 || skew.atLimit === true);
  return model || unstraightened || staves.some((s) => s.confirmed && Math.abs(s.angle) > SEVERE_SKEW);
}

// ---------------------------------------------------------------------------------------------------------------------
// Phase 2: a system's box and bar lines, and how snapping follows the model.

// How code moves the model's positions onto the printed strokes, on one system's strip (layout2Detect.ts, on the page's
// pixels; here an interface, so that the rules can be tested without pixels). Positions are fractions of the strip's
// width; null: no stroke there.
export type Snapper = {
  staffSpace: number; // a staff space, as a fraction of the strip's width
  // A bar line onto the middle of the clearest stroke spanning the system nearby, skipping strokes near `exclude`d
  // positions and, with `side`, those not on that side of `from`.
  barLine: (x: number, options?: SnapChoice) => number | null;
  // A right edge onto the right side of the final bar line nearby, with the same choices.
  rightEdge: (x: number, options?: SnapChoice) => number | null;
  // A stroke spanning the system right at a box's old edge, with the system's staff lines going on beyond it on
  // `side` (so a bar line inside the system, not its start or end): its middle.
  oldEdge: (x: number, side: 1 | -1) => number | null;
};

export type SnapChoice = { exclude?: number[]; side?: 1 | -1; from?: number };

// A vertical line's memory across the rounds (a bar line, or the box's right edge): where it is, whether code put it
// there on a stroke, and the strokes' positions the model rejected for it.
export type LineMemory = { x: number; snapped: boolean; rejected: number[] };

// A system's layout between rounds, on its strip: the box, the right edge's memory, the bar lines' (left to right).
export type SystemState = { box: Box; right: { snapped: boolean; rejected: number[] }; barLines: LineMemory[] };

// The first round's layout: code's proposal. Its bar lines and its right edge on a final bar line are snapped
// positions like any other (a stroke's middle, its right side).
// The box is kept within the strip (a position moved from the page as rasterized may fall a hair outside it), and the
// whole strip where code found nothing to go by.
export function proposedState(proposal: { box: Box; barLines: number[]; end: "stroke" | "lines" | "none" }): SystemState {
  let [left, right, top, bottom] = [proposal.box.left, proposal.box.right, proposal.box.top, proposal.box.bottom].map((v) => clamp(v));
  if (right - left < 0.01) [left, right] = [0, 1];
  if (bottom - top < 0.01) [top, bottom] = [0, 1];
  return {
    box: { left, right, top, bottom },
    right: { snapped: proposal.end === "stroke", rejected: [] },
    barLines: proposal.barLines.map((x) => ({ x, snapped: true, rejected: [] })),
  };
}

export const drawnLayout = (state: SystemState): SystemToDraw => ({ box: state.box, barLines: state.barLines.map((l) => l.x) });

// How much an edge may differ from the drawn one and still count as unchanged (the check's, layoutSystem.ts).
const SAME_EDGE = 0.001;
// An old edge the box moved past by more than this (a fraction of the strip's width) is checked for a bar line.
export const OLD_EDGE_MOVE = 0.02;

type MoveAction = Exclude<SystemAction, { kind: "removed" } | { kind: "oldEdge" }>;
type Moved = { memory: LineMemory; action: MoveAction };

// "How snapping follows the model" (docs/stages/layout.md), for one line the model gave a position for:
// - marked exact: kept as given, never snapped;
// - a small correction (at most about a staff space) of a position code had snapped: that stroke is rejected, and code
//   snaps to the next stroke nearby in the direction the model moved, or keeps the model's position if there is none;
// - otherwise (a big move: the model means another line; or a position code hadn't snapped): code snaps to the stroke
//   nearest the model's position, skipping the rejected ones, or keeps the model's position if there is none.
export function moveLine(line: LineMemory, given: number, exact: boolean, snap: Snapper["barLine"], staffSpace: number, name: SystemLine): Moved {
  if (exact) return { memory: { x: given, snapped: false, rejected: line.rejected }, action: { kind: "kept", line: name, given, why: "exact" } };
  const moved = given - line.x;
  if (line.snapped && Math.abs(moved) <= staffSpace) {
    const rejected = [...line.rejected, line.x];
    const side = moved > 0 ? 1 : moved < 0 ? -1 : undefined;
    const to = snap(given, { exclude: rejected, ...(side ? { side, from: line.x } : {}) });
    return {
      memory: to === null ? { x: given, snapped: false, rejected } : { x: to, snapped: true, rejected },
      action: { kind: "corrected", line: name, snapped: line.x, given, to },
    };
  }
  const to = snap(given, { exclude: line.rejected });
  return to === null
    ? { memory: { x: given, snapped: false, rejected: line.rejected }, action: { kind: "kept", line: name, given, why: "noLine" } }
    : { memory: { x: to, snapped: true, rejected: line.rejected }, action: { kind: "snapped", line: name, given, to } };
}

// What code does with the model's answer for a system: the box as given, the right edge onto the final bar line (by the
// rules of moveLine), the bar lines dropped, kept or moved, the missing ones added (each starting with no rejected
// positions), and an old edge the box moved more than OLD_EDGE_MOVE past added as a bar line where a stroke spanning
// the system lies there with the staff lines going on beyond it (the model may not have listed it). Bar lines closer
// than MIN_BAR_LINE_GAP are one (the first's memory kept). The actions say what code did, in the answer's terms, with
// each bar line's number in the next drawing.
export function applySystemAnswer(state: SystemState, answer: SystemAnswer, snapper: Snapper): { state: SystemState; actions: SystemAction[] } {
  const box = { ...answer.box };
  const actions: { action: SystemAction; line?: LineMemory }[] = [];

  // The right edge, if the model moved it (else it stays where it was drawn, snapped or not).
  let right = { snapped: state.right.snapped, rejected: state.right.rejected };
  if (Math.abs(answer.box.right - state.box.right) > SAME_EDGE) {
    const moved = moveLine({ x: state.box.right, ...state.right }, answer.box.right, answer.rightExact, snapper.rightEdge, snapper.staffSpace, { edge: "right" });
    // A snap that would turn the box inside out isn't taken.
    const memory = moved.memory.x > box.left ? moved.memory : { x: answer.box.right, snapped: false, rejected: moved.memory.rejected };
    box.right = memory.x;
    right = { snapped: memory.snapped, rejected: memory.rejected };
    actions.push({ action: memory === moved.memory ? moved.action : { kind: "kept", line: { edge: "right" }, given: answer.box.right, why: "noLine" } });
  }

  const lines: LineMemory[] = [];
  state.barLines.forEach((line, i) => {
    const v = answer.barLines[i];
    const name = { barLine: i + 1 };
    if (!v || v.verdict === "good") lines.push(line);
    else if (v.verdict === "notBarLine") actions.push({ action: { kind: "removed", barLine: i + 1, x: line.x } });
    else {
      const moved = moveLine(line, v.x, v.exact, snapper.barLine, snapper.staffSpace, name);
      lines.push(moved.memory);
      actions.push({ action: moved.action, line: moved.memory });
    }
  });
  answer.missing.forEach((m, k) => {
    const moved = moveLine({ x: m.x, snapped: false, rejected: [] }, m.x, m.exact, snapper.barLine, snapper.staffSpace, { missing: k + 1 });
    lines.push(moved.memory);
    actions.push({ action: moved.action, line: moved.memory });
  });

  for (const edge of ["left", "right"] as const) {
    const from = state.box[edge];
    const to = box[edge];
    if (!(edge === "right" ? to - from > OLD_EDGE_MOVE : from - to > OLD_EDGE_MOVE)) continue;
    const at = snapper.oldEdge(from, edge === "right" ? 1 : -1);
    if (at === null || lines.some((l) => Math.abs(l.x - at) < MIN_BAR_LINE_GAP)) continue;
    const line = { x: at, snapped: true, rejected: [] };
    lines.push(line);
    actions.push({ action: { kind: "oldEdge", edge, from, to, at, now: 0 }, line });
  }

  // Left to right, those at one place merged.
  const sorted = [...lines].sort((a, b) => a.x - b.x);
  const kept: LineMemory[] = [];
  const keptOf = new Map<LineMemory, LineMemory>();
  for (const line of sorted) {
    const last = kept[kept.length - 1];
    if (last && line.x - last.x < MIN_BAR_LINE_GAP) keptOf.set(line, last);
    else {
      kept.push(line);
      keptOf.set(line, line);
    }
  }
  const now = (line: LineMemory) => kept.indexOf(keptOf.get(line)!) + 1;
  return {
    state: { box, right, barLines: kept },
    actions: actions.map(({ action, line }) => (line ? ({ ...action, now: now(line) } as SystemAction) : action)),
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// The output.

// Where a system's strip lies on the straightened page: its first row and its height, in pixels, and the page's height.
export type StripPlace = { y: number; height: number; pageHeight: number };

// A system's layout on its strip, moved onto the straightened page (the strip runs the page's full width, so only y
// changes), its bar lines normalized as the first design's are (none at or past the box's sides, none at one place).
export function onPage(layout: SystemToDraw, strip: StripPlace): LayoutSystem {
  const y = (f: number) => roundTo((strip.y + f * strip.height) / strip.pageHeight, 5);
  const box = { left: roundTo(layout.box.left, 5), right: roundTo(layout.box.right, 5), top: y(layout.box.top), bottom: y(layout.box.bottom) };
  return normalizeBarLines({ box, barLines: layout.barLines.map((x) => roundTo(x, 5)).sort((a, b) => a - b) });
}

// The page's note, for a person: what the model said was still wrong, where it wasn't satisfied.
export function pageNote(stavesNote: string | null, systems: { number: number; note: string; flagged: boolean }[]): string {
  const parts = [
    ...(stavesNote !== null ? [`Staves: ${stavesNote || "the model wasn't satisfied."}`] : []),
    ...systems.filter((s) => s.flagged).map((s) => `System ${s.number}: ${s.note || "the model wasn't satisfied."}`),
  ];
  return parts.join(" ");
}

// The stage's error for a staff without five lines (docs/tasks.md, "Staves with other numbers of lines than five"): the
// score can't be transcribed.
export function notFiveLinesError(page: number, answer: CheckedStaves): string {
  const lines = (ref: string) => (ref.startsWith("m") ? answer.missing[Number(ref.slice(1)) - 1].lines : answer.staves[Number(ref) - 1].lines);
  const which = answer.notFiveLines.map((ref) => {
    const n = lines(ref);
    return `${ref.startsWith("m") ? `a staff the model added (${ref})` : `staff ${ref}`} has ${n} line${n === 1 ? "" : "s"}`;
  });
  return `Page ${page}: ${which.join(", ")}. The app can only transcribe music on staves of five lines.`;
}
