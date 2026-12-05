// What code detects for `layout@2` (docs/tasks.md, "Layout in two phases"): suggestions the model judges, never
// decisions. Phase 1 starts from the staves of a page (findPageStaves) and searches again near a position the model
// gives (findStaffNear); phase 2 cuts each system's strip, straightened by its own staves (cutSystem), proposes its box
// and bar-line candidates (proposeSystem), and moves the model's positions onto the printed strokes (snapBarLine,
// snapRightEdge). Every page given is already straightened as `skew_analysis`'s lines decide (deskewAngle). Our own
// pixels (docs/images.md §8.2): no canvas.
//
// Ported from the experiments' throwaway scripts (packages/imaging/scripts/staves.ts and layout-experiment/
// cooperation/: seeded.ts, prep2.py, apply2.py), with their parameters as the defaults; they are to be tuned with the
// project owner on test-set pages, not on one scan.

import { type Box, roundTo } from "@score3ly/core";
import { crop, pixelRect } from "./crop.ts";
import { cosDeg, luminance, type RgbaImage, sinDeg, tanDeg } from "./image.ts";
import { paperColor, rotateRegion } from "./rotate.ts";
import { type SkewLine, findSkew } from "./skew.ts";

// The version of the detection: part of `layout@2`'s requests through what it draws. Raise it whenever a result changes.
export const LAYOUT_DETECTION_VERSION = 1;

// ---------------------------------------------------------------------------------------------------------------------
// Phase 1: the staves of a page.

// A staff of a page, in fractions of the page: its middle line's row where it crosses the page's vertical middle
// (x = 0.5), the distance from its top line to its bottom line, and its angle in degrees (positive when it descends to
// the right). `strips`: how many strips found it (1 for a seeded search); `pass`: 1 if the full-width strips found
// it, 2 if only the strips within the music's width did, 0 for a seeded search.
export type PageStaff = { center: number; height: number; angle: number; strips: number; pass: 0 | 1 | 2 };

// The music's width on a page, in fractions of its width, from where most staff lines start and end.
export type MusicWidth = { left: number; right: number };

export type PageStavesOptions = {
  strip?: number; // each strip's height, as a share of the page's
  step?: number; // from one strip's top to the next one's
  line?: number; // the second pass's findStaves thresholds (StaffThresholds' `line` and `staff`); the first pass
  staff?: number; //   uses the app's
  maxAngle?: number; // degrees searched either way in each strip
};

export const PAGE_STAVES_DEFAULTS: Required<PageStavesOptions> = { strip: 0.2, step: 0.05, line: 0.3, staff: 0.4, maxAngle: 5 };

// Every staff of a page, top to bottom (scripts/staves.ts, the experiment it came from):
// 1. Strips the full width of the page, `strip` of its height, every `step`, so that every staff lies wholly within
//    some strip: findSkew on each, with its own angle (a page's angle may drift from top to bottom). The union of the
//    staves found, a staff found by several strips counted once. A strip whose angle is at the limit of its search
//    gives nothing: no clear lines.
// 2. The music's width, from the staff lines measured: if most agree on where the staves start and end, the strips are
//    searched again within it (staves covering little of a wide page fall below the coverage thresholds otherwise),
//    and added to the union.
// The result is a suggestion the model judges: a missing staff is cheap (the model gives its position, findStaffNear
// searches there), a false one costs a round.
export function findPageStaves(page: RgbaImage, options: PageStavesOptions = {}): { staves: PageStaff[]; music: MusicWidth | null } {
  const o = { ...PAGE_STAVES_DEFAULTS, ...options };
  const first = stavesPass(page, { left: 0, right: 1 }, o, null);
  const union: PageStaff[] = [];
  merge(union, first.staves);
  const music = musicWidth(first.lines);
  if (music) merge(union, stavesPass(page, music, o, { line: o.line, staff: o.staff }).staves);
  return { staves: union.map(rounded), music };
}

