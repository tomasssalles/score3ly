// The kept method of templates.ts (two templates, the horizontal band in the slit: HBAND), made faster without
// changing its result. Run on a whole system (the stretch crops take their dots from it), and:
// 1. Counting by rows: every template zone is stored as its rows' runs (a row of a zone is one or two unbroken
//    stretches), and the ink in a run is one subtraction of running counts along the image row, computed once for
//    the ink and once for the fat ink. A test costs about one subtraction per row instead of one look per pixel.
// 4. Stopping early: a zone is counted run by run and the count stops as soon as its limit can no longer be met
//    (a zone that must be mostly ink: even if all its remaining pixels were ink; a zone that may hold little ink:
//    once it holds too much). No head can be lost this way.
// 3. With COARSE: the slit template is tried every 2 px with looser limits; around each position that passes them,
//    every pixel within 2 px is tried with the real limits. The only change that could alter the result.
//
//   node fast.ts <line-free gray.raw> <width> <height> <staff space in px> <out centres.txt>

import { readFileSync, writeFileSync } from "node:fs";

const [rawPath, wArg, hArg, sArg, outPath] = process.argv.slice(2);
const W = Number(wArg), H = Number(hArg), S = Number(sArg);
const gray = readFileSync(rawPath);

// 1. Otsu, holes.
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
const ink = raw.slice();
{
  const seen = new Uint8Array(W * H);
  for (let start = 0; start < W * H; start++) {
    if (ink[start] || seen[start]) continue;
    const region = [start];
    seen[start] = 1;
    let border = false;
    for (let k = 0; k < region.length; k++) {
      const p = region[k], x = p % W, y = (p - x) / W;
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) border = true;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const q = ny * W + nx;
        if (!ink[q] && !seen[q]) { seen[q] = 1; region.push(q); }
      }
    }
    if (!border && region.length < 0.6 * S * S) for (const p of region) ink[p] = 1;
  }
}

// 2. Distance transform, fat ink.
function edt1d(f: Float64Array, n: number): Float64Array {
  const d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  let k = 0;
  v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]]; }
  return d;
}
const dist = new Float64Array(W * H);
for (let i = 0; i < W * H; i++) dist[i] = ink[i] ? 1e12 : 0;
for (let x = 0; x < W; x++) {
  const col = new Float64Array(H);
  for (let y = 0; y < H; y++) col[y] = dist[y * W + x];
  const d = edt1d(col, H);
  for (let y = 0; y < H; y++) dist[y * W + x] = d[y];
}
for (let y = 0; y < H; y++) {
  const d = edt1d(dist.slice(y * W, (y + 1) * W), W);
  for (let x = 0; x < W; x++) dist[y * W + x] = Math.sqrt(d[x]);
}
// Fat ink: within reach of a pixel at least 0.15 staff spaces deep (an opening by a disc), so a head keeps its
// whole outline, not only its inner part.
const DEEP = 0.15 * S;
const fat = new Uint8Array(W * H);
{
  const r = Math.ceil(DEEP);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (dist[y * W + x] < DEEP) continue;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > DEEP * DEEP) continue;
      const X = x + dx, Y = y + dy;
      if (X >= 0 && Y >= 0 && X < W && Y < H && ink[Y * W + X]) fat[Y * W + X] = 1;
    }
  }
}
const fatAt = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : fat[y * W + x]);
const rawAt = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : raw[y * W + x]);

// Cores and their components.
const CORE = 0.3 * S;
const label = new Int32Array(W * H);
const cores: { x: number; y: number; w: number; h: number }[] = [];
let next = 0;
for (let start = 0; start < W * H; start++) {
  if (dist[start] < CORE || label[start]) continue;
  next++;
  const comp = [start];
  label[start] = next;
  for (let k = 0; k < comp.length; k++) {
    const p = comp[k], x = p % W, y = (p - x) / W;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const q = ny * W + nx;
      if (dist[q] >= CORE && !label[q]) { label[q] = next; comp.push(q); }
    }
  }
  let x0 = W, x1 = 0, y0 = H, y1 = 0, sx = 0, sy = 0;
  for (const p of comp) { const x = p % W, y = (p - x) / W; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); sx += x; sy += y; }
  cores.push({ x: sx / comp.length, y: sy / comp.length, w: x1 - x0 + 1, h: y1 - y0 + 1 });
}

