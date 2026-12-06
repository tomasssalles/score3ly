// What code detects for `layout@2` (docs/stages/layout.md): suggestions the model judges, never
// decisions. Phase 1 starts from the staves of a page (findPageStaves) and searches again near a position the model
// gives (findStaffNear), both on the page as rasterized, never rotated, their results moved onto the straightened page
// (straightenStaff); phase 2 cuts each system's strip from the straightened page (cutSystem), and, reading the ink of
// the page as rasterized again (systemInk), proposes its box and bar-line candidates (proposeSystem) and moves the
// model's positions onto the printed strokes (snapBarLine, snapRightEdge). All detection on ink runs on the page as
// rasterized, never rotated, following the staves' own angle there; every position it gives is in one frame, the page
// straightened as `skew_analysis`'s lines decide (deskewAngle), nothing being rotated beyond that one angle per page.
// Our own pixels (docs/images.md §8.2): no canvas.
//
// Ported from the experiments' throwaway scripts (packages/imaging/scripts/staves.ts and layout-experiment/
// cooperation/: seeded.ts, prep2.py, apply2.py), with their parameters as the defaults; they are to be tuned with the
// project owner on test-set pages, not on one scan.

import { type Box, roundTo } from "@score3ly/core";
import { crop, pixelRect } from "./crop.ts";
import { cosDeg, luminance, type RgbaImage, sinDeg, tanDeg } from "./image.ts";
import { type SkewLine, findSkew } from "./skew.ts";

// The version of the detection: part of `layout@2`'s requests through what it draws. Raise it whenever a result changes.
export const LAYOUT_DETECTION_VERSION = 2;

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
  exclude?: number[]; // staves to skip: those whose centre lies within half their height of one of these rows
};

export const STAFF_NEAR_DEFAULTS = { reach: 0.06, accept: 0.02, line: 0.15, staff: 0.2, maxAngle: 5 };

// The staff nearest `seed` (a row, as a fraction of the page's height, typically the model's position of a staff code
// missed or placed badly), searched on a strip around it with looser thresholds; null when none lies within `accept`
// of the seed (layout-experiment/cooperation/seeded.ts). A staff at about an `exclude`d row (within half its height) is
// skipped, so that the next nearest is taken: one the model has rejected (docs/stages/layout.md, phase 1).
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
    const height = ((s.bottom - s.top) * rect.height) / page.height;
    if (o.exclude?.some((row) => Math.abs(row - center) <= height / 2)) continue;
    if (best && Math.abs(center - seed) >= Math.abs(best.center - seed)) continue;
    best = { center, height, angle: skew.angle, strips: 1, pass: 0 };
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

// A system's strip, the image the model sees: cut from the straightened page (the page `layout` shows, deskewed by its
// one angle), the full width, from the system above's lower staff to the system below's upper staff (or the page's
// edge), plus a margin. Nothing is rotated further (decided 2026-12-05, the project owner). Its rows are the
// straightened page's from `y`, its columns the page's.
export type SystemStrip = {
  image: RgbaImage;
  y: number; // the strip's first row on the straightened page, in pixels
  top: number; // the strip's top and bottom, as fractions of the page's height
  bottom: number;
  staves: PageStaff[]; // the system's staves, on the straightened page
  above: PageStaff | null; // the neighbouring staves (null at the page's edge)
  below: PageStaff | null;
};

export const STRIP_MARGIN = 0.01;

// `page` is the straightened page, and the staves are on it (straightenStaff, for staves found unrotated).
export function cutSystem(
  page: RgbaImage,
  system: PageStaff[],
  above: PageStaff | null,
  below: PageStaff | null,
  options: { margin?: number } = {},
): SystemStrip {
  if (system.length === 0) throw new Error("A system needs at least one staff.");
  const margin = options.margin ?? STRIP_MARGIN;
  const box = { left: 0, right: 1, top: Math.max(0, above ? above.center - margin : 0), bottom: Math.min(1, below ? below.center + margin : 1) };
  const image = crop(page, box);
  const y = pixelRect(box, page.width, page.height).y;
  return {
    image,
    y,
    top: round(y / page.height),
    bottom: round((y + image.height) / page.height),
    staves: [...system].sort((a, b) => a.center - b.center),
    above,
    below,
  };
}

