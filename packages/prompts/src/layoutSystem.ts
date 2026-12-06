// `layout@2`, phase 2 (docs/stages/layout.md): per system, its box and bar lines, on its strip (the
// straightened page's full width, from the system above's lowest staff to the system below's highest). Code draws a
// layout (its proposal in round 1, the model's answer as code applied it after); the model gives the box's edges, a
// verdict per bar line, and the bar lines missing. Positions are fractions of the strip, as its rulers show them.

import { boxProblem, type Box, type JsonSchema } from "@score3ly/core";
import { bandsText, NOTE_DESCRIPTION, layoutPosition, quotedAnswer, roundText } from "./layout2.ts";
import { bool, described, enumOf, int, list, num, object, str } from "./schema.ts";

export const BAR_LINE_VERDICTS = ["good", "notBarLine", "off"] as const;
export type BarLineVerdict = (typeof BAR_LINE_VERDICTS)[number];

// The instructions, with the bands' colour by its name (layout2.ts, `bandsText`).
export const systemLayoutSystem = (color: string) => `You help code find the exact layout of one system of printed music, so that code can cut the system out of the page, and cut it into the stretches between its bar lines. You are precise: what you give is used as is, and a box that cuts something off makes everything after it worse. You are the authority: code's proposals and its corrections of your positions are suggestions, and what you insist on is kept.

The image is a strip of a page, as wide as the page, with the page's other systems above and below cut off at their staves. The system to lay out is the one whose staves are complete in this strip; parts of its neighbours may be visible above or below it.

The strip has rulers on all four sides. The rulers above and below go from 0 (the strip's left edge) to 1 (its right edge), labelled every 0.1, with ticks every 0.01. The rulers on the left and right go from 0 (the strip's top edge) to 1 (its bottom edge), labelled every 0.1, with ticks every 0.05. All positions are fractions of the strip, as the rulers show them.

${bandsText(color)} Each line has a short stub of its band on the rulers, at its position.
- The box is a frame of four bands drawn just outside it: the box's edges are the frame's inner edges.
- Each bar line is a vertical band centred on its position, numbered on the ruler above the strip, beside its stub.

The box must hold, in this order of priority:
1. every element printed that belongs to this system. Left to right: from the brace, bracket or start of the staves (with the instrument names beside them, if any) to the system's last bar line. Top to bottom: its staves and everything above and below them that belongs to it: ledger lines, notes, stems and beams far above or below the staves, slurs, ties, fermatas, accents, dynamics, hairpins, fingerings, pedal marks, ottava lines, volta brackets, lyrics, tempo and metronome marks. Not the title of the page or of the piece, nor headers, page numbers or piece numbers. When unsure whether an element belongs to this system or a neighbour, include it: later stages that read the music can ignore a neighbour's element, but can't guess one missing from the crop.
2. tightly: don't add a margin, code adds the room it needs when it cuts the system out.
3. nothing of the neighbouring systems, as far as 1 and 2 allow. A neighbour's element inside the box is a reason to look again, since usually an edge is in the wrong place; where the systems' symbols interleave, it can't be avoided.
Judge it by what you can see: everything of the system lies inside the frame, inside the bands' inner edges, and the frame is tight around it. Look closely at the highest, lowest, leftmost and rightmost ink of the system.

A bar line is a vertical line inside the system that separates measures, including double bar lines, repeat signs (one position each, at the middle of the sign) and a bar line that splits a measure; not the line at the system's very start or its very end, for which the box's edges stand.

Give:
- The box's four edges, corrected where needed (the same values where an edge is right).
- Every numbered bar line: "good" (a printed bar line lies inside its band), "notBarLine" (there is no printed bar line there), or "off" (a printed bar line is close by, but not inside the band; then also give "x", its position).
- "missing": the x of every printed bar line inside the system that has no band. If you move a box edge past a printed bar line (the right edge past what was taken for the system's last bar line, to the real last one), that bar line is now inside the system: list it here.

Code moves the positions you give onto the printed lines it finds near them: a bar line onto a vertical line spanning the whole system, the right edge onto the right side of the final bar line. Where you are sure of a position as you give it, mark it "exact", and code keeps it as it is.

"satisfied" is true only when the box needs no change, every bar line is "good" and none is missing. You may be satisfied in the first round already, if code's proposal is right.`;