function stavesPass(
  page: RgbaImage,
  region: MusicWidth,
  o: Required<PageStavesOptions>,
  thresholds: { line: number; staff: number } | null,
): { staves: PageStaff[]; lines: SkewLine[] } {
  const staves: PageStaff[] = [];
  const lines: SkewLine[] = [];
  const count = Math.max(1, Math.ceil((1 - o.strip) / o.step - 1e-9) + 1);
  for (let k = 0; k < count; k++) {
    const top = Math.min(k * o.step, Math.max(0, 1 - o.strip));
    const bottom = Math.min(1, top + o.strip);
    const box = { left: region.left, right: region.right, top, bottom };
    const rect = pixelRect(box, page.width, page.height);
    // A staff's spacing is capped at 1.5% of the page's height, as on a whole page.
    const maxSpacing = (0.015 * page.height) / rect.height;
    const skew = findSkew(crop(page, box), { maxAngle: o.maxAngle, staves: { ...thresholds, maxSpacing } });
    if (skew.atLimit) continue;
    for (const s of skew.staves) {
      // findSkew's rows are where a staff crosses the strip's vertical middle; moved to the page's along the angle.
      const y = rect.y + ((s.top + s.bottom) / 2) * rect.height;
      const x = rect.x + rect.width / 2;
      staves.push({
        center: (y + (page.width / 2 - x) * tanDeg(skew.angle)) / page.height,
        height: ((s.bottom - s.top) * rect.height) / page.height,
        angle: skew.angle,
        strips: 1,
        pass: thresholds ? 2 : 1,
      });
    }
    for (const l of skew.lines) {
      const px = (f: number) => (rect.x + f * rect.width) / page.width;
      lines.push({ ...l, x0: px(l.x0), x1: px(l.x1) });
    }
  }
  return { staves, lines };
}

// Adds the staves found to the union: one is the same staff as one already there when their centres are less than
// half a staff apart.
function merge(union: PageStaff[], found: PageStaff[]) {
  for (const s of found) {
    const same = union.find((u) => Math.abs(u.center - s.center) < Math.max(u.height, s.height) / 2);
    if (same) same.strips++;
    else union.push({ ...s });
  }
  union.sort((a, b) => a.center - b.center);
}

const quantile = (xs: number[], q: number) => {
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))))];
};

// The music's width, if the measured lines agree on it: at least 3 lines, and most of their ends near the same place.
// The left end takes the lowest tenth, the right the highest: a line is measured only where it is found clearly, often
// short of its staff's ends, and an indented first system or a short last one mustn't narrow it. Null when there is no
// clear signal, or when it would hardly narrow the page.
function musicWidth(lines: SkewLine[]): MusicWidth | null {
  if (lines.length < 3) return null;
  const starts = lines.map((l) => l.x0);
  const ends = lines.map((l) => l.x1);
  const agree = (xs: number[], at: number) => xs.filter((x) => Math.abs(x - at) <= 0.02).length / xs.length;
  const left = quantile(starts, 0.1);
  const right = quantile(ends, 0.9);
  if (agree(starts, left) < 0.6 || agree(ends, right) < 0.6) return null;
  const room = 0.04;
  const width = { left: Math.max(0, left - room), right: Math.min(1, right + room) };
  if (width.right - width.left > 0.9) return null;
  return { left: round(width.left), right: round(width.right) };
}

export type StaffNearOptions = {
  reach?: number; // the strip searched: this share of the page's height above and below the seed
  accept?: number; // the staff's centre must lie this close to the seed (a share of the page's height)
  line?: number; // findStaves' thresholds, looser than the app's (0.3 and 0.4): the model says a staff is there
  staff?: number;
  maxAngle?: number;
  music?: MusicWidth | null; // the width searched; the whole page if not given
};

export const STAFF_NEAR_DEFAULTS = { reach: 0.06, accept: 0.02, line: 0.15, staff: 0.2, maxAngle: 5 };

