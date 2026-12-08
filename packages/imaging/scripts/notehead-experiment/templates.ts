// A draft: notehead centres by template matching, on an image whose staff lines were removed (stafflines.ts).
//
//   node templates.ts <line-free gray.raw> <width> <height> <staff space in px> <out centres.txt>
//
// 1. Ink by Otsu; holes up to 0.6 staff spaces squared filled (hollow heads become solid ovals).
// 2. Fat ink: ink at least 0.15 staff spaces from the paper (a distance transform). Stems, bar lines, ledger lines,
//    slurs and the remains of thin strokes are thinner than that and drop out; heads, beams, rests and the thick
//    parts of signs stay. The tests below look at fat ink, so a stem beside a head neither counts against it nor
//    pulls its centre.
// 3. The page's notehead: the seeds are cores (ink at least 0.3 staff spaces deep) of a single head's size; around
//    each, the fat ink within 0.8 staff spaces connected to it; its second moments give an ellipse (axes and tilt).
//    The median over the seeds is the template: this edition's notehead, not a fixed shape.
// 4. Filled heads: at every core pixel, the template (at 0.9, 1 and 1.1 times its size) must be almost all fat
//    ink inside (at least 0.9 of it), and its ring (1.2 to 1.6 times) mostly not (at most RING_MAX, 0.25: a stem is thin,
//    a chord's neighbouring head covers part of it, a beam covers both sides). The best fits, one per head.
// 5. The centre: the centroid of the fat ink inside 1.1 times the fitted ellipse.
// 6. Hollow heads whose hole wasn't filled in 1: on the unfilled image, the ellipse with a slit along its middle (below).
// Writes one line per centre: kind x y.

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

// Offsets of an ellipse band [r0, r1] of the template scaled by k.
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

const RING_MAX = Number(process.env.RING_MAX ?? 0.25); // the most fat ink the ring around a head may hold
type Fit = { kind: "filled" | "hollow"; x: number; y: number; score: number; k: number; mx: number; my: number };
const fits: Fit[] = [];

// 4–5. Filled heads.
const shapes = [0.9, 1, 1.1].map((k) => ({ k, inside: band(k, 0, 0.95), ring: band(k, 1.2, 1.6) }));
const tried = new Uint8Array(W * H);
const step = Math.max(1, Math.round(S / 10));
const MASK = !!process.env.MASK;
const ONE = !!process.env.ONE;
if (!MASK && !ONE) for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) {
  if (dist[y * W + x] < CORE || tried[y * W + x]) continue;
  let bestFit: { x: number; y: number; score: number; k: number } | null = null;
  for (const sh of shapes) {
    let fin = 0;
    for (const [dx, dy] of sh.inside) fin += fatAt(x + dx, y + dy);
    const inFrac = fin / sh.inside.length;
    if (inFrac < 0.9) continue;
    let fr = 0;
    for (const [dx, dy] of sh.ring) fr += fatAt(x + dx, y + dy);
    const ringFrac = fr / sh.ring.length;
    if (ringFrac > RING_MAX) continue;
    const score = inFrac - ringFrac;
    if (!bestFit || score > bestFit.score) bestFit = { x, y, score, k: sh.k };
  }
  if (!bestFit) continue;
  // the centre: the centroid of the fat ink inside 1.1 times the fitted ellipse
  let n = 0, sx = 0, sy = 0;
  for (const [dx, dy] of band(bestFit.k * 1.1, 0, 1)) if (fatAt(x + dx, y + dy)) { n++; sx += x + dx; sy += y + dy; }
  fits.push({ kind: "filled", x: sx / n, y: sy / n, score: bestFit.score, k: bestFit.k, mx: x, my: y });
}

