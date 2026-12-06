import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createImage, type RgbaImage } from "./image.ts";
import { drawStaves, drawSystemStrip, LAYOUT_BAND_COLOR } from "./layoutDrawing.ts";
import type { SizeLimit } from "./scale.ts";
import { musicPage } from "./testPages.ts";

const hash = (image: RgbaImage) => createHash("sha256").update(image.data).digest("hex").slice(0, 16);
const at = (image: RgbaImage, x: number, y: number) => [...image.data.subarray((y * image.width + x) * 4, (y * image.width + x) * 4 + 3)];
const WHITE = [255, 255, 255];
const BAND = [...LAYOUT_BAND_COLOR];
const BIG: SizeLimit = { maxLongEdge: 10_000, maxPixels: 1e9 };

test("phase 1: each staff is a band by multiply from its top line to its bottom line, with stubs on both rulers", () => {
  const page = createImage(1000, 1200);
  page.data.fill(0, (600 * 1000 + 500) * 4, (600 * 1000 + 500) * 4 + 3); // a black pixel inside the band
  const staves = [{ center: 0.5, height: 0.04, angle: 0, confirmed: true }];
  const { image, area } = drawStaves(page, staves, { limit: BIG });
  assert.deepEqual([area.width, area.height, area.y], [1000, 1200, 0]);
  const X = (x: number) => area.x + x;
  // The band covers rows 576 to 623 (0.48 to 0.52 of 1200).
  assert.deepEqual(at(image, X(300), 576), BAND);
  assert.deepEqual(at(image, X(300), 623), BAND);
  assert.deepEqual(at(image, X(300), 575), WHITE);
  assert.deepEqual(at(image, X(300), 624), WHITE);
  assert.deepEqual(at(image, X(500), 600), [0, 0, 0], "ink stays black");
  // Stubs across the rulers: the far left (the number's column) and the far right.
  assert.deepEqual(at(image, 0, 580), BAND);
  assert.deepEqual(at(image, image.width - 1, 580), BAND);
  // A ruler's tick at 0.25 on the left (rows 300 and around), just left of the page.
  assert.deepEqual(at(image, area.x - 1, 300), [0, 0, 0]);
  assert.deepEqual(at(image, area.x - 1, 500), WHITE, "no tick at 0.4166");
  // The angle is followed: descending to the right.
  const tilted = drawStaves(page, [{ center: 0.5, height: 0.04, angle: 1, confirmed: true }], { limit: BIG }).image;
  // At column 990, the band's top lies 490.5 × tan 1° ≈ 8.6 rows lower than at the middle; at column 10, as much higher.
  assert.deepEqual(at(tilted, X(990), 586), BAND);
  assert.deepEqual(at(tilted, X(990), 583), WHITE);
  assert.deepEqual(at(tilted, X(10), 568), BAND);
  assert.deepEqual(at(tilted, X(10), 566), WHITE);
});

test("phase 1: the bands run within the given width; an unconfirmed staff's label is wider ('7?')", () => {
  const page = createImage(1000, 1200);
  const staff = { center: 0.5, height: 0.04, angle: 0, confirmed: true };
  const { image, area } = drawStaves(page, [staff], { limit: BIG, from: 0.2, to: 0.8 });
  assert.deepEqual(at(image, area.x + 150, 600), WHITE);
  assert.deepEqual(at(image, area.x + 250, 600), BAND);
  const plain = drawStaves(page, [staff], { limit: BIG }).image;
  const unconfirmed = drawStaves(page, [{ ...staff, confirmed: false }], { limit: BIG }).image;
  assert.notEqual(hash(plain), hash(unconfirmed));
  assert.equal(plain.width, unconfirmed.width);
});

test("the drawings fit the provider's limit, rulers included", () => {
  const limit: SizeLimit = { maxLongEdge: 1000, maxPixels: 600_000 };
  const page = createImage(1700, 2200);
  const one = drawStaves(page, [{ center: 0.5, height: 0.02, angle: 0, confirmed: true }], { limit }).image;
  assert.ok(Math.max(one.width, one.height) <= 1000 && one.width * one.height <= 600_000, `${one.width}×${one.height}`);
  assert.ok(one.width * one.height > 0.95 * 600_000 || Math.max(one.width, one.height) > 950, "and nearly fill it");
  const strip = createImage(2600, 700);
  const two = drawSystemStrip(strip, { box: { left: 0.1, right: 0.9, top: 0.2, bottom: 0.8 }, barLines: [0.5] }, { limit }).image;
  assert.ok(Math.max(two.width, two.height) <= 1000 && two.width * two.height <= 600_000, `${two.width}×${two.height}`);
});