// The staff nearest `seed` (a row, as a fraction of the page's height, typically the model's position of a staff code
// missed or placed badly), searched on a strip around it with looser thresholds; null when none lies within `accept`
// of the seed (layout-experiment/cooperation/seeded.ts).
export function findStaffNear(page: RgbaImage, seed: number, options: StaffNearOptions = {}): PageStaff | null {
  const o = { ...STAFF_NEAR_DEFAULTS, ...options };
  const region = o.music ?? { left: 0, right: 1 };
  const box = { left: region.left, right: region.right, top: Math.max(0, seed - o.reach), bottom: Math.min(1, seed + o.reach) };
  const rect = pixelRect(box, page.width, page.height);
  const maxSpacing = (0.015 * page.height) / rect.height;
  const skew = findSkew(crop(page, box), { maxAngle: o.maxAngle, staves: { line: o.line, staff: o.staff, maxSpacing } });
  let best: PageStaff | null = null;
  for (const s of skew.staves) {
    const y = rect.y + ((s.top + s.bottom) / 2) * rect.height;
    const x = rect.x + rect.width / 2;
    const center = (y + (page.width / 2 - x) * tanDeg(skew.angle)) / page.height;
    if (best && Math.abs(center - seed) >= Math.abs(best.center - seed)) continue;
    best = { center, height: ((s.bottom - s.top) * rect.height) / page.height, angle: skew.angle, strips: 1, pass: 0 };
  }
  return best && Math.abs(best.center - seed) <= o.accept ? rounded(best) : null;
}

// Detecting on the page as extracted, not on the straightened one, and moving the results onto it: the straightened
// page's rotation blurs thin, faint staff lines, and on a worn scan the strips then miss many staves (Kinderscenen p.
// 6: 8 of 10 staves found unrotated, 1 after straightening by 0.7°, 5 after turning by just 0.05°). A point of the
// page as extracted, in pixels, onto the page that deskew(page, angle) makes, and back.
export function straightenPoint(x: number, y: number, angle: number, width: number, height: number): [number, number] {
  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  const cos = cosDeg(angle);
  const sin = sinDeg(angle);
  return [cx + cos * (x - cx) + sin * (y - cy), cy - sin * (x - cx) + cos * (y - cy)];
}

export function unstraightenPoint(x: number, y: number, angle: number, width: number, height: number): [number, number] {
  return straightenPoint(x, y, -angle, width, height);
}

// A staff found on the page as extracted, as it lies on the page straightened by `angle` (deskew's).
export function straightenStaff(staff: PageStaff, angle: number, width: number, height: number): PageStaff {
  const [x, y] = straightenPoint((width - 1) / 2, staff.center * height - 0.5, angle, width, height);
  const turned = staff.angle - angle;
  const center = (y + 0.5 + ((width - 1) / 2 - x) * tanDeg(turned)) / height;
  return rounded({ ...staff, center, angle: turned });
}

// ---------------------------------------------------------------------------------------------------------------------
// Ink.

// Which pixels are ink: darker than the paper (the median brightness of the image) by `darker`. Relative to the
// paper, so yellowed and faded scans work.
export type InkMap = { width: number; height: number; threshold: number; dark: Uint8Array };

export const INK_DARKER = 35;

export function inkMap(image: RgbaImage, darker = INK_DARKER): InkMap {
  const gray = luminance(image);
  const sample: number[] = [];
  for (let i = 0; i < gray.length; i += 97) sample.push(gray[i]);
  sample.sort((a, b) => a - b);
  const threshold = (sample[sample.length >> 1] ?? 255) - darker;
  const dark = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++) dark[i] = gray[i] < threshold ? 1 : 0;
  return { width: image.width, height: image.height, threshold, dark };
}

export function isInk(ink: InkMap, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < ink.width && y < ink.height && ink.dark[y * ink.width + x] === 1;
}

// ---------------------------------------------------------------------------------------------------------------------
// Phase 2: a system's strip and code's proposal.

// A system's strip: the full width of the page, from the system above's lower staff to the system below's upper staff
// (or the page's edge), plus a margin, straightened about the system's middle by its staves' mean angle. Positions in
// it are fractions of the strip.
export type SystemStrip = {
  image: RgbaImage;
  top: number; // the strip's top and bottom, as fractions of the page's height (at x = 0.5, before straightening)
  bottom: number;
  angle: number; // the angle the strip was straightened by (degrees, as findSkew's)
  center: number; // the row it was turned about, at x = 0.5, as a fraction of the page's height
  staves: { top: number; bottom: number }[]; // the system's staves, top and bottom lines, in the strip
  above: number | null; // the neighbouring staves' centres in the strip (null at the page's edge)
  below: number | null;
};

