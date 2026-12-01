import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Canvas, createCanvas } from "@napi-rs/canvas";
import { openPdf, pageImage } from "@score3ly/imaging";
import { NoFilterFactory, OffscreenCanvasFactory } from "./pdfjsFactories.ts";

const pdfjsRoot = dirname(fileURLToPath(import.meta.resolve("pdfjs-dist/package.json")));
const assets = { wasmUrl: join(pdfjsRoot, "wasm") + "/", standardFontDataUrl: join(pdfjsRoot, "standard_fonts") + "/" };
const VECTOR_PDF = join(import.meta.dirname, "../../../testset/debussy_clair_de_lune_mutopia.orig.pdf");

// Found 2026-12-01: pdf.js 6.5 takes a page's context from its canvas factory (`getNoAlphaContext`), which the worker's
// factory didn't have, so every vector page failed to be drawn in the browser. Node has no OffscreenCanvas: Node's
// canvas stands in for it, and the page must come out as with pdf.js's own factory.
test("a vector page is drawn with the worker's factories, as with pdf.js's own", async () => {
  const globals = globalThis as { OffscreenCanvas?: unknown };
  const before = globals.OffscreenCanvas;
  globals.OffscreenCanvas = Canvas;
  try {
    const data = () => new Uint8Array(readFileSync(VECTOR_PDF));
    const ours = await openPdf(data(), { ...assets, CanvasFactory: OffscreenCanvasFactory, FilterFactory: NoFilterFactory });
    const theirs = await openPdf(data(), assets);
    const draw = (w: number, h: number) => createCanvas(w, h);
    const [a, b] = await Promise.all([pageImage(ours, 1, { createCanvas: draw }), pageImage(theirs, 1, { createCanvas: draw })]);
    assert.equal(a.source, "rendered");
    const hash = (bytes: Uint8ClampedArray) => createHash("sha256").update(bytes).digest("hex");
    assert.equal(hash(a.image.data), hash(b.image.data));
  } finally {
    globals.OffscreenCanvas = before;
  }
});