// What the proposal and the snapping read, from the page as rasterized, never rotated (rotation blurs thin, faint
// strokes, bar lines as much as staff lines): the ink of the page's rows around the system, where its staff lines run
// (along the staves' own angle on that page), and per column the share of each staff's rows, from its top line to its
// bottom line, that are ink along a stroke at right angles to the staves (give or take a column), the least of the
// staves'. A bar line is perpendicular to its staves, not upright in the image wherever the staves lean. Per staff,
// not over the whole system as in the experiment: many editions (Für Elise's first edition) draw bar lines through
// each staff but not between the staves. Rows and columns are pixels of `ink` (the page's columns, its rows from
// `y`); a stroke "at x" crosses the system's middle at column x. `toStrip` and `fromStrip` move a point between them
// and the strip's pixels, through the page's straightening.
export type SystemInk = {
  ink: InkMap;
  y: number; // the first row of `ink` on the page as rasterized
  staffHeight: number; // pixels, the staves' mean
  slope: number; // the staves' mean slope (rows per column)
  coverage: Float64Array; // per column: the least of the staves' shares
  lineRows: (x: number) => number[]; // every staff line's row at column x
  outer: (x: number) => [number, number]; // the top staff's top line and the bottom staff's bottom line at column x
  middle: (x: number) => number; // the system's middle row at column x
  column: (x: number, y: number) => number; // the column of the stroke at x, at row y
  above: number | null; // the rows of the neighbouring staves' centres at the page's middle column
  below: number | null;
  toStrip: (x: number, y: number) => [number, number];
  fromStrip: (x: number, y: number) => [number, number];
  strip: { width: number; height: number };
};

