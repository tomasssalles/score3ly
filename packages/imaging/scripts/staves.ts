// An experiment: finding every staff of a page with findSkew on overlapping horizontal strips, instead of the whole
// page at once (the project owner's idea, 2026-12-04; docs/stages/layout.md, for why the whole page
// misses staves: the angle drifts down a warped page, and staves that cover little of a wide page fall below the
// coverage thresholds). Not used by the app.
//
//   npm run staves -w packages/imaging -- <file.pdf> <output folder> [--pages 3-5,8] [--strip 0.2] [--step 0.05]
//     [--line-coverage 0.3] [--staff-coverage 0.4]
//
// For each page:
// 1. Strips the full width of the page, `--strip` of its height, every `--step`, so that every staff lies wholly
//    within some strip. findSkew on each, with its own angle. The union of the staves found, a staff found by several
//    strips counted once.
// 2. The music's width, from the staff lines findSkew measured (their ends): if most agree on where the staves start
//    and end, the page is cropped to that width (with a little room) and the strips are searched again, with the
//    thresholds `--line-coverage` and `--staff-coverage` (the shares of the crop's width a line and a staff must
//    cover). Again the union. Stricter thresholds than the app's (0.3 and 0.4), on the grounds that the crop is the
//    music, found fewer staves on Kinderscenen pp. 3, 5 and 8 (0.5 and 0.7: 5, 10 and 4 staves of 8, 10 and 8), so
//    the defaults are the app's; taller strips (0.2 rather than 0.15) found more too.
//
// With --save-pages, also each page's image (page-<n>.png). Writes page-<n>.staves.png: each staff's five lines drawn across the music's width (or the page's), red if found in
// the first pass, blue if only in the second; the music's width as two green vertical lines when found. Also
// staves.json with every page's staves, and a line per page on the console (with findSkew on the whole page, as
// `skew_analysis` runs it, for comparison).

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { crop, findSkew, pageImage, type Rgb, type RgbaImage, type SkewLine } from "../src/index.ts";
import { nodeCanvas, openPdfFile, userPath, writePng } from "./common.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    pages: { type: "string" },
    strip: { type: "string", default: "0.2" },
    step: { type: "string", default: "0.05" },
    "line-coverage": { type: "string", default: "0.3" },
    "staff-coverage": { type: "string", default: "0.4" },
    "save-pages": { type: "boolean", default: false },
  },
});
const [pdfArg, outArg] = positionals;
if (positionals.length !== 2 || !pdfArg || !outArg) {
  console.error(
    "Usage: staves.ts <file.pdf> <output folder> [--pages 3-5,8] [--strip 0.2] [--step 0.05] [--line-coverage 0.3] [--staff-coverage 0.4]",
  );
  process.exit(1);
}
const STRIP = Number(values.strip);
const STEP = Number(values.step);
const STRICT = { line: Number(values["line-coverage"]), staff: Number(values["staff-coverage"]) };

// A staff, in pixels of the page: its center row where it crosses x = `x`, the distance from its top line to its
// bottom line, and the angle of the strip it was found in.
type Staff = { x: number; y: number; height: number; angle: number; pass: 1 | 2; found: number };
type Window = { left: number; right: number }; // the music's width, in pixels

// The strips of one pass over `region` (pixels of the page), the staves and the measured lines found in them.
function pass(page: RgbaImage, region: Window, n: 1 | 2): { staves: Staff[]; lines: SkewLine[] } {
  const staves: Staff[] = [];
  const lines: SkewLine[] = [];
  const left = region.left / page.width;
  const right = region.right / page.width;
  const widthPx = region.right - region.left;
  for (let top = 0; top < 1 - 1e-9; top += STEP) {
    const bottom = Math.min(1, top + STRIP);
    const strip = crop(page, { left, right, top, bottom });
    // A staff's spacing is capped at 1.5% of the page's height, as on a whole page.
    const maxSpacing = 0.015 / (bottom - top);
    const skew = findSkew(strip, { staves: n === 2 ? { ...STRICT, maxSpacing } : { maxSpacing } });
    const y0 = top * page.height;
    const h = strip.height;
    for (const s of skew.staves) {
      staves.push({
        x: region.left + widthPx / 2,
        y: y0 + ((s.top + s.bottom) / 2) * h,
        height: (s.bottom - s.top) * h,
        angle: skew.angle,
        pass: n,
        found: 1,
      });
    }
    for (const l of skew.lines) {
      lines.push({ x0: left + l.x0 * (right - left), x1: left + l.x1 * (right - left), y0: top + l.y0 * (bottom - top), y1: top + l.y1 * (bottom - top), angle: l.angle });
    }
    if (bottom >= 1) break;
  }
  return { staves, lines };
}

// The row where a staff crosses x.
const rowAt = (s: Staff, x: number) => s.y + (x - s.x) * Math.tan((s.angle * Math.PI) / 180);

