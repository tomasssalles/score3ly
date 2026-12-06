import { test } from "node:test";
import assert from "node:assert/strict";
import { schemaProblems } from "@score3ly/core";
import { LAYOUT2_ROUNDS } from "./layout2.ts";
import { checkStavesAnswer, STAVES_SCHEMA, staffActionText, stavesText, type StavesAnswer } from "./layoutStaves.ts";
import { checkSystemAnswer, SYSTEM_SCHEMA, systemActionText, systemText, type SystemAnswer } from "./layoutSystem.ts";

// ---------------------------------------------------------------------------------------------------------------------
// Phase 1.

const BANDS = [{ center: 0.2 }, { center: 0.3 }, { center: 0.5 }, { center: 0.8 }];
const staves = (fields: Partial<StavesAnswer> = {}): StavesAnswer => ({
  staves: [
    { n: 1, verdict: "good", y: -1, lines: 5 },
    { n: 2, verdict: "good", y: -1, lines: 5 },
    { n: 3, verdict: "off", y: 0.51, lines: 5 },
    { n: 4, verdict: "notStaff", y: -1, lines: 0 },
  ],
  missing: [{ y: 0.41, lines: 5 }],
  systems: [["1", "2"], ["m1", "3"]],
  severelySkewed: false,
  satisfied: false,
  note: "band 3 is a little high",
  ...fields,
});
const problem = (r: unknown) => (r as { problem?: string }).problem ?? "";

test("phase 1: an answer fits its schema and is taken", () => {
  assert.deepEqual(schemaProblems(STAVES_SCHEMA, staves()), []);
  const checked = checkStavesAnswer(staves(), BANDS);
  assert.ok(!("problem" in checked));
  assert.deepEqual(checked.systems, [["1", "2"], ["m1", "3"]]);
  assert.deepEqual(checked.notFiveLines, []);
});

test("phase 1: the order is normalized, and satisfied only when nothing changes", () => {
  const shuffled = staves({ staves: [...staves().staves].reverse(), systems: [["3", "m1"], ["2", "1"]], satisfied: true });
  const checked = checkStavesAnswer(shuffled, BANDS);
  assert.ok(!("problem" in checked));
  assert.deepEqual(checked.staves.map((s) => s.n), [1, 2, 3, 4]);
  assert.deepEqual(checked.systems, [["1", "2"], ["m1", "3"]]);
  assert.equal(checked.satisfied, false, "a band is off");
  const good = staves({
    staves: staves().staves.map((s) => ({ ...s, verdict: "good", y: -1, lines: 5 })),
    missing: [],
    systems: [["1", "2"], ["3", "4"]],
    satisfied: true,
  });
  assert.equal((checkStavesAnswer(good, BANDS) as StavesAnswer).satisfied, true);
});

test("phase 1: staves without five lines are reported, not refused", () => {
  const answer = staves({ missing: [{ y: 0.41, lines: 1 }] });
  answer.staves[1].lines = 4;
  const checked = checkStavesAnswer(answer, BANDS);
  assert.ok(!("problem" in checked));
  assert.deepEqual(checked.notFiveLines, ["2", "m1"]);
});

test("phase 1: a page without music has no staves and no systems", () => {
  const empty = staves({ staves: staves().staves.map((s) => ({ ...s, verdict: "notStaff" as const, lines: 0 })), missing: [], systems: [], satisfied: true });
  const checked = checkStavesAnswer(empty, BANDS);
  assert.ok(!("problem" in checked));
  assert.deepEqual(checked.systems, []);
  assert.equal(checked.satisfied, false, "bands were dropped");
  const none = checkStavesAnswer({ staves: [], missing: [], systems: [], severelySkewed: false, satisfied: true, note: "" }, []);
  assert.ok(!("problem" in none) && none.satisfied && none.systems.length === 0);
});