// 6. Hollow heads whose hole wasn't filled, on the unfilled image: the template is the notehead's ellipse with a strip
//    taken out of its middle, along its long axis (engraved hollow heads have thick sides and a narrow slit, not a
//    thin ring). The strip, half the ellipse's short semi-axis wide and 0.7 of its long semi-axis long each way, must
//    be mostly paper (at most 0.3 ink); the rest of the ellipse mostly ink (at least 0.8); the ring around it, as for
//    filled heads, mostly not fat ink.
function slit(k: number) {
  const a = T.a * k, b = T.b * k, c = Math.cos(T.th), s = Math.sin(T.th);
  const R = Math.ceil(a + 1), strip: [number, number][] = [], body: [number, number][] = [];
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const u = dx * c + dy * s, v = -dx * s + dy * c;
    if ((u / a) ** 2 + (v / b) ** 2 > 0.95 ** 2) continue;
    if (Math.abs(v) <= 0.25 * b && Math.abs(u) <= 0.7 * a) {
      // With HBAND: where the slit crosses a horizontal band through the centre (0.3 staff spaces high, a line's
      // place when the note sits on a line), anything goes: those pixels are left out of the slit.
      if (process.env.HBAND && Math.abs(dy) <= 0.15 * S) continue;
      strip.push([dx, dy]);
    } else body.push([dx, dy]);
  }
  return { k, strip, body, ring: band(k, 1.2, 1.6) };
}
const SLITS = [0.9, 1, 1.1].map(slit);
if (!MASK && !ONE) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  // (no rule that the middle be paper: a line through a hollow head puts ink exactly there)
  let bestFit: Fit | null = null;
  for (const sh of SLITS) {
    let st = 0;
    for (const [dx, dy] of sh.strip) st += rawAt(x + dx, y + dy);
    const stripFrac = st / sh.strip.length;
    if (stripFrac > 0.3) continue;
    let bo = 0;
    for (const [dx, dy] of sh.body) bo += rawAt(x + dx, y + dy);
    const bodyFrac = bo / sh.body.length;
    if (bodyFrac < 0.8) continue;
    let o = 0;
    for (const [dx, dy] of sh.ring) o += fatAt(x + dx, y + dy);
    const ringFrac = o / sh.ring.length;
    if (ringFrac > RING_MAX) continue;
    const score = bodyFrac - stripFrac - ringFrac;
    if (!bestFit || score > bestFit.score) bestFit = { kind: "hollow", x, y, score, k: sh.k, mx: x, my: y };
  }
  if (bestFit) fits.push(bestFit);
}

// With MASK: one sweep, row by row from the top, left to right in each row. A head found is kept at once (the best
// position of either template within 0.35 staff spaces of where it was first found), and its ellipse (1.1 times
// the fitted size) is marked: from then on its ink doesn't count in the outer ring of any other head. So a head's
// neighbours above it and to its left, found before it, don't count against it; those below and to its right do.
if (MASK) {
  const detected = new Uint8Array(W * H);
  const ringInk = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : fat[y * W + x] && !detected[y * W + x] ? 1 : 0);
  const testFilled = (x: number, y: number) => {
    let best: Fit | null = null;
    if (dist[y * W + x] < CORE) return best;
    for (const sh of shapes) {
      let fin = 0;
      for (const [dx, dy] of sh.inside) fin += fatAt(x + dx, y + dy);
      const inFrac = fin / sh.inside.length;
      if (inFrac < 0.9) continue;
      let fr = 0;
      for (const [dx, dy] of sh.ring) fr += ringInk(x + dx, y + dy);
      const ringFrac = fr / sh.ring.length;
      if (ringFrac > RING_MAX) continue;
      const score = inFrac - ringFrac;
      if (!best || score > best.score) best = { kind: "filled", x, y, score, k: sh.k, mx: x, my: y };
    }
    return best;
  };
  const testSlit = (x: number, y: number) => {
    let best: Fit | null = null;
    // (no rule that the middle be paper)
    for (const sh of SLITS) {
      let st = 0;
      for (const [dx, dy] of sh.strip) st += rawAt(x + dx, y + dy);
      const stripFrac = st / sh.strip.length;
      if (stripFrac > 0.3) continue;
      let bo = 0;
      for (const [dx, dy] of sh.body) bo += rawAt(x + dx, y + dy);
      const bodyFrac = bo / sh.body.length;
      if (bodyFrac < 0.8) continue;
      let o = 0;
      for (const [dx, dy] of sh.ring) o += ringInk(x + dx, y + dy);
      const ringFrac = o / sh.ring.length;
      if (ringFrac > RING_MAX) continue;
      const score = bodyFrac - stripFrac - ringFrac;
      if (!best || score > best.score) best = { kind: "hollow", x, y, score, k: sh.k, mx: x, my: y };
    }
    return best;
  };
  const test = (x: number, y: number) => {
    const f = testFilled(x, y), h = testSlit(x, y);
    return f && h ? (f.score >= h.score ? f : h) : f ?? h;
  };
  const M = Math.ceil(0.35 * S);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (detected[y * W + x]) continue;
    if (!test(x, y)) continue;
    let best: Fit | null = null;
    for (let yy = y - M; yy <= y + M; yy++) for (let xx = x - M; xx <= x + M; xx++) {
      if (xx < 0 || yy < 0 || xx >= W || yy >= H || detected[yy * W + xx]) continue;
      const f = test(xx, yy);
      if (f && (!best || f.score > best.score)) best = f;
    }
    if (!best) continue;
    if (best.kind === "filled") {
      let n = 0, sx = 0, sy = 0;
      for (const [dx, dy] of band(best.k * 1.1, 0, 1)) if (fatAt(best.mx + dx, best.my + dy)) { n++; sx += best.mx + dx; sy += best.my + dy; }
      best.x = sx / n; best.y = sy / n;
    }
    for (const [dx, dy] of band(best.k * 1.1, 0, 1)) {
      const X = best.mx + dx, Y = best.my + dy;
      if (X >= 0 && Y >= 0 && X < W && Y < H) detected[Y * W + X] = 1;
    }
    fits.push(best);
  }
}