// `page` is the page as rasterized; `angle` what it was straightened by (deskew's; null: not straightened); `strip`
// cut from the straightened page.
export function systemInk(page: RgbaImage, angle: number | null, strip: SystemStrip, darker = INK_DARKER): SystemInk {
  const { width: W, height: H } = page;
  const a = angle ?? 0;
  const unrotated = (s: PageStaff) => (a === 0 ? s : straightenStaff(s, -a, W, H));
  // The page's rows the strip covers, wherever the straightening moved them.
  const corners = [0, W - 1].flatMap((x) => [strip.y, strip.y + strip.image.height].map((y) => unstraightenPoint(x, y, a, W, H)[1]));
  const y0 = Math.max(0, Math.floor(Math.min(...corners)) - 2);
  const y1 = Math.min(H, Math.ceil(Math.max(...corners)) + 2);
  const ink = inkMap(crop(page, { left: 0, right: 1, top: y0 / H, bottom: y1 / H }), darker);
  const regionY = pixelRect({ left: 0, right: 1, top: y0 / H, bottom: y1 / H }, W, H).y;
  const h = ink.height;
  const cx = (W - 1) / 2;
  const staves = strip.staves.map(unrotated).map((s) => {
    const center = s.center * H - 0.5 - regionY;
    return { top: center - (s.height * H) / 2, bottom: center + (s.height * H) / 2, slope: tanDeg(s.angle) };
  });
  const slope = staves.reduce((sum, s) => sum + s.slope, 0) / staves.length;
  const at = (s: (typeof staves)[number], f: number, x: number) => s.top + (s.bottom - s.top) * f + (x - cx) * s.slope;
  const lineRows = (x: number) => staves.flatMap((s) => [0, 1, 2, 3, 4].map((k) => Math.round(at(s, k / 4, x))));
  const outer = (x: number): [number, number] => [Math.round(at(staves[0], 0, x)), Math.round(at(staves[staves.length - 1], 1, x))];
  const middle = (x: number) => (at(staves[0], 0, x) + at(staves[staves.length - 1], 1, x)) / 2;
  const column = (x: number, y: number) => Math.round(x - (y - middle(x)) * slope);
  const staffHeight = staves.reduce((sum, s) => sum + (s.bottom - s.top), 0) / staves.length;
  const coverage = new Float64Array(W);
  for (let x = 0; x < W; x++) {
    let least = 1;
    for (const s of staves) {
      const top = Math.max(0, Math.round(at(s, 0, x)));
      const bottom = Math.min(h - 1, Math.round(at(s, 1, x)));
      let n = 0;
      for (let y = top; y <= bottom; y++) {
        const c = column(x, y);
        if (isInk(ink, c - 1, y) || isInk(ink, c, y) || isInk(ink, c + 1, y)) n++;
      }
      least = Math.min(least, n / Math.max(1, bottom - top + 1));
    }
    coverage[x] = least;
  }
  const row = (s: PageStaff | null) => (s ? unrotated(s).center * H - 0.5 - regionY : null);
  return {
    ink,
    y: regionY,
    staffHeight,
    slope,
    coverage,
    lineRows,
    outer,
    middle,
    column,
    above: row(strip.above),
    below: row(strip.below),
    toStrip: (x, y) => {
      const [sx, sy] = straightenPoint(x, y + regionY, a, W, H);
      return [sx, sy - strip.y];
    },
    fromStrip: (x, y) => {
      const [ux, uy] = unstraightenPoint(x, y + strip.y, a, W, H);
      return [ux, uy - regionY];
    },
    strip: { width: strip.image.width, height: strip.image.height },
  };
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

// Code's proposal for a system, in the strip's fractions (bar lines and the left and right edges where they cross the
// system's middle). `start` and `end` say what the box's left and right edges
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
// - Everything is read on the page as rasterized and follows the staves' angle there (SystemInk): strokes at right
//   angles to them, the box's top and bottom along them; the results are moved into the strip.
// - Left: from the start stroke through the braces and brackets left of it (throughBrace).
// - Right: the final stroke's right side (walking through its ink at the system's middle rows).
// - Top and bottom: rows with ink between left and right, outwards from the staves, until a blank gap of `gap` staff
//   heights, never more than halfway to the neighbouring staff, nor more than `reach` staff heights (new, not in the
//   experiment: a decorative border below the last system, or above the first, is ink all the way to the edge).
// - Bar-line candidates: the strokes between the start and the end, each at its middle, but not those whose ink goes
//   on past the top staff's top line or the bottom staff's bottom line (by `protrude` staff heights, in a column of
//   the stroke): a bar line ends at the outer lines, a stem through a whole staff goes on to its notehead or flag.
//   New, not in the experiment: single staves (the cello) had a candidate on almost every long stem.
export function proposeSystem(si: SystemInk, options: ProposalOptions = {}): SystemProposal {
  const o = { ...PROPOSAL_DEFAULTS, ...options };
  const { ink, staffHeight: sh, coverage } = si;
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
      leftPx = throughBrace(si, first[0], first[first.length - 1], o.within ? Math.max(0, Math.round((o.within.left - 0.02) * w)) : 0);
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

  // Top and bottom: outwards from the outer lines, following the staves' lean, a row at a time.
  const blank = Math.round(o.gap * sh);
  const far = Math.round(o.reach * sh);
  const mid = w >> 1;
  const [outerTop, outerBottom] = si.outer(mid);
  const upTo = Math.min(far, si.above === null ? Infinity : (outerTop - si.above) / 2);
  const downTo = Math.min(far, si.below === null ? Infinity : (si.below - outerBottom) / 2);
  // Ink with at least 3 of its 8 neighbours ink too: specks and the faint show-through of the other side of the leaf
  // don't extend the box (the first version's rotation blurred them away; the ink here is the page's own pixels).
  const solid = (x: number, y: number) => {
    if (!isInk(ink, x, y)) return false;
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && isInk(ink, x + dx, y + dy)) n++;
    return n >= 3;
  };
  // The extreme row reached, in the strip's rows (the straightened page's).
  const sh2 = si.strip.height;
  const keep = (extreme: number, x: number, y: number, sign: -1 | 1) => {
    const sy = si.toStrip(x, y)[1];
    return sign < 0 ? Math.min(extreme, sy) : Math.max(extreme, sy);
  };
  const edge = (sign: -1 | 1, limit: number) => {
    let extreme = sign < 0 ? Infinity : -Infinity;
    for (let x = leftPx; x < rightPx; x++) extreme = keep(extreme, x, si.outer(x)[sign < 0 ? 0 : 1], sign);
    for (let d = 1, gap = 0; d <= limit && gap < blank; d++) {
      let found = false;
      for (let x = leftPx; x < rightPx; x++) {
        const y = si.outer(x)[sign < 0 ? 0 : 1] + sign * d;
        if (y < 0 || y >= h || !solid(x, y)) continue;
        found = true;
        extreme = keep(extreme, x, y, sign);
      }
      gap = found ? 0 : gap + 1;
    }
    return Math.max(0, Math.min(sh2 - 1, sign < 0 ? Math.floor(extreme) : Math.ceil(extreme)));
  };
  const topPx = edge(-1, upTo);
  const bottomPx = edge(1, downTo);

  // Columns where strokes cross the system's middle, as the strip's fractions.
  const across = (x: number) => round(si.toStrip(x, si.middle(x))[0] / si.strip.width);
  return {
    box: { left: across(leftPx), right: across(rightPx), top: round(topPx / sh2), bottom: round((bottomPx + 1) / sh2) },
    barLines: inner.filter((g) => !protrudes(si, g, o.protrude)).map((g) => across((g[0] + g[g.length - 1] + 1) / 2)),
    start,
    end,
    strokes: groups.map((g) => ({ left: across(g[0]), right: across(g[g.length - 1] + 1) })),
  };
}