// 3. The page's notehead, from seeds.
type Ell = { a: number; b: number; th: number };
const ells: Ell[] = [];
for (const c of cores) {
  if (c.w > 1.2 * S || c.h > 0.8 * S || c.w < 0.2 * S) continue;
  // the fat ink within 0.8 staff spaces, connected to the core's centre
  const R = Math.ceil(0.8 * S), cx = Math.round(c.x), cy = Math.round(c.y);
  if (!fatAt(cx, cy)) continue;
  const seen = new Set<number>([cy * W + cx]);
  const stack = [cy * W + cx];
  let n = 0, mx = 0, my = 0;
  const pts: [number, number][] = [];
  let touches = false;
  while (stack.length) {
    const p = stack.pop()!, x = p % W, y = (p - x) / W;
    if (Math.abs(x - cx) >= R || Math.abs(y - cy) >= R) { touches = true; continue; }
    pts.push([x, y]); n++; mx += x; my += y;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const q = (y + dy) * W + (x + dx);
      if (!seen.has(q) && fatAt(x + dx, y + dy)) { seen.add(q); stack.push(q); }
    }
  }
  if (touches) continue; // joined to something bigger (a beam, a neighbouring head): not a clean seed
  mx /= n; my /= n;
  let sxx = 0, syy = 0, sxy = 0;
  for (const [x, y] of pts) { sxx += (x - mx) ** 2; syy += (y - my) ** 2; sxy += (x - mx) * (y - my); }
  sxx /= n; syy /= n; sxy /= n;
  const tr = sxx + syy, det = sxx * syy - sxy * sxy, disc = Math.sqrt(Math.max(0, tr * tr / 4 - det));
  const l1 = tr / 2 + disc, l2 = tr / 2 - disc;
  // a filled ellipse with semi-axes a, b has variances a²/4 and b²/4 along its axes
  ells.push({ a: 2 * Math.sqrt(l1), b: 2 * Math.sqrt(Math.max(l2, 0)), th: 0.5 * Math.atan2(2 * sxy, sxx - syy) });
}
const median = (xs: number[]) => { const s = [...xs].sort((p, q) => p - q); return s[Math.floor(s.length / 2)]; };
const T: Ell = { a: median(ells.map((e) => e.a)), b: median(ells.map((e) => e.b)), th: median(ells.map((e) => e.th)) };
console.error(`template from ${ells.length} seeds: ${(2 * T.a / S).toFixed(2)} × ${(2 * T.b / S).toFixed(2)} staff spaces, tilt ${((-T.th * 180) / Math.PI).toFixed(1)}° (up to the right)`);


const RING_MAX = 0.25;
type Fit = { kind: "filled" | "hollow"; x: number; y: number; score: number; k: number; mx: number; my: number };
const fits: Fit[] = [];
const t0 = performance.now();

// Running counts along each row: P[y * (W + 1) + x] = ink pixels in row y before column x.
function runningCounts(img: Uint8Array): Int32Array {
  const P = new Int32Array(H * (W + 1));
  for (let y = 0; y < H; y++) {
    let c = 0;
    for (let x = 0; x < W; x++) { P[y * (W + 1) + x] = c; c += img[y * W + x]; }
    P[y * (W + 1) + W] = c;
  }
  return P;
}
const PRAW = runningCounts(raw), PFAT = runningCounts(fat);

// A zone: its rows' runs (dy, from dx0 to dx1) and its size.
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
// The ink of a zone at (x, y), run by run; -1 as soon as the limit can't be met: at least `min` ink, or at most
// `max` ink (pass the other as NaN).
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