// With ONE and SLITONE: the same, but the don't-care zone is the slit template's slit, and the body the rest of
// its ellipse.
// With ONE: a single template for every notehead, filled or hollow, in a space or on a line (the project owner's
// third option): the band of the ellipse from 0.55 to 0.95 of its size must be mostly ink (at least 0.8, on the image
// without hole filling), its middle (inside 0.55) is ignored, whatever is there, and the ring around it (1.2 to 1.6)
// holds at most RING_MAX fat ink. Every position is tried (a quick look at 8 points of the band first); the passing
// positions are grouped into heads, best first; a head's centre is the mean of its positions scoring within 0.03 of
// its best (a filled head lets the template shift a little without losing anything; the mean is its middle).
const BODY_MIN = Number(process.env.BODY_MIN ?? 0.8);
type Pass = { x: number; y: number; k: number; score: number };
const passes: Pass[] = [];
if (ONE) {
  const ONES = [0.9, 1, 1.1].map((k) => ({ k, body: process.env.SLITONE ? slit(k).body : band(k, 0.55, 0.95), ring: band(k, 1.2, 1.6),
    probe: Array.from({ length: 8 }, (_, i) => { const t = (i * Math.PI) / 4, u = 0.75 * T.a * k * Math.cos(t), v = 0.75 * T.b * k * Math.sin(t); return [Math.round(u * Math.cos(T.th) - v * Math.sin(T.th)), Math.round(u * Math.sin(T.th) + v * Math.cos(T.th))] as [number, number]; }) }));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let best: Pass | null = null;
    for (const sh of ONES) {
      let q = 0;
      for (const [dx, dy] of sh.probe) q += rawAt(x + dx, y + dy);
      if (q < Number(process.env.PROBES ?? 6)) continue;
      let bo = 0;
      for (const [dx, dy] of sh.body) bo += rawAt(x + dx, y + dy);
      const bodyFrac = bo / sh.body.length;
      if (bodyFrac < BODY_MIN) continue;
      let o = 0;
      for (const [dx, dy] of sh.ring) o += fatAt(x + dx, y + dy);
      const ringFrac = o / sh.ring.length;
      if (ringFrac > RING_MAX) continue;
      const score = bodyFrac - ringFrac;
      if (!best || score > best.score) best = { x, y, k: sh.k, score };
    }
    if (best) passes.push(best);
  }
  passes.sort((p, q) => q.score - p.score);
  const used = new Uint8Array(passes.length);
  for (let i = 0; i < passes.length; i++) {
    if (used[i]) continue;
    const top = passes[i];
    let n = 0, sx = 0, sy = 0;
    for (let j = i; j < passes.length; j++) {
      if (used[j]) continue;
      const p = passes[j];
      if (Math.hypot(p.x - top.x, p.y - top.y) > 0.9 * Math.max(T.a, T.b)) continue;
      used[j] = 1;
      if (p.score >= top.score - 0.03) { n++; sx += p.x; sy += p.y; }
    }
    fits.push({ kind: "filled", x: sx / n, y: sy / n, score: top.score, k: top.k, mx: top.x, my: top.y });
  }
}