export const STRIP_MARGIN = 0.01;

export function cutSystem(
  page: RgbaImage,
  system: PageStaff[],
  above: PageStaff | null,
  below: PageStaff | null,
  options: { margin?: number } = {},
): SystemStrip {
  if (system.length === 0) throw new Error("A system needs at least one staff.");
  const margin = options.margin ?? STRIP_MARGIN;
  const { width: W, height: H } = page;
  const staves = [...system].sort((a, b) => a.center - b.center);
  const angle = staves.reduce((sum, s) => sum + s.angle, 0) / staves.length;
  const center = staves.reduce((sum, s) => sum + s.center, 0) / staves.length;
  const top = Math.max(0, above ? above.center - margin : 0);
  const bottom = Math.min(1, below ? below.center + margin : 1);
  const y0 = Math.floor(top * H);
  const y1 = Math.ceil(bottom * H);
  const h = y1 - y0;
  // Rows of the page (fractions) to rows of the strip (fractions): rows at x = 0.5 stay where they are.
  const row = (f: number) => (f * H - y0) / h;
  const image = rotateRegion(page, -angle, { x: (W - 1) / 2, y: center * H - 0.5 }, { x: 0, y: y0, width: W, height: h }, paperColor(page));
  return {
    image,
    top: round(y0 / H),
    bottom: round(y1 / H),
    angle: roundTo(angle, 3),
    center: round(center),
    staves: staves.map((s) => ({ top: row(s.center - s.height / 2), bottom: row(s.center + s.height / 2) })),
    above: above ? row(above.center) : null,
    below: below ? row(below.center) : null,
  };
}

// What the proposal and the snapping read of a strip: its ink, the rows of its staff lines, and per column the share
// of each staff's rows, from its top line to its bottom line, that are ink (give or take a column: a stroke may be a
// pixel off vertical), the least of the staves'. Per staff, not over the whole system as in the experiment: many
// editions (Für Elise's first edition) draw bar lines through each staff but not between the staves.
export type SystemInk = {
  ink: InkMap;
  span: [number, number]; // rows: the top staff's top line, the bottom staff's bottom line
  lineRows: number[]; // every staff line's row
  staffHeight: number; // pixels, the staves' mean
  coverage: Float64Array; // per column: the least of the staves' shares
};

export function systemInk(strip: SystemStrip, darker = INK_DARKER): SystemInk {
  const ink = inkMap(strip.image, darker);
  const h = strip.image.height;
  const lineRows: number[] = [];
  for (const s of strip.staves) for (let k = 0; k < 5; k++) lineRows.push(Math.round((s.top + ((s.bottom - s.top) * k) / 4) * h));
  const staffHeight = (strip.staves.reduce((sum, s) => sum + (s.bottom - s.top), 0) / strip.staves.length) * h;
  const span: [number, number] = [Math.max(0, lineRows[0]), Math.min(h - 1, lineRows[lineRows.length - 1])];
  const coverage = new Float64Array(ink.width);
  const staves = strip.staves.map((s) => [Math.max(0, Math.round(s.top * h)), Math.min(h - 1, Math.round(s.bottom * h))]);
  for (let x = 0; x < ink.width; x++) {
    let least = 1;
    for (const [y0, y1] of staves) {
      let n = 0;
      for (let y = y0; y <= y1; y++) if (isInk(ink, x - 1, y) || isInk(ink, x, y) || isInk(ink, x + 1, y)) n++;
      least = Math.min(least, n / (y1 - y0 + 1));
    }
    coverage[x] = least;
  }
  return { ink, span, lineRows, staffHeight, coverage };
}

export type ProposalOptions = {
  darker?: number; // ink: darker than the paper by this
  spanning?: number; // a stroke covers this share of each staff's rows, from its top line to its bottom line
  gap?: number; // the box's top and bottom stop at a blank gap of this many staff heights
  follow?: number; // following staff lines past a stroke, gaps of up to this many staff heights are bridged
  within?: MusicWidth | null; // strokes are looked for only here (the page's music width, a little wider), if given
  protrude?: number; // a candidate whose ink goes on this many staff heights past the system's outer lines is a stem
  reach?: number; // the box's top and bottom never lie further than this many staff heights from the outer lines
};

