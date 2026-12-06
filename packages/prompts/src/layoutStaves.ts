// `layout@2`, phase 1 (docs/stages/layout.md): per page, the staves. Code draws each staff it found
// as a numbered band from its top line to its bottom line; the model judges every band, lists the staves code
// missed, gives each staff's number of lines, and groups the staves into systems. Positions are fractions of the
// page's height (y), as the rulers on its sides show them.

import type { JsonSchema } from "@score3ly/core";
import { bandsText, NOTE_DESCRIPTION, layoutPosition, quotedAnswer, roundText } from "./layout2.ts";
import { bool, described, enumOf, int, list, num, object, str } from "./schema.ts";

export const STAFF_VERDICTS = ["good", "notStaff", "off"] as const;
export type StaffVerdict = (typeof STAFF_VERDICTS)[number];

// The instructions, with the bands' colour by its name (layout2.ts, `bandsText`).
export const stavesSystem = (color: string) => `You help code find the staves of a page of printed music and group them into systems, so that code can then cut each system out of the page. You are the authority: code's detection makes mistakes, and what you say is what code acts on.

A staff is a set of evenly spaced horizontal lines on which music is written, usually five. A system is a group of staves played together, joined by a brace, a bracket or a line at the left, read left to right before the next system starts.

${bandsText(color)} Each staff code knows of is drawn as a band from the staff's top line to its bottom line, at the staff's angle, across the width where code thinks the music is (it doesn't know where each staff begins and ends). Its number is at its left end, in the margin. A number with "?" (like "7?") is a staff code couldn't find on the page: it is drawn where you said it is, with the usual staff height.

The page has a ruler on each side, from 0 (the page's top edge) to 1 (its bottom edge), labelled every 0.05, with small ticks every 0.01; each band also crosses the rulers. All positions are y on these rulers.

Judge every numbered band on its own, by what you can see:
- "good": it is a real staff, and the band fits it: at the staff's top line, paper above the line and the band's colour below it; at its bottom line, the band's colour above and paper below; the same all along the staff.
- "notStaff": there is no staff there (decoration, text, a border, or anything else that only looks like lines).
- "off": it is a real staff, but the band doesn't fit it: colour outside the staff, a strip of paper inside it, or the staff's lines drifting out of the band along its length. Then also give "y", the staff's middle line where it crosses the middle of the page.

For each staff, also give its number of lines, as you count them on the page.

List every staff on the page that has no band ("missing"), top to bottom: the y of its middle line, and its number of lines.

Group the staves into systems, top to bottom, each a list of its staves top to bottom: a band's number (as a string, "3") for a staff with a band, or "m1", "m2", … for the staves of your missing list, in its order. Every staff is in exactly one system; what isn't a staff is in none.

A page without music (a cover, text, an empty page) has no staves and no systems: judge every band "notStaff", and give no missing staves and no systems.

Also say whether the page is severely skewed: so crooked that upright rectangles can't hold its systems well (staves that slope or curve across the page, a page photographed at an angle). The page you see has already been straightened as well as code could.

"satisfied" is true only when every band is "good", no staff is missing, and you are sure of the systems. You may be satisfied in the first round already, if code's drawing is right.`;

export type StavesBand = { center: number; confirmed: boolean };

// The text of a round: the round's instructions, the history, and the bands as drawn, by number and position.
export function stavesText(round: number, bands: StavesBand[], history: StavesRound[]): string {
  const parts = [roundText(round, "the staves code found on the page")];
  history.forEach((h, i) => parts.push(`Round ${i + 1}, numbered as its drawing was.\n${quotedAnswer(h.answer)}\nWhat code did:\n${h.actions.map(staffActionText).map((t) => `- ${t}`).join("\n")}`));
  parts.push(
    `The bands as drawn now, with the y of each one's middle line:\n` +
      (bands.length ? bands.map((b, i) => `- ${i + 1}${b.confirmed ? "" : "?"}: ${layoutPosition(b.center)}`).join("\n") : "(none: code found no staff)"),
  );
  return parts.join("\n\n");
}