export type SystemLayout = { box: Box; barLines: number[] };

// Where the strip is: whether a system lies above and below it on the page (else it reaches the page's edge).
export type StripPlace = { above: boolean; below: boolean };

export function stripText(place: StripPlace): string {
  const from = place.above ? "from just above the middle of the lowest staff of the system above" : "from the top of the page";
  const to = place.below ? "to just below the middle of the highest staff of the system below" : "to the bottom of the page";
  return `This strip runs ${from} ${to}.`;
}

// The text of a round: the strip's place, the round's instructions, the history, and the layout as drawn.
export function systemText(round: number, place: StripPlace, drawn: SystemLayout, history: SystemRound[]): string {
  const parts = [stripText(place), roundText(round, "code's proposal for the system's layout")];
  history.forEach((h, i) => parts.push(`Round ${i + 1}, numbered as its drawing was.\n${quotedAnswer(h.answer)}\nWhat code did:\n${systemActionsText(h.actions)}`));
  const { left, right, top, bottom } = drawn.box;
  parts.push(
    `The layout as drawn now: the box left ${layoutPosition(left)}, right ${layoutPosition(right)}, top ${layoutPosition(top)}, bottom ${layoutPosition(bottom)}; ` +
      (drawn.barLines.length ? `the bar lines ${drawn.barLines.map((x, i) => `${i + 1}: ${layoutPosition(x)}`).join(", ")}.` : "no bar lines."),
  );
  return parts.join("\n\n");
}

export const SYSTEM_SCHEMA: JsonSchema = object({
  box: described(
    object({
      left: described(num, "x of the box's left edge, from 0 to 1."),
      right: described(num, "x of the box's right edge, from 0 to 1: the system's last bar line."),
      top: described(num, "y of the box's top edge, from 0 to 1: the highest element of the system."),
      bottom: described(num, "y of the box's bottom edge, from 0 to 1: the lowest element of the system."),
    }),
    "The box's edges, the frame's inner edges: tight around everything of the system.",
  ),
  rightExact: described(bool, "true if the right edge must stay exactly where you give it."),
  barLines: described(
    list(
      object({
        n: described(int, "The bar line's number, as drawn."),
        verdict: described(enumOf(BAR_LINE_VERDICTS), "good, notBarLine or off."),
        x: described(num, 'For "off": x of the printed bar line, from 0 to 1. Else -1.'),
        exact: described(bool, 'For "off": true if x must stay exactly as you give it. Else false.'),
      }),
    ),
    "Every numbered bar line, once each.",
  ),
  missing: described(
    list(object({ x: described(num, "x of the printed bar line, from 0 to 1."), exact: described(bool, "true if x must stay exactly as you give it.") })),
    "Every printed bar line inside the system that has no band, left to right.",
  ),
  satisfied: described(bool, "true only when the box needs no change, every bar line is good and none is missing."),
  note: described(str, NOTE_DESCRIPTION),
});

export type SystemAnswer = {
  box: Box;
  rightExact: boolean;
  barLines: { n: number; verdict: BarLineVerdict; x: number; exact: boolean }[];
  missing: { x: number; exact: boolean }[];
  satisfied: boolean;
  note: string;
};

// How far outside the box a bar line may be, as a fraction of the strip's width.
const BAR_LINE_TOLERANCE = 0.02;
// How much an edge may differ from the drawn one and still count as unchanged.
const SAME_EDGE = 0.001;

const isFraction = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1;

