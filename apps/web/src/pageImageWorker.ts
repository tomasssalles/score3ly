// A Web Worker that turns PDF pages into images (docs/images.md §8.1) and encodes them as PNG (§8.6), so the page
// stays responsive while large scans are decoded. Its requests and answers: workerClient.ts.

import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import pdfWorkerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import {
  asStored,
  crop,
  decodePng,
  deskew,
  drawLayout,
  drawStaves,
  drawSystemStrip,
  encodePng,
  findSkew,
  fingerprintOf,
  openPdf,
  pageImage,
  shrinkToFit,
  type DrawOptions,
  type Fingerprint,
  type PdfDocument,
  type Rgb,
  type SizeLimit,
  type Skew,
  type StaffToDraw,
  type SystemToDraw,
} from "@score3ly/imaging";
import type { Box, LayoutSystem } from "@score3ly/core";
import { PDFJS_DATA } from "@score3ly/core/pdf";
import { serve } from "./workerClient.ts";
import { type LayoutPage, openLayoutPage, prepareSystem, type PreparedSystem, snapperOf, staffNear } from "./layout2Detect.ts";
import { applySystemAnswer, NOT_OPEN, type FoundStaff, type SystemState } from "./layout2.ts";
import type { SystemAction, SystemAnswer } from "@score3ly/prompts";
import { NoFilterFactory, OffscreenCanvasFactory } from "./pdfjsFactories.ts";

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

// An image made from another: straightened by `angle`, then cut to `crop` (a box, fractions of the straightened image),
// then shrunk to `limit`, then with a layout drawn on it (labelled as `drawOptions` say), and stored as gray if `gray`.
export type DeriveOptions = { angle?: number; crop?: Box; limit?: SizeLimit; draw?: LayoutSystem[]; drawOptions?: DrawOptions; gray?: boolean };

// `layout@2`'s drawings (docs/stages/layout.md), made from the straightened page: its staves as bands
// (phase 1), or a system's strip, cut from it by `strip`, with its layout (phase 2).
export type LayoutDrawingOptions =
  | { staves: StaffToDraw[]; from: number; to: number; limit: SizeLimit; color: Rgb }
  | { strip: Box; layout: SystemToDraw; limit: SizeLimit; color: Rgb };

// An image as the worker makes it: its PNG and its fingerprint (docs/images.md §8.3).
export type MadeImage = { png: Uint8Array<ArrayBuffer>; fingerprint: Fingerprint };

export type PageImageCalls = {
  open: { request: { sha256: string; pdf: ArrayBuffer }; response: { pageCount: number; pdfjsVersion: string } };
  // A PDF no longer needed: its memory freed.
  close: { request: { sha256: string }; response: null };
  page: { request: { sha256: string; page: number; dpi: number }; response: MadeImage };
  skew: { request: { png: ArrayBuffer; maxAngle: number }; response: Skew };
  // The fingerprint of an image, as decoded from its PNG.
  fingerprint: { request: ArrayBuffer; response: Fingerprint };
  derive: { request: { png: ArrayBuffer } & DeriveOptions; response: MadeImage };
  layoutDrawing: { request: { png: ArrayBuffer } & LayoutDrawingOptions; response: MadeImage };
  // `layout@2`'s work on a page's pixels (layout2Detect.ts), on the page opened last (`key`: its page image's recipe
  // key and its angle), which the worker keeps until it is closed or another is opened. A call for a page that isn't
  // open (the worker was replaced meanwhile) fails with NOT_OPEN, and the page asks again from the start.
  layoutOpen: { request: { key: string; png: ArrayBuffer; angle: number | null }; response: { staves: FoundStaff[]; music: { from: number; to: number } | null } };
  layoutStaffNear: { request: { key: string; seeds: number[]; exclude: number[] }; response: (FoundStaff | null)[] };
  layoutSystem: { request: { key: string; index: number; staves: FoundStaff[]; above: FoundStaff | null; below: FoundStaff | null }; response: PreparedSystem };
  layoutApply: {
    request: { key: string; index: number; staffSpace: number; state: SystemState; answer: SystemAnswer };
    response: { state: SystemState; actions: SystemAction[] };
  };
  layoutClose: { request: { key: string }; response: null };
};


