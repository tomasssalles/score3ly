// Draws what code detects for `layout@2` (src/layoutDetection.ts; docs/tasks.md, "Layout in two phases"), for the
// project owner to judge by eye: the staves of each page, and each system's straightened strip with code's proposal.
// Not used by the app; the drawings the model will see are built later, in the package.
//
//   npm run layout-detection -w packages/imaging -- <output folder> <file.pdf>[:<pages>] ... [options]
//
// <pages>: "3,5-6", or "last"; all pages when left out. Each page is straightened first as `skew_analysis`'s lines
// decide (findSkew with the app's settings, then deskewAngle), as `layout` gets it.
//
// Options:
//   --variant <name>:<key>=<value>,...   a set of parameters, drawn side by side with the others (repeatable;
//                                        without it, one variant "default"). Keys and their defaults:
//                                          strip=0.2 step=0.05 line=0.3 staff=0.4   the page's staves (findPageStaves)
//                                          margin=0.01                              the strip's margin (cutSystem)
//                                          darker=35 spanning=0.9 gap=0.7 follow=0.5 protrude=0.15 reach=2.5
//                                                   the proposal (proposeSystem;
//                                                   strokes looked for within the music width, when found)
//                                          join=0.9                                 the grouping into systems (below)
//                                          raw=1    1: detect on the page as extracted, the staves moved onto the
//                                                   straightened page (straightenStaff) and each strip cut from the
//                                                   unrotated page, turned once by the page's and the system's angle;
//                                                   0: detect on the straightened page, as `layout` gets it
//   --seed <file name>:<page>:<y>,<y>    seeded searches (findStaffNear, its defaults) at these rows of that page
//                                        (fractions of its height), drawn in cyan, labelled +1, +2, … (repeatable)
//
// Systems: until the model groups the staves, code groups them by a simple rule: two neighbouring staves are in one
// system when a vertical stroke joins them, i.e. some column is ink on `join` of the rows from the upper staff's top
// line to the lower staff's bottom line (give or take a column): the line joining a system's staves at its start, or
// bar lines drawn through both. Piano systems join; single staves (the cello) don't. The stroke must be narrow (not a
// scanner's dark border), have staff lines beside it on one side, and lie within the music's width when it is known
// (not a decorative border's line).
//
// Writes, per variant, <output>/<variant>/<pdf>-p<n>.staves.png (the page, each staff a numbered magenta band from
// its top line to its bottom line by multiply; the systems as brackets on the right) and <pdf>-p<n>-s<k>.png (system
// k's strip, the proposed box as a frame just outside it, the bar-line candidates as bands numbered on a ruler above
// the strip; stubs of the box's edges on the ruler too), a detection.json, and <output>/index.html to look at it all.

import { mkdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { type Canvas, createCanvas } from "@napi-rs/canvas";
import {
  cutSystem,
  deskew,
  deskewAngle,
  findPageStaves,
  findSkew,
  findStaffNear,
  inkMap,
  isInk,
  type InkMap,
  type PageStaff,
  pageImage,
  proposeSystem,
  type RgbaImage,
  shrinkToFit,
  straightenStaff,
  type SystemProposal,
  type SystemStrip,
  tanDeg,
  unstraightenPoint,
} from "../src/index.ts";
import { nodeCanvas, openPdfFile, userPath } from "./common.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { variant: { type: "string", multiple: true }, seed: { type: "string", multiple: true } },
});
const [outArg, ...pdfArgs] = positionals;
if (!outArg || pdfArgs.length === 0) {
  console.error("Usage: layout-detection.ts <output folder> <file.pdf>[:<pages>] ... [--variant <name>:<key>=<value>,...] [--seed <file name>:<page>:<y>,...]");
  process.exit(1);
}

const DEFAULTS = { strip: 0.2, step: 0.05, line: 0.3, staff: 0.4, margin: 0.01, darker: 35, spanning: 0.9, gap: 0.7, follow: 0.5, protrude: 0.15, reach: 2.5, join: 0.9, raw: 1 };
type Params = typeof DEFAULTS;
type Variant = { name: string; params: Params };

