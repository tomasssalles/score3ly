// The drawings `layout@2` shows the model (docs/stages/layout.md), and the user in its artifacts
// "Staves" and "Systems": the same images, made from the same inputs.
// - Phase 1 (drawStaves): the page as `layout` sends it (straightened, shrunk to the provider's limit) with a ruler on
//   each side, and each staff as a numbered band from its top line to its bottom line, at its angle.
// - Phase 2 (drawSystemStrip): a system's strip with rulers on all four sides, its box as a frame of four bands lying
//   just outside the box, and each bar line as a band centred on its position; every line has a short stub on the
//   rulers, and the bar lines' numbers are on the top ruler, never in the strip.
// Bands are laid over by multiply (page × colour): the paper takes the colour, the ink stays black and keeps its
// contrast, so a printed line inside a band can still be seen. No stripes or scales (they confused the model).
// Our own pixels (docs/images.md §8.2): no canvas, no fonts; the result is the same on every device.

import type { Box } from "@score3ly/core";
import type { PixelRect } from "./crop.ts";
import { createImage, type Rgb, type RgbaImage, tanDeg } from "./image.ts";
import { resizeArea, type SizeLimit } from "./scale.ts";

// The version of these drawings: part of the recipe of every image `layout@2` sends (and of its artifacts' views).
// Raise it whenever a drawing's pixels change.
export const LAYOUT_DRAWING_VERSION = 1;

// The bands' colour unless the stage's config says otherwise: the light magenta of the stage's presets (the web app's
// layoutConfig.ts, `BAND_COLORS`), rare on printed pages, light enough that the ink under it stays readable.
export const LAYOUT_BAND_COLOR: Rgb = [255, 185, 255];

// Phase 2's bands: their thickness as a share of the long edge of the image sent (about 6 px on 2500 px).
export const SYSTEM_BAND_SHARE = 0.0025;

// What a drawing gives: the image, and where the page (or strip) lies in it, in pixels, shrunk to fit with the rulers.
export type LayoutDrawing = { image: RgbaImage; area: PixelRect; band: number };

// ---------------------------------------------------------------------------------------------------------------------
// Phase 1: the staves.

// A staff as drawn: its middle line's row where it crosses the page's vertical middle, the distance from its top line
// to its bottom line (fractions of the page's height), its angle in degrees (positive when it descends to the right),
// on the page as sent (straightened). An unconfirmed staff (the model's position, which code didn't find) is labelled
// with "?" after its number.
export type StaffToDraw = { center: number; height: number; angle: number; confirmed: boolean };

export type StavesDrawingOptions = {
  limit: SizeLimit; // the provider's: the whole image, rulers included, fits it
  color?: Rgb;
  from?: number; // the bands run from here to `to` (fractions of the page's width: the music's width); the whole
  to?: number; //   width when not given
};