// Offsets of an ellipse band [r0, r1] of the template scaled by k (as in templates.ts).
function band(k: number, r0: number, r1: number): [number, number][] {
  const a = T.a * k, b = T.b * k, c = Math.cos(T.th), s = Math.sin(T.th);
  const R = Math.ceil(a * r1 + 1), out: [number, number][] = [];
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const u = dx * c + dy * s, v = -dx * s + dy * c;
    const r = Math.sqrt((u / a) ** 2 + (v / b) ** 2);
    if (r >= r0 && r <= r1) out.push([dx, dy]);
  }
  return out;
}
// The slit template's zones (as in templates.ts with HBAND).
function slit(k: number) {
  const a = T.a * k, b = T.b * k, c = Math.cos(T.th), s = Math.sin(T.th);
  const R = Math.ceil(a + 1), strip: [number, number][] = [], body: [number, number][] = [];
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const u = dx * c + dy * s, v = -dx * s + dy * c;
    if ((u / a) ** 2 + (v / b) ** 2 > 0.95 ** 2) continue;
    if (Math.abs(v) <= 0.25 * b && Math.abs(u) <= 0.7 * a) {
      if (Math.abs(dy) <= 0.15 * S) continue;
      strip.push([dx, dy]);
    } else body.push([dx, dy]);
  }
  return { k, strip: zone(strip), body: zone(body), ring: zone(band(k, 1.2, 1.6)) };
}

// Filled heads: the same positions and limits as templates.ts.
const shapes = [0.9, 1, 1.1].map((k) => ({ k, inside: zone(band(k, 0, 0.95)), ring: zone(band(k, 1.2, 1.6)) }));
const step = Math.max(1, Math.round(S / 10));
for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) {
  if (dist[y * W + x] < CORE) continue;
  let bestFit: { x: number; y: number; score: number; k: number } | null = null;
  for (const sh of shapes) {
    const fin = count(PFAT, sh.inside, x, y, 0.9 * sh.inside.n, NaN);
    if (fin < 0 || fin / sh.inside.n < 0.9) continue;
    const fr = count(PFAT, sh.ring, x, y, NaN, RING_MAX * sh.ring.n);
    if (fr < 0 || fr / sh.ring.n > RING_MAX) continue;
    const score = fin / sh.inside.n - fr / sh.ring.n;
    if (!bestFit || score > bestFit.score) bestFit = { x, y, score, k: sh.k };
  }
  if (!bestFit) continue;
  let n = 0, sx = 0, sy = 0;
  for (const [dx, dy] of band(bestFit.k * 1.1, 0, 1)) if (fatAt(x + dx, y + dy)) { n++; sx += x + dx; sy += y + dy; }
  fits.push({ kind: "filled", x: sx / n, y: sy / n, score: bestFit.score, k: bestFit.k, mx: x, my: y });
}
const t1 = performance.now();