const variants: Variant[] = (values.variant ?? ["default:"]).map((spec) => {
  const colon = spec.indexOf(":");
  const name = colon < 0 ? spec : spec.slice(0, colon);
  const params = { ...DEFAULTS };
  for (const pair of (colon < 0 ? "" : spec.slice(colon + 1)).split(",").filter(Boolean)) {
    const [key, value] = pair.split("=");
    if (!(key in DEFAULTS) || !Number.isFinite(Number(value))) throw new Error(`Unknown parameter or value: ${pair}`);
    params[key as keyof Params] = Number(value);
  }
  if (!/^[A-Za-z0-9_-]+$/.test(name)) throw new Error(`A variant's name is letters, digits, "_" and "-": ${name}`);
  return { name, params };
});

const seeds = new Map<string, number[]>(); // "<file name>:<page>" → rows
for (const spec of values.seed ?? []) {
  const [file, page, rows] = spec.split(":");
  seeds.set(`${file}:${page}`, rows.split(",").map(Number));
}

const outDir = userPath(outArg);
mkdirSync(outDir, { recursive: true });

const MAGENTA = "rgb(255,130,255)";
const CYAN = "rgb(130,255,255)";

type SystemResult = { file: string; staves: number[]; strip: Omit<SystemStrip, "image">; proposal: SystemProposal };
type PageResult = {
  pdf: string;
  page: number;
  deskewed: number | null;
  size: [number, number];
  variants: Record<string, { staves: PageStaff[]; music: { left: number; right: number } | null; seeded: (PageStaff | null)[]; file: string; systems: SystemResult[] }>;
};
const results: PageResult[] = [];

for (const arg of pdfArgs) {
  const colon = arg.lastIndexOf(":");
  const hasPages = colon > 0 && /^(last|[\d,-]+)$/.test(arg.slice(colon + 1));
  const path = hasPages ? arg.slice(0, colon) : arg;
  const doc = await openPdfFile(userPath(path));
  const pages = pageList(hasPages ? arg.slice(colon + 1) : undefined, doc.numPages);
  const name = basename(path).replace(/\.orig\.pdf$|\.pdf$/, "");
  for (const n of pages) {
    const { image } = await pageImage(doc, n, { createCanvas: nodeCanvas });
    const angle = deskewAngle(findSkew(image).lines, image.width);
    const page = angle === null ? image : deskew(image, angle);
    const inks = new Map<RgbaImage, InkMap>();
    const inkOf = (im: RgbaImage) => inks.get(im) ?? inks.set(im, inkMap(im)).get(im)!;
    const result: PageResult = { pdf: name, page: n, deskewed: angle, size: [page.width, page.height], variants: {} };
    for (const { name: variant, params } of variants) {
      const dir = join(outDir, variant);
      mkdirSync(dir, { recursive: true });
      // Detection on `detect`; positions shown on the straightened page.
      const raw = params.raw === 1 && angle !== null;
      const detect = raw ? image : page;
      const shown = (s: PageStaff) => (raw ? straightenStaff(s, angle, image.width, image.height) : s);
      const { staves: found, music } = findPageStaves(detect, params);
      const seeded = (seeds.get(`${name}:${n}`) ?? []).map((y) => {
        const row = raw ? (unstraightenPoint((image.width - 1) / 2, y * image.height - 0.5, angle, image.width, image.height)[1] + 0.5) / image.height : y;
        const staff = findStaffNear(detect, row, { music });
        return staff && shown(staff);
      });
      const systems = groupSystems(inkOf(detect), found, params.join, music);
      const staves = found.map(shown);
      const file = `${name}-p${n}.staves.png`;
      writeCanvas(drawPage(page, staves, seeded, systems, music), join(dir, file));
      const systemResults: SystemResult[] = [];
      systems.forEach((members, k) => {
        const system = members.map((i) => found[i]);
        const above = k > 0 ? found[systems[k - 1][systems[k - 1].length - 1]] : null;
        const below = k < systems.length - 1 ? found[systems[k + 1][0]] : null;
        const strip = cutSystem(detect, system, above, below, { margin: params.margin });
        const proposal = proposeSystem(strip, { ...params, within: music });
        const systemFile = `${name}-p${n}-s${k + 1}.png`;
        writeCanvas(drawSystem(strip, proposal), join(dir, systemFile));
        const { image: _, ...rest } = strip;
        systemResults.push({ file: systemFile, staves: members.map((i) => i + 1), strip: rest, proposal });
      });
      result.variants[variant] = { staves, music, seeded, file, systems: systemResults };
      console.log(
        `${name} p. ${n} [${variant}]: ${staves.length} staves, ${systems.length} systems` +
          (angle === null ? "" : `, page deskewed by ${angle}°${raw ? " (detected unrotated)" : ""}`) +
          (music ? `, music ${music.left}–${music.right}` : "") +
          (seeded.length ? `, seeded: ${seeded.map((s) => (s ? s.center : "none")).join(" ")}` : ""),
      );
    }
    results.push(result);
  }
}