test("phase 1: bad answers are refused", () => {
  const cases: [StavesAnswer | object, RegExp][] = [
    [{ staves: [] }, /expected fields/],
    [staves({ staves: staves().staves.slice(0, 3) }), /band 4 not judged/],
    [staves({ staves: [...staves().staves, { n: 2, verdict: "good", y: -1, lines: 5 }] }), /band 2 is judged twice/],
    [staves({ staves: [...staves().staves.slice(0, 3), { n: 5, verdict: "good", y: -1, lines: 5 }] }), /band 5: there is no such band/],
    [staves({ staves: staves().staves.map((s) => (s.n === 3 ? { ...s, y: 1.4 } : s)) }), /band 3 is off, but its y/],
    [staves({ staves: staves().staves.map((s) => (s.n === 1 ? { ...s, lines: 0 } : s)) }), /band 1: its number of lines/],
    [staves({ missing: [{ y: -0.1, lines: 5 }] }), /missing staff m1: its y/],
    [staves({ systems: [["1", "2"], ["m2", "3"]] }), /"m2" is no band/],
    [staves({ systems: [["1", "2", "4"], ["m1", "3"]] }), /band 4 isn't a staff/],
    [staves({ systems: [["1", "2"], ["m1", "3", "2"]] }), /staff 2 is in two systems/],
    [staves({ systems: [["1", "2"], ["3"]] }), /staff m1 is in no system/],
    [staves({ systems: [["1", "2"], []] }), /system 2 isn't a list/],
  ];
  for (const [answer, expected] of cases) assert.match(problem(checkStavesAnswer(answer, BANDS)), expected);
});

test("phase 1: the history says what code did, in the model's terms", () => {
  assert.match(staffActionText({ kind: "removed", staff: "4" }), /^Band 4: you said it isn't a staff; code removed it\.$/);
  assert.match(staffActionText({ kind: "kept", staff: "2", now: 2 }), /it is band 2 now/);
  assert.equal(
    staffActionText({ kind: "found", staff: "m1", given: 0.41, found: 0.4123, now: 3 }),
    "Missing staff m1: you gave its middle line at y = 0.41. Code searched near there and found a staff with its middle line at y = 0.4123; it is band 3 now.",
  );
  assert.match(staffActionText({ kind: "found", staff: "3", given: 0.51, found: 0.5088, now: 4 }), /^Band 3: you said it is off, with its middle line at y = 0.51\./);
  assert.match(staffActionText({ kind: "notFound", staff: "m1", given: 0.41, now: 3 }), /found no staff, so it drew band 3\? at your position/);
  assert.equal(
    staffActionText({ kind: "offAgain", staff: "5", rejected: 0.465, given: 0.47, found: null, now: 5 }),
    'Band 5: you judged the staff code found at y = 0.465 off again. Code searched again without it (it won\'t offer that staff again) and found none near your y = 0.47: band 5? is drawn where you put it, with the usual staff height. If that band doesn\'t fit the staff, judge it "off" and give its middle line again.',
  );
  assert.equal(
    staffActionText({ kind: "offAgain", staff: "5", rejected: 0.465, given: 0.47, found: 0.4782, now: 6 }),
    "Band 5: you judged the staff code found at y = 0.465 off again. Code searched again without it (it won't offer that staff again) and found another staff near your y = 0.47, with its middle line at y = 0.4782; it is band 6 now.",
  );
  const text = stavesText(2, [{ center: 0.2, confirmed: true }, { center: 0.41, confirmed: false }], [
    { answer: staves(), actions: [{ kind: "notFound", staff: "m1", given: 0.41, now: 2 }] },
  ]);
  assert.match(text, /round 2 of 3/);
  assert.match(text, /Round 1, numbered as its drawing was\.\nYour answer: \{"staves":/);
  assert.match(text, /Your note: "band 3 is a little high"/);
  assert.match(text, /- 2\?: 0\.41/);
  assert.doesNotMatch(stavesText(1, [{ center: 0.2, confirmed: true }], []), /Round 1/);
  assert.match(stavesText(LAYOUT2_ROUNDS, [], []), /last round.*for a person to fix/);
  assert.doesNotMatch(stavesText(2, [], []), /for a person/);
});

// ---------------------------------------------------------------------------------------------------------------------
// Phase 2.

const DRAWN = { box: { left: 0.1, right: 0.9, top: 0.3, bottom: 0.7 }, barLines: [0.3, 0.5, 0.7] };
const system = (fields: Partial<SystemAnswer> = {}): SystemAnswer => ({
  box: { ...DRAWN.box },
  rightExact: false,
  barLines: [
    { n: 1, verdict: "good", x: -1, exact: false },
    { n: 2, verdict: "notBarLine", x: -1, exact: false },
    { n: 3, verdict: "off", x: 0.71, exact: true },
  ],
  missing: [{ x: 0.85, exact: false }, { x: 0.4, exact: false }],
  satisfied: false,
  note: "",
  ...fields,
});

test("phase 2: an answer fits its schema and is taken, its missing bar lines sorted", () => {
  assert.deepEqual(schemaProblems(SYSTEM_SCHEMA, system()), []);
  const checked = checkSystemAnswer(system(), DRAWN);
  assert.ok(!("problem" in checked));
  assert.deepEqual(checked.missing.map((m) => m.x), [0.4, 0.85]);
  assert.equal(checked.barLines[2].exact, true);
});

test("phase 2: satisfied only when nothing changes; exact only with a position", () => {
  const good = system({ barLines: [1, 2, 3].map((n) => ({ n, verdict: "good" as const, x: -1, exact: true })), missing: [], satisfied: true });
  const checked = checkSystemAnswer(good, DRAWN) as SystemAnswer;
  assert.equal(checked.satisfied, true);
  assert.ok(checked.barLines.every((l) => !l.exact));
  assert.equal((checkSystemAnswer({ ...good, box: { ...DRAWN.box, top: 0.28 } }, DRAWN) as SystemAnswer).satisfied, false);
  assert.equal((checkSystemAnswer({ ...good, box: { ...DRAWN.box, top: 0.3005 } }, DRAWN) as SystemAnswer).satisfied, true);
});

test("phase 2: bad answers are refused", () => {
  const cases: [SystemAnswer | object, RegExp][] = [
    [{ box: {} }, /expected fields/],
    [system({ box: { left: 0.1, right: 1.2, top: 0.3, bottom: 0.7 } }), /isn't within the strip/],
    [system({ box: { left: 0.9, right: 0.1, top: 0.3, bottom: 0.7 } }), /wrong way round/],
    [system({ barLines: system().barLines.slice(1) }), /bar line 1 not judged/],
    [system({ barLines: [...system().barLines, { n: 1, verdict: "good", x: -1, exact: false }] }), /bar line 1 is judged twice/],
    [system({ barLines: [...system().barLines.slice(0, 2), { n: 4, verdict: "good", x: -1, exact: false }] }), /no such bar line/],
    [system({ barLines: [...system().barLines.slice(0, 2), { n: 3, verdict: "off", x: -1, exact: false }] }), /bar line 3 is off, but its x/],
    [system({ barLines: [...system().barLines.slice(0, 2), { n: 3, verdict: "off", x: 0.95, exact: false }] }), /outside the box/],
    [system({ missing: [{ x: 0.05, exact: false }] }), /missing bar line at x = 0.05 is outside the box/],
  ];
  for (const [answer, expected] of cases) assert.match(problem(checkSystemAnswer(answer, DRAWN)), expected);
});

test("phase 2: the history says what code did, in the model's terms", () => {
  assert.equal(
    systemActionText({ kind: "snapped", line: { barLine: 3 }, given: 0.208, to: 0.207 }),
    "Bar line 3: you gave x = 0.208. Code found a vertical line spanning the whole system at x = 0.207 and moved the bar line onto it. If that line is not the bar line you meant, give your position again: code won't snap to that line again.",
  );
  assert.match(
    systemActionText({ kind: "snapped", line: { edge: "right" }, given: 0.735, to: 0.7425 }),
    /^The right edge: you gave x = 0.735. Code found the final bar line, .* moved the edge to the line's right side, x = 0.7425. If that line isn't where the system ends, give the edge again: code won't snap/,
  );
  assert.match(systemActionText({ kind: "snapped", line: { missing: 2 }, given: 0.4, to: 0.401, now: 2 }), /^The 2nd missing bar line: .*; it is bar line 2 now\./);
  assert.match(systemActionText({ kind: "kept", line: { barLine: 1 }, given: 0.5, why: "exact" }), /marked it exact; code kept it as given\./);
  assert.match(systemActionText({ kind: "kept", line: { edge: "right" }, given: 0.9, why: "noLine" }), /found no vertical line spanning the whole system near it and kept your position/);
  assert.match(
    systemActionText({ kind: "corrected", line: { barLine: 2 }, snapped: 0.207, given: 0.205, to: 0.2031 }),
    /moved it from x = 0.207, where code had snapped it to a line, to x = 0.205\. .*won't snap to it again; it moved the bar line onto the next vertical line .* in that direction, at x = 0.2031\./,
  );
  assert.match(systemActionText({ kind: "corrected", line: { barLine: 2 }, snapped: 0.207, given: 0.205, to: null }), /found no other line near it in that direction and kept your position\.$/);
  assert.match(systemActionText({ kind: "removed", barLine: 2, x: 0.611 }), /^Bar line 2 \(x = 0.611\): you said it isn't a bar line; code removed it\.$/);
  assert.match(
    systemActionText({ kind: "oldEdge", edge: "right", from: 0.701, to: 0.75, at: 0.7012, now: 5 }),
    /you moved it from x = 0.701 to x = 0.75\. Code found a vertical line spanning the whole system at the old edge, x = 0.7012, and added it as a bar line: bar line 5 now\./,
  );
  const text = systemText(2, { above: true, below: false }, DRAWN, [{ answer: system(), actions: [{ kind: "removed", barLine: 2, x: 0.5 }] }]);
  assert.match(text, /^This strip runs from just above the middle of the lowest staff of the system above to the bottom of the page\./);
  assert.match(text, /Round 1, numbered as its drawing was\.\nYour answer: .*\nYour note: \(none\)\nWhat code did:\n- Bar line 2 .*\n- Everything else is drawn as you gave it\./);
  assert.match(text, /the box left 0.1, right 0.9, top 0.3, bottom 0.7; the bar lines 1: 0.3, 2: 0.5, 3: 0.7\./);
  assert.match(systemText(1, { above: false, below: true }, { ...DRAWN, barLines: [] }, []), /no bar lines\.$/);
  assert.match(systemText(LAYOUT2_ROUNDS, { above: true, below: true }, DRAWN, []), /for a person to fix/);
});

test("phase 2's and phase 1's schemas stay small: every property required, no unions", () => {
  for (const schema of [STAVES_SCHEMA, SYSTEM_SCHEMA]) {
    const json = JSON.stringify(schema);
    assert.ok(json.length < 3000, `${json.length} bytes`);
    assert.doesNotMatch(json, /anyOf/);
  }
});