// Whether a stroke's ink goes on past the system's outer lines, above or below, in one of its columns (a group's
// columns reach a column beyond its ink on each side).
function protrudes(si: SystemInk, group: number[], by: number): boolean {
  const d = Math.max(2, Math.round(by * si.staffHeight));
  return group.some((x) => {
    const [top, bottom] = si.outer(x);
    return isInk(si.ink, si.column(x, top - d), top - d) || isInk(si.ink, si.column(x, bottom + d), bottom + d);
  });
}

// The share of staff-line rows that are ink in column x (each row give or take one).
function lineShare(si: SystemInk, x: number): number {
  let n = 0;
  const rows = si.lineRows(x);
  for (const r of rows) if (isInk(si.ink, x, r - 1) || isInk(si.ink, x, r) || isInk(si.ink, x, r + 1)) n++;
  return n / rows.length;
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

// Left of a start stroke, through the braces and brackets before it: the blobs of ink left of the stroke's right side
// (`start`, the last column of its group; `first` is the group's first), within two staff heights of it, that cover
// `BRACE_COVER` of the rows from a staff's top line to a later staff's bottom line (a brace or bracket joins at least
// two staves, often reaching a little beyond them, sometimes stopping a little short; a piano's brace in a system of
// several pianos joins only its own). A blob is ink connected through its 8 neighbours, pieces stacked one above the
// other with gaps of up to `BRACE_GAP` staff heights counted as one (a faded brace breaks). A blob that reaches the
// edge of the rows searched (a staff height beyond the system's outer lines) runs on past the system, a decorative
// border, and doesn't count; nor does one wider than `BRACE_WIDTH` staff heights. Blobs are taken from the stroke
// leftwards while each lies within `BRACE_STEP` staff heights of the last taken (a bracket, then a brace before it);
// the box starts at the leftmost one's ink, as a column where it crosses the system's middle, or at `first` when
// there is none (a single staff). Instrument names, measure numbers and piece numbers are shorter than two staves and
// stay out (the model's call); `from` is the music width's left limit, as for the strokes. Columns are perpendicular
// to the staves (SystemInk's `column`). The stroke's own ink is a blob too, harmlessly; on a coarse scan the brace
// may already be part of the start stroke's group (Für Elise's first edition), hence the region up to its right side.
// Replaced, in detection version 2, a walk through columns with ink on 30% of the system's height and gaps of up to 3
// columns: a curved brace holds only part of the height in each column, and often lies more than 3 px from the stroke
// (Kinderscenen p. 6: every brace outside the box).
const BRACE_REACH = 2; // staff heights left of the stroke searched
const BRACE_COVER = 0.75; // the share of the rows from a staff's top line to a later staff's bottom line a blob covers
const BRACE_GAP = 0.3; // staff heights between pieces stacked one above the other
const BRACE_STEP = 0.75; // staff heights between one blob and the next taken
const BRACE_WIDTH = 1.5; // staff heights: wider blobs aren't braces

function throughBrace(si: SystemInk, first: number, start: number, from: number): number {
  const sh = si.staffHeight;
  const { ink } = si;
  const reach = Math.max(4, Math.round(BRACE_REACH * sh));
  const [top, bottom] = si.outer(start);
  const y0 = Math.max(0, Math.floor(top - sh));
  const y1 = Math.min(ink.height - 1, Math.ceil(bottom + sh));
  // The region: per row, the columns from `reach` left of the stroke's column there to just left of it.
  const lean = Math.ceil(Math.abs(si.slope) * (y1 - y0)) + 1;
  const x0 = Math.max(from, start - reach - lean);
  const x1 = Math.min(ink.width, start + lean);
  const rw = x1 - x0;
  if (rw <= 0) return first;
  const rh = y1 - y0 + 1;
  const inRegion = (x: number, y: number) => y >= y0 && y <= y1 && x >= Math.max(x0, si.column(start, y) - reach) && x < Math.min(x1, si.column(start, y));
  const label = new Int32Array(rw * rh).fill(-1);
  type Blob = { x0: number; x1: number; y0: number; y1: number; left: number };
  const blobs: Blob[] = [];
  const toMiddle = (x: number, y: number) => x + (y - si.middle(x)) * si.slope;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (!inRegion(x, y) || !isInk(ink, x, y) || label[(y - y0) * rw + (x - x0)] >= 0) continue;
      const id = blobs.length;
      const blob: Blob = { x0: x, x1: x, y0: y, y1: y, left: Infinity };
      const queue = [x, y];
      label[(y - y0) * rw + (x - x0)] = id;
      for (let q = 0; q < queue.length; q += 2) {
        const [cx, cy] = [queue[q], queue[q + 1]];
        blob.x0 = Math.min(blob.x0, cx);
        blob.x1 = Math.max(blob.x1, cx);
        blob.y0 = Math.min(blob.y0, cy);
        blob.y1 = Math.max(blob.y1, cy);
        blob.left = Math.min(blob.left, toMiddle(cx, cy));
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = cx + dx;
            const ny = cy + dy;
            if (!inRegion(nx, ny) || !isInk(ink, nx, ny)) continue;
            const k = (ny - y0) * rw + (nx - x0);
            if (label[k] >= 0) continue;
            label[k] = id;
            queue.push(nx, ny);
          }
        }
      }
      blobs.push(blob);
    }
  }
  // Pieces stacked one above the other, sharing a column, with a small gap between them: one blob.
  const gap = BRACE_GAP * sh;
  for (let merged = true; merged; ) {
    merged = false;
    for (let i = 0; i < blobs.length && !merged; i++) {
      for (let j = i + 1; j < blobs.length && !merged; j++) {
        const [a, b] = [blobs[i], blobs[j]];
        const apart = Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1);
        if (apart <= 0 || apart > gap || a.x1 < b.x0 || b.x1 < a.x0) continue;
        blobs[i] = { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1), left: Math.min(a.left, b.left) };
        blobs.splice(j, 1);
        merged = true;
      }
    }
  }
  // The staves' top and bottom lines at the stroke.
  const rows = si.lineRows(start);
  const tops = rows.filter((_, k) => k % 5 === 0);
  const bottoms = rows.filter((_, k) => k % 5 === 4);
  const covers = (b: Blob, t: number, u: number) => (Math.min(b.y1, u) - Math.max(b.y0, t)) / (u - t) >= BRACE_COVER;
  const joins = (b: Blob) => tops.some((t, i) => bottoms.some((u, j) => j > i && covers(b, t, u)));
  const braces = blobs.filter((b) => b.y0 > y0 && b.y1 < y1 && b.x1 - b.x0 + 1 <= BRACE_WIDTH * sh && joins(b)).sort((a, b) => b.x1 - a.x1);
  let left = first;
  let edge = start;
  for (const b of braces) {
    if (b.x1 < edge - BRACE_STEP * sh) break;
    edge = Math.min(edge, b.x0);
    left = Math.min(left, Math.floor(b.left));
  }
  return Math.max(0, left);
}