// The staves are numbered 1, 2, … in the order given (top to bottom).
export function drawStaves(page: RgbaImage, staves: StaffToDraw[], options: StavesDrawingOptions): LayoutDrawing {
  const color = options.color ?? LAYOUT_BAND_COLOR;
  const margins = (long: number) => {
    const u = unit(long);
    const U = u + 1;
    const numbers = textWidth("99?", U) + 3 * u;
    const labels = textWidth("0.05", u) + 2 * u;
    const ticks = 7 * u;
    return { u, U, left: numbers + labels + ticks, right: ticks + labels, top: 0, bottom: 0, numbers, labels, ticks };
  };
  const { size, m } = fitWithMargins(page.width, page.height, options.limit, margins);
  const shrunk = size.width === page.width && size.height === page.height ? page : resizeArea(page, size.width, size.height);
  const area: PixelRect = { x: m.left, y: 0, width: shrunk.width, height: shrunk.height };
  const out = createImage(area.width + m.left + m.right, area.height, [255, 255, 255]);
  paste(out, shrunk, area.x, area.y);
  const { u, U } = m;
  const W = area.width;
  const H = area.height;

  // The bands, through one mask, so that nothing is multiplied twice.
  const mask = new Uint8Array(out.width * out.height);
  const x0 = Math.max(0, Math.round((options.from ?? 0) * W));
  const x1 = Math.min(W, Math.round((options.to ?? 1) * W));
  const rows = (s: StaffToDraw, x: number) => {
    const dy = (x + 0.5 - W / 2) * tanDeg(s.angle);
    return [(s.center - s.height / 2) * H + dy, (s.center + s.height / 2) * H + dy];
  };
  const column = (x: number, top: number, bottom: number) => {
    for (let y = Math.max(0, Math.ceil(top - 0.5)); y <= Math.min(H - 1, Math.floor(bottom - 0.5)); y++) mask[(area.y + y) * out.width + x] = 1;
  };
  for (const s of staves) {
    for (let x = x0; x < x1; x++) {
      const [top, bottom] = rows(s, x);
      column(area.x + x, top, bottom);
    }
    // Stubs across both rulers, at the band's rows at the page's edges.
    const [lt, lb] = rows(s, -0.5);
    for (let x = 0; x < area.x; x++) column(x, lt, lb);
    const [rt, rb] = rows(s, W - 0.5);
    for (let x = area.x + W; x < out.width; x++) column(x, rt, rb);
  }
  multiply(out, mask, color);

  // The rulers: ticks every 0.01, longer every 0.05, labelled there.
  for (let i = 0; i <= 100; i++) {
    const y = clampSpan(area.y + Math.round((i / 100) * H) - (u >> 1), u, area.y, area.y + H);
    const length = i % 5 === 0 ? 7 * u : 3 * u;
    fill(out, area.x - length, y, length, u, BLACK);
    fill(out, area.x + W, y, length, u, BLACK);
    if (i % 5 === 0) {
      const text = label(i / 100);
      const ty = clampSpan(area.y + Math.round((i / 100) * H) - Math.round(textHeight(u) / 2), textHeight(u), 0, out.height);
      drawText(out, text, area.x - m.ticks - u - textWidth(text, u), ty, u);
      drawText(out, text, area.x + W + m.ticks + u, ty, u);
    }
  }
  // Each staff's number at its left end, in the margin left of the ruler.
  staves.forEach((s, i) => {
    const text = `${i + 1}${s.confirmed ? "" : "?"}`;
    const [top, bottom] = rows(s, -0.5);
    const ty = clampSpan(area.y + Math.round((top + bottom) / 2 - textHeight(U) / 2), textHeight(U), 0, out.height);
    drawText(out, text, m.numbers - u - textWidth(text, U), ty, U);
  });
  return { image: out, area, band: 0 };
}

// ---------------------------------------------------------------------------------------------------------------------
// Phase 2: a system's strip.

// The layout drawn on a strip, in fractions of the strip: the box, and the bar lines inside it.
export type SystemToDraw = { box: Box; barLines: number[] };

export type SystemDrawingOptions = {
  limit: SizeLimit;
  color?: Rgb;
  band?: number; // the bands' thickness as a share of the image's long edge
};