export const PROPOSAL_DEFAULTS = { darker: INK_DARKER, spanning: 0.9, gap: 0.7, follow: 0.5, protrude: 0.15, reach: 2.5 };

// Code's proposal for a system, in the strip's fractions. `start` and `end` say what the box's left and right edges
// came from: a stroke through the system's staves (the line joining the staves at the start, the final bar line), the staff
// lines followed to their end (no such stroke, e.g. a single staff that starts without one, or a system ending in the
// middle of a measure), or neither (no staff lines found: the strip's width).
export type SystemProposal = {
  box: Box;
  barLines: number[];
  start: "stroke" | "lines" | "none";
  end: "stroke" | "lines" | "none";
  strokes: { left: number; right: number }[]; // every stroke through the staves, as found (before the side checks)
};

// layout-experiment/cooperation/prep2.py:
// - Strokes: columns where `spanning` of each staff's rows (top line to bottom line) are ink (SystemInk), grouped
//   when less than 0.4 staff heights apart (a double bar line is one).
// - Strokes only within `within` (the music's width) widened by 0.02, as the experiment did, when given.
// - The first stroke starts the system only if staff lines lie to its right, the last ends it only if they lie to its
//   left (linesBeside) (else they are dropped: a decorative border, a stray stroke). Where staff lines continue beyond the first or
//   last stroke, the system doesn't start or end there: the lines are followed to their end.
// - Left: from the start through the ink spanning the system to its left (the brace), gaps of up to 3 columns.
// - Right: the final stroke's right side (walking through its ink at the system's middle rows).
// - Top and bottom: rows with ink between left and right, outwards from the staves, until a blank gap of `gap` staff
//   heights, never more than halfway to the neighbouring staff, nor more than `reach` staff heights (new, not in the
//   experiment: a decorative border below the last system, or above the first, is ink all the way to the edge).
// - Bar-line candidates: the strokes between the start and the end, each at its middle, but not those whose ink goes
//   on past the top staff's top line or the bottom staff's bottom line (by `protrude` staff heights, in a column of
//   the stroke): a bar line ends at the outer lines, a stem through a whole staff goes on to its notehead or flag.
//   New, not in the experiment: single staves (the cello) had a candidate on almost every long stem.
export function proposeSystem(strip: SystemStrip, options: ProposalOptions = {}, given?: SystemInk): SystemProposal {
  const o = { ...PROPOSAL_DEFAULTS, ...options };
  const si = given ?? systemInk(strip, o.darker);
  const { ink, span, staffHeight: sh, coverage } = si;
  const { width: w, height: h } = ink;

  const groups: number[][] = [];
  const from = o.within ? Math.max(0, Math.round((o.within.left - 0.02) * w)) : 0;
  const to = o.within ? Math.min(w, Math.round((o.within.right + 0.02) * w)) : w;
  for (let x = from; x < to; x++) {
    if (coverage[x] < o.spanning) continue;
    const last = groups[groups.length - 1];
    if (last && x - last[last.length - 1] <= 0.4 * sh) last.push(x);
    else groups.push([x]);
  }
  const strokes = groups.map((g) => ({ left: g[0] / w, right: (g[g.length - 1] + 1) / w }));

  const sides = groups.slice();
  while (sides.length > 1 && !linesBeside(si, sides[0][sides[0].length - 1], 1)) sides.shift();
  while (sides.length > 1 && !linesBeside(si, sides[sides.length - 1][0], -1)) sides.pop();
  if (sides.length === 1 && !linesBeside(si, sides[0][sides[0].length - 1], 1) && !linesBeside(si, sides[0][0], -1)) sides.pop();

  let start: SystemProposal["start"] = "none";
  let end: SystemProposal["end"] = "none";
  let leftPx = 0;
  let rightPx = w;
  let inner = sides;
  const reach = Math.max(1, Math.round(o.follow * sh));
  if (sides.length > 0) {
    const first = sides[0];
    const last = sides[sides.length - 1];
    if (linesBeside(si, first[0], -1)) {
      start = "lines";
      leftPx = followLines(si, first[0], -1, reach);
    } else {
      start = "stroke";
      leftPx = throughBrace(si, first[0]);
      inner = inner.slice(1);
    }
    if (linesBeside(si, last[last.length - 1], 1)) {
      end = "lines";
      rightPx = followLines(si, last[last.length - 1], 1, reach) + 1;
    } else {
      end = "stroke";
      rightPx = rightOfStroke(si, last[last.length - 1]);
      if (inner.length > 0 && inner[inner.length - 1] === last) inner = inner.slice(0, -1);
    }
  } else {
    // No stroke: the staff lines from the column nearest the middle that has them.
    const middle = w >> 1;
    for (let d = 0; d < w / 2; d++) {
      const x = [middle - d, middle + d].find((c) => c >= 0 && c < w && lineShare(si, c) >= 0.4);
      if (x === undefined) continue;
      start = end = "lines";
      leftPx = followLines(si, x, -1, reach);
      rightPx = followLines(si, x, 1, reach) + 1;
      break;
    }
  }

  const rowInk = (y: number) => {
    for (let x = leftPx; x < rightPx; x++) if (isInk(ink, x, y)) return true;
    return false;
  };
  const blank = Math.round(o.gap * sh);
  const far = Math.round(o.reach * sh);
  const stopTop = Math.max(span[0] - far, strip.above === null ? 0 : Math.round((strip.above * h + span[0]) / 2));
  const stopBottom = Math.min(span[1] + far, strip.below === null ? h - 1 : Math.round((strip.below * h + span[1]) / 2));
  let topPx = span[0];
  for (let y = span[0] - 1, gap = 0; y >= stopTop && gap < blank; y--) {
    if (rowInk(y)) [topPx, gap] = [y, 0];
    else gap++;
  }
  let bottomPx = span[1];
  for (let y = span[1] + 1, gap = 0; y <= stopBottom && gap < blank; y++) {
    if (rowInk(y)) [bottomPx, gap] = [y, 0];
    else gap++;
  }

  return {
    box: { left: round(leftPx / w), right: round(rightPx / w), top: round(topPx / h), bottom: round((bottomPx + 1) / h) },
    barLines: inner.filter((g) => !protrudes(si, g, o.protrude)).map((g) => round((g[0] + g[g.length - 1] + 1) / 2 / w)),
    start,
    end,
    strokes: strokes.map((s) => ({ left: round(s.left), right: round(s.right) })),
  };
}