writeFileSync(join(outDir, "detection.json"), JSON.stringify({ variants, results }, null, 1) + "\n");
writeFileSync(join(outDir, "index.html"), contactSheet());
console.log(join(outDir, "index.html"));

function pageList(spec: string | undefined, count: number): number[] {
  if (!spec) return Array.from({ length: count }, (_, i) => i + 1);
  if (spec === "last") return [count];
  const pages: number[] = [];
  for (const part of spec.split(",")) {
    const [a, b] = part.split("-").map(Number);
    for (let p = a; p <= (b ?? a); p++) if (p >= 1 && p <= count) pages.push(p);
  }
  return pages;
}

// The staves' indices grouped into systems: neighbours joined by a vertical stroke (see the header).
function groupSystems(ink: InkMap, staves: PageStaff[], join: number, music: { left: number; right: number } | null): number[][] {
  const systems: number[][] = [];
  staves.forEach((_, i) => {
    if (i > 0 && joined(ink, staves[i - 1], staves[i], join, music)) systems[systems.length - 1].push(i);
    else systems.push([i]);
  });
  return systems;
}

function joined(ink: InkMap, upper: PageStaff, lower: PageStaff, share: number, music: { left: number; right: number } | null): boolean {
  const { width: W, height: H } = ink;
  const row = (s: PageStaff, x: number, offset: number) => Math.round((s.center + offset) * H + (x - W / 2) * tanDeg(s.angle));
  const lineRows = (x: number) => [upper, lower].flatMap((s) => [0, 1, 2, 3, 4].map((k) => row(s, x, (k / 4 - 0.5) * s.height)));
  const inkNear = (x: number, y: number) => isInk(ink, x, y - 1) || isInk(ink, x, y) || isInk(ink, x, y + 1);
  // Staff lines beside the stroke, on one side: proposeSystem's check (40% of the lines ink in 30% of the columns
  // from 4 to a staff height + 4 away).
  const sh = Math.round(((upper.height + lower.height) / 2) * H);
  const linesSide = (x: number, sign: 1 | -1) => {
    let ok = 0;
    for (let k = 4; k < sh + 4; k++) {
      const c = x + sign * k;
      const rows = lineRows(c);
      if (rows.filter((y) => inkNear(c, y)).length >= 0.4 * rows.length) ok++;
    }
    return ok / sh >= 0.3;
  };
  // A stroke at right angles to the staves (on a page detected unrotated, it leans with them).
  const lean = -tanDeg((upper.angle + lower.angle) / 2);
  const spans = (x: number) => {
    const y0 = row(upper, x, -upper.height / 2);
    const y1 = row(lower, x, lower.height / 2);
    const rows = y1 - y0 + 1;
    let n = 0;
    let misses = 0;
    for (let y = y0; y <= y1 && misses <= (1 - share) * rows; y++) {
      const c = Math.round(x + (y - y0) * lean);
      if (isInk(ink, c - 1, y) || isInk(ink, c, y) || isInk(ink, c + 1, y)) n++;
      else misses++;
    }
    return n >= share * rows;
  };
  // A stroke, not a dark area (a scanner's border): narrower than a quarter of a staff's height.
  const q = Math.max(3, Math.round(sh / 4));
  // Within the music's width (findPageStaves widens it by 0.04 each side; 0.03 of that is left out here, so that a
  // decorative border's line beside the staves doesn't count).
  const from = music ? Math.round((music.left + 0.03) * W) : 1;
  const to = music ? Math.round((music.right - 0.03) * W) : W - 1;
  for (let x = from; x < to; x++) {
    if (!spans(x) || spans(x - q) || spans(x + q)) continue;
    if (linesSide(x, 1) || linesSide(x, -1)) return true;
  }
  return false;
}