// The bar lines are numbered 1, 2, … in the order given (left to right).
export function drawSystemStrip(strip: RgbaImage, layout: SystemToDraw, options: SystemDrawingOptions): LayoutDrawing {
  const color = options.color ?? LAYOUT_BAND_COLOR;
  const margins = (long: number) => {
    const u = unit(long);
    const U = u + 1;
    const ticks = 7 * u;
    const side = textWidth("0.9", u) + 2 * u + ticks;
    const numberRow = textHeight(U) + u;
    const labelRow = textHeight(u) + 2 * u;
    return { u, U, ticks, numberRow, labelRow, left: side, right: side, top: 2 * numberRow + labelRow + ticks, bottom: ticks + labelRow };
  };
  const { size, m } = fitWithMargins(strip.width, strip.height, options.limit, margins);
  const shrunk = size.width === strip.width && size.height === strip.height ? strip : resizeArea(strip, size.width, size.height);
  const area: PixelRect = { x: m.left, y: m.top, width: shrunk.width, height: shrunk.height };
  const out = createImage(area.width + m.left + m.right, area.height + m.top + m.bottom, [255, 255, 255]);
  paste(out, shrunk, area.x, area.y);
  const { u, U } = m;
  const W = area.width;
  const H = area.height;
  const t = Math.max(1, Math.round((options.band ?? SYSTEM_BAND_SHARE) * Math.max(out.width, out.height)));
  const X = (f: number) => area.x + Math.round(f * W);
  const Y = (f: number) => area.y + Math.round(f * H);

  const mask = new Uint8Array(out.width * out.height);
  const rect = (x: number, y: number, w: number, h: number) => {
    for (let r = Math.max(0, y); r < Math.min(out.height, y + h); r++) {
      for (let c = Math.max(0, x); c < Math.min(out.width, x + w); c++) mask[r * out.width + c] = 1;
    }
  };
  const { left, right, top, bottom } = layout.box;
  const [l, r, tp, bo] = [X(left), X(right), Y(top), Y(bottom)];
  // The frame, outside the box: its inner edges on the box's edges.
  rect(l - t, tp - t, r - l + 2 * t, t);
  rect(l - t, bo, r - l + 2 * t, t);
  rect(l - t, tp, t, bo - tp);
  rect(r, tp, t, bo - tp);
  // The bar lines, centred on their positions.
  const barStart = (f: number) => area.x + Math.round(f * W - t / 2);
  for (const x of layout.barLines) rect(barStart(x), tp, t, bo - tp);

  // The bar lines' numbers on the top ruler, centred over their stubs: in the row next to the ruler's labels, or the
  // row above it where a number would touch its left neighbour's.
  const numbersBottom = 2 * m.numberRow;
  const lastRight = [-Infinity, -Infinity]; // per row: the right end of its last number
  const numbers = layout.barLines.map((x, i) => {
    const text = String(i + 1);
    const w = textWidth(text, U);
    const tx = Math.min(Math.max(0, barStart(x) + Math.round(t / 2) - Math.round(w / 2)), out.width - w);
    const row = tx >= lastRight[1] + 2 * u ? 1 : 0;
    lastRight[row] = tx + w;
    return { text, tx, row };
  });
  // Stubs: vertical lines on the top ruler (from the numbers down to the strip) and the bottom one, horizontal ones on
  // the side rulers.
  const stubX = (x: number, w: number, from: number) => {
    rect(x, from, w, area.y - from);
    rect(x, area.y + H, w, out.height - area.y - H);
  };
  stubX(l - t, t, numbersBottom);
  stubX(r, t, numbersBottom);
  layout.barLines.forEach((x, i) => stubX(barStart(x), t, numbers[i].row === 1 ? numbersBottom : m.numberRow));
  const stubY = (y: number) => {
    rect(0, y, area.x, t);
    rect(area.x + W, y, out.width - area.x - W, t);
  };
  stubY(tp - t);
  stubY(bo);
  multiply(out, mask, color);

  // The rulers: across, ticks every 0.01, longer every 0.05 and longest every 0.1, labelled there; down, ticks every
  // 0.05, labelled every 0.1.
  for (let i = 0; i <= 100; i++) {
    const x = clampSpan(area.x + Math.round((i / 100) * W) - (u >> 1), u, area.x, area.x + W);
    const length = i % 10 === 0 ? 7 * u : i % 5 === 0 ? 5 * u : 3 * u;
    fill(out, x, area.y - length, u, length, BLACK);
    fill(out, x, area.y + H, u, length, BLACK);
    if (i % 10 === 0) {
      const text = label(i / 100);
      const w = textWidth(text, u);
      const tx = clampSpan(area.x + Math.round((i / 100) * W) - Math.round(w / 2), w, 0, out.width);
      drawText(out, text, tx, numbersBottom + u, u);
      drawText(out, text, tx, area.y + H + m.ticks + u, u);
    }
  }
  for (let i = 0; i <= 20; i++) {
    const y = clampSpan(area.y + Math.round((i / 20) * H) - (u >> 1), u, area.y, area.y + H);
    const length = i % 2 === 0 ? 7 * u : 4 * u;
    fill(out, area.x - length, y, length, u, BLACK);
    fill(out, area.x + W, y, length, u, BLACK);
    if (i % 2 === 0) {
      const text = label(i / 20);
      const ty = clampSpan(area.y + Math.round((i / 20) * H) - Math.round(textHeight(u) / 2), textHeight(u), 0, out.height);
      drawText(out, text, area.x - m.ticks - u - textWidth(text, u), ty, u);
      drawText(out, text, area.x + W + m.ticks + u, ty, u);
    }
  }
  for (const { text, tx, row } of numbers) drawText(out, text, tx, row * m.numberRow, U);
  return { image: out, area, band: t };
}