// One per head: the best of fits closer than half the template.
fits.sort((p, q) => q.score - p.score);
const kept: Fit[] = [];
for (const f of fits) {
  if (kept.some((g) => Math.hypot(g.x - f.x, g.y - f.y) < Math.max(T.a, T.b) * 0.9)) continue;
  kept.push(f);
}
writeFileSync(outPath, kept.map((f) => `${f.kind} ${f.x.toFixed(1)} ${f.y.toFixed(1)}`).join("\n") + "\n");
console.error(`${kept.length} heads (${kept.filter((f) => f.kind === "hollow").length} hollow by their ring)`);


// Diagnosis (PROBE="x,y;x,y"): the slit template placed by hand near each point: the best position within 0.35
// staff spaces by the score, whatever the limits, with each measure against its limit, and a picture of it.
if (process.env.PROBE) {
  const M = Math.ceil(0.35 * S);
  for (const [i, pt] of process.env.PROBE.split(";").entries()) {
    const [px, py] = pt.split(",").map(Number);
    let best: { x: number; y: number; k: number; st: number; bo: number; ri: number; score: number } | null = null;
    for (let y = py - M; y <= py + M; y++) for (let x = px - M; x <= px + M; x++) for (const sh of SLITS) {
      let st = 0, bo = 0, ri = 0;
      for (const [dx, dy] of sh.strip) st += rawAt(x + dx, y + dy);
      for (const [dx, dy] of sh.body) bo += rawAt(x + dx, y + dy);
      for (const [dx, dy] of sh.ring) ri += fatAt(x + dx, y + dy);
      const r = { x, y, k: sh.k, st: st / sh.strip.length, bo: bo / sh.body.length, ri: ri / sh.ring.length, score: 0 };
      r.score = r.bo - r.st - r.ri;
      if (!best || r.score > best.score) best = r;
    }
    const b = best!;
    console.error(`probe ${i + 1} near (${px}, ${py}): best at (${b.x}, ${b.y}), size ${b.k}: slit ${(b.st * 100).toFixed(0)}% ink (max 30), body ${(b.bo * 100).toFixed(0)}% ink (min 80), outer ring ${(b.ri * 100).toFixed(0)}% fat ink (max ${RING_MAX * 100})`);
    // picture, 8 times enlarged: the image in grey; slit pixels that are ink red, slit paper light blue; body pixels
    // that are paper yellow, body ink dark grey; ring pixels that are fat ink orange, the rest of the ring light orange
    const sh = slit(b.k), Z = 8, R = Math.ceil(T.a * 1.9), Wd = (2 * R + 1) * Z;
    const img = Buffer.alloc(Wd * Wd * 3);
    const cls = new Map<string, string>();
    for (const [dx, dy] of sh.strip) cls.set(`${dx},${dy}`, "strip");
    for (const [dx, dy] of sh.body) cls.set(`${dx},${dy}`, "body");
    for (const [dx, dy] of sh.ring) cls.set(`${dx},${dy}`, "ring");
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const x = b.x + dx, y = b.y + dy, ink = rawAt(x, y), f = fatAt(x, y), c = cls.get(`${dx},${dy}`);
      let col: [number, number, number] = ink ? [90, 90, 90] : [255, 255, 255];
      if (c === "strip") col = ink ? [220, 0, 0] : [170, 220, 250];
      else if (c === "body") col = ink ? [60, 60, 60] : [255, 220, 0];
      else if (c === "ring") col = f ? [255, 120, 0] : ink ? [200, 160, 120] : [255, 225, 190];
      for (let j = 0; j < Z; j++) for (let k = 0; k < Z; k++) {
        const o = 3 * (((dy + R) * Z + j) * Wd + (dx + R) * Z + k);
        img[o] = col[0]; img[o + 1] = col[1]; img[o + 2] = col[2];
      }
    }
    writeFileSync(`${outPath}.probe${i + 1}.ppm`, Buffer.concat([Buffer.from(`P6\n${Wd} ${Wd}\n255\n`), img]));
  }
}