// The column just right of a stroke's ink, walking right from x at the system's middle rows.
function rightOfStroke(si: SystemInk, x: number): number {
  const [top, bottom] = si.outer(x);
  const middle = (top + bottom) >> 1;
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
  side?: 1 | -1; // only strokes on this side of x (1: right of it), or of `from` when given
  from?: number; // the position `side` is counted from (strip fraction), e.g. the snapped position the model moved away from
};

export const SNAP_DEFAULTS = { distance: 0.01, coverage: 0.6 };

// A bar line at x (a fraction of the strip's width) moved onto the clearest stroke through the system's staves within
// `distance`: the middle of the stroke, as a fraction; null when there is none (layout-experiment/cooperation/
// apply2.py).
export function snapBarLine(si: SystemInk, x: number, options: SnapOptions = {}): number | null {
  const o = { ...SNAP_DEFAULTS, ...options };
  const w = si.ink.width;
  const at = pageColumn(si, x);
  const ref = o.from === undefined ? at : pageColumn(si, o.from);
  const skip = (c: number) => (o.exclude ?? []).some((e) => Math.abs(c + 0.5 - pageColumn(si, e)) < si.staffHeight / 8);
  let best = -1;
  for (let c = Math.max(0, Math.round(at - o.distance * w)); c <= Math.min(w - 1, Math.round(at + o.distance * w)); c++) {
    if (o.side && Math.sign(c + 0.5 - ref) !== o.side) continue;
    if (skip(c)) continue;
    if (best < 0 || si.coverage[c] > si.coverage[best]) best = c;
  }
  if (best < 0 || si.coverage[best] < o.coverage) return null;
  // The middle of the stroke: the columns around the best that cover nearly as much.
  let a = best;
  let b = best;
  while (a > 0 && si.coverage[a - 1] >= o.coverage && si.coverage[a - 1] >= si.coverage[best] - 0.1) a--;
  while (b < w - 1 && si.coverage[b + 1] >= o.coverage && si.coverage[b + 1] >= si.coverage[best] - 0.1) b++;
  return stripFraction(si, (a + b + 1) / 2);
}