// ---------------------------------------------------------------------------------------------------------------------
// Shared.

const BLACK: Rgb = [0, 0, 0];

// The size of a font pixel, from the long edge of the image: 2 px up to about 1800 px, 3 px on larger ones.
const unit = (long: number) => Math.max(2, Math.round(long / 1200));

// The page's size shrunk so that it fits the limit with its margins (which grow with it).
function fitWithMargins<M extends { left: number; right: number; top: number; bottom: number }>(
  width: number,
  height: number,
  limit: SizeLimit,
  margins: (long: number) => M,
): { size: { width: number; height: number }; m: M } {
  let size = { width, height };
  for (;;) {
    const m = margins(Math.max(size.width, size.height));
    const w = size.width + m.left + m.right;
    const h = size.height + m.top + m.bottom;
    const factor = Math.max(w / limit.maxLongEdge, h / limit.maxLongEdge, Math.sqrt((w * h) / limit.maxPixels));
    if (factor <= 1) return { size, m };
    // Shrinking the page by the factor shrinks the whole by at least as much (the margins don't grow): fits, or nearly.
    const scale = Math.min(size.width / width, size.height / height) / factor;
    const next = { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) };
    size = next.width === size.width && next.height === size.height ? { width: next.width - 1, height: Math.max(1, next.height - 1) } : next;
  }
}

function paste(into: RgbaImage, image: RgbaImage, x0: number, y0: number) {
  for (let y = 0; y < image.height; y++) {
    into.data.set(image.data.subarray(y * image.width * 4, (y + 1) * image.width * 4), ((y0 + y) * into.width + x0) * 4);
  }
}

// page × colour wherever the mask is set, in integer arithmetic.
function multiply(image: RgbaImage, mask: Uint8Array, color: Rgb) {
  const { data } = image;
  for (let p = 0, i = 0; p < mask.length; p++, i += 4) {
    if (!mask[p]) continue;
    data[i] = Math.floor((data[i] * color[0] + 127) / 255);
    data[i + 1] = Math.floor((data[i + 1] * color[1] + 127) / 255);
    data[i + 2] = Math.floor((data[i + 2] * color[2] + 127) / 255);
  }
}

function fill(image: RgbaImage, x0: number, y0: number, w: number, h: number, color: Rgb) {
  for (let y = Math.max(0, y0); y < Math.min(image.height, y0 + h); y++) {
    for (let x = Math.max(0, x0); x < Math.min(image.width, x0 + w); x++) {
      const i = (y * image.width + x) * 4;
      image.data[i] = color[0];
      image.data[i + 1] = color[1];
      image.data[i + 2] = color[2];
      image.data[i + 3] = 255;
    }
  }
}

// A span of `size` starting at `start`, moved to lie within [from, to).
const clampSpan = (start: number, size: number, from: number, to: number) => Math.max(from, Math.min(start, to - size));

// A ruler's label: "0", "0.05", "0.1", …, "1".
const label = (f: number) => String(Math.round(f * 100) / 100);

// A font of our own, 7 pixels high, each glyph a row of bits per line (5 wide, "." 2 wide).
const GLYPHS: Record<string, string[]> = {
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  ".": ["00", "00", "00", "00", "00", "11", "11"],
  "?": ["01110", "10001", "00001", "00010", "00100", "00000", "00100"],
};

const textHeight = (scale: number) => 7 * scale;

function textWidth(text: string, scale: number): number {
  return [...text].reduce((w, ch) => w + (GLYPHS[ch]?.[0].length ?? 5) * scale, 0) + Math.max(0, text.length - 1) * scale;
}

// Black text with its top left corner at (x0, y0), each font pixel `scale` pixels square.
function drawText(image: RgbaImage, text: string, x0: number, y0: number, scale: number) {
  let x = x0;
  for (const ch of text) {
    const glyph = GLYPHS[ch];
    if (!glyph) throw new Error(`No glyph for "${ch}"`);
    glyph.forEach((bits, r) => {
      for (let c = 0; c < bits.length; c++) if (bits[c] === "1") fill(image, x + c * scale, y0 + r * scale, scale, scale, BLACK);
    });
    x += (glyph[0].length + 1) * scale;
  }
}
