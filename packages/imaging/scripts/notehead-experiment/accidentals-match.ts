// accidentals-match.ts <region.raw> <width> <height> <staff space px> <out.json> (2026-12-11, the plan "Detecting
// accidentals" in the task "Pitch guides", step 2): each accidental's template, drawn from its parameters (PARAMS: a
// file like accidentals-defaults.json, its "default" per kind, or the score's own template), matched at every
// position, at sizes 0.9, 1 and 1.1. The template's ink zone is the glyph drawn from the parameters; its paper zone,
// the paper of its box (widened by 0.25 staff spaces on either side) at least GAP px (2.5 by default) from that ink, so
// that heavier or lighter strokes than the template's don't fail it. Ink is counted on the image as it is, paper on the
// image with the staff and ledger lines' pixels as paper (LINEMASK, as fast.ts). A match: ink zone at least 0.75 ink,
// paper zone at most 0.2 ink; the best per 0.5 staff spaces kept, whatever its kind. Each match also gets:
//   - iso: the ink (lines as paper) in a ring around its box (0.1 to 0.4 staff spaces out), as a share of the ring;
//   - head: whether a notehead (HEADS: a heads.txt of fast.ts) lies to its right, its centre 0.3 to 2.5 staff spaces
//     past the box's right edge and within 0.35 staff spaces of the accidental's note position;
//   - left: how far it is from the region's left edge, in staff spaces (a key signature sits about 2 to 9 from it).
// Positions are the glyph box's left edge and the note's position (the row the accidental refers to).
import { readFileSync, writeFileSync } from "node:fs";

const [rawPath, wArg, hArg, sArg, outPath] = process.argv.slice(2);
const W = Number(wArg), H = Number(hArg), S = Number(sArg);
const gray = readFileSync(rawPath);
const hist = new Array(256).fill(0);
for (const v of gray) hist[v]++;
let sum = 0;
for (let i = 0; i < 256; i++) sum += i * hist[i];
let sumB = 0, wB = 0, best = -1, threshold = 128;
for (let t = 0; t < 256; t++) {
  wB += hist[t];
  if (wB === 0) continue;
  const wF = gray.length - wB;
  if (wF === 0) break;
  sumB += t * hist[t];
  const between = wB * wF * (sumB / wB - (sum - sumB) / wF) ** 2;
  if (between > best) { best = between; threshold = t; }
}
const raw = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) raw[i] = gray[i] <= threshold ? 1 : 0;
const LM: Uint8Array | null = process.env.LINEMASK ? new Uint8Array(readFileSync(process.env.LINEMASK)) : null;
const rawNL = LM ? raw.map((v, i) => (v && !LM[i] ? 1 : 0)) : raw;
function runningCounts(img: Uint8Array): Int32Array {
  const P = new Int32Array(H * (W + 1));
  for (let y = 0; y < H; y++) {
    let c = 0;
    for (let x = 0; x < W; x++) { P[y * (W + 1) + x] = c; c += img[y * W + x]; }
    P[y * (W + 1) + W] = c;
  }
  return P;
}
const PRAW = runningCounts(raw), PNL = runningCounts(rawNL);
type Zone = { dy: Int32Array; x0: Int32Array; x1: Int32Array; n: number };
function zone(offsets: [number, number][]): Zone {
  const rows = new Map<number, number[]>();
  for (const [dx, dy] of offsets) { if (!rows.has(dy)) rows.set(dy, []); rows.get(dy)!.push(dx); }
  const runs: [number, number, number][] = [];
  for (const [dy, xs] of [...rows.entries()].sort((a, b) => a[0] - b[0])) {
    xs.sort((a, b) => a - b);
    let s = xs[0];
    for (let i = 1; i <= xs.length; i++) if (i === xs.length || xs[i] !== xs[i - 1] + 1) { runs.push([dy, s, xs[i - 1]]); s = xs[i]; }
  }
  return { dy: Int32Array.from(runs.map((r) => r[0])), x0: Int32Array.from(runs.map((r) => r[1])), x1: Int32Array.from(runs.map((r) => r[2])), n: offsets.length };
}
function count(P: Int32Array, z: Zone, x: number, y: number, min: number, max: number): number {
  let got = 0, left = z.n;
  for (let i = 0; i < z.dy.length; i++) {
    const len = z.x1[i] - z.x0[i] + 1;
    left -= len;
    const r = y + z.dy[i];
    if (r >= 0 && r < H) {
      const a = Math.max(0, Math.min(W, x + z.x0[i])), b = Math.max(0, Math.min(W, x + z.x1[i] + 1));
      if (b > a) got += P[r * (W + 1) + b] - P[r * (W + 1) + a];
    }
    if (got > max) return -1;
    if (got + left < min) return -1;
  }
  return got;
}