function toCanvas(image: RgbaImage, padLeft: number, padTop: number, padRight: number): { canvas: Canvas; context: ReturnType<Canvas["getContext"]> } {
  const canvas = createCanvas(image.width + padLeft + padRight, image.height + padTop);
  const context = canvas.getContext("2d");
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  const data = context.createImageData(image.width, image.height);
  data.data.set(image.data);
  context.putImageData(data, padLeft, padTop);
  return { canvas, context };
}

// The page, shrunk to at most 2000 px on its long edge, with a margin on each side for the labels.
function drawPage(
  page: RgbaImage,
  staves: PageStaff[],
  seeded: (PageStaff | null)[],
  systems: number[][],
  music: { left: number; right: number } | null,
) {
  const small = shrinkToFit(page, { maxLongEdge: 2000, maxPixels: Infinity });
  const L = 70;
  const R = 90;
  const { canvas, context } = toCanvas(small, L, 0, R);
  const W = small.width;
  const H = small.height;
  const from = music?.left ?? 0;
  const to = music?.right ?? 1;
  const y = (s: PageStaff, xf: number, offset: number) => (s.center + offset) * H + (xf - 0.5) * W * tanDeg(s.angle);
  const band = (s: PageStaff, colour: string) => {
    context.beginPath();
    context.moveTo(L + from * W, y(s, from, -s.height / 2));
    context.lineTo(L + to * W, y(s, to, -s.height / 2));
    context.lineTo(L + to * W, y(s, to, s.height / 2));
    context.lineTo(L + from * W, y(s, from, s.height / 2));
    context.closePath();
    context.fillStyle = colour;
    context.fill();
  };
  context.globalCompositeOperation = "multiply";
  for (const s of staves) band(s, MAGENTA);
  for (const s of seeded) if (s) band(s, CYAN);
  context.globalCompositeOperation = "source-over";
  context.font = "bold 22px DejaVu Sans";
  context.textBaseline = "middle";
  context.fillStyle = "black";
  staves.forEach((s, i) => context.fillText(String(i + 1), 6, s.center * H));
  seeded.forEach((s, i) => {
    if (!s) return;
    context.fillStyle = "rgb(0,120,140)";
    context.fillText(`+${i + 1}`, 6, s.center * H);
  });
  // The systems as brackets in the right margin.
  context.strokeStyle = "black";
  context.lineWidth = 3;
  context.fillStyle = "black";
  systems.forEach((members, k) => {
    const top = staves[members[0]];
    const bottom = staves[members[members.length - 1]];
    const y0 = (top.center - top.height / 2) * H;
    const y1 = (bottom.center + bottom.height / 2) * H;
    const x = L + W + 12;
    context.beginPath();
    context.moveTo(x + 8, y0);
    context.lineTo(x, y0);
    context.lineTo(x, y1);
    context.lineTo(x + 8, y1);
    context.stroke();
    context.fillText(`S${k + 1}`, x + 14, (y0 + y1) / 2);
  });
  return canvas;
}

