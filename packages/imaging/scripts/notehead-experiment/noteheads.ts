// A draft: the centres of every roundish, solid blob the size of a notehead, on a grayscale image of one staff.
//
//   node noteheads.ts <gray.raw> <width> <height> <staff space in px> <out.ppm>
//
// 1. Ink: darker than Otsu's threshold of the image's histogram.
// 2. Small holes filled: a white region enclosed by ink and smaller than a quarter of a staff space squared becomes ink, so
//    hollow noteheads count as solid.
// 3. Distance transform (exact, Euclidean): each ink pixel's distance to the nearest white one.
// 4. Cores: ink at least 0.3 staff spaces from the paper. Thin strokes (staff lines, stems, ledger lines, slurs,
//    flags) have none; noteheads keep a core in their middle.
// 5. Connected cores of a notehead's core size: at most 0.8 staff spaces tall and 1.2 wide (beams are long), at
//    least a few pixels; a bigger core up to 2.5 staff spaces each way is split at its peaks (touching noteheads).
// 6. The centre: the core's centroid, each pixel weighted by how far it lies beyond the threshold.
// Writes the image with each centre painted as an opaque magenta dot, and prints the centres.

import { readFileSync, writeFileSync } from "node:fs";

const [rawPath, wArg, hArg, sArg, outPath] = process.argv.slice(2);
const W = Number(wArg), H = Number(hArg), S = Number(sArg);
const gray = readFileSync(rawPath);

// 1. Otsu.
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
  const mB = sumB / wB, mF = (sum - sumB) / wF;
  const between = wB * wF * (mB - mF) ** 2;
  if (between > best) { best = between; threshold = t; }
}
const ink = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) ink[i] = gray[i] <= threshold ? 1 : 0;

// 2. Fill small enclosed holes.
const seen = new Uint8Array(W * H);
for (let start = 0; start < W * H; start++) {
  if (ink[start] || seen[start]) continue;
  const region: number[] = [start];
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
  if (!border && region.length < 0.25 * S * S) for (const p of region) ink[p] = 1;
}

// 3. Exact Euclidean distance transform (Felzenszwalb and Huttenlocher), squared distances to the nearest white pixel.
const INF = 1e12;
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
for (let i = 0; i < W * H; i++) dist[i] = ink[i] ? INF : 0;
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

// 4–6. Cores, their size, their centres.
const CORE = 0.3 * S;
const label = new Int32Array(W * H);
const centres: { x: number; y: number; w: number; h: number }[] = [];
let next = 0;
for (let start = 0; start < W * H; start++) {
  if (dist[start] < CORE || label[start]) continue;
  next++;
  const comp: number[] = [start];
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
  let x0 = W, x1 = 0, y0 = H, y1 = 0, sw = 0, sx = 0, sy = 0;
  for (const p of comp) {
    const x = p % W, y = (p - x) / W;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    const wt = dist[p] - CORE + 0.5;
    sw += wt; sx += wt * x; sy += wt * y;
  }
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  if (comp.length < 4) continue;
  if (h <= 0.8 * S && w <= 1.2 * S) { centres.push({ x: sx / sw, y: sy / sw, w, h }); continue; }
  // Too big for one notehead: noteheads that touch (a chord's seconds and thirds, in heavy print) share a core.
  // A cluster no bigger than 2.5 staff spaces each way is split at its peaks: the deepest pixels, at least 0.4 staff spaces deep (beams aren't) and 0.8 staff
  // spaces apart; anything bigger (beams, clefs, braces) is left out.
  if (h > 2.5 * S || w > 2.5 * S) continue;
  const order = [...comp].sort((p, q) => dist[q] - dist[p]);
  const peaks: number[] = [];
  for (const p of order) {
    if (dist[p] < 0.4 * S) break;
    const x = p % W, y = (p - x) / W;
    if (peaks.every((q) => { const qx = q % W, qy = (q - qx) / W; return (qx - x) ** 2 + (qy - y) ** 2 >= (0.8 * S) ** 2; })) peaks.push(p);
  }
  for (const p of peaks) {
    const px = p % W, py = (p - px) / W, r = 0.3 * S;
    let tw = 0, tx = 0, ty = 0;
    for (const q of comp) {
      const x = q % W, y = (q - x) / W;
      if ((x - px) ** 2 + (y - py) ** 2 > r * r) continue;
      const wt = dist[q] - CORE + 0.5;
      tw += wt; tx += wt * x; ty += wt * y;
    }
    centres.push({ x: tx / tw, y: ty / tw, w, h });
  }
}

// Paint.
const out = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) out[3 * i] = out[3 * i + 1] = out[3 * i + 2] = gray[i];
const R = Math.max(2, 0.15 * S);
for (const c of centres) {
  for (let y = Math.floor(c.y - R); y <= Math.ceil(c.y + R); y++) for (let x = Math.floor(c.x - R); x <= Math.ceil(c.x + R); x++) {
    if (x < 0 || y < 0 || x >= W || y >= H || (x - c.x) ** 2 + (y - c.y) ** 2 > R * R) continue;
    out[3 * (y * W + x)] = 255; out[3 * (y * W + x) + 1] = 0; out[3 * (y * W + x) + 2] = 255;
  }
}
writeFileSync(outPath, Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), out]));
console.log(`threshold ${threshold}, ${centres.length} blobs`);
for (const c of centres) console.log(`x ${c.x.toFixed(1)} y ${c.y.toFixed(1)} (core ${c.w}×${c.h})`);