// The glyphs, drawn from their parameters (staff spaces; x from the glyph's left edge, y from the note's position, down
// positive), as a predicate on (x, y) in staff spaces.
type Params = Record<string, number>;
const PJ = JSON.parse(readFileSync(process.env.PARAMS ?? new URL("./accidentals-defaults.json", import.meta.url), "utf8"));
const P: Record<string, Params> = Object.fromEntries(Object.entries(PJ).map(([k, v]) => [k, (v as { default?: Params }).default ?? (v as Params)]));
const minT = 1.2 / S; // a stroke at least about a pixel thick
const glyph: Record<string, { inside: (x: number, y: number) => boolean; box: [number, number, number, number] }> = {
  sharp: (() => {
    const p = P.sharp, tl = Math.max(p["left.thick"], minT), tr = Math.max(p["right.thick"], minT), w = p.width;
    const bar = (y0: number, th: number, sl: number) => (x: number, y: number) => x >= 0 && x <= w && Math.abs(y - (y0 - sl * (x - w / 2))) <= th / 2;
    const b1 = bar(p["bar1.y"], p["bar1.thick"], p["bar1.slope"]), b2 = bar(p["bar2.y"], p["bar2.thick"], p["bar2.slope"]);
    return {
      inside: (x, y) => (Math.abs(x - p["left.x"]) <= tl / 2 && y >= p["left.top"] && y <= p["left.bottom"]) || (Math.abs(x - p["right.x"]) <= tr / 2 && y >= p["right.top"] && y <= p["right.bottom"]) || b1(x, y) || b2(x, y),
      box: [0, w, p.top, p.bottom],
    };
  })(),
  natural: (() => {
    const p = P.natural, tl = Math.max(p["left.thick"], minT), tr = Math.max(p["right.thick"], minT), w = p.width;
    const bar = (y0: number, th: number, sl: number) => (x: number, y: number) => x >= p["left.x"] && x <= p["right.x"] && Math.abs(y - (y0 - sl * (x - w / 2))) <= th / 2;
    const b1 = bar(p["bar1.y"], p["bar1.thick"], p["bar1.slope"]), b2 = bar(p["bar2.y"], p["bar2.thick"], p["bar2.slope"]);
    return {
      inside: (x, y) => (Math.abs(x - p["left.x"]) <= tl / 2 && y >= p["left.top"] && y <= p["left.bottom"]) || (Math.abs(x - p["right.x"]) <= tr / 2 && y >= p["right.top"] && y <= p["right.bottom"]) || b1(x, y) || b2(x, y),
      box: [0, w, p.top, p.bottom],
    };
  })(),
  flat: (() => {
    const p = P.flat, t = Math.max(p["stem.thick"], minT), sr = p["stem.x"] + t / 2;
    const yc = (p.bowlTop + p.bowlBottom) / 2, ry = (p.bowlBottom - p.bowlTop) / 2, rx = p.bowlWidth;
    // the hole: an ellipse between the stem and the bowl's right side, a little below the bowl's middle
    const ryi = Math.min(ry * 0.8, p.holeHeight / 2), rxi = rx * 0.33, xci = sr + rxi + 0.03;
    return {
      inside: (x, y) => (Math.abs(x - p["stem.x"]) <= t / 2 && y >= p["stem.top"] && y <= p["stem.bottom"]) || (x > sr && ((x - sr) / rx) ** 2 + ((y - yc) / ry) ** 2 <= 1 && ((x - xci) / rxi) ** 2 + ((y - yc - 0.08) / ryi) ** 2 > 1),
      box: [0, p.width, p.top, p.bottom],
    };
  })(),
  doublesharp: (() => {
    const p = P.doublesharp, w = p.width, h = p.height, cy = (p.top + p.bottom) / 2, c = 0.4;
    return {
      inside: (x, y) => {
        const u = x - w / 2, v = y - cy;
        if (Math.abs(Math.abs(u) - Math.abs(v)) <= 0.12 && Math.abs(u) <= w / 2 && Math.abs(v) <= h / 2) return true;
        return Math.abs(u) >= w / 2 - c && Math.abs(v) >= h / 2 - c && Math.abs(u) <= w / 2 && Math.abs(v) <= h / 2;
      },
      box: [0, w, p.top, p.bottom],
    };
  })(),
};
const KINDS = (process.env.KINDS ?? "sharp,natural,flat,doublesharp").split(",");
const GAP = Number(process.env.GAP ?? 2.5);
type Tpl = { kind: string; k: number; ink: Zone; paper: Zone; ring: Zone; box: [number, number, number, number]; inkPts: [number, number][] };
const tpls: Tpl[] = [];
for (const kind of KINDS) for (const k of [0.9, 1, 1.1]) {
  const g = glyph[kind], s = S * k;
  const [bx0, bx1, by0, by1] = g.box;
  const X0 = Math.floor((bx0 - 0.25) * s), X1 = Math.ceil((bx1 + 0.25) * s), Y0 = Math.floor((by0 - 0.1) * s), Y1 = Math.ceil((by1 + 0.1) * s);
  const inkPts: [number, number][] = [];
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) if (g.inside((x + 0.5) / s, (y + 0.5) / s)) inkPts.push([x, y]);
  const inkSet = new Set(inkPts.map(([x, y]) => `${x},${y}`));
  const paper: [number, number][] = [];
  const R = Math.ceil(GAP);
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    if (inkSet.has(`${x},${y}`)) continue;
    let near = false;
    for (let dy = -R; dy <= R && !near; dy++) for (let dx = -R; dx <= R; dx++) if (dx * dx + dy * dy < GAP * GAP && inkSet.has(`${x + dx},${y + dy}`)) { near = true; break; }
    if (!near) paper.push([x, y]);
  }
  const ring: [number, number][] = [];
  const RX0 = Math.floor((bx0 - 0.4) * s), RX1 = Math.ceil((bx1 + 0.4) * s), RY0 = Math.floor((by0 - 0.4) * s), RY1 = Math.ceil((by1 + 0.4) * s);
  const IX0 = Math.floor((bx0 - 0.1) * s), IX1 = Math.ceil((bx1 + 0.1) * s), IY0 = Math.floor((by0 - 0.1) * s), IY1 = Math.ceil((by1 + 0.1) * s);
  for (let y = RY0; y <= RY1; y++) for (let x = RX0; x <= RX1; x++) if (x < IX0 || x > IX1 || y < IY0 || y > IY1) ring.push([x, y]);
  tpls.push({ kind, k, ink: zone(inkPts), paper: zone(paper), ring: zone(ring), box: [bx0 * s, bx1 * s, by0 * s, by1 * s], inkPts });
}
const INK = Number(process.env.INK ?? 0.75), PAPER = Number(process.env.PAPER ?? 0.2);
type M = { kind: string; k: number; x: number; y: number; ink: number; paper: number; score: number; iso?: number; head?: boolean; left?: number };
const found: M[] = [];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (!raw[y * W + x] && !raw[y * W + Math.min(W - 1, x + 2)]) continue; // (cheap: the glyph's left edge on or next to ink)
  let bestM: M | null = null;
  for (const t of tpls) {
    const i = count(PRAW, t.ink, x, y, INK * t.ink.n, NaN);
    if (i < 0) continue;
    const p = count(PNL, t.paper, x, y, NaN, PAPER * t.paper.n);
    if (p < 0) continue;
    const m = { kind: t.kind, k: t.k, x, y, ink: i / t.ink.n, paper: p / t.paper.n, score: i / t.ink.n - p / t.paper.n };
    if (!bestM || m.score > bestM.score) bestM = m;
  }
  if (bestM) found.push(bestM);
}
found.sort((a, b) => b.score - a.score);
const kept: M[] = [];
for (const m of found) if (kept.every((g) => Math.hypot(g.x - m.x, g.y - m.y) > 0.5 * S)) kept.push(m);
const heads = process.env.HEADS ? readFileSync(process.env.HEADS, "utf8").trim().split("\n").map((l) => l.split(" ")).map(([k, x, y]) => ({ k, x: Number(x), y: Number(y) })) : [];
for (const m of kept) {
  const t = tpls.find((u) => u.kind === m.kind && u.k === m.k)!;
  m.iso = count(PNL, t.ring, m.x, m.y, NaN, NaN) / t.ring.n;
  const right = m.x + t.box[1];
  m.head = heads.some((h) => h.x - right >= 0.3 * S && h.x - right <= 2.5 * S && Math.abs(h.y - m.y) <= 0.35 * S);
  m.left = m.x / S;
}
writeFileSync(outPath, JSON.stringify({ S, threshold, tpls: tpls.map((t) => ({ kind: t.kind, k: t.k, box: t.box, ink: t.inkPts })), matches: kept }));
console.error(`${kept.length} matches: ${Object.entries(kept.reduce((a, m) => ((a[m.kind] = (a[m.kind] ?? 0) + 1), a), {} as Record<string, number>)).map(([k, n]) => `${n} ${k}`).join(", ")}`);