test("phase 2: the frame lies outside the box, bar lines are centred, numbers and stubs are on the rulers", () => {
  const strip = createImage(2000, 500);
  const layout = { box: { left: 0.1, right: 0.9, top: 0.2, bottom: 0.8 }, barLines: [0.5] };
  const { image, area, band } = drawSystemStrip(strip, layout, { limit: BIG });
  assert.deepEqual([area.width, area.height], [2000, 500]);
  assert.equal(band, Math.round(0.0025 * Math.max(image.width, image.height)));
  const X = (x: number) => area.x + x;
  const Y = (y: number) => area.y + y;
  // The box: columns 200 to 1799, rows 100 to 399. The frame just outside, nothing on the box's own pixels.
  assert.deepEqual(at(image, X(200), Y(250)), WHITE);
  assert.deepEqual(at(image, X(199), Y(250)), BAND);
  assert.deepEqual(at(image, X(200 - band - 1), Y(250)), WHITE);
  assert.deepEqual(at(image, X(1799), Y(250)), WHITE);
  assert.deepEqual(at(image, X(1800), Y(250)), BAND);
  assert.deepEqual(at(image, X(600), Y(100)), WHITE);
  assert.deepEqual(at(image, X(600), Y(99)), BAND);
  assert.deepEqual(at(image, X(600), Y(400)), BAND);
  assert.deepEqual(at(image, X(600), Y(399)), WHITE);
  // The bar line, centred on column 1000, inside the box only.
  assert.deepEqual(at(image, X(1000), Y(250)), BAND);
  assert.deepEqual(at(image, X(1000 - Math.ceil(band / 2) - 1), Y(250)), WHITE);
  assert.deepEqual(at(image, X(1000), Y(50)), WHITE, "not continued across the strip");
  // Stubs on the top and bottom rulers, and of the top and bottom edges on the side rulers.
  assert.deepEqual(at(image, X(1001), area.y - 1), BAND, "beside the ruler's tick at 0.5");
  assert.deepEqual(at(image, X(1000), image.height - 1), BAND);
  assert.deepEqual(at(image, 0, Y(98)), BAND);
  assert.deepEqual(at(image, image.width - 1, Y(401)), BAND);
  // The bar line's number: black pixels in the top ruler's number rows around column 1000, none in the strip.
  let black = 0;
  for (let y = 0; y < area.y; y++) for (let x = X(980); x < X(1020); x++) if (at(image, x, y).join() === "0,0,0") black++;
  assert.ok(black > 10);
});

test("phase 2: numbers of close bar lines go on two rows", () => {
  const strip = createImage(2000, 500);
  const near = drawSystemStrip(strip, { box: { left: 0.1, right: 0.9, top: 0.2, bottom: 0.8 }, barLines: [0.5, 0.503] }, { limit: BIG });
  const rowInk = (row: number) => {
    let n = 0;
    const h = near.area.y;
    for (let y = row === 0 ? 0 : Math.floor(h / 4); y < (row === 0 ? Math.floor(h / 5) : Math.floor(h / 2)); y++) {
      for (let x = near.area.x + 950; x < near.area.x + 1060; x++) if (at(near.image, x, y).join() === "0,0,0") n++;
    }
    return n;
  };
  assert.ok(rowInk(0) > 0 && rowInk(1) > 0);
});

test("the drawings are deterministic (snapshots: raise LAYOUT_DRAWING_VERSION when they change)", () => {
  const page = musicPage(1200, 1600, { noise: 6, seed: 3 });
  const staves = drawStaves(
    page,
    [
      { center: 0.15, height: 0.03, angle: 0.3, confirmed: true },
      { center: 0.35, height: 0.03, angle: -0.2, confirmed: false },
    ],
    // A colour given, as the stage always does (part of the recipe): the snapshot pins the drawing, not the default.
    { limit: { maxLongEdge: 1400, maxPixels: 1_500_000 }, color: [255, 130, 255], from: 0.05, to: 0.95 },
  );
  const strip = drawSystemStrip(
    page,
    { box: { left: 0.08, right: 0.92, top: 0.09, bottom: 0.2 }, barLines: [0.3, 0.52, 0.71] },
    { limit: { maxLongEdge: 1400, maxPixels: 1_500_000 }, color: [130, 255, 255] },
  );
  assert.deepEqual(
    { staves: [staves.image.width, staves.image.height, hash(staves.image)], strip: [strip.image.width, strip.image.height, hash(strip.image)] },
    { staves: [1150, 1303, "7b9a0a259c8c475f"], strip: [1059, 1399, "d2f77244fa57853d"] },
  );
});