export const STAVES_SCHEMA: JsonSchema = object({
  staves: described(
    list(
      object({
        n: described(int, "The band's number, as drawn."),
        verdict: described(enumOf(STAFF_VERDICTS), "good, notStaff or off."),
        y: described(num, 'For "off": y of the staff\'s middle line, from 0 to 1. Else -1.'),
        lines: described(int, "The staff's number of lines. 0 for notStaff."),
      }),
    ),
    "Every numbered band, once each.",
  ),
  missing: described(
    list(object({ y: described(num, "y of the staff's middle line, from 0 to 1."), lines: described(int, "The staff's number of lines.") })),
    'Every staff without a band, top to bottom; "m1", "m2", … in the systems.',
  ),
  systems: described(list(list(str)), 'The systems top to bottom, each its staves top to bottom: band numbers ("3") and missing staves ("m1").'),
  severelySkewed: described(bool, "Whether the page is so crooked that upright rectangles can't hold its systems well."),
  satisfied: described(bool, "true only when every band is good, nothing is missing, and the systems are right."),
  note: described(str, NOTE_DESCRIPTION),
});

export type StavesAnswer = {
  staves: { n: number; verdict: StaffVerdict; y: number; lines: number }[];
  missing: { y: number; lines: number }[];
  systems: string[][];
  severelySkewed: boolean;
  satisfied: boolean;
  note: string;
};

// The answer checked, with the staves (by reference: "3", "m1") whose number of lines isn't 5: `layout@2` fails on
// any (the score can't be transcribed, docs/tasks.md, "Staves with other numbers of lines than five").
export type CheckedStaves = StavesAnswer & { notFiveLines: string[] };

const isFraction = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1;
const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1;

// The model's answer, checked against the bands drawn (their centres, in their order). Refused: a band judged twice
// or not at all, an "off" band or a missing staff without a position on the page, a staff without lines, a reference
// to no staff, a staff in no system or in two, a "notStaff" band in a system. No staves and no systems is a page
// without music. Normalized: the
// bands by number, the staves within each system and the systems top to bottom (by the drawn centres and the given
// positions), and "satisfied" only when nothing is to change.
export function checkStavesAnswer(json: unknown, bands: { center: number }[]): CheckedStaves | { problem: string } {
  const a = json as Record<string, unknown> | null;
  if (typeof a !== "object" || !a || !Array.isArray(a.staves) || !Array.isArray(a.missing) || !Array.isArray(a.systems) || typeof a.severelySkewed !== "boolean" || typeof a.satisfied !== "boolean" || typeof a.note !== "string") {
    return { problem: "the answer doesn't have the expected fields" };
  }
  const staves: StavesAnswer["staves"] = [];
  for (const raw of a.staves) {
    const s = raw as Record<string, unknown> | null;
    if (typeof s !== "object" || !s || !Number.isInteger(s.n) || !STAFF_VERDICTS.includes(s.verdict as StaffVerdict)) {
      return { problem: "a band's verdict doesn't have the expected fields" };
    }
    const n = s.n as number;
    const verdict = s.verdict as StaffVerdict;
    if (n < 1 || n > bands.length) return { problem: `band ${n}: there is no such band (${bands.length} drawn)` };
    if (staves.some((t) => t.n === n)) return { problem: `band ${n} is judged twice` };
    if (verdict === "off" && !isFraction(s.y)) return { problem: `band ${n} is off, but its y isn't a position on the page (0 to 1)` };
    if (verdict !== "notStaff" && !isCount(s.lines)) return { problem: `band ${n}: its number of lines isn't a whole number from 1` };
    staves.push({ n, verdict, y: verdict === "off" ? (s.y as number) : -1, lines: verdict === "notStaff" ? 0 : (s.lines as number) });
  }
  if (staves.length !== bands.length) {
    const missed = bands.map((_, i) => i + 1).filter((n) => !staves.some((s) => s.n === n));
    return { problem: `band${missed.length > 1 ? "s" : ""} ${missed.join(", ")} not judged` };
  }
  staves.sort((x, y) => x.n - y.n);
  const missing: StavesAnswer["missing"] = [];
  for (const [i, raw] of a.missing.entries()) {
    const m = raw as Record<string, unknown> | null;
    if (typeof m !== "object" || !m || !isFraction(m.y)) return { problem: `missing staff m${i + 1}: its y isn't a position on the page (0 to 1)` };
    if (!isCount(m.lines)) return { problem: `missing staff m${i + 1}: its number of lines isn't a whole number from 1` };
    missing.push({ y: m.y, lines: m.lines });
  }
  // Where each staff is, for the order: a band's position as the model gave it if off, else as drawn.
  const where = new Map<string, number>();
  for (const s of staves) if (s.verdict !== "notStaff") where.set(String(s.n), s.verdict === "off" ? s.y : bands[s.n - 1].center);
  missing.forEach((m, i) => where.set(`m${i + 1}`, m.y));
  const used = new Set<string>();
  const systems: string[][] = [];
  for (const [k, raw] of a.systems.entries()) {
    if (!Array.isArray(raw) || raw.length === 0 || !raw.every((r) => typeof r === "string")) return { problem: `system ${k + 1} isn't a list of staves` };
    const system: string[] = [];
    for (const r of raw as string[]) {
      const ref = r.trim();
      const band = /^\d+$/.test(ref) ? staves[Number(ref) - 1] : undefined;
      if (band?.verdict === "notStaff") return { problem: `system ${k + 1}: band ${ref} isn't a staff, by your own verdict` };
      if (!where.has(ref)) return { problem: `system ${k + 1}: "${r}" is no band and no missing staff` };
      if (used.has(ref)) return { problem: `staff ${ref} is in two systems, or twice in one` };
      used.add(ref);
      system.push(ref);
    }
    systems.push(system.sort((x, y) => where.get(x)! - where.get(y)!));
  }
  const left = [...where.keys()].filter((ref) => !used.has(ref));
  if (left.length) return { problem: `staff ${left.join(", ")} is in no system` };
  systems.sort((x, y) => where.get(x[0])! - where.get(y[0])!);
  const notFiveLines = [
    ...staves.filter((s) => s.verdict !== "notStaff" && s.lines !== 5).map((s) => String(s.n)),
    ...missing.flatMap((m, i) => (m.lines !== 5 ? [`m${i + 1}`] : [])),
  ];
  const satisfied = a.satisfied && staves.every((s) => s.verdict === "good") && missing.length === 0;
  return { staves, missing, systems, severelySkewed: a.severelySkewed, satisfied, note: a.note, notFiveLines };
}