// Adds the new staves to the union: one is the same staff as one already there when their centers (at the page's
// middle) are less than half a staff apart.
function merge(union: Staff[], found: Staff[], middle: number) {
  for (const s of found) {
    const same = union.find((u) => Math.abs(rowAt(u, middle) - rowAt(s, middle)) < Math.max(u.height, s.height) / 2);
    if (same) same.found++;
    else union.push({ ...s });
  }
  union.sort((a, b) => rowAt(a, middle) - rowAt(b, middle));
}

const quantile = (xs: number[], q: number) => {
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))))];
};

// The music's width, if the measured lines agree on it: at least 3 lines, and most of their ends near the same place.
// The left end takes the lowest tenth, the right the highest: a line is measured only where it is found clearly, often
// short of its staff's ends, and an indented first system or a short last one mustn't narrow it. Null when there is no clear signal, or when it would hardly narrow the page.
function musicWindow(lines: SkewLine[], width: number): Window | null {
  if (lines.length < 3) return null;
  const starts = lines.map((l) => l.x0);
  const ends = lines.map((l) => l.x1);
  const agree = (xs: number[], at: number) => xs.filter((x) => Math.abs(x - at) <= 0.02).length / xs.length;
  const left = quantile(starts, 0.1);
  const right = quantile(ends, 0.9);
  if (agree(starts, left) < 0.6 || agree(ends, right) < 0.6) return null;
  const room = 0.04;
  const window = { left: Math.max(0, (left - room) * width), right: Math.min(width, (right + room) * width) };
  if (window.right - window.left > 0.9 * width) return null;
  return { left: Math.round(window.left), right: Math.round(window.right) };
}

const RED: Rgb = [230, 0, 0];
const BLUE: Rgb = [0, 90, 255];
const GREEN: Rgb = [0, 170, 60];

function drawStaves(page: RgbaImage, staves: Staff[], window: Window | null): RgbaImage {
  const out: RgbaImage = { width: page.width, height: page.height, data: new Uint8ClampedArray(page.data) };
  const t = Math.max(1, Math.round(page.width / 1200));
  const dot = (x: number, y: number, c: Rgb) => {
    if (x < 0 || y < 0 || x >= out.width || y >= out.height) return;
    const i = (y * out.width + x) * 4;
    out.data[i] = c[0];
    out.data[i + 1] = c[1];
    out.data[i + 2] = c[2];
    out.data[i + 3] = 255;
  };
  const from = window?.left ?? 0;
  const to = window?.right ?? page.width;
  for (const s of staves) {
    const c = s.pass === 1 ? RED : BLUE;
    for (let k = 0; k < 5; k++) {
      for (let x = from; x < to; x++) {
        const y = Math.round(rowAt(s, x) + (k / 4 - 0.5) * s.height);
        for (let d = 0; d < t; d++) dot(x, y + d - (t >> 1), c);
      }
    }
  }
  if (window) {
    for (const x of [window.left, window.right]) {
      for (let y = 0; y < page.height; y++) for (let d = 0; d < 2 * t; d++) dot(x + d - t, y, GREEN);
    }
  }
  return out;
}

function pageRange(spec: string | undefined, count: number): number[] {
  if (!spec) return Array.from({ length: count }, (_, i) => i + 1);
  const pages: number[] = [];
  for (const part of spec.split(",")) {
    const [a, b] = part.split("-").map(Number);
    for (let n = a; n <= (b ?? a); n++) if (n >= 1 && n <= count) pages.push(n);
  }
  return pages;
}

const doc = await openPdfFile(userPath(pdfArg));
const outDir = userPath(outArg);
mkdirSync(outDir, { recursive: true });
const report: unknown[] = [];

for (const n of pageRange(values.pages, doc.numPages)) {
  const { image } = await pageImage(doc, n, { createCanvas: nodeCanvas });
  const middle = image.width / 2;
  const whole = findSkew(image).staves.length;

  const first = pass(image, { left: 0, right: image.width }, 1);
  const union: Staff[] = [];
  merge(union, first.staves, middle);
  const afterFirst = union.length;

  const window = musicWindow(first.lines, image.width);
  if (window) merge(union, pass(image, window, 2).staves, middle);

  writePng(drawStaves(image, union, window), join(outDir, `page-${n}.staves.png`));
  // --save-pages: the page image itself too (page-<n>.png), as the app makes it (pageImage)
  if (values["save-pages"]) writePng(image, join(outDir, `page-${n}.png`));
  report.push({
    page: n,
    width: image.width,
    height: image.height,
    music: window && { left: window.left / image.width, right: window.right / image.width },
    staves: union.map((s) => ({
      center: rowAt(s, middle) / image.height,
      height: s.height / image.height,
      angle: s.angle,
      pass: s.pass,
      strips: s.found,
    })),
  });
  console.log(
    `page ${n}: ${union.length} staves (${afterFirst} in the first pass` +
      (window ? `, ${union.length - afterFirst} more within the music's width ${(window.left / image.width).toFixed(3)}–${(window.right / image.width).toFixed(3)}` : ", no clear music width") +
      `); the whole page at once: ${whole}`,
  );
}
writeFileSync(join(outDir, "staves.json"), JSON.stringify(report, null, 2) + "\n");