// The model's answer, checked against the layout drawn. Refused: a box outside the strip or the wrong way round, a bar
// line judged twice or not at all, an "off" or missing bar line without a position on the strip or outside the box.
// Normalized: the bar lines by number, the missing ones left to right, "exact" only where a position is given, and
// "satisfied" only when nothing is to change.
export function checkSystemAnswer(json: unknown, drawn: SystemLayout): SystemAnswer | { problem: string } {
  const a = json as Record<string, unknown> | null;
  if (typeof a !== "object" || !a || typeof a.box !== "object" || !a.box || typeof a.rightExact !== "boolean" || !Array.isArray(a.barLines) || !Array.isArray(a.missing) || typeof a.satisfied !== "boolean" || typeof a.note !== "string") {
    return { problem: "the answer doesn't have the expected fields" };
  }
  const problem = boxProblem(a.box);
  if (problem?.kind === "values") return { problem: "the box isn't within the strip (fractions from 0 to 1)" };
  if (problem) return { problem: "the box is empty or the wrong way round" };
  const { left, right, top, bottom } = a.box as Box;
  const box = { left, right, top, bottom };
  const inside = (x: number) => x >= left - BAR_LINE_TOLERANCE && x <= right + BAR_LINE_TOLERANCE;
  const barLines: SystemAnswer["barLines"] = [];
  for (const raw of a.barLines) {
    const b = raw as Record<string, unknown> | null;
    if (typeof b !== "object" || !b || !Number.isInteger(b.n) || !BAR_LINE_VERDICTS.includes(b.verdict as BarLineVerdict) || typeof b.exact !== "boolean") {
      return { problem: "a bar line's verdict doesn't have the expected fields" };
    }
    const n = b.n as number;
    const verdict = b.verdict as BarLineVerdict;
    if (n < 1 || n > drawn.barLines.length) return { problem: `bar line ${n}: there is no such bar line (${drawn.barLines.length} drawn)` };
    if (barLines.some((l) => l.n === n)) return { problem: `bar line ${n} is judged twice` };
    if (verdict === "off") {
      if (!isFraction(b.x)) return { problem: `bar line ${n} is off, but its x isn't a position on the strip (0 to 1)` };
      if (!inside(b.x)) return { problem: `bar line ${n}: x = ${b.x} is outside the box` };
    }
    barLines.push({ n, verdict, x: verdict === "off" ? (b.x as number) : -1, exact: verdict === "off" && b.exact });
  }
  if (barLines.length !== drawn.barLines.length) {
    const missed = drawn.barLines.map((_, i) => i + 1).filter((n) => !barLines.some((l) => l.n === n));
    return { problem: `bar line${missed.length > 1 ? "s" : ""} ${missed.join(", ")} not judged` };
  }
  barLines.sort((x, y) => x.n - y.n);
  const missing: SystemAnswer["missing"] = [];
  for (const raw of a.missing) {
    const m = raw as Record<string, unknown> | null;
    if (typeof m !== "object" || !m || !isFraction(m.x) || typeof m.exact !== "boolean") return { problem: "a missing bar line's x isn't a position on the strip (0 to 1)" };
    if (!inside(m.x)) return { problem: `the missing bar line at x = ${m.x} is outside the box` };
    missing.push({ x: m.x, exact: m.exact });
  }
  missing.sort((x, y) => x.x - y.x);
  const same = (["left", "right", "top", "bottom"] as const).every((k) => Math.abs(box[k] - drawn.box[k]) <= SAME_EDGE);
  const satisfied = a.satisfied && same && barLines.every((l) => l.verdict === "good") && missing.length === 0;
  return { box, rightExact: a.rightExact, barLines, missing, satisfied, note: a.note };
}

// ---------------------------------------------------------------------------------------------------------------------
// The history.

// A line of an answer, in its terms: a numbered bar line of the drawing it judged, the k-th of its missing bar lines
// (from 1, left to right), or an edge of the box.
export type SystemLine = { barLine: number } | { missing: number } | { edge: "left" | "right" | "top" | "bottom" };

