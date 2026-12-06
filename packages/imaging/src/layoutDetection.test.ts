import { test } from "node:test";
import assert from "node:assert/strict";
import { createImage, type Rgb, type RgbaImage } from "./image.ts";
import {
  cutSystem,
  findPageStaves,
  findStaffNear,
  linesBesideAt,
  type PageStaff,
  proposeSystem,
  snapBarLine,
  snapRightEdge,
  straightenPoint,
  straightenStaff,
  systemInk,
  unstraightenPoint,
} from "./layoutDetection.ts";
import { deskew, rotate } from "./rotate.ts";
import { fillRect, musicPage } from "./testPages.ts";

const paper: Rgb = [250, 247, 238];
const ink: Rgb = [20, 20, 20];

function near(actual: number, expected: number, tolerance: number, what: string) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${what}: ${actual}, expected ${expected} ± ${tolerance}`);
}

// musicPage's staves: eight, their top lines at 0.1 + 0.105 n of the height, lines `spacing` apart and 2 px thick,
// from 0.1 to 0.9 of the width, with bar lines at the start, the end and three in between.
const W = 1200;
const H = 1600;
const spacing = Math.round(H / 115);
const staffTop = (n: number) => Math.round(H * 0.1 + n * H * 0.105);
const expectedCenter = (n: number) => (staffTop(n) + 2 * spacing + 1) / H;

test("finds every staff of a page, with its centre, height and angle", () => {
  const { staves } = findPageStaves(musicPage(W, H, { noise: 4, seed: 5 }));
  assert.equal(staves.length, 8);
  staves.forEach((s, n) => {
    near(s.center, expectedCenter(n), 0.002, `staff ${n + 1}'s centre`);
    near(s.height, (4 * spacing) / H, 0.002, `staff ${n + 1}'s height`);
    near(s.angle, 0, 0.05, `staff ${n + 1}'s angle`);
  });
});

test("staves of a slightly skewed page keep their angle, centres at the page's middle", () => {
  const { staves } = findPageStaves(rotate(musicPage(W, H, { seed: 2 }), 0.4, paper));
  assert.equal(staves.length, 8);
  for (const s of staves) near(s.angle, 0.4, 0.05, "angle");
  // Rotating about the centre moves rows at the middle by (1 - cos) only, which is nothing here.
  staves.forEach((s, n) => near(s.center, expectedCenter(n), 0.003, `staff ${n + 1}'s centre`));
});

test("staves found on a skewed page, moved onto the straightened page, are where they lie there", () => {
  const page = musicPage(W, H, { seed: 6 });
  const skewed = rotate(page, 1.2, paper);
  const { staves } = findPageStaves(skewed);
  assert.equal(staves.length, 8);
  // A staff far from the page's centre, so that the rotation moves it.
  const moved = straightenStaff({ center: 0.1, height: 0.03, angle: 1.2, strips: 1, pass: 1 }, 1.2, W, H);
  near(moved.angle, 0, 1e-9, "angle");
  near(moved.center, 0.1, 0.0005, "centre");
  staves.map((s) => straightenStaff(s, 1.2, W, H)).forEach((s, n) => {
    near(s.angle, 0, 0.05, `staff ${n + 1}'s angle`);
    near(s.center, expectedCenter(n), 0.002, `staff ${n + 1}'s centre`);
  });
  const [x, y] = straightenPoint(100, 1500, 1.2, W, H);
  const back = unstraightenPoint(x, y, 1.2, W, H);
  near(back[0], 100, 1e-6, "x back");
  near(back[1], 1500, 1e-6, "y back");
});

test("an empty page has no staves", () => {
  assert.deepEqual(findPageStaves(createImage(800, 1000, paper)), { staves: [], music: null });
});

test("the seeded search finds the staff near a seed, and nothing where there is none", () => {
  const page = musicPage(W, H, { seed: 4 });
  const found = findStaffNear(page, expectedCenter(3) + 0.012);
  assert.ok(found);
  near(found.center, expectedCenter(3), 0.002, "seeded staff");
  // Between staves 3 and 4 (counting from 0), far from both.
  assert.equal(findStaffNear(page, (expectedCenter(3) + expectedCenter(4)) / 2, { reach: 0.02 }), null);
  // A staff further from the seed than `accept` isn't taken.
  assert.equal(findStaffNear(page, expectedCenter(3) + 0.03, { accept: 0.02 }), null);
});