// Whether a stroke's ink goes on past the system's outer lines, above or below, in one of its columns (a group's
// columns reach a column beyond its ink on each side).
function protrudes(si: SystemInk, group: number[], by: number): boolean {
  const d = Math.max(2, Math.round(by * si.staffHeight));
  return group.some((x) => isInk(si.ink, x, si.span[0] - d) || isInk(si.ink, x, si.span[1] + d));
}

// The share of staff-line rows that are ink in column x (each row give or take one).
function lineShare(si: SystemInk, x: number): number {
  let n = 0;
  for (const r of si.lineRows) if (isInk(si.ink, x, r - 1) || isInk(si.ink, x, r) || isInk(si.ink, x, r + 1)) n++;
  return n / si.lineRows.length;
}

// Staff lines on one side of x (`sign` 1: right, -1: left): in 30% of the columns from 4 to one staff height + 4 away,
// at least 40% of the staff lines are ink (the experiment's check). Stricter checks tried (continuous lines, blank
// spaces) didn't tell a decorative border from dense music, and failed final bar lines where the lines drift.
function linesBeside(si: SystemInk, x: number, sign: 1 | -1): boolean {
  const n = Math.max(1, Math.round(si.staffHeight));
  let ok = 0;
  for (let k = 4; k < n + 4; k++) if (lineShare(si, x + sign * k) >= 0.4) ok++;
  return ok / n >= 0.3;
}

// The staff lines followed from x in a direction to their last column, bridging gaps of up to `reach` columns.
function followLines(si: SystemInk, x: number, sign: 1 | -1, reach: number): number {
  let last = x;
  for (let c = x + sign, gap = 0; c >= 0 && c < si.ink.width && gap <= reach; c += sign) {
    if (lineShare(si, c) >= 0.4) [last, gap] = [c, 0];
    else gap++;
  }
  return last;
}