// Hollow heads: the slit template, at every paper pixel (or coarse to fine with COARSE).
const SLITS = [0.9, 1, 1.1].map(slit);
function testSlit(x: number, y: number, loose: number): Fit | null {
  // (no rule that the middle be paper: a line through a hollow head puts ink exactly there)
  let best: Fit | null = null;
  for (const sh of SLITS) {
    const st = count(PRAW, sh.strip, x, y, NaN, (0.3 + loose) * sh.strip.n);
    if (st < 0 || st / sh.strip.n > 0.3 + loose) continue;
    const bo = count(PRAW, sh.body, x, y, (0.8 - loose) * sh.body.n, NaN);
    if (bo < 0 || bo / sh.body.n < 0.8 - loose) continue;
    const o = count(PFAT, sh.ring, x, y, NaN, (RING_MAX + loose) * sh.ring.n);
    if (o < 0 || o / sh.ring.n > RING_MAX + loose) continue;
    const score = bo / sh.body.n - st / sh.strip.n - o / sh.ring.n;
    if (!best || score > best.score) best = { kind: "hollow", x, y, score, k: sh.k, mx: x, my: y };
  }
  return best;
}
// With FILTER: positions that can't pass are skipped, by a test derived from the slit template's own limits.
// - Its body must be at least 0.8 ink: if the nearest ink is farther than d, every body pixel within d of the centre
//   is paper, so the body holds at most the pixels farther than d; d_ink is the smallest d for which those are fewer
//   than 0.8 of the body.
// - Its slit (outside the band) must be at least 0.7 paper: the same with the nearest paper and the slit's pixels.
//   (Outside the image is paper, so near the edges this half isn't applied.)
// The larger bound of the three sizes. Both nearest distances come from distance transforms of the ink and of the
// paper, computed once.
function bound(offsets: Zone, share: number): number {
  const ds: number[] = [];
  for (let i = 0; i < offsets.dy.length; i++) for (let dx = offsets.x0[i]; dx <= offsets.x1[i]; dx++) ds.push(Math.hypot(dx, offsets.dy[i]));
  ds.sort((a, b) => a - b);
  // the smallest d with fewer than share * n pixels farther than d
  const need = share * ds.length;
  for (let i = 0; i < ds.length; i++) if (ds.length - (i + 1) < need) return ds[i];
  return ds[ds.length - 1];
}
function nearest(sites: (i: number) => boolean): Float64Array {
  const d = new Float64Array(W * H);
  for (let i = 0; i < W * H; i++) d[i] = sites(i) ? 0 : 1e12;
  for (let x = 0; x < W; x++) {
    const col = new Float64Array(H);
    for (let y = 0; y < H; y++) col[y] = d[y * W + x];
    const e = edt1d(col, H);
    for (let y = 0; y < H; y++) d[y * W + x] = e[y];
  }
  for (let y = 0; y < H; y++) {
    const e = edt1d(d.slice(y * W, (y + 1) * W), W);
    for (let x = 0; x < W; x++) d[y * W + x] = Math.sqrt(e[x]);
  }
  return d;
}
const FILTER = !!process.env.FILTER;
const tf0 = performance.now();
const toInk = FILTER ? nearest((i) => raw[i] === 1) : new Float64Array(0);
const toPaper = FILTER ? nearest((i) => raw[i] === 0) : new Float64Array(0);
const dInk = Math.max(...SLITS.map((sh) => bound(sh.body, 0.8)));
const dPaper = Math.max(...SLITS.map((sh) => bound(sh.strip, 0.7)));
const tf1 = performance.now();
if (FILTER) console.error(`filter: ink within ${dInk.toFixed(1)} px, paper within ${dPaper.toFixed(1)} px; maps ${((tf1 - tf0) / 1000).toFixed(2)} s`);
const possible = (x: number, y: number) => {
  if (!FILTER) return true;
  if (toInk[y * W + x] > dInk) return false;
  const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
  if (edge > dPaper && toPaper[y * W + x] > dPaper) return false;
  return true;
};
let tests = 0;
if (process.env.COARSE) {
  const LOOSE = 0.1, done = new Uint8Array(W * H);
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
    tests++;
    if (!testSlit(x, y, LOOSE)) continue;
    for (let yy = y - 2; yy <= y + 2; yy++) for (let xx = x - 2; xx <= x + 2; xx++) {
      if (xx < 0 || yy < 0 || xx >= W || yy >= H || done[yy * W + xx]) continue;
      done[yy * W + xx] = 1; tests++;
      const f = testSlit(xx, yy, 0);
      if (f) fits.push(f);
    }
  }
} else {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!possible(x, y)) continue; tests++; const f = testSlit(x, y, 0); if (f) fits.push(f); }
}
const t2 = performance.now();

// One per head, as in templates.ts.
fits.sort((p, q) => q.score - p.score);
const kept: Fit[] = [];
for (const f of fits) {
  if (kept.some((g) => Math.hypot(g.x - f.x, g.y - f.y) < Math.max(T.a, T.b) * 0.9)) continue;
  kept.push(f);
}
writeFileSync(outPath, kept.map((f) => `${f.kind} ${f.x.toFixed(1)} ${f.y.toFixed(1)}`).join("\n") + "\n");
console.error(`${kept.length} heads; filled ${((t1 - t0) / 1000).toFixed(2)} s, slit ${((t2 - t1) / 1000).toFixed(2)} s (${tests} positions)`);