// A position of the strip (a fraction of its width, on the system's middle) as a column of the page as rasterized,
// and back.
function pageColumn(si: SystemInk, x: number): number {
  const sx = x * si.strip.width;
  let ux = si.fromStrip(sx, si.toStrip(sx, si.middle(sx))[1])[0];
  ux = si.fromStrip(sx, si.toStrip(ux, si.middle(ux))[1])[0];
  return ux;
}

function stripFraction(si: SystemInk, x: number): number {
  return round(si.toStrip(x, si.middle(x))[0] / si.strip.width);
}

// A right edge at x moved onto the final bar line's right side: when a stroke covering `spanning` of each staff lies
// within `distance` of x, the column just right of its ink, as a fraction; null when there is none (the system ends
// without a bar line, and the edge stays as given). The rightmost such stroke, skipping those whose right side lies
// within half a staff space of an `exclude`d position, and, with `side`, those whose right side isn't on that side of
// x (or of `from`).
export function snapRightEdge(
  si: SystemInk,
  x: number,
  options: { distance?: number; spanning?: number; exclude?: number[]; side?: 1 | -1; from?: number } = {},
): number | null {
  const distance = options.distance ?? SNAP_DEFAULTS.distance;
  const spanning = options.spanning ?? PROPOSAL_DEFAULTS.spanning;
  const w = si.ink.width;
  const at = pageColumn(si, x);
  const ref = options.from === undefined ? at : pageColumn(si, options.from);
  const excluded = (options.exclude ?? []).map((e) => pageColumn(si, e));
  const from = Math.max(0, Math.round(at - distance * w));
  for (let c = Math.min(w - 1, Math.round(at + distance * w)); c >= from; c--) {
    if (si.coverage[c] < spanning) continue;
    const right = rightOfStroke(si, c);
    const ok = !excluded.some((e) => Math.abs(right - e) < si.staffHeight / 8) && (!options.side || Math.sign(right - ref) === options.side);
    if (ok) return stripFraction(si, right);
    // The rest of this stroke has the same right side.
    while (c - 1 >= from && si.coverage[c - 1] >= spanning) c--;
  }
  return null;
}

// Whether the system's staff lines go on beside a position of the strip (a fraction of its width), on one side (1:
// right of it): a stroke there with staff lines on both sides is a bar line inside the system, not its start or end.
export function linesBesideAt(si: SystemInk, x: number, side: 1 | -1): boolean {
  return linesBeside(si, Math.round(pageColumn(si, x)), side);
}

const round = (fraction: number) => roundTo(fraction, 4);
const rounded = (s: PageStaff): PageStaff => ({ ...s, center: round(s.center), height: round(s.height), angle: roundTo(s.angle, 3) });