test("the seeded search skips the staves at about the excluded rows, taking the next nearest within reach", () => {
  const page = musicPage(W, H, { seed: 4 });
  const between = (expectedCenter(3) + expectedCenter(4)) / 2;
  // Staff 3 is a little nearer the seed; excluded (by a row within half its height), staff 4 is taken.
  const seed = between - 0.005;
  near(findStaffNear(page, seed, { reach: 0.09, accept: 0.1 })!.center, expectedCenter(3), 0.002, "nearest");
  near(findStaffNear(page, seed, { reach: 0.09, accept: 0.1, exclude: [expectedCenter(3) + 0.005] })!.center, expectedCenter(4), 0.002, "next");
  // Excluded with nothing else near: none.
  assert.equal(findStaffNear(page, expectedCenter(3) + 0.01, { exclude: [expectedCenter(3)] }), null);
  // A row further than half a staff's height away excludes nothing.
  near(findStaffNear(page, expectedCenter(3), { exclude: [expectedCenter(3) + 0.03] })!.center, expectedCenter(3), 0.002, "kept");
});

// A page of piano systems: two staves each, joined at the start by a stroke with a brace before it, bar lines through
// both staves, and notes with stems above, between and below the staves.
function pianoPage(options: { startStroke?: boolean; brace?: boolean; finalBar?: boolean; longStem?: boolean; splitBars?: boolean } = {}): { page: RgbaImage; staves: PageStaff[] } {
  const width = 1400;
  const height = 1800;
  const page = createImage(width, height, paper);
  const sp = 14;
  const left = 150;
  const right = 1250;
  const staves: PageStaff[] = [];
  for (let system = 0; system < 3; system++) {
    const tops = [200 + system * 500, 200 + system * 500 + 4 * sp + 90];
    for (const top of tops) {
      for (let line = 0; line < 5; line++) fillRect(page, left, top + line * sp, right - left, 2, ink);
      staves.push({ center: (top + 2 * sp + 1) / height, height: (4 * sp) / height, angle: 0, strips: 1, pass: 1 });
      // Notes and stems, a stem never as long as the staff.
      for (let x = left + 120; x < right - 40; x += 60) {
        fillRect(page, x, top + sp, 18, sp, ink);
        fillRect(page, x + 17, top + sp - 3 * sp, 2, 3 * sp + 4, ink);
      }
    }
    const y0 = tops[0];
    const y1 = tops[1] + 4 * sp + 2;
    if (options.startStroke !== false) fillRect(page, left, y0, 3, y1 - y0, ink);
    if (options.brace !== false) fillRect(page, left - 30, y0, 12, y1 - y0, ink); // the brace, simplified
    for (const x of [420, 700, 980]) {
      if (!options.splitBars) fillRect(page, x, y0, 2, y1 - y0, ink);
      else for (const top of tops) fillRect(page, x, top, 2, 4 * sp + 2, ink);
    }
    // A stem through both staves, going on to its notehead below them: not a bar line.
    if (options.longStem) fillRect(page, 560, y0, 2, y1 - y0 + 3 * sp, ink);
    if (options.finalBar !== false) fillRect(page, right - 4, y0, 4, y1 - y0, ink);
    // A high note above the upper staff, with ledger lines: the box's top.
    fillRect(page, 600, y0 - 3 * sp, 18, sp, ink);
    fillRect(page, 595, y0 - 2 * sp, 28, 2, ink);
  }
  return { page, staves };
}

test("a system's strip and code's proposal: the box from the start stroke and brace to the final bar line, bar-line candidates", () => {
  const { page, staves } = pianoPage();
  const strip = cutSystem(page, staves.slice(2, 4), staves[1], staves[4]);
  assert.equal(strip.image.width, page.width);
  assert.equal(strip.staves.length, 2);
  const proposal = proposeSystem(systemInk(page, null, strip));
  assert.equal(proposal.start, "stroke");
  assert.equal(proposal.end, "stroke");
  const w = strip.image.width;
  const h = strip.image.height;
  near(proposal.box.left, 120 / w, 1.5 / w, "left, through the brace");
  near(proposal.box.right, 1250 / w, 1.5 / w, "right, past the final bar line");
  const y0 = 700; // the upper staff's top line, on the page
  near(proposal.box.top, (y0 - 3 * 14 - strip.y) / h, 2 / h, "top, at the high note");
  assert.equal(proposal.barLines.length, 3);
  proposal.barLines.forEach((x, i) => near(x, ([420, 700, 980][i] + 1) / w, 1.5 / w, `bar line ${i + 1}`));
});