// What openPdf needs in a worker: the folders pdf.js loads data from (PDFJS_DATA, packages/core), as absolute URLs
// fetched by pdf.js's own worker, and no DOM. Glyphs are drawn as paths rather than with the browser's fonts, as in
// Node: the same everywhere (docs/images.md §8.1).
const options = {
  ...Object.fromEntries(Object.entries(PDFJS_DATA).map(([option, url]) => [option, new URL(url, self.location.origin).href])),
  useWorkerFetch: true,
  disableFontFace: true,
  CanvasFactory: OffscreenCanvasFactory,
  FilterFactory: NoFilterFactory,
};

const docs = new Map<string, Promise<PdfDocument>>();

// The page `layout@2` works on, and its key.
let layoutPage: { key: string; page: LayoutPage } | null = null;

function openPage(key: string): LayoutPage {
  if (layoutPage?.key !== key) throw new Error(NOT_OPEN);
  return layoutPage.page;
}

serve<PageImageCalls>(
  {
    open: async ({ sha256, pdf }) => {
      if (!docs.has(sha256)) docs.set(sha256, openPdf(new Uint8Array(pdf), options));
      try {
        const doc = await docs.get(sha256)!;
        return { pageCount: doc.numPages, pdfjsVersion: pdfjs.version ?? "" };
      } catch (err) {
        docs.delete(sha256);
        throw err;
      }
    },
    close: async ({ sha256 }) => {
      const doc = docs.get(sha256);
      docs.delete(sha256);
      await (await doc?.catch(() => null))?.loadingTask.destroy();
      return null;
    },
    page: async ({ sha256, page, dpi }) => {
      const doc = await docs.get(sha256);
      if (!doc) throw new Error("The PDF isn't open.");
      const { image } = await pageImage(doc, page, { dpi, createCanvas: (width, height) => new OffscreenCanvas(width, height) });
      return { png: await encodePng(image), fingerprint: await fingerprintOf(image) };
    },
    skew: async ({ png, maxAngle }) => findSkew(await decodePng(new Uint8Array(png)), { maxAngle }),
    fingerprint: async (png) => fingerprintOf(await decodePng(new Uint8Array(png))),
    derive: async ({ png, angle, crop: box, limit, draw, drawOptions, gray }) => {
      let image = await decodePng(new Uint8Array(png));
      if (angle !== undefined) image = deskew(image, angle);
      if (box) image = crop(image, box);
      if (limit) image = shrinkToFit(image, limit);
      if (draw) image = drawLayout(image, draw, drawOptions);
      return { png: await encodePng(image, { gray }), fingerprint: await fingerprintOf(asStored(image, gray ?? false)) };
    },
    layoutDrawing: async ({ png, ...options }) => {
      const page = await decodePng(new Uint8Array(png));
      const { image } =
        "staves" in options
          ? drawStaves(page, options.staves, { limit: options.limit, color: options.color, from: options.from, to: options.to })
          : drawSystemStrip(crop(page, options.strip), options.layout, { limit: options.limit, color: options.color });
      return { png: await encodePng(image), fingerprint: await fingerprintOf(image) };
    },
    layoutOpen: async ({ key, png, angle }) => {
      layoutPage = null;
      const { page, staves } = openLayoutPage(await decodePng(new Uint8Array(png)), angle);
      layoutPage = { key, page };
      return { staves, music: page.music && { from: page.music.left, to: page.music.right } };
    },
    layoutStaffNear: async ({ key, seeds, exclude }) => staffNear(openPage(key), seeds, exclude),
    layoutSystem: async ({ key, index, staves, above, below }) => prepareSystem(openPage(key), index, staves, above, below),
    layoutApply: async ({ key, index, staffSpace, state, answer }) => {
      const si = openPage(key).systems.get(index);
      if (!si) throw new Error(NOT_OPEN);
      return applySystemAnswer(state, answer, snapperOf(si, staffSpace));
    },
    layoutClose: async ({ key }) => {
      if (layoutPage?.key === key) layoutPage = null;
      return null;
    },
  },
  // The PNGs are moved to the page, not copied.
  (response) => (response && typeof response === "object" && "png" in response ? [response.png.buffer] : []),
);