// The strip with the proposal: the frame just outside the box (its inner edges on the box's edges), the bar-line
// candidates centred on their positions inside the box, and a ruler above the strip with the candidates' numbers
// and stubs of the left and right edges, so that nothing is written over the music.
function drawSystem(strip: SystemStrip, proposal: SystemProposal) {
  const RT = 44;
  const { canvas, context } = toCanvas(strip.image, 0, RT, 0);
  const w = strip.image.width;
  const h = strip.image.height;
  const t = Math.max(2, Math.round(0.0025 * Math.max(w, h)));
  const X = (f: number) => f * w;
  const Y = (f: number) => RT + f * h;
  const { left, right, top, bottom } = proposal.box;
  const l = X(left);
  const r = X(right);
  const tp = Y(top);
  const bo = Y(bottom);
  context.globalCompositeOperation = "multiply";
  context.fillStyle = MAGENTA;
  context.fillRect(l - t, tp - t, r - l + 2 * t, t);
  context.fillRect(l - t, bo, r - l + 2 * t, t);
  context.fillRect(l - t, tp, t, bo - tp);
  context.fillRect(r, tp, t, bo - tp);
  for (const x of proposal.barLines) context.fillRect(X(x) - t / 2, tp, t, bo - tp);
  // Stubs on the ruler.
  for (const x of [left, right, ...proposal.barLines]) context.fillRect(X(x) - (x === left ? t : x === right ? 0 : t / 2), RT - 14, t, 14);
  context.globalCompositeOperation = "source-over";
  context.fillStyle = "black";
  context.fillRect(0, RT - 1, w, 1);
  context.font = "bold 20px DejaVu Sans";
  context.textBaseline = "top";
  context.textAlign = "center";
  proposal.barLines.forEach((x, i) => context.fillText(String(i + 1), X(x), 4));
  context.textAlign = "left";
  context.font = "16px DejaVu Sans";
  context.fillText(`start: ${proposal.start}`, Math.min(Math.max(2, l - 140), w - 300), 22);
  context.textAlign = "right";
  context.fillText(`end: ${proposal.end}`, Math.max(Math.min(w - 2, r + 120), 300), 22);
  return canvas;
}

function writeCanvas(canvas: Canvas, path: string) {
  writeFileSync(path, canvas.toBuffer("image/png"));
}

function contactSheet(): string {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const cols = variants.length;
  const cell = (inner: string) => `<div class="cell">${inner}</div>`;
  let body = "";
  const nav = results.map((r) => `<a href="#${r.pdf}-p${r.page}">${esc(r.pdf)} p. ${r.page}</a>`).join(" · ");
  for (const r of results) {
    body += `<section id="${r.pdf}-p${r.page}"><h2>${esc(r.pdf)}, p. ${r.page}</h2>`;
    body += `<p class="meta">${r.size[0]}×${r.size[1]} px, ${r.deskewed === null ? "not deskewed" : `deskewed by ${r.deskewed}°`}</p>`;
    body += `<div class="row">`;
    for (const v of variants) {
      const d = r.variants[v.name];
      body += cell(
        `<div class="cap"><b>${esc(v.name)}</b>: ${d.staves.length} staves, ${d.systems.length} systems` +
          (d.music ? `, music ${d.music.left}–${d.music.right}` : ", no music width") +
          `</div><a href="${v.name}/${d.file}"><img class="page" src="${v.name}/${d.file}" loading="lazy"></a>`,
      );
    }
    body += `</div>`;
    const most = Math.max(...variants.map((v) => r.variants[v.name].systems.length));
    for (let k = 0; k < most; k++) {
      body += `<div class="row">`;
      for (const v of variants) {
        const s = r.variants[v.name].systems[k];
        if (!s) {
          body += cell("");
          continue;
        }
        const b = s.proposal.box;
        body += cell(
          `<div class="cap"><b>S${k + 1}</b> (staves ${s.staves.join(", ")}) · angle ${s.strip.angle}° · box ${b.left}–${b.right} × ${b.top}–${b.bottom} · ` +
            `${s.proposal.barLines.length} bar lines · start ${s.proposal.start}, end ${s.proposal.end}</div>` +
            `<a href="${v.name}/${s.file}"><img src="${v.name}/${s.file}" loading="lazy"></a>`,
        );
      }
      body += `</div>`;
    }
    body += `</section>`;
  }
  const params = variants.map((v) => `<li><b>${esc(v.name)}</b>: ${Object.entries(v.params).map(([k, x]) => `${k}=${x}`).join(", ")}</li>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Layout detection</title><style>
body{font:14px system-ui,sans-serif;margin:16px;background:#f4f4f4;color:#111}
.row{display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));gap:12px;margin:8px 0}
.cell img{width:100%;display:block;background:white;border:1px solid #ccc}
.cell img.page{max-height:90vh;width:auto;max-width:100%}
.cap{font-size:12px;margin-bottom:3px}.meta{color:#555;margin:0}
section{border-top:2px solid #999;padding-top:8px;margin-top:24px}nav{line-height:1.8}
</style></head><body><h1>Layout detection</h1><ul>${params}</ul><nav>${nav}</nav>${body}</body></html>
`;
}
