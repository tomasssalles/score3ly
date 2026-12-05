// Seeded staff search: for each y (page fraction), findSkew on a strip around it within the music's width; the staff
// found nearest the seed. Prints JSON: [{seed, center, height, angle} | {seed, center: null}].
import { readFileSync } from "node:fs";
import { join } from "node:path";
const R = "/home/user/score3ly/packages/imaging/src/";
const { openPdf, pageImage } = await import(R + "pdfPages.ts");
const { findSkew } = await import(R + "skew.ts");
const { crop } = await import(R + "crop.ts");
const pdfjsRoot = "/home/user/score3ly/node_modules/pdfjs-dist";
const assets = { wasmUrl: join(pdfjsRoot, "wasm") + "/", standardFontDataUrl: join(pdfjsRoot, "standard_fonts") + "/" };
const [pdf, pageNo, seedsArg, leftArg, rightArg, halfArg] = process.argv.slice(2);
const doc = await openPdf(new Uint8Array(readFileSync(pdf)), assets);
const { image } = await pageImage(doc, Number(pageNo));
const seeds: number[] = JSON.parse(seedsArg);
const left = Number(leftArg), right = Number(rightArg), half = Number(halfArg ?? "0.04");
const out = [];
for (const seed of seeds) {
  const top = Math.max(0, seed - half), bottom = Math.min(1, seed + half);
  const strip = crop(image, { left, right, top, bottom });
  const skew = findSkew(strip, { staves: { maxSpacing: 0.015 / (bottom - top), line: Number(process.env.LINE ?? 0.3), staff: Number(process.env.STAFF ?? 0.4) } });
  let best = null;
  for (const s of skew.staves) {
    // centre at the strip's centre line = the page's x = (left+right)/2; as page fractions
    const center = top + ((s.top + s.bottom) / 2) * (bottom - top);
    const height = (s.bottom - s.top) * (bottom - top);
    if (!best || Math.abs(center - seed) < Math.abs(best.center - seed)) best = { seed, center, height, angle: skew.angle, x: (left + right) / 2 };
  }
  out.push(best ?? { seed, center: null });
}
console.log(JSON.stringify(out));
