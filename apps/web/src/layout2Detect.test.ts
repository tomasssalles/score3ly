import { test } from "node:test";
import assert from "node:assert/strict";
import { createImage, crop, deskew, pixelRect, rotate, type Rgb, type RgbaImage } from "@score3ly/imaging";
import { openLayoutPage, prepareSystem, snapperOf, staffNear } from "./layout2Detect.ts";

const paper: Rgb = [250, 247, 238];
const ink: Rgb = [20, 20, 20];

function fillRect(image: RgbaImage, x0: number, y0: number, w: number, h: number, color: Rgb) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const i = (y * image.width + x) * 4;
      image.data[i] = color[0];
      image.data[i + 1] = color[1];
      image.data[i + 2] = color[2];
    }
  }
}

function near(actual: number, expected: number, tolerance: number, what: string) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${what}: ${actual}, expected ${expected} ± ${tolerance}`);
}

// Three piano systems: two staves each, a start stroke with a brace, bar lines at 420, 700 and 980, a final bar line
// ending at 1250; `missing`: a system index whose lower staff isn't printed with lines (code can't find it there).
const W = 1400;
const H = 1800;
const SP = 14;
const staffTops = (system: number) => [200 + system * 500, 200 + system * 500 + 4 * SP + 90];
const center = (top: number) => (top + 2 * SP + 1) / H;

function pianoPage(): RgbaImage {
  const page = createImage(W, H, paper);
  for (let system = 0; system < 3; system++) {
    const tops = staffTops(system);
    for (const top of tops) {
      for (let line = 0; line < 5; line++) fillRect(page, 150, top + line * SP, 1100, 2, ink);
      for (let x = 270; x < 1210; x += 60) fillRect(page, x, top + SP, 18, SP, ink);
    }
    const y0 = tops[0];
    const y1 = tops[1] + 4 * SP + 2;
    fillRect(page, 150, y0, 3, y1 - y0, ink);
    fillRect(page, 120, y0, 12, y1 - y0, ink);
    for (const x of [420, 700, 980]) fillRect(page, x, y0, 2, y1 - y0, ink);
    fillRect(page, 1246, y0, 4, y1 - y0, ink);
  }
  return page;
}

test("a page opened for layout@2: its staves found on the page as rasterized, moved onto the straightened page", () => {
  const scanned = rotate(pianoPage(), 0.6, paper);
  const { page, staves } = openLayoutPage(scanned, 0.6);
  assert.deepEqual(page.straight, deskew(scanned, 0.6), "the same pixels as the straightened page's recipe");
  assert.equal(staves.length, 6);
  const expected = [0, 1, 2].flatMap((s) => staffTops(s).map(center));
  staves.forEach((s, i) => {
    near(s.center, expected[i], 0.002, `staff ${i + 1}'s centre`);
    near(s.angle, 0, 0.05, `staff ${i + 1}'s angle`);
  });
});

test("the seeded search: the model's position moved onto the page as rasterized, the staff found moved back", () => {
  const scanned = rotate(pianoPage(), 0.6, paper);
  const { page } = openLayoutPage(scanned, 0.6);
  const target = center(staffTops(2)[1]);
  const [found, none] = staffNear(page, [target + 0.008, 0.97]);
  assert.ok(found);
  near(found.center, target, 0.002, "found");
  near(found.angle, 0, 0.05, "its angle on the straightened page");
  assert.equal(none, null);
  // A staff excluded by its position on the straightened page is skipped (moved onto the page as rasterized too).
  assert.deepEqual(staffNear(page, [target + 0.008], [target + 0.003]), [null]);
});

test("a system's strip: its recipe's box crops exactly the strip, code proposes its layout, and snapping runs on it", () => {
  const scanned = rotate(pianoPage(), 0.6, paper);
  const { page, staves } = openLayoutPage(scanned, 0.6);
  const prepared = prepareSystem(page, 2, staves.slice(2, 4), staves[1], staves[4]);
  const rect = pixelRect(prepared.stripBox, W, H);
  assert.deepEqual([rect.y, rect.height], [prepared.strip.y, prepared.strip.height]);
  assert.equal(crop(page.straight, prepared.stripBox).height, prepared.strip.height);
  const { proposal } = prepared;
  assert.equal(proposal.end, "stroke");
  assert.equal(proposal.barLines.length, 3);
  proposal.barLines.forEach((x, i) => near(x, ([420, 700, 980][i] + 1) / W, 2.5 / W, `bar line ${i + 1}`));
  near(proposal.box.right, 1250 / W, 2.5 / W, "the right edge, past the final bar line");
  near(prepared.staffSpace, SP / W, 1 / W, "a staff space");

  const snap = snapperOf(page.systems.get(2)!, prepared.staffSpace);
  near(snap.barLine(712 / W) ?? -1, 701 / W, 2.5 / W, "a bar line snapped");
  assert.equal(snap.barLine(701 / W, { exclude: [701 / W] }), null, "a rejected stroke isn't taken again");
  near(snap.rightEdge(1240 / W) ?? -1, 1250 / W, 2.5 / W, "the right edge snapped");
  // An old edge: the inner bar line at 980 has staff lines on both sides; the final bar line none to its right, and the
  // start stroke none to its left.
  near(snap.oldEdge(982 / W, 1) ?? -1, 981 / W, 2.5 / W, "an inner bar line");
  assert.equal(snap.oldEdge(1250 / W, 1), null, "the final bar line");
  assert.equal(snap.oldEdge(150 / W, -1), null, "the start");
});