// ---------------------------------------------------------------------------------------------------------------------
// The history.

// What code did with one staff of an answer, in the answer's terms: `staff` is a band's number ("3") or a missing
// staff's reference ("m1"); `now` its number in the next drawing.
export type StaffAction =
  | { kind: "removed"; staff: string } // a band judged "notStaff"
  | { kind: "kept"; staff: string; now: number } // a band judged "good"
  | { kind: "found"; staff: string; given: number; found: number; now: number } // searched near `given`, found there
  | { kind: "notFound"; staff: string; given: number; now: number } // not found: drawn at `given`, unconfirmed
  // a band code found at `rejected`, judged off there a second time: searched near `given` without that staff, another
  // found there (`found`) or none (drawn at `given`, unconfirmed)
  | { kind: "offAgain"; staff: string; rejected: number; given: number; found: number | null; now: number };

export type StavesRound = { answer: StavesAnswer; actions: StaffAction[] };

const staffName = (staff: string) => (staff.startsWith("m") ? `Missing staff ${staff}` : `Band ${staff}`);

export function staffActionText(action: StaffAction): string {
  const name = staffName(action.staff);
  const said = (given: number) => (action.staff.startsWith("m") ? `you gave its middle line at y = ${layoutPosition(given)}` : `you said it is off, with its middle line at y = ${layoutPosition(given)}`);
  switch (action.kind) {
    case "removed":
      return `${name}: you said it isn't a staff; code removed it.`;
    case "kept":
      return `${name}: you said it is good; it is band ${action.now} now.`;
    case "found":
      return `${name}: ${said(action.given)}. Code searched near there and found a staff with its middle line at y = ${layoutPosition(action.found)}; it is band ${action.now} now.`;
    case "notFound":
      return `${name}: ${said(action.given)}. Code searched near there and found no staff, so it drew band ${action.now}? at your position, with the usual staff height. If that band doesn't fit the staff, judge it "off" and give its middle line again.`;
    case "offAgain": {
      const searched = `${name}: you judged the staff code found at y = ${layoutPosition(action.rejected)} off again. Code searched again without it (it won't offer that staff again)`;
      return action.found === null
        ? `${searched} and found none near your y = ${layoutPosition(action.given)}: band ${action.now}? is drawn where you put it, with the usual staff height. If that band doesn't fit the staff, judge it "off" and give its middle line again.`
        : `${searched} and found another staff near your y = ${layoutPosition(action.given)}, with its middle line at y = ${layoutPosition(action.found)}; it is band ${action.now} now.`;
    }
  }
}