// Debugging pictures: the templates, and the matches drawn on the original image.
const origPath = process.argv[7];
if (origPath) {
  const orig = readFileSync(origPath);
  type RGB = [number, number, number];
  const MAG: RGB = [230, 0, 200], ORA: RGB = [255, 140, 0], CYA: RGB = [0, 170, 230];
  // the templates, 8 times enlarged, side by side
  const Z = 8, half = Math.ceil(T.a * 1.7), cell = 2 * half + 1, TW = cell * Z * 2 + Z * 4, TH = cell * Z;
  const tpl = Buffer.alloc(TW * TH * 3, 255);
  const paint = (img: Buffer, w: number, x: number, y: number, c: RGB) => { const i = 3 * (y * w + x); img[i] = c[0]; img[i + 1] = c[1]; img[i + 2] = c[2]; };
  const block = (ox: number, offs: [number, number][], c: RGB) => {
    for (const [dx, dy] of offs) for (let j = 0; j < Z; j++) for (let i = 0; i < Z; i++) {
      const X = ox + (dx + half) * Z + i, Y = (dy + half) * Z + j;
      if (X >= 0 && Y >= 0 && X < TW && Y < TH) paint(tpl, TW, X, Y, c);
    }
  };
  block(0, band(1, 0, 0.95), MAG); block(0, band(1, 1.2, 1.6), ORA);
  block(cell * Z + Z * 4, slit(1).body, CYA); block(cell * Z + Z * 4, slit(1).strip, [200, 235, 250]); block(cell * Z + Z * 4, band(1, 1.2, 1.6), ORA);
  writeFileSync(`${outPath}.templates.ppm`, Buffer.concat([Buffer.from(`P6\n${TW} ${TH}\n255\n`), tpl]));
  // the matches: outlines where the template matched (before the centre was refined), the centre as a dot
  const ov = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) ov[3 * i] = ov[3 * i + 1] = ov[3 * i + 2] = Math.round(170 + orig[i] / 3);
  const outline = (f: Fit, r: number, c: RGB) => {
    for (const [dx, dy] of band(f.k, r - 1.2 / (T.b * f.k), r)) { const X = f.mx + dx, Y = f.my + dy; if (X >= 0 && Y >= 0 && X < W && Y < H) paint(ov, W, X, Y, c); }
  };
  for (const f of kept) {
    if (f.kind === "filled") { if (ONE && process.env.SLITONE) { for (const [dx, dy] of slit(f.k).strip) { const X = f.mx + dx, Y = f.my + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && orig[Y * W + X] > 128) paint(ov, W, X, Y, [150, 215, 245]); } } else if (ONE) outline(f, 0.55, MAG); outline(f, 0.95, MAG); outline(f, 1.2, ORA); outline(f, 1.6, ORA); }
    else { outline(f, 0.95, CYA); outline(f, 1.2, ORA); outline(f, 1.6, ORA); for (const [dx, dy] of slit(f.k).strip) { const X = f.mx + dx, Y = f.my + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && orig[Y * W + X] > 128) paint(ov, W, X, Y, [150, 215, 245]); } }
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const X = Math.round(f.x) + dx, Y = Math.round(f.y) + dy;
      if (dx * dx + dy * dy <= 4 && X >= 0 && Y >= 0 && X < W && Y < H) paint(ov, W, X, Y, [0, 0, 0]);
    }
  }
  writeFileSync(`${outPath}.overlay.ppm`, Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), ov]));
}