test("a curved brace with a gap before the start stroke is inside the box; a name beside it and a border aren't", () => {
  const { page, staves } = pianoPage({ brace: false });
  const left = 150;
  const y0 = 700; // the second system's upper staff's top line, on the page
  const y1 = y0 + 4 * 14 + 90 + 4 * 14 + 2;
  // A brace: two strokes 3 px wide meeting in a point at the middle, 10 px left of the stroke at its ends and 24 px at
  // its point, reaching 6 px past the outer lines; no column holds more than a small part of the system's height.
  for (let y = y0 - 6; y <= y1 + 6; y++) {
    const t = Math.abs(y - (y0 + y1) / 2) / ((y1 - y0) / 2 + 6);
    fillRect(page, left - 10 - Math.round(14 * (1 - t)) - 2, y, 3, 1, ink);
  }
  // An instrument's name beside it, shorter than a staff, and a decorative border running down the whole page.
  fillRect(page, left - 50, (y0 + y1) / 2 - 10, 18, 20, ink);
  fillRect(page, left - 70, 0, 4, page.height, ink);
  const strip = cutSystem(page, staves.slice(2, 4), staves[1], staves[4]);
  const proposal = proposeSystem(systemInk(page, null, strip));
  const w = strip.image.width;
  assert.equal(proposal.start, "stroke");
  near(proposal.box.left, (left - 26) / w, 1.5 / w, "left, at the brace's point");
});

test("a stem through the whole system that goes on past its outer lines isn't a bar-line candidate", () => {
  const { page, staves } = pianoPage({ longStem: true });
  const proposal = proposeSystem(systemInk(page, null, cutSystem(page, staves.slice(2, 4), staves[1], staves[4])));
  assert.equal(proposal.barLines.length, 3);
  assert.equal(proposal.strokes.length, 6); // the start, three bar lines, the stem, the final bar line
});

test("bar lines drawn through each staff but not between them are candidates too", () => {
  const { page, staves } = pianoPage({ splitBars: true });
  const proposal = proposeSystem(systemInk(page, null, cutSystem(page, staves.slice(2, 4), staves[1], staves[4])));
  assert.equal(proposal.barLines.length, 3);
});

test("without a start stroke or a final bar line, the staff lines are followed to their ends", () => {
  const { page, staves } = pianoPage({ startStroke: false, brace: false, finalBar: false });
  const strip = cutSystem(page, staves.slice(0, 2), null, staves[2]);
  const proposal = proposeSystem(systemInk(page, null, strip));
  const w = strip.image.width;
  assert.equal(proposal.start, "lines");
  assert.equal(proposal.end, "lines");
  near(proposal.box.left, 150 / w, 1.5 / w, "left, where the lines start");
  near(proposal.box.right, 1250 / w, 1.5 / w, "right, where the lines end");
  assert.equal(proposal.barLines.length, 3);
});

test("where the staves lean (deskewing skipped), the ink is read along them, at right angles to them", () => {
  const { page, staves } = pianoPage();
  const turned = rotate(page, 0.6, paper);
  // The staves as found on the turned page: centres at the middle unchanged (to well under a pixel), the angle 0.6°.
  const leaning = staves.map((s) => ({ ...s, angle: 0.6 }));
  const strip = cutSystem(turned, leaning.slice(2, 4), leaning[1], leaning[4]);
  const proposal = proposeSystem(systemInk(turned, null, strip));
  assert.equal(proposal.start, "stroke");
  assert.equal(proposal.end, "stroke");
  assert.equal(proposal.barLines.length, 3);
  // Each bar line where it crosses the system's middle (row 751 on the page, 149 rows above its centre): moved right
  // by 149 × sin 0.6° by the rotation, and a little left by cos.
  const w = strip.image.width;
  proposal.barLines.forEach((x, i) => {
    const dx = [421, 701, 981][i] - 700;
    near(x, (700 + dx * Math.cos((0.6 * Math.PI) / 180) + 149 * Math.sin((0.6 * Math.PI) / 180)) / w, 2 / w, `bar line ${i + 1}`);
  });
});