// What code did with a line of an answer. `now`: a bar line's number in the next drawing.
export type SystemAction =
  | { kind: "removed"; barLine: number; x: number } // judged "notBarLine"
  // moved onto a stroke spanning the system (a bar line onto its middle, the right edge onto its right side)
  | { kind: "snapped"; line: SystemLine; given: number; to: number; now?: number }
  // a small correction of a snapped position: that stroke rejected, the next one in the direction of the correction
  // taken (`to`), or none, and the position kept as given (`to` null)
  | { kind: "corrected"; line: SystemLine; snapped: number; given: number; to: number | null; now?: number }
  // kept as given: marked exact, or no stroke near it (or none but strokes the model rejected before)
  | { kind: "kept"; line: SystemLine; given: number; why: "exact" | "noLine"; now?: number }
  // the box's edge moved more than a little past where it was, and a stroke spanning the system found at the old edge:
  // added as a bar line
  | { kind: "oldEdge"; edge: "left" | "right"; from: number; to: number; at: number; now: number };

export type SystemRound = { answer: SystemAnswer; actions: SystemAction[] };

const ORDINALS = ["1st", "2nd", "3rd"];
const ordinal = (k: number) => ORDINALS[k - 1] ?? `${k}th`;

function lineName(line: SystemLine): string {
  if ("barLine" in line) return `Bar line ${line.barLine}`;
  if ("missing" in line) return `The ${ordinal(line.missing)} missing bar line`;
  return `The ${line.edge} edge`;
}

const nowText = (now: number | undefined) => (now === undefined ? "" : `; it is bar line ${now} now`);

export function systemActionText(action: SystemAction): string {
  if (action.kind === "removed") return `Bar line ${action.barLine} (x = ${layoutPosition(action.x)}): you said it isn't a bar line; code removed it.`;
  if (action.kind === "oldEdge") {
    return `The ${action.edge} edge: you moved it from x = ${layoutPosition(action.from)} to x = ${layoutPosition(action.to)}. Code found a vertical line spanning the whole system at the old edge, x = ${layoutPosition(action.at)}, and added it as a bar line: bar line ${action.now} now. If it isn't a bar line, say so.`;
  }
  const name = lineName(action.line);
  const edge = "edge" in action.line;
  const onto = (to: number) =>
    edge
      ? `found the final bar line, a vertical line spanning the whole system, near it, and moved the edge to the line's right side, x = ${layoutPosition(to)}`
      : `found a vertical line spanning the whole system at x = ${layoutPosition(to)} and moved the bar line onto it`;
  const insist = edge ? "If that line isn't where the system ends, give the edge again" : "If that line is not the bar line you meant, give your position again";
  switch (action.kind) {
    case "snapped":
      return `${name}: you gave x = ${layoutPosition(action.given)}. Code ${onto(action.to)}${nowText(action.now)}. ${insist}: code won't snap to that line again.`;
    case "corrected": {
      const moved = `${name}: you moved it from x = ${layoutPosition(action.snapped)}, where code had snapped it to a line, to x = ${layoutPosition(action.given)}. Code took this to mean that line was the wrong one, and won't snap to it again`;
      if (action.to === null) return `${moved}; it found no other line near it in that direction and kept your position${nowText(action.now)}.`;
      const next = edge
        ? `it moved the edge to the right side of the next vertical line spanning the whole system in that direction, x = ${layoutPosition(action.to)}`
        : `it moved the bar line onto the next vertical line spanning the whole system in that direction, at x = ${layoutPosition(action.to)}`;
      return `${moved}; ${next}${nowText(action.now)}. ${insist}.`;
    }
    case "kept":
      return action.why === "exact"
        ? `${name}: you gave x = ${layoutPosition(action.given)} and marked it exact; code kept it as given${nowText(action.now)}.`
        : `${name}: you gave x = ${layoutPosition(action.given)}. Code found no vertical line spanning the whole system near it and kept your position${nowText(action.now)}.`;
  }
}

function systemActionsText(actions: SystemAction[]): string {
  const lines = actions.map((a) => `- ${systemActionText(a)}`);
  lines.push("- Everything else is drawn as you gave it.");
  return lines.join("\n");
}