// Left of a start stroke, through the ink spanning the system (the brace): columns with ink on 30% of the rows from
// the top line to the bottom line, gaps of up to 3 columns.
function throughBrace(si: SystemInk, start: number): number {
  const [y0, y1] = si.span;
  let left = start;
  for (let x = start - 1, gap = 0; x >= 0 && gap <= 3; x--) {
    let n = 0;
    for (let y = y0; y <= y1; y++) if (isInk(si.ink, x, y)) n++;
    if (n >= 0.3 * (y1 - y0)) [left, gap] = [x, 0];
    else gap++;
  }
  return left;
}

// The column just right of a stroke's ink, walking right from x at the system's middle rows.
function rightOfStroke(si: SystemInk, x: number): number {
  const middle = (si.span[0] + si.span[1]) >> 1;
  let right = x + 1;
  const inkAt = (c: number) => {
    for (let y = middle - 3; y <= middle + 3; y++) if (isInk(si.ink, c, y)) return true;
    return false;
  };
  while (right < si.ink.width && inkAt(right)) right++;
  return right;
}

export type SnapOptions = {
  distance?: number; // how far from the given x a stroke may be, as a share of the strip's width
  coverage?: number; // a stroke covers this share of each staff's rows
  exclude?: number[]; // positions not to snap to again (strip fractions): strokes within half a staff space of one are skipped
  side?: 1 | -1; // only strokes on this side of x (1: right of it)
};

export const SNAP_DEFAULTS = { distance: 0.01, coverage: 0.6 };

// A bar line at x (a fraction of the strip's width) moved onto the clearest stroke through the system's staves within
// `distance`: the middle of the stroke, as a fraction; null when there is none (layout-experiment/cooperation/
// apply2.py).
export function snapBarLine(si: SystemInk, x: number, options: SnapOptions = {}): number | null {
  const o = { ...SNAP_DEFAULTS, ...options };
  const w = si.ink.width;
  const at = x * w;
  const skip = (c: number) => (o.exclude ?? []).some((e) => Math.abs(c + 0.5 - e * w) < si.staffHeight / 8);
  let best = -1;
  for (let c = Math.max(0, Math.round(at - o.distance * w)); c <= Math.min(w - 1, Math.round(at + o.distance * w)); c++) {
    if (o.side && Math.sign(c + 0.5 - at) !== o.side) continue;
    if (skip(c)) continue;
    if (best < 0 || si.coverage[c] > si.coverage[best]) best = c;
  }
  if (best < 0 || si.coverage[best] < o.coverage) return null;
  // The middle of the stroke: the columns around the best that cover nearly as much.
  let a = best;
  let b = best;
  while (a > 0 && si.coverage[a - 1] >= o.coverage && si.coverage[a - 1] >= si.coverage[best] - 0.1) a--;
  while (b < w - 1 && si.coverage[b + 1] >= o.coverage && si.coverage[b + 1] >= si.coverage[best] - 0.1) b++;
  return round((a + b + 1) / 2 / w);
}

// A right edge at x moved onto the final bar line's right side: when a stroke covering `spanning` of each staff lies
// within `distance` of x, the column just right of its ink, as a fraction; null when there is none (the system ends
// without a bar line, and the edge stays as given).
export function snapRightEdge(si: SystemInk, x: number, options: { distance?: number; spanning?: number } = {}): number | null {
  const distance = options.distance ?? SNAP_DEFAULTS.distance;
  const spanning = options.spanning ?? PROPOSAL_DEFAULTS.spanning;
  const w = si.ink.width;
  let last = -1;
  for (let c = Math.max(0, Math.round((x - distance) * w)); c <= Math.min(w - 1, Math.round((x + distance) * w)); c++) {
    if (si.coverage[c] >= spanning) last = c;
  }
  return last < 0 ? null : round(rightOfStroke(si, last) / w);
}

const round = (fraction: number) => roundTo(fraction, 4);
const rounded = (s: PageStaff): PageStaff => ({ ...s, center: round(s.center), height: round(s.height), angle: roundTo(s.angle, 3) });