test("on a straightened page, the ink is read on the page as rasterized and the results moved into the strip", () => {
  const { page, staves } = pianoPage();
  const scanned = rotate(page, 0.6, paper);
  const straight = deskew(scanned, 0.6);
  // The staves on the straightened page: where they were drawn, level.
  const strip = cutSystem(straight, staves.slice(2, 4), staves[1], staves[4]);
  const si = systemInk(scanned, 0.6, strip);
  const proposal = proposeSystem(si);
  const w = strip.image.width;
  const h = strip.image.height;
  assert.equal(proposal.start, "stroke");
  assert.equal(proposal.end, "stroke");
  near(proposal.box.left, 120 / w, 2.5 / w, "left, through the brace");
  near(proposal.box.right, 1250 / w, 2.5 / w, "right, past the final bar line");
  near(proposal.box.top, (700 - 3 * 14 - strip.y) / h, 2.5 / h, "top, at the high note");
  assert.equal(proposal.barLines.length, 3);
  proposal.barLines.forEach((x, i) => near(x, ([420, 700, 980][i] + 1) / w, 2.5 / w, `bar line ${i + 1}`));
  near(snapBarLine(si, 712 / w) ?? -1, 701 / w, 2.5 / w, "snapped");
  near(snapRightEdge(si, 1240 / w) ?? -1, 1250 / w, 2.5 / w, "the right edge");
});

test("snapping: a bar line onto the stroke nearby, a right edge onto the final bar line's right side", () => {
  const { page, staves } = pianoPage();
  const strip = cutSystem(page, staves.slice(2, 4), staves[1], staves[4]);
  const si = systemInk(page, null, strip);
  const w = strip.image.width;
  near(snapBarLine(si, 712 / w) ?? -1, 701 / w, 1.5 / w, "snapped");
  assert.equal(snapBarLine(si, 560 / w), null, "no stroke within 0.01");
  // Skipping a rejected position, and only on one side.
  assert.equal(snapBarLine(si, 705 / w, { exclude: [701 / w] }), null);
  assert.equal(snapBarLine(si, 705 / w, { side: 1 }), null);
  near(snapBarLine(si, 705 / w, { side: -1 }) ?? -1, 701 / w, 1.5 / w, "the side it moved to");
  near(snapRightEdge(si, 1240 / w) ?? -1, 1250 / w, 1.5 / w, "the right edge");
  assert.equal(snapRightEdge(si, 1100 / w), null);
});

test("snapping follows the model: rejected strokes skipped, a side counted from where the line was, lines beside a stroke", () => {
  const { page, staves } = pianoPage();
  const strip = cutSystem(page, staves.slice(2, 4), staves[1], staves[4]);
  const si = systemInk(page, null, strip);
  const w = strip.image.width;
  // From the bar line at 701, moved a little right: only strokes right of 701 count, and there is none near.
  assert.equal(snapBarLine(si, 703 / w, { side: 1, from: 701 / w, exclude: [701 / w] }), null);
  near(snapBarLine(si, 703 / w, { side: -1, from: 710 / w }) ?? -1, 701 / w, 1.5 / w, "left of where it was");
  // The right edge: the final bar line's right side rejected, nothing else near; or taken only on its side.
  assert.equal(snapRightEdge(si, 1248 / w, { exclude: [1250 / w] }), null);
  assert.equal(snapRightEdge(si, 1248 / w, { side: 1, from: 1252 / w }), null);
  near(snapRightEdge(si, 1248 / w, { side: 1, from: 1245 / w }) ?? -1, 1250 / w, 1.5 / w, "right of where it was");
  // Staff lines on both sides of an inner bar line; none right of the final one, none left of the start.
  assert.ok(linesBesideAt(si, 701 / w, 1) && linesBesideAt(si, 701 / w, -1));
  assert.equal(linesBesideAt(si, 1248 / w, 1), false);
  assert.equal(linesBesideAt(si, 151 / w, -1), false);
});
