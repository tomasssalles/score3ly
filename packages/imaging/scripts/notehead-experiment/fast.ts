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
// LINEMASK=file (2026-12-09): the image keeps its staff and ledger lines, and the file marks their own pixels (1, as
// stafflines.ts would erase them). The lines are ignored where it matters instead of removed: the slit template has
// no horizontal band, and line pixels inside its hole count as paper (rawNL); the holes are found with the lines as
// ink (a head in a space keeps its ring whole), and two holes separated only by a line's pixels are one (a head on a
// line).
// NOFILL=1 (2026-12-10): no hole filling: the ink for the templates (and the fat ink) is the image's own; enclosed
// holes are still found and labelled, for the hole measurement
const NOFILL = !!process.env.NOFILL;
const LM: Uint8Array | null = process.env.LINEMASK ? new Uint8Array(readFileSync(process.env.LINEMASK)) : null;
const rawNL = LM ? raw.map((v, i) => (v && !LM[i] ? 1 : 0)) : raw;
const ink = raw.slice();
// CLOSE=r: holes are looked for on the ink closed by a square of r pixels each way (dilated, then eroded), so a hollow
// head whose ring has a crack of up to about 2r pixels still encloses its hole; only the hole is filled, on the ink.
let enc = raw;
if (process.env.CLOSE) {
  const r = Number(process.env.CLOSE), dil = new Uint8Array(W * H), clo = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 0;
    for (let dy = -r; dy <= r && !v; dy++) for (let dx = -r; dx <= r; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && raw[Y * W + X]) { v = 1; break; } }
    dil[y * W + x] = v;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 1;
    for (let dy = -r; dy <= r && v; dy++) for (let dx = -r; dx <= r; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && !dil[Y * W + X]) { v = 0; break; } }
    clo[y * W + x] = v;
  }
  enc = clo;
}
// The filled regions, labelled (for the hole measurement with HOLEV): REGION[p] is the region's index, or -1.
const REGION = new Int32Array(W * H).fill(-1);
const REGIONS: number[][] = [];
const comps: { px: number[]; border: boolean }[] = [], compOf = new Int32Array(W * H).fill(-1);
{
  const seen = new Uint8Array(W * H);
  for (let start = 0; start < W * H; start++) {
    if (enc[start] || seen[start]) continue;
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
        if (!enc[q] && !seen[q]) { seen[q] = 1; region.push(q); }
      }
    }
    if (LM) { comps.push({ px: region, border }); for (const p of region) compOf[p] = comps.length - 1; continue; }
    if (!border && region.length < 0.6 * S * S) { for (const p of region) { if (!NOFILL) ink[p] = 1; REGION[p] = REGIONS.length; } REGIONS.push(region); }
  }
  if (LM) {
    // union the paper components on either side of a run of line pixels (one column), the run joining them
    const parent = comps.map((_, i) => i), extra: number[][] = comps.map(() => []);
    const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const sz = comps.map((c) => c.px.length), bord = comps.map((c) => c.border);
    for (let x = 0; x < W; x++) {
      let y = 0;
      while (y < H) {
        if (!LM[y * W + x]) { y++; continue; }
        let y1 = y;
        while (y1 + 1 < H && LM[(y1 + 1) * W + x]) y1++;
        const a = y > 0 ? compOf[(y - 1) * W + x] : -1, b = y1 < H - 1 ? compOf[(y1 + 1) * W + x] : -1;
        // only while both stay small: a ring lying on a line is marked as line too, and must not join its hole to the
        // staff space beyond
        const small = (r: number) => !bord[r] && sz[r] < 0.6 * S * S;
        if (a >= 0 && b >= 0 && find(a) !== find(b) && small(find(a)) && small(find(b)) && sz[find(a)] + sz[find(b)] + y1 - y + 1 < 0.6 * S * S) {
          const ra = find(a), rb = find(b);
          parent[rb] = ra; for (const p of extra[rb]) extra[ra].push(p);
          sz[ra] += sz[rb] + y1 - y + 1; bord[ra] = bord[ra] || bord[rb];
          for (let r = y; r <= y1; r++) extra[ra].push(r * W + x);
        } else if (a >= 0 && b >= 0 && find(a) === find(b) && small(find(a))) { for (let r = y; r <= y1; r++) extra[find(a)].push(r * W + x); sz[find(a)] += y1 - y + 1; }
        y = y1 + 1;
      }
    }
    const size = new Map<number, number>(), border = new Map<number, boolean>(), members = new Map<number, number[]>();
    comps.forEach((c, i) => { const r = find(i); size.set(r, (size.get(r) ?? 0) + c.px.length); border.set(r, (border.get(r) ?? false) || c.border); if (!members.has(r)) members.set(r, []); members.get(r)!.push(i); });
    for (const [r, n] of size) {
      if (border.get(r) || n + extra[r].length >= 0.6 * S * S) continue;
      const all: number[] = [];
      for (const i of members.get(r)!) for (const p of comps[i].px) all.push(p);
      for (const p of extra[r]) all.push(p);
      for (const p of all) REGION[p] = REGIONS.length; // (not filled into the ink: see below)
      REGIONS.push(all);
    }
    // The ink for the templates is filled as without the mask, on the image without the line pixels: filling every
    // pocket the lines enclose (between lines and bar lines, stems, heads) would make fat ink of them.
    const seen2 = new Uint8Array(W * H);
    for (let start = 0; start < W * H; start++) {
      if (rawNL[start] || seen2[start]) continue;
      const region = [start];
      seen2[start] = 1;
      let border = false;
      for (let k = 0; k < region.length; k++) {
        const p = region[k], x = p % W, y = (p - x) / W;
        if (x === 0 || y === 0 || x === W - 1 || y === H - 1) border = true;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const q = ny * W + nx;
          if (!rawNL[q] && !seen2[q]) { seen2[q] = 1; region.push(q); }
        }
      }
      if (!border && region.length < 0.6 * S * S && !NOFILL) for (const p of region) ink[p] = 1;
    }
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
// The staves (STAVES: JSON, in the image's pixels: each staff's middle row y at column x, its height and angle in
// degrees, the staves script's convention: the row at column x' is y + (x' - x) tan(angle)). Angles are measured and
// applied relative to the nearest staff: a head's tilt is its measured tilt minus its staff's angle, and each staff's
// templates are turned by its angle. Without STAVES, one staff at angle 0.
type Staff = { y: number; x: number; height: number; angle: number };
const STAVES: Staff[] = process.env.STAVES ? JSON.parse(process.env.STAVES) : [{ y: H / 2, x: W / 2, height: 4 * S, angle: 0 }];
const ANG = STAVES.map((st) => (st.angle * Math.PI) / 180);
function nearestStaff(x: number, y: number): number {
  let best = 0, bd = Infinity;
  for (let i = 0; i < STAVES.length; i++) {
    const d = Math.abs(y - (STAVES[i].y + (x - STAVES[i].x) * Math.tan(ANG[i])));
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
const ells: Ell[] = [];
const seedsAt: [number, number, number, number, number][] = [];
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
  seedsAt.push([mx, my, 2 * Math.sqrt(l1), 2 * Math.sqrt(Math.max(l2, 0)), 0.5 * Math.atan2(2 * sxy, sxx - syy) - ANG[nearestStaff(mx, my)]]);
  ells.push({ a: 2 * Math.sqrt(l1), b: 2 * Math.sqrt(Math.max(l2, 0)), th: 0.5 * Math.atan2(2 * sxy, sxx - syy) - ANG[nearestStaff(mx, my)] });
}
const median = (xs: number[]) => { const s = [...xs].sort((p, q) => p - q); return s[Math.floor(s.length / 2)]; };
// TEMPLATE_IN=<file>: the notehead (and the slit) measured elsewhere, e.g. on all systems of the page (written there
// with TEMPLATE_OUT), in staff spaces; else measured here.
const TIN = process.env.TEMPLATE_IN ? JSON.parse(readFileSync(process.env.TEMPLATE_IN, "utf8")) : null;
// SEEDS_DUMP=file: the seeds' centres and semi-axes
if (process.env.SEEDS_DUMP) writeFileSync(process.env.SEEDS_DUMP, JSON.stringify(seedsAt));
// HEAD_IN=<file> (2026-12-10): the head (a, b in staff spaces, th) given, e.g. measured on all pages of a score, and
// the slit measured here against it
const HIN = process.env.HEAD_IN ? JSON.parse(readFileSync(process.env.HEAD_IN, "utf8")) : null;
const T: Ell = TIN ? { a: TIN.a * S, b: TIN.b * S, th: TIN.th } : HIN ? { a: HIN.a * S, b: HIN.b * S, th: HIN.th } : { a: median(ells.map((e) => e.a)), b: median(ells.map((e) => e.b)), th: median(ells.map((e) => e.th)) };
if (TIN) console.error(`template from ${process.env.TEMPLATE_IN}: ${(2 * T.a / S).toFixed(2)} × ${(2 * T.b / S).toFixed(2)} staff spaces, tilt ${((-T.th * 180) / Math.PI).toFixed(1)}° to its staff`);
else console.error(`template from ${ells.length} seeds: ${(2 * T.a / S).toFixed(2)} × ${(2 * T.b / S).toFixed(2)} staff spaces, tilt ${((-T.th * 180) / Math.PI).toFixed(1)}° to its staff (up to the right)`);


const RING_MAX = 0.25;
type Fit = { kind: "filled" | "hollow"; x: number; y: number; score: number; k: number; mx: number; my: number; st?: number };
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
// STROKES=1: beams and long vertical strokes are found first, and no head may be made of their ink.
// - Beams: in each column, the vertical runs of ink between 0.2 staff spaces and the head's height; runs in
//   neighbouring columns are chained when their middles and lengths stay within about 0.1 and 0.15 staff spaces of
//   each other. A chain is a beam when it spans at least 2 staff spaces, its middles lie on a straight line (within 0.1
//   staff spaces) no steeper than 35°, its median run is under 0.9 of the head's height (thinner than a head, which
//   in old prints is not by much), and its runs are evenly long (the middle 80% within 0.25 staff spaces: a head's
//   grow and shrink across it). Never vertical.
// - Vertical strokes: in each column, the vertical runs of ink at least a staff's height long (4 staff spaces: bar
//   lines, thick or thin, and long stems), and of them only the pixels whose horizontal run is at most 0.6 staff
//   spaces: a column through a chord's touching heads (three or four of them can reach a staff's height) is wide
//   across at every head, so it isn't marked; a stem is, except where it joins its head.
// A template's inside (filled) or body (slit) may hold at most 30% stroke ink.
const STROKES = !!process.env.STROKES;
const stroke = new Uint8Array(W * H); // 1 beam, 2 vertical
if (STROKES) {
  // vertical strokes: off unless VSTROKES=1 (the project owner, 2026-12-09: kept for later; meant for heads found in
  // thick bar lines, but stems bothered no one and the rule risks ruling out real heads)
  if (process.env.VSTROKES) for (let x = 0; x < W; x++) {
    let y = 0;
    while (y < H) {
      if (!raw[y * W + x]) { y++; continue; }
      let y1 = y;
      while (y1 + 1 < H && raw[(y1 + 1) * W + x]) y1++;
      if (y1 - y + 1 >= 4 * S) for (let r = y; r <= y1; r++) {
        // ...and only where the ink is thin across: its horizontal run at most 0.6 staff spaces (a head is about 1.5
        // wide, so a column through a chord's touching heads isn't a stroke)
        let a = x, b = x;
        while (a > 0 && raw[r * W + a - 1]) a--;
        while (b < W - 1 && raw[r * W + b + 1]) b++;
        if (b - a + 1 <= 0.6 * S) stroke[r * W + x] = 2;
      }
      y = y1 + 1;
    }
  }
  // beams
  // BEAMS2=1 (2026-12-09): no thickness limit (runs of any length, no median limit), and a chain survives up to
  // max(2, 0.25 staff spaces) columns without a fitting run (where a stem joins, a column's run is longer)
  const BEAMS2 = !!process.env.BEAMS2, GAP = BEAMS2 ? Math.max(2, Math.round(0.25 * S)) : 0;
  type Run = { y0: number; y1: number; x: number };
  type Chain = { x0: number; runs: Run[]; c: number; len: number; last: number };
  const open: Chain[] = [], done: Chain[] = [];
  // LINE_THICK=px (2026-12-11, the project owner): a beam's runs at least twice the staff lines' thickness (else 0.2
  // staff spaces, which was a staff line's thickness on the Bach: its lines passed as beams)
  const LT = Number(process.env.LINE_THICK ?? NaN);
  const minL = isFinite(LT) ? 2 * LT : 0.2 * S, maxL = BEAMS2 ? Infinity : 2 * T.b, dc = Math.max(2, 0.1 * S), dl = Math.max(2, 0.15 * S);
  for (let x = 0; x <= W; x++) {
    const runs: Run[] = [];
    if (x < W) {
      let y = 0;
      while (y < H) {
        if (!raw[y * W + x]) { y++; continue; }
        let y1 = y;
        while (y1 + 1 < H && raw[(y1 + 1) * W + x]) y1++;
        const L = y1 - y + 1;
        if (L >= minL && L <= maxL) runs.push({ y0: y, y1, x });
        y = y1 + 1;
      }
    }
    const used = new Set<number>(), next: Chain[] = [];
    for (const ch of open) {
      let bi = -1, bd = Infinity;
      runs.forEach((r, i) => {
        if (used.has(i)) return;
        const c = (r.y0 + r.y1) / 2, L = r.y1 - r.y0 + 1;
        const d = Math.abs(c - ch.c);
        if (d <= dc && Math.abs(L - ch.len) <= dl && d < bd) { bd = d; bi = i; }
      });
      if (bi < 0) { if (x < W && x - ch.last <= GAP) next.push(ch); else done.push(ch); continue; }
      used.add(bi);
      const r = runs[bi];
      ch.runs.push(r); ch.c = (r.y0 + r.y1) / 2; ch.len = r.y1 - r.y0 + 1; ch.last = x;
      next.push(ch);
    }
    runs.forEach((r, i) => { if (!used.has(i)) next.push({ x0: x, runs: [r], c: (r.y0 + r.y1) / 2, len: r.y1 - r.y0 + 1, last: x }); });
    open.length = 0; open.push(...next);
  }
  let beams = 0;
  const BEAMS3 = !!process.env.BEAMS3;
  if (process.env.BEAMDBG) { const [bx0, bx1, by0, by1] = process.env.BEAMDBG.split(",").map(Number); for (const ch of done) { if (ch.x0 > bx1 || ch.last < bx0 || ch.c < by0 || ch.c > by1 || ch.last - ch.x0 + 1 < 0.5 * S) continue; const ls = ch.runs.map((r) => r.y1 - r.y0 + 1).sort((a, b) => a - b); console.error(`chain x ${ch.x0}..${ch.last} (span ${((ch.last - ch.x0 + 1) / S).toFixed(2)} sp, ${ch.runs.length} runs), runs median ${(ls[Math.floor(ls.length / 2)] / S).toFixed(2)} sp, max ${(ls[ls.length - 1] / S).toFixed(2)} sp, middle y ${((ch.runs[0].y0 + ch.runs[0].y1) / 2).toFixed(0)}..${ch.c.toFixed(0)}`); } }
  for (const ch of done) {
    if (BEAMS3) break;
    const n = ch.runs.length;
    if (ch.last - ch.x0 + 1 < 2 * S) continue;
    const inDbg = process.env.BEAMDBG && (() => { const [bx0, bx1, by0, by1] = process.env.BEAMDBG!.split(",").map(Number); return !(ch.x0 > bx1 || ch.last < bx0 || ch.c < by0 || ch.c > by1); })();
    const xs = ch.runs.map((r) => r.x), cs = ch.runs.map((r) => (r.y0 + r.y1) / 2);
    const mx = xs.reduce((a, b) => a + b) / n, my = cs.reduce((a, b) => a + b) / n;
    let sxy = 0, sxx = 0;
    for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (cs[i] - my); sxx += (xs[i] - mx) ** 2; }
    const m = sxy / sxx;
    if (Math.abs(m) > Math.tan((35 * Math.PI) / 180)) continue;
    let res = 0;
    for (let i = 0; i < n; i++) res += (cs[i] - (my + m * (xs[i] - mx))) ** 2;
    if (inDbg) { const l = ch.runs.map((r) => r.y1 - r.y0 + 1).sort((a, b) => a - b); console.error(`  tests x ${ch.x0}..${ch.last}: slope ${(Math.atan(m) * 180 / Math.PI).toFixed(1)}°, off the line ${(Math.sqrt(res / n) / S).toFixed(3)} sp (max 0.1), thickness spread ${((l[Math.floor(0.9 * (n - 1))] - l[Math.floor(0.1 * (n - 1))]) / S).toFixed(2)} sp (max 0.25)`); }
    if (Math.sqrt(res / n) > 0.1 * S) continue;
    const lens = ch.runs.map((r) => r.y1 - r.y0 + 1).sort((a, b) => a - b);
    // thinner than the page's head (its short axis), and evenly thick (a head's runs grow and shrink across it)
    if (!BEAMS2 && lens[Math.floor(n / 2)] > 0.9 * 2 * T.b) continue;
    if (lens[Math.floor(0.9 * (n - 1))] - lens[Math.floor(0.1 * (n - 1))] > 0.25 * S) continue;
    beams++;
    ch.runs.forEach((r) => { for (let y = r.y0; y <= r.y1; y++) if (!stroke[y * W + r.x]) stroke[y * W + r.x] = 1; });
  }
  // BEAMS3=1 (2026-12-12, the project owner's idea 1): a beam's top and bottom edges followed independently. Each
  // column's run of ink (at least minL long) that overlaps the band between a chain's two predicted edges gives a point
  // for each edge: its top and its bottom. Each point is good when within B3_TOL (0.15 staff spaces) of its edge's
  // prediction (a line fitted to the edge's good points of the last 2 staff spaces, or its last point while it has
  // fewer than 2). A stem, a head or a staff line merging with the beam moves one edge's point only, so the other
  // edge keeps counting; a run that matches neither edge isn't taken. Each edge counts the columns since its last good
  // point; when either passes B3_GAP (1 staff space) the chain ends, and the run it held in that column is free to
  // start a new chain. A chain starts from any run not taken, at most 5 staff spaces long. Before it is judged, a chain
  // is followed backwards from its start (see backwards). Its extent runs from the first to the last column where
  // either edge has a good point; it is cut where a window of 1 staff space (B3_WIN) has fewer than half (B3_SHARE) of
  // its columns good on either edge, and each piece left is a beam when: it spans at least 2 staff spaces; each edge's
  // points lie on a line (within 0.1 staff spaces); the two lines are roughly parallel (slopes within 0.05) and no
  // steeper than 35 degrees; their distance is at least minL and at most 5 staff spaces (5 thick beams in a poor scan)
  // at both ends. What is marked: the ink between the two fitted lines.
  if (BEAMS3) {
    const tol = Number(process.env.B3_TOL ?? 0.15) * S, allow = Number(process.env.B3_GAP ?? 1) * S, startMax = 5 * S, win = 2 * S;
    type P = [number, number];
    type E = { pts: P[]; miss: number };
    type C3 = { top: E; bot: E; x0: number };
    const predict = (e: E, x: number) => {
      const ps = e.pts.filter((p) => p[0] >= x - win);
      if (ps.length < 2) return e.pts[e.pts.length - 1][1];
      const n = ps.length, mx = ps.reduce((a, p) => a + p[0], 0) / n, my = ps.reduce((a, p) => a + p[1], 0) / n;
      let sxy = 0, sxx = 0;
      for (const p of ps) { sxy += (p[0] - mx) * (p[1] - my); sxx += (p[0] - mx) ** 2; }
      return sxx ? my + (sxy / sxx) * (x - mx) : my;
    };
    const fit = (ps: P[]) => {
      const n = ps.length, mx = ps.reduce((a, p) => a + p[0], 0) / n, my = ps.reduce((a, p) => a + p[1], 0) / n;
      let sxy = 0, sxx = 0;
      for (const p of ps) { sxy += (p[0] - mx) * (p[1] - my); sxx += (p[0] - mx) ** 2; }
      const m = sxx ? sxy / sxx : 0;
      const rms = Math.sqrt(ps.reduce((a, p) => a + (p[1] - (my + m * (p[0] - mx))) ** 2, 0) / n);
      return { m, at: (x: number) => my + m * (x - mx), rms };
    };
    // A chain is judged in pieces (fix 1, 2026-12-12): see keep below; each stretch of columns kept is judged on its own.
    // B3_GROUPS=1 (2026-12-12, the project owner's idea 2): groups of parallel beams, whose gaps are often closed in
    // places. Besides its runs of ink, a column offers groups: runs at least minL long separated by gaps of paper of at
    // most B3_GAPMAX line thicknesses (2.5; narrower than a beam), joined into one run. A chain may follow a group as it
    // follows a run, its edges the group's outer ones. See paperOk for the check of the paper inside a group.
    const GROUPS = !!process.env.B3_GROUPS, gapMax = Number(process.env.B3_GAPMAX ?? 2.5) * (isFinite(LT) ? LT : 0.2 * S);
    const colRuns = (x: number) => {
      const all: Run[] = [];
      let y = 0;
      while (y < H) {
        if (!raw[y * W + x]) { y++; continue; }
        let y1 = y;
        while (y1 + 1 < H && raw[(y1 + 1) * W + x]) y1++;
        all.push({ y0: y, y1, x });
        y = y1 + 1;
      }
      const runs = all.filter((r) => r.y1 - r.y0 + 1 >= minL);
      if (GROUPS) for (let i = 0; i < all.length; i++) {
        if (all[i].y1 - all[i].y0 + 1 < minL) continue;
        let j = i;
        while (j + 1 < all.length && all[j + 1].y1 - all[j + 1].y0 + 1 >= minL && all[j + 1].y0 - all[j].y1 - 1 <= gapMax) j++;
        if (j > i) runs.push({ y0: all[i].y0, y1: all[j].y1, x });
        i = j;
      }
      return runs;
    };
    // The run a chain takes in a column: among those overlapping the band between its predicted edges, the one that
    // matches more of its edges (within tol), then the one that overlaps it most; -1 when none matches either edge.
    const pick = (runs: Run[], pt: number, pb: number) => {
      let bi = -1, bm = 0, bo = 0;
      runs.forEach((r, i) => {
        const o = Math.min(r.y1, pb) - Math.max(r.y0, pt);
        if (o <= 0) return;
        const m = (Math.abs(r.y0 - pt) <= tol ? 1 : 0) + (Math.abs(r.y1 - pb) <= tol ? 1 : 0);
        if (m > bm || (m === bm && m > 0 && o > bo)) { bi = i; bm = m; bo = o; }
      });
      return bi;
    };
    // The paper inside a piece (between its fitted edges, more than a pixel inside them, and not connected to its top or
    // bottom row) must lie on the gap lines of a
    // group of parallel beams, or be almost none. With the piece's thickness T (at each column), n beams of thickness b
    // and gaps g have T = n b + (n - 1) g, and gap k's middle at k (b + g) - g / 2 from the top edge. For n from 2 to 6
    // and g from 1 px to half a staff space, the share of the paper within B3_PAPERTOL (2 px) of a gap's middle; the
    // best is kept when at least B3_PAPERSHARE (0.9) and b at least minL. With paper under 2% of the band's pixels the
    // piece passes as it is (a beam, or a group with every gap closed: a block of ink no head is made of).
    const paperOk = (x0: number, x1: number, ft: { at: (x: number) => number }, fb: { at: (x: number) => number }, dbg = false) => {
      // paper connected (within the band) to the band's top or bottom row, down to a quarter of the thickness, is a notch
      // in an edge (where a stem or a head meets it), not a gap inside the block: left out
      const top = (x: number) => Math.max(0, Math.ceil(ft.at(x) + 1)), bot = (x: number) => Math.min(H - 1, Math.floor(fb.at(x) - 1));
      const seen = new Set<number>(), notch = new Set<number>();
      for (let x = x0; x <= x1; x++) for (const y0 of [top(x), bot(x)]) {
        const s = y0 * W + x;
        if (raw[s] || seen.has(s)) continue;
        const st = [s]; seen.add(s);
        while (st.length) {
          const q = st.pop()!, qx = q % W, qy = (q - qx) / W;
          // only as deep as a quarter of the thickness: the wedges between two heads joined into a "beam" go deeper
          if (Math.min(qy - ft.at(qx), fb.at(qx) - qy) > Math.max(2, 0.25 * (fb.at(qx) - ft.at(qx)))) continue;
          notch.add(q);
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = qx + dx, ny = qy + dy;
            if (nx < x0 || nx > x1 || ny < top(nx) || ny > bot(nx)) continue;
            const r = ny * W + nx;
            if (!raw[r] && !seen.has(r)) { seen.add(r); st.push(r); }
          }
        }
      }
      const offs: [number, number][] = [];  // [offset from the top edge, thickness T] per paper pixel
      let area = 0;
      for (let x = x0; x <= x1; x++) {
        const a = ft.at(x), b = fb.at(x), T = b - a;
        for (let y = top(x); y <= bot(x); y++) { area++; if (!raw[y * W + x] && !notch.has(y * W + x)) offs.push([y - a, T]); }
      }
      if (dbg) { // the band, row by row from the top edge: # ink, n a notch left out, o paper counted
        const rows: string[] = [];
        for (let r = 0; r <= Math.ceil(fb.at(x0) - ft.at(x0)) + 1; r++) { let s = ""; for (let x = x0; x <= x1; x++) { const y = Math.round(ft.at(x)) + r; if (y > fb.at(x) || y < 0 || y >= H) { s += " "; continue; } const i = y * W + x; s += raw[i] ? "#" : notch.has(i) ? "n" : y < top(x) || y > bot(x) ? "-" : "o"; } rows.push(s); }
        console.error(rows.map((s) => "    | " + s).join("\n")); }
      if (offs.length <= 0.02 * area) return { ok: true, n: 1, why: `paper ${(offs.length / Math.max(1, area)).toFixed(3)}` };
      const tolP = Number(process.env.B3_PAPERTOL ?? 2), need = Number(process.env.B3_PAPERSHARE ?? 0.9);
      let best = { share: 0, n: 0, g: 0 };
      for (let n = 2; n <= 6; n++) for (let g = 1; g <= 0.5 * S; g++) {
        let hit = 0, okB = true;
        for (const [d, T] of offs) {
          const bb = (T - (n - 1) * g) / n;
          if (bb < minL) { okB = false; break; }
          const k = Math.round((d + g / 2) / (bb + g));
          if (k >= 1 && k <= n - 1 && Math.abs(d - (k * (bb + g) - g / 2)) <= tolP) hit++;
        }
        if (okB && hit / offs.length > best.share) best = { share: hit / offs.length, n, g };
      }
      const why = `paper ${(offs.length / area).toFixed(3)}, best n ${best.n} g ${best.g}: ${best.share.toFixed(2)} on the gaps`;
      return { ok: best.share >= need, n: best.n, why };
    };
    // A piece: columns lo..hi that no failing window covers; its edges fitted to its good points, the checks made on it
    // whole (one edge may be missing at a few of its columns, as where a stem joins), and the ink between the lines marked.
    const judgePiece = (tp: P[], bp: P[], dbg: boolean, lo: number, hi: number) => {
      const x0 = Math.max(lo, Math.min(tp[0][0], bp[0][0])), x1 = Math.min(hi, Math.max(tp[tp.length - 1][0], bp[bp.length - 1][0]));
      const span = x1 - x0 + 1;
      const say = (why: string, extra = "") => {
        if (!dbg) return;
        const has = (ps: P[]) => { const s = new Set(ps.map((p) => p[0])); return (x: number) => s.has(x); }, ht = has(tp), hb = has(bp);
        console.error(`  piece x ${x0}..${x1} (${(span / S).toFixed(2)} sp): ${why}${extra}`);
        console.error("    top    " + Array.from({ length: Math.max(0, span) }, (_, i) => ht(x0 + i) ? "#" : ".").join(""));
        console.error("    bottom " + Array.from({ length: Math.max(0, span) }, (_, i) => hb(x0 + i) ? "#" : ".").join(""));
      };
      if (span < 2 * S || tp.length < 2 || bp.length < 2) return say("shorter than 2 staff spaces");
      const ft = fit(tp), fb = fit(bp);
      const info = ` (good ${(tp.length / span).toFixed(2)} ${(bp.length / span).toFixed(2)}, rms ${(ft.rms / S).toFixed(3)} ${(fb.rms / S).toFixed(3)}, slopes ${ft.m.toFixed(3)} ${fb.m.toFixed(3)}, thick ${((fb.at(x0) - ft.at(x0)) / S).toFixed(2)} sp)`;
      if (ft.rms > 0.1 * S || fb.rms > 0.1 * S) return say("an edge not straight", info);
      // a short piece (under 3 staff spaces) needs strong evidence: both edges at least 80% good, or one edge clean
      // (rms at most 0.03 staff spaces). Two heads touching in a second pass everything else: their edges are curved
      // on both sides, with misses on both (a beam's ragged edge comes from what touches it on that side only).
      if (span < 3 * S && !(tp.length >= 0.8 * span && bp.length >= 0.8 * span) && Math.min(ft.rms, fb.rms) > 0.03 * S) return say("short, and neither edge clean", info);
      if (Math.abs(ft.m - fb.m) > 0.05) return say("edges not parallel", info);
      if (Math.abs((ft.m + fb.m) / 2) > Math.tan((35 * Math.PI) / 180)) return say("too steep", info);
      if (fb.at(x0) - ft.at(x0) + 1 < minL || fb.at(x1) - ft.at(x1) + 1 < minL) return say("too thin", info);
      if (fb.at(x0) - ft.at(x0) + 1 > 5 * S || fb.at(x1) - ft.at(x1) + 1 > 5 * S) return say("too thick", info);  // 5 thick beams at most
      if (GROUPS) { const pc = paperOk(x0, x1, ft, fb, dbg); if (!pc.ok) return say("paper inside: " + pc.why, info); if (pc.n > 1) say(`a group of ${pc.n} (${pc.why})`); }
      say("BEAM", info);
      beams++;
      for (let x = x0; x <= x1; x++) for (let y = Math.round(ft.at(x)); y <= Math.round(fb.at(x)); y++) if (y >= 0 && y < H && raw[y * W + x] && !stroke[y * W + x]) stroke[y * W + x] = 1;
    };
    // Backwards (2026-12-12, the project owner): a chain's first columns set its expectations, so a beam whose start is
    // disturbed (a stem through it, a neighbour merged with it) is found only from later on. So before it is judged,
    // a chain is followed again from its first column leftwards, against lines fitted to all its good points: each
    // column's run overlapping the band between them gives each edge a good point when within tolerance of its line,
    // until an edge's misses pass the allowance.
    const backwards = (ch: C3) => {
      if (ch.top.pts.length < 2 || ch.bot.pts.length < 2) return;
      const ft = fit(ch.top.pts), fb = fit(ch.bot.pts);
      let mt = 0, mb = 0;
      const addT: P[] = [], addB: P[] = [];
      for (let x = Math.min(ch.top.pts[0][0], ch.bot.pts[0][0]) - 1; x >= 0; x--) {
        const pt = ft.at(x), pb = fb.at(x);
        const rs = colRuns(x), bi = pick(rs, pt, pb), best = bi >= 0 ? rs[bi] : null;
        if (best && Math.abs(best.y0 - pt) <= tol) { addT.push([x, best.y0]); mt = 0; } else mt++;
        if (best && Math.abs(best.y1 - pb) <= tol) { addB.push([x, best.y1]); mb = 0; } else mb++;
        if (mt > allow || mb > allow) break;
      }
      ch.top.pts = addT.reverse().concat(ch.top.pts); ch.bot.pts = addB.reverse().concat(ch.bot.pts);
    };
    // Consensus (2026-12-12): the forward pass judges each column against what came before it, so a wrong first point
    // (a stem's cut-off corner) misleads the columns after it. So, after the passes, every column from the chain's
    // first to its last is judged again against lines fitted to the good points within win (2 staff spaces) on either
    // side of it: the run taken (pick) and each edge good or not, as in the forward pass.
    const refine = (ch: C3) => {
      const T = ch.top.pts, B = ch.bot.pts;
      if (T.length < 2 || B.length < 2) return;
      const xa = Math.min(T[0][0], B[0][0]), xb = Math.max(T[T.length - 1][0], B[B.length - 1][0]);
      const localAt = (ps: P[], x: number) => {
        let near = ps.filter((p) => Math.abs(p[0] - x) <= win);
        if (near.length < 2) near = ps;
        return fit(near).at(x);
      };
      const nT: P[] = [], nB: P[] = [];
      for (let x = xa; x <= xb; x++) {
        const pt = localAt(T, x), pb = localAt(B, x);
        const rs = colRuns(x), bi = pick(rs, pt, pb);
        if (bi < 0) continue;
        if (Math.abs(rs[bi].y0 - pt) <= tol) nT.push([x, rs[bi].y0]);
        if (Math.abs(rs[bi].y1 - pb) <= tol) nB.push([x, rs[bi].y1]);
      }
      if (nT.length && nB.length) { ch.top.pts = nT; ch.bot.pts = nB; }
    };
    const judge = (ch: C3) => {
      backwards(ch);
      refine(ch);
      const tp0 = ch.top.pts, bp0 = ch.bot.pts;
      // the extent: from the first to the last column where either edge has a good point; the windows decide the rest
      const x0 = Math.min(tp0[0][0], bp0[0][0]), x1 = Math.max(tp0[tp0.length - 1][0], bp0[bp0.length - 1][0]);
      const span = x1 - x0 + 1;
      // B3DBG="x0,x1,y0,y1": every chain over 0.5 staff spaces in that box, its pieces, their verdicts and edges
      const dbg = (() => { if (!process.env.B3DBG || span < 0.5 * S) return false; const [a0, a1, c0, c1] = process.env.B3DBG.split(",").map(Number); return x1 >= a0 && x0 <= a1 && tp0[0][1] <= c1 && bp0[0][1] >= c0; })();
      if (dbg) console.error(`chain x ${x0}..${x1} (${(span / S).toFixed(2)} sp) y ${tp0[0][1]}..${bp0[0][1]}`);
      if (span < 2 * S) { if (dbg) console.error("  shorter than 2 staff spaces"); return; }
      // every window of B3_WIN (1 staff space): at least B3_SHARE (half) of its columns good, on each edge
      const wn = Math.round(Number(process.env.B3_WIN ?? 1) * S), share = Number(process.env.B3_SHARE ?? 0.5);
      const gt = new Uint8Array(span), gb = new Uint8Array(span);
      for (const p of tp0) gt[p[0] - x0] = 1;
      for (const p of bp0) gb[p[0] - x0] = 1;
      // a column is kept when some window containing it passes, and isn't in a run of misses on either edge longer than
      // the misses a window allows (those runs are cut out, exactly: a gap splits the chain where it is)
      const keep = new Uint8Array(span);
      let ct = 0, cb = 0;
      for (let i = 0; i < span; i++) {
        ct += gt[i]; cb += gb[i];
        if (i >= wn) { ct -= gt[i - wn]; cb -= gb[i - wn]; }
        if (i >= wn - 1 && ct >= share * wn && cb >= share * wn) keep.fill(1, i - wn + 1, i + 1);
      }
      const maxMiss = Math.floor((1 - share) * wn);
      for (const g of [gt, gb]) for (let i = 0; i < span; ) {
        if (g[i]) { i++; continue; }
        let j = i; while (j + 1 < span && !g[j + 1]) j++;
        if (j - i + 1 > maxMiss) keep.fill(0, i, j + 1);
        i = j + 1;
      }
      if (dbg) { console.error("  windows " + Array.from(keep, (k) => k ? "+" : "-").join(""));
        console.error("  top     " + Array.from(gt, (k) => k ? "#" : ".").join("")); console.error("  bottom  " + Array.from(gb, (k) => k ? "#" : ".").join("")); }
      for (let i = 0; i < span; ) {
        if (!keep[i]) { i++; continue; }
        let j = i; while (j + 1 < span && keep[j + 1]) j++;
        const tp = tp0.filter((p) => p[0] >= x0 + i && p[0] <= x0 + j), bp = bp0.filter((p) => p[0] >= x0 + i && p[0] <= x0 + j);
        if (tp.length && bp.length) judgePiece(tp, bp, dbg, x0 + i, x0 + j);
        i = j + 1;
      }
    };
    let open3: C3[] = [];
    for (let x = 0; x <= W; x++) {
      const runs: Run[] = x < W ? colRuns(x) : [];
      const used = new Set<number>(), next: C3[] = [];
      for (const ch of open3) {
        const pt = predict(ch.top, x), pb = predict(ch.bot, x);
        let bi = pick(runs, pt, pb);  // (runs are shared: two chains may follow the same run, e.g. one edge each)
        const okT = bi >= 0 && Math.abs(runs[bi].y0 - pt) <= tol, okB = bi >= 0 && Math.abs(runs[bi].y1 - pb) <= tol;
        if (okT) { ch.top.pts.push([x, runs[bi].y0]); ch.top.miss = 0; } else ch.top.miss++;
        if (okB) { ch.bot.pts.push([x, runs[bi].y1]); ch.bot.miss = 0; } else ch.bot.miss++;
        if (!okT && !okB) bi = -1;  // a run that matches neither edge isn't taken: another chain may start from it
        if (x >= W || ch.top.miss > allow || ch.bot.miss > allow) { judge(ch); continue; }  // its run stays free
        if (bi >= 0) used.add(bi);
        next.push(ch);
      }
      runs.forEach((r, i) => { if (!used.has(i) && r.y1 - r.y0 + 1 <= startMax) next.push({ x0: x, top: { pts: [[x, r.y0]], miss: 0 }, bot: { pts: [[x, r.y1]], miss: 0 } }); });
      open3 = next;
    }
  }
  console.error(`strokes: ${beams} beams`);
  if (process.env.STROKES_PIC) {
    const img = Buffer.alloc(W * H * 3);
    for (let i = 0; i < W * H; i++) {
      const c = stroke[i] === 1 ? [255, 140, 0] : stroke[i] === 2 ? [0, 120, 255] : raw[i] ? [90, 90, 90] : [255, 255, 255];
      img[3 * i] = c[0]; img[3 * i + 1] = c[1]; img[3 * i + 2] = c[2];
    }
    writeFileSync(process.env.STROKES_PIC, Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), img]));
  }
}
const isStroke = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) isStroke[i] = stroke[i] ? 1 : 0;
const fatNS = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) fatNS[i] = fat[i] && !isStroke[i] ? 1 : 0;
// FAT_PIC=file: the fat ink (white on black), for diagnosis
if (process.env.FAT_PIC) writeFileSync(process.env.FAT_PIC, Buffer.concat([Buffer.from(`P5\n${W} ${H}\n255\n`), Buffer.from(fat.map((v) => (v ? 0 : 255)))]));
const PRAW = runningCounts(raw), PSTRIP = runningCounts(rawNL), PFAT = runningCounts(fat), PSTR = runningCounts(isStroke), PFATNS = runningCounts(fatNS);
const STROKE_MAX = 0.3;
// EDGE=1: the edge test. From the fitted centre, in 16 directions around the template's ellipse, the ink (holes
// filled) is followed outwards until it turns to paper; the direction agrees when that happens between 0.8 and 1.25
// times the ellipse's radius in that direction. A head's outline agrees almost all round (its stem and a chord's
// touching neighbours take a few directions); a blob that only happens to fill the ellipse (a rest's hook, a flag,
// a beam's end) runs on or stops short in more. At least EDGE_MIN (12) of 16 must agree. For the slit template
// the walk starts at 0.75 of the radius, beyond the hole.
// EDGE3=1: EDGE2's test (below) during the matching instead of after it: a direction whose ink runs on past 1.25
// is ignored if, along that ink (from 1.25 to 2.5), it reaches a head accepted in an earlier pass (masked, or within
// 1.5 of its ellipse), a staff or ledger line's row, or a thin vertical stroke. In pass 1 no head is accepted yet,
// so a chord's heads that touch can fail there and be found in a later pass, next to a masked neighbour.
const EDGE3 = !!process.env.EDGE3;
const EDGE = !!process.env.EDGE || EDGE3, EDGE_MIN = Number(process.env.EDGE_MIN ?? 12);
const ACCEPTED: Fit[] = [];
let MASKED: Uint8Array | null = null;
const onLineG = (x: number, y: number) => STAVES.some((st, i) => {
  const sp = st.height / 4, mid = st.y + (x - st.x) * Math.tan(ANG[i]);
  const k = Math.round((y - mid) / sp);
  if (Math.abs(k) > 8) return false;
  return Math.abs(y - (mid + k * sp)) <= Math.max(1.5, 0.12 * sp);
});
const thinVerticalG = (x: number, y: number) => {
  if (!raw[y * W + x]) return false;
  let a = x, b = x, c = y, d = y;
  while (a > 0 && raw[y * W + a - 1]) a--;
  while (b < W - 1 && raw[y * W + b + 1]) b++;
  while (c > 0 && raw[(c - 1) * W + x]) c--;
  while (d < H - 1 && raw[(d + 1) * W + x]) d++;
  return b - a + 1 <= 0.3 * S && d - c + 1 >= S;
};
const nearAccepted = (X: number, Y: number) => ACCEPTED.some((g) => {
  if (Math.abs(X - g.mx) > 3 * T.a * g.k || Math.abs(Y - g.my) > 3 * T.a * g.k) return false;
  const c = Math.cos(T.th + ANG[g.st ?? 0]), s = Math.sin(T.th + ANG[g.st ?? 0]), dx = X - g.mx, dy = Y - g.my;
  const u = dx * c + dy * s, v = -dx * s + dy * c;
  return (u / (T.a * g.k)) ** 2 + (v / (T.b * g.k)) ** 2 <= 1.5 ** 2;
});
function edgeOk(cx: number, cy: number, k: number, st: number, from: number): boolean {
  if (!EDGE) return true;
  const a = T.a * k, b = T.b * k, c = Math.cos(T.th + ANG[st]), sn = Math.sin(T.th + ANG[st]);
  if (EDGE3) {
    let agree = 0, counted = 0;
    for (let i = 0; i < 16; i++) {
      const ph = (i * Math.PI) / 8, ux = a * Math.cos(ph), vy = b * Math.sin(ph);
      const dx = ux * c - vy * sn, dy = ux * sn + vy * c;
      const pt = (r: number): [number, number] => [Math.round(cx + r * dx), Math.round(cy + r * dy)];
      const at = (r: number) => { const [X, Y] = pt(r); return X >= 0 && Y >= 0 && X < W && Y < H && ink[Y * W + X] === 1; };
      let q = Math.round(from * 20);
      while (q <= 20 && !at(q / 20)) q++;
      while (q <= 32 && at(q / 20)) q++;
      const r = q / 20;
      if (r >= 0.8 && r <= 1.25) { agree++; counted++; continue; }
      if (r > 1.25) {
        let excuse = false;
        for (let q2 = 25; q2 <= 50 && !excuse; q2++) {
          const [X, Y] = pt(q2 / 20);
          if (X < 0 || Y < 0 || X >= W || Y >= H || ink[Y * W + X] !== 1) break;
          excuse = (MASKED !== null && MASKED[Y * W + X] === 1) || nearAccepted(X, Y) || onLineG(X, Y) || thinVerticalG(X, Y);
        }
        if (excuse) continue;
      }
      counted++;
    }
    if (process.env.EDGEDBG) { const [qx, qy] = process.env.EDGEDBG.split(",").map(Number); if (Math.abs(cx - qx) <= 4 && Math.abs(cy - qy) <= 4) console.error(`edge3 at (${cx}, ${cy}) size ${k} from ${from}: ${agree}/${counted}`); }
    return counted >= 6 && agree >= 0.75 * counted;
  }
  let agree = 0;
  for (let i = 0; i < 16; i++) {
    const ph = (i * Math.PI) / 8, ux = a * Math.cos(ph), vy = b * Math.sin(ph);
    const dx = ux * c - vy * sn, dy = ux * sn + vy * c;
    const at = (r: number) => { const X = Math.round(cx + r * dx), Y = Math.round(cy + r * dy); return X >= 0 && Y >= 0 && X < W && Y < H && ink[Y * W + X] === 1; };
    let r = from;
    while (r <= 1.0 && !at(r)) r += 0.05; // (the slit template: past any paper of the hole)
    while (r <= 1.6 && at(r)) r += 0.05;
    if (r >= 0.8 && r <= 1.25) agree++;
  }
  return agree >= EDGE_MIN;
}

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
function band(k: number, r0: number, r1: number, st = 0): [number, number][] {
  const a = T.a * k, b = T.b * k, c = Math.cos(T.th + ANG[st]), s = Math.sin(T.th + ANG[st]);
  const R = Math.ceil(a * r1 + 1), out: [number, number][] = [];
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const u = dx * c + dy * s, v = -dx * s + dy * c;
    const r = Math.sqrt((u / a) ** 2 + (v / b) ** 2);
    if (r >= r0 && r <= r1) out.push([dx, dy]);
  }
  return out;
}
// The slit template's zones (as in templates.ts with HBAND).
function slit(k: number, st = 0, hband = !LM) {
  const a = T.a * k, b = T.b * k, c = Math.cos(T.th + ANG[st]), s = Math.sin(T.th + ANG[st]);
  const R = Math.ceil(a + 1), strip: [number, number][] = [], body: [number, number][] = [];
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const u = dx * c + dy * s, v = -dx * s + dy * c;
    if ((u / a) ** 2 + (v / b) ** 2 > 0.95 ** 2) continue;
    if (HOLE) {
      // the measured hole: inside 0.9 of it is the slit, outside 1.1 of it the body, the edge between them ignored
      const ch = Math.cos(HOLE.th + ANG[st]), sh = Math.sin(HOLE.th + ANG[st]);
      const uh = dx * ch + dy * sh, vh = -dx * sh + dy * ch;
      const rh = Math.sqrt((uh / (HOLE.a * k)) ** 2 + (vh / (HOLE.b * k)) ** 2);
      if (rh <= 0.9) { if (!hband || Math.abs(dy) > 0.15 * S) strip.push([dx, dy]); }
      else if (rh >= 1.1) body.push([dx, dy]);
      continue;
    }
    if (Math.abs(v) <= 0.25 * b && Math.abs(u) <= 0.7 * a) {
      if (hband && Math.abs(dy) <= 0.15 * S) continue;
      strip.push([dx, dy]);
    } else body.push([dx, dy]);
  }
  return { k, strip: zone(strip), body: zone(body), ring: zone(band(k, 1.2, 1.6, st)) };
}

// Filled heads: the same positions and limits as templates.ts.
const SHAPES = STAVES.map((_, st) => [0.9, 1, 1.1].map((k) => ({ k, inside: zone(band(k, 0, 0.95, st)), ring: zone(band(k, 1.2, 1.6, st)) })));
const shapes = SHAPES[0];
const step = Math.max(1, Math.round(S / 10));
// The ring tests read PR: the fat ink's running counts, or with PASSES, those of the fat ink outside heads found.
// (stroke ink does count in the outer ring: discounting it let an undetected beam beside a detected one pass)
let PR = PFAT;
// BODYFREE=1 (2026-12-10, decided by the project owner): from pass 2 on, a template's body may only count ink that no
// head found before uses: each found head's ellipse (inside 0.95) is taken out of the body tests' counts (PF for the
// filled template, PB for the slit's body). Real heads touch but don't overlap, so a head that needs a neighbour's ink
// to pass isn't one. (Heads found in the same pass may still share ink: see the task.)
let PF = PFAT, PB = PRAW;
// ACCIDENTALS=file (2026-12-11, the plan "Detecting accidentals", step 3): accidentals found first (accidentals-match.ts's
// output for this image), those that match clearly (ink zone at least ACC_INK, 0.9; paper zone at most ACC_PAPER, 0.08;
// surroundings at most ACC_ISO, 0.2) taken as accidentals: their ink (the image's ink on their template, widened by a
// pixel) is no head's: a filled template's inside and a slit template's body don't count it, from pass 1 on (and with
// BODYFREE, it starts out used). The ring and the slit still see it as ink.
const ACC = new Uint8Array(W * H);
if (process.env.ACCIDENTALS) {
  const A = JSON.parse(readFileSync(process.env.ACCIDENTALS, "utf8"));
  const ai = Number(process.env.ACC_INK ?? 0.9), ap = Number(process.env.ACC_PAPER ?? 0.08), as = Number(process.env.ACC_ISO ?? 0.2);
  const T = new Map<string, [number, number][]>(A.tpls.map((t: { kind: string; k: number; ink: [number, number][] }) => [`${t.kind}/${t.k}`, t.ink]));
  let n = 0;
  for (const m of A.matches) {
    if (m.ink < ai || m.paper > ap || m.iso > as) continue;
    n++;
    for (const [a, b] of T.get(`${m.kind}/${m.k}`)!) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const X = m.x + a + dx, Y = m.y + b + dy;
      if (X >= 0 && Y >= 0 && X < W && Y < H && raw[Y * W + X]) ACC[Y * W + X] = 1;
    }
  }
  PF = runningCounts(fat.map((v, i) => (v && !ACC[i] ? 1 : 0)));
  PB = runningCounts(raw.map((v, i) => (v && !ACC[i] ? 1 : 0)));
  console.error(`accidentals: ${n} taken, ${ACC.reduce((a, v) => a + v, 0)} px`);
}
function testFilled(x: number, y: number): Fit | null {
  const st = nearestStaff(x, y);
  let bestFit: { x: number; y: number; score: number; k: number } | null = null;
  for (const sh of SHAPES[st]) {
    const fin = count(PF, sh.inside, x, y, 0.9 * sh.inside.n, NaN);
    if (fin < 0 || fin / sh.inside.n < 0.9) continue;
    if (STROKES) { const si = count(PSTR, sh.inside, x, y, NaN, STROKE_MAX * sh.inside.n); if (si < 0 || si / sh.inside.n > STROKE_MAX) continue; }
    const fr = count(PR, sh.ring, x, y, NaN, RING_MAX * sh.ring.n);
    if (fr < 0 || fr / sh.ring.n > RING_MAX) continue;
    if (!edgeOk(x, y, sh.k, st, 0)) continue;
    const score = fin / sh.inside.n - fr / sh.ring.n;
    if (!bestFit || score > bestFit.score) bestFit = { x, y, score, k: sh.k };
  }
  if (!bestFit) return null;
  let n = 0, sx = 0, sy = 0;
  for (const [dx, dy] of band(bestFit.k * 1.1, 0, 1, st)) if (fatAt(x + dx, y + dy)) { n++; sx += x + dx; sy += y + dy; }
  return { kind: "filled", x: sx / n, y: sy / n, score: bestFit.score, k: bestFit.k, mx: x, my: y, st };
}
// CLUSTERS: see below (candFilled, candSlit).
const CLUSTERS = !!process.env.CLUSTERS, CL_RING = Number(process.env.CL_RING ?? 0.6);
type Cand = Fit & { inside: number };
const cands0: Cand[] = [];
// NEAR_OUT=file (2026-12-10): near misses of pass 1, for tuning: positions where a template fails, but by little
// (filled: inside at least 0.8 fat ink, ring at most 0.35; slit: body at least 0.7, slit at most 0.4 ink, ring at
// most 0.35), with all their measures; the best per 0.35 staff spaces kept.
const NEAR = !!process.env.NEAR_OUT;
const nears: { kind: string; x: number; y: number; k: number; st: number; m: Record<string, number>; score: number }[] = [];
for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) {
  if (dist[y * W + x] < CORE) continue;
  const f = testFilled(x, y);
  if (f) fits.push(f);
  else if (CLUSTERS) candFilled(x, y);
  if (!f && NEAR) {
    const st = nearestStaff(x, y);
    for (const sh of SHAPES[st]) {
      const fin = count(PFAT, sh.inside, x, y, 0.8 * sh.inside.n, NaN) / sh.inside.n;
      if (fin < 0.8) continue;
      const fr = count(PFAT, sh.ring, x, y, NaN, NaN) / sh.ring.n;
      if (fr > 0.35) continue;
      const si = count(PSTR, sh.inside, x, y, NaN, NaN) / sh.inside.n;
      nears.push({ kind: "filled", x, y, k: sh.k, st, m: { inside: fin, ring: fr, insideStroke: si }, score: fin - fr });
    }
  }
}
const t1 = performance.now();

// Hollow heads: the slit template, at every paper pixel (or coarse to fine with COARSE).
// With HOLE_MEASURED: the slit is an inner ellipse measured from the page's clean hollow heads, rather than a
// rectangle. The clean hollow heads are those the filled template found whose hole was filled in step 1: inside the
// fitted ellipse, pixels that are paper on the image but ink after the hole filling, at least 0.03 staff spaces
// squared of them. Each hole's second moments give an ellipse (semi-axes and tilt); the median over the holes,
// its semi-axes as shares of the head's, is the slit (scaled with the template's three sizes). Fewer than 3 holes:
// the default below.
let HOLE: { a: number; b: number; th: number } | null = null;
const HOLEV = Number(process.env.HOLEV ?? 0);
const ROUND = !!process.env.ROUND || HOLEV >= 9;
const SYM_MIN = Number(process.env.SYM_MIN ?? 0.85);
if (TIN) {
  HOLE = TIN.hole ? { a: TIN.hole.a * S, b: TIN.hole.b * S, th: TIN.hole.th } : null;
} else if (process.env.HOLE_MEASURED && HOLEV > 0) {
  HOLE = measureHoles();
} else if (process.env.HOLE_MEASURED) {
  const holes: { a: number; b: number; th: number; ox: number; oy: number }[] = [];
  const seenHoles: [number, number][] = [];
  for (const f of fits) {
    const pts: [number, number][] = [];
    for (const [dx, dy] of band(f.k, 0, 0.95, f.st ?? 0)) {
      const X = f.mx + dx, Y = f.my + dy;
      if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      if (!raw[Y * W + X] && ink[Y * W + X]) pts.push([X, Y]);
    }
    if (pts.length < 0.03 * S * S) continue;
    let mx = 0, my = 0;
    for (const [x, y] of pts) { mx += x; my += y; }
    mx /= pts.length; my /= pts.length;
    if (seenHoles.some(([x, y]) => Math.hypot(x - mx, y - my) < 2)) continue; // the same head fitted at several positions
    seenHoles.push([mx, my]);
    let sxx = 0, syy = 0, sxy = 0;
    for (const [x, y] of pts) { sxx += (x - mx) ** 2; syy += (y - my) ** 2; sxy += (x - mx) * (y - my); }
    sxx /= pts.length; syy /= pts.length; sxy /= pts.length;
    const tr = sxx + syy, det = sxx * syy - sxy * sxy, disc = Math.sqrt(Math.max(0, tr * tr / 4 - det));
    if (process.env.HOLES_LIST) console.error(`hole at (${mx.toFixed(0)}, ${my.toFixed(0)}), head fitted at (${f.mx}, ${f.my}), ${pts.length} px`);
    holes.push({ a: (2 * Math.sqrt(tr / 2 + disc)) / (T.a * f.k), b: (2 * Math.sqrt(Math.max(0, tr / 2 - disc))) / (T.b * f.k), th: 0.5 * Math.atan2(2 * sxy, sxx - syy) - ANG[f.st ?? 0], ox: mx - f.x, oy: my - f.y });
  }
  if (holes.length >= 3) {
    HOLE = { a: median(holes.map((h) => h.a)) * T.a, b: median(holes.map((h) => h.b)) * T.b, th: median(holes.map((h) => h.th)) };
    console.error(`slit from ${holes.length} holes: semi-axes ${(HOLE.a / T.a).toFixed(2)} and ${(HOLE.b / T.b).toFixed(2)} of the head's, tilt ${((-HOLE.th * 180) / Math.PI).toFixed(1)}° to its staff (the head's ${((-T.th * 180) / Math.PI).toFixed(1)}°); the holes' centres off the heads' by a median of ${median(holes.map((h) => Math.hypot(h.ox, h.oy))).toFixed(1)} px`);
  } else console.error(`only ${holes.length} holes measured`);
}
// HOLEV=n (2026-12-09): the hole measurement improved step by step, each level adding to the ones before.
// 1. Each filled region is measured whole (its own pixels, not those inside the fit), and once, with the fit whose
//    centre is nearest to it.
// 2. The hole must belong to the fit: all of it inside 0.85 of the fitted ellipse, its centre within 0.3 of the
//    ellipse's radius from the fit's centre (a chord's pocket between two touching heads sits at the edge).
// 3. Its area at least 10% of the fitted ellipse's.
// 4. Fewer than 3 holes: the hollow heads are found with the default slit, and the paper inside each (connected to
//    the paper nearest its centre, within 0.85 of its ellipse) is measured, with the rules of 2 and 3.
// 5. The holes must agree: when the spread of either semi-axis (interquartile range over median) is over 0.3, the
//    default slit is used instead.
// 6. Rule 2's limit is the fitted ellipse itself (1.0, not 0.85): a slit-shaped hole reaches nearly the head's ends.
// 7. A ring of ink around the hole: in 16 directions from the fit's centre, past the hole's paper, the ink must
//    start before 0.95 of the ellipse and end between 0.8 and 1.25 of it (as the edge test), in at least 12. A rest's
//    pocket or a letter's loop is bounded by thin strokes or by ink of another shape. Also for level 4's holes.
function measureHoles(): { a: number; b: number; th: number } | null {
  type H = { a: number; b: number; th: number; off: number; area: number; x: number; y: number; iou: number; rms: number; worst: number; A: number; B: number; sym: number };
  const rEll = (dx: number, dy: number, k: number, st: number) => {
    const c = Math.cos(T.th + ANG[st]), s = Math.sin(T.th + ANG[st]);
    const u = dx * c + dy * s, v = -dx * s + dy * c;
    return Math.sqrt((u / (T.a * k)) ** 2 + (v / (T.b * k)) ** 2);
  };
  const shape = (pts: number[], f: Fit): H => {
    let mx = 0, my = 0;
    for (const p of pts) { mx += p % W; my += (p - (p % W)) / W; }
    mx /= pts.length; my /= pts.length;
    let sxx = 0, syy = 0, sxy = 0;
    for (const p of pts) { const x = p % W, y = (p - x) / W; sxx += (x - mx) ** 2; syy += (y - my) ** 2; sxy += (x - mx) * (y - my); }
    sxx /= pts.length; syy /= pts.length; sxy /= pts.length;
    const tr = sxx + syy, det = sxx * syy - sxy * sxy, disc = Math.sqrt(Math.max(0, tr * tr / 4 - det));
    const A = 2 * Math.sqrt(tr / 2 + disc), B = 2 * Math.sqrt(Math.max(0, tr / 2 - disc)), phi = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    return { a: A / (T.a * f.k), b: B / (T.b * f.k), th: phi - ANG[f.st ?? 0], off: rEll(mx - f.mx, my - f.my, f.k, f.st ?? 0), area: pts.length / (Math.PI * T.a * T.b * f.k * f.k), x: mx, y: my, ...roundness(pts) };
  };
  // ROUND (2026-12-10): how much the hole looks like an ellipse (any ellipse: its own). The line rows are left out: the
  // hole's pixels off the lines, its rows on a line interpolated between its extent right above and right below the
  // line (when it has both) for the fit only; the ellipse from those pixels' moments. iou: the hole's pixels off the
  // lines against the ellipse's (pixel centres inside it), off the lines; rms, worst: the hole's edge pixels (a
  // 4-neighbour outside the hole, none on a line) off the ellipse's outline along the ray from its centre, in px.
  const roundness = (pts0: number[]) => {
    const onL = (q: number) => !!(LM && LM[q]);
    const off = pts0.filter((q) => !onL(q)), inSet = new Set(off);
    const rowsX = new Map<number, number[]>();
    for (const q of off) { const x = q % W, y = (q - x) / W; const r = rowsX.get(y); if (r) { r[0] = Math.min(r[0], x); r[1] = Math.max(r[1], x); } else rowsX.set(y, [x, x]); }
    const fit = off.slice();
    if (LM) {
      const ys = [...rowsX.keys()].sort((p, q) => p - q);
      for (let i = 0; i + 1 < ys.length; i++) {
        const y0 = ys[i], y1 = ys[i + 1];
        if (y1 - y0 < 2 || y1 - y0 > 0.5 * S) continue;
        const [l0, r0] = rowsX.get(y0)!, [l1, r1] = rowsX.get(y1)!;
        let lineRows = true;
        for (let y = y0 + 1; y < y1 && lineRows; y++) { let any = false; for (let x = Math.min(l0, l1); x <= Math.max(r0, r1); x++) if (LM[y * W + x]) { any = true; break; } lineRows = any; }
        if (!lineRows) continue;
        for (let y = y0 + 1; y < y1; y++) { const t = (y - y0) / (y1 - y0), l = Math.round(l0 + t * (l1 - l0)), r = Math.round(r0 + t * (r1 - r0)); for (let x = l; x <= r; x++) fit.push(y * W + x); }
      }
    }
    let mx = 0, my = 0;
    for (const p of fit) { mx += p % W; my += (p - (p % W)) / W; }
    mx /= fit.length; my /= fit.length;
    let sxx = 0, syy = 0, sxy = 0;
    for (const p of fit) { const x = p % W, y = (p - x) / W; sxx += (x - mx) ** 2; syy += (y - my) ** 2; sxy += (x - mx) * (y - my); }
    sxx /= fit.length; syy /= fit.length; sxy /= fit.length;
    const tr = sxx + syy, det = sxx * syy - sxy * sxy, disc = Math.sqrt(Math.max(0, tr * tr / 4 - det));
    const A = 2 * Math.sqrt(tr / 2 + disc), B = Math.max(2 * Math.sqrt(Math.max(0, tr / 2 - disc)), 1e-6), phi = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    const c = Math.cos(phi), s = Math.sin(phi);
    const r = (x: number, y: number) => { const dx = x - mx, dy = y - my, u = dx * c + dy * s, v = -dx * s + dy * c; return Math.sqrt((u / A) ** 2 + (v / B) ** 2); };
    const R = Math.ceil(A) + 1;
    let ell = 0, both = 0;
    for (let y = Math.floor(my) - R; y <= Math.ceil(my) + R; y++) for (let x = Math.floor(mx) - R; x <= Math.ceil(mx) + R; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H || onL(y * W + x) || r(x, y) > 1) continue;
      ell++; if (inSet.has(y * W + x)) both++;
    }
    let n = 0, sq = 0, worst = 0;
    for (const p of off) {
      const nb = [p - 1, p + 1, p - W, p + W];
      if (nb.every((q) => inSet.has(q)) || nb.some((q) => onL(q))) continue;
      const x = p % W, y = (p - x) / W, d = Math.hypot(x - mx, y - my), rr = r(x, y), dev = rr > 0 ? d - d / rr : 0;
      n++; sq += dev * dev; if (Math.abs(dev) > Math.abs(worst)) worst = dev;
    }
    // sym: the share of the hole's pixels off the lines whose mirror through the centre is in the hole too (those
    // whose mirror falls on a line not counted)
    let sm = 0, sn = 0;
    for (const p of off) {
      const x = p % W, y = (p - x) / W, X = Math.round(2 * mx - x), Y = Math.round(2 * my - y), q = Y * W + X;
      if (X < 0 || Y < 0 || X >= W || Y >= H || onL(q)) continue;
      sn++; if (inSet.has(q)) sm++;
    }
    return { iou: both / (ell + off.length - both), rms: n ? Math.sqrt(sq / n) : 0, worst, A, B, sym: sn ? sm / sn : 0 };
  };
  const belongs = (pts: number[], f: Fit, h: H) => {
    if (HOLEV >= 2) {
      if (h.off > 0.3) return `off centre (${h.off.toFixed(2)})`;
      const lim = HOLEV >= 6 ? 1.0 : 0.85;
      for (const p of pts) { const x = p % W, y = (p - x) / W; if (rEll(x - f.mx, y - f.my, f.k, f.st ?? 0) > lim) return `reaches past ${lim}`; }
    }
    if (HOLEV >= 7) { const n = ringOk(f, new Set(pts)); if (n < 12) return `no ring (${n}/16)`; }
    if (HOLEV >= 3 && h.area < 0.1) return `small (${(h.area * 100).toFixed(0)}% of the head)`;
    if (HOLEV >= 8) { const dt = tiltOff(h.th); if (dt > 15) return `tilted ${dt.toFixed(0)}° from the head`; }
    if (HOLEV >= 9 && h.sym < SYM_MIN) return `not symmetric (${h.sym.toFixed(2)})`;
    return "";
  };
  // 8. (2026-12-10) The hole tilted within 15° of the head (both relative to the staff; an axis, so modulo 180°): real
  //    holes measured 2 to 4° off, the loops of "Ped." on Für Elise 32°.
  // 9. (2026-12-10) The hole point-symmetric (ROUND's sym, the share of its pixels whose mirror through its centre is
  //    in it too) at least SYM_MIN, 0.85 by default: on the test set every false hole seen scored 0.83 or less (a
  //    flag's loop, the pocket between two heads, a clef's loop), real ones from 0.77, nearly all over 0.85. Needs ROUND.
  const tiltOff = (th: number) => { let d = Math.abs(((th - T.th) * 180) / Math.PI) % 180; return Math.min(d, 180 - d); };
  const ringOk = (f: Fit, hole: Set<number>) => {
    const a = T.a * f.k, b = T.b * f.k, c = Math.cos(T.th + ANG[f.st ?? 0]), sn = Math.sin(T.th + ANG[f.st ?? 0]);
    let agree = 0;
    for (let j = 0; j < 16; j++) {
      const ph = (j * Math.PI) / 8, ux = a * Math.cos(ph), vy = b * Math.sin(ph);
      const dx = ux * c - vy * sn, dy = ux * sn + vy * c;
      const at = (q: number) => { const X = Math.round(f.mx + (q / 20) * dx), Y = Math.round(f.my + (q / 20) * dy); return X >= 0 && Y >= 0 && X < W && Y < H && raw[Y * W + X] === 1 && !hole.has(Y * W + X); };
      let q = 0;
      while (q <= 19 && !at(q)) q++;
      if (q > 19) continue; // no ink before 0.95: open
      while (q <= 32 && at(q)) q++;
      if (q >= 16 && q <= 25) agree++;
    }
    return agree;
  };
  const list = process.env.HOLES_LIST;
  const dump: { kind: string; why: string; pts: number[]; shape?: unknown }[] = [];
  // 1.-3.: the filled regions inside filled fits
  const best = new Map<number, { f: Fit; d: number }>();
  // With the line mask, the holes are found with the lines as ink, so a head whose ring touches the lines needn't have
  // a filled fit (on the ink without the lines, its hole is open): every region is a candidate, the head's ellipse
  // placed at its centroid (size 1).
  if (LM) REGIONS.forEach((reg, id) => {
    let mx = 0, my = 0;
    for (const p of reg) { mx += p % W; my += (p - (p % W)) / W; }
    mx /= reg.length; my /= reg.length;
    // ...where the head's shape fits around it, as the filled template would on the image with the hole filled:
    // the ellipse (inside 0.95) at least 0.9 ink or hole, the ring (1.2 to 1.6) at most 0.25 ink without the
    // lines, near the centroid (within 0.3 staff spaces) at one of the three sizes; the best such position is the fit
    const inReg = new Set(reg), stf = nearestStaff(Math.round(mx), Math.round(my));
    let bf: Fit | null = null;
    const M = Math.ceil(0.3 * S);
    if (reg.length < 0.5 * Math.PI * T.a * T.b * 1.1 * 1.1) for (const k of [0.9, 1, 1.1]) {
      const ins = band(k, 0, 0.95, stf), ring = band(k, 1.2, 1.6, stf);
      for (let Y = Math.round(my) - M; Y <= Math.round(my) + M; Y++) for (let X = Math.round(mx) - M; X <= Math.round(mx) + M; X++) {
        let a = 0, n = 0;
        for (const [dx, dy] of ins) { const x = X + dx, y = Y + dy; n++; if (x >= 0 && y >= 0 && x < W && y < H && (raw[y * W + x] || inReg.has(y * W + x))) a++; }
        if (a < 0.9 * n) continue;
        let o = 0;
        for (const [dx, dy] of ring) { const x = X + dx, y = Y + dy; if (x >= 0 && y >= 0 && x < W && y < H && rawNL[y * W + x] && !inReg.has(y * W + x)) o++; }
        if (o > 0.25 * ring.length) continue;
        const score = a / n - o / ring.length;
        if (!bf || score > bf.score) bf = { kind: "filled", x: X, y: Y, score, k, mx: X, my: Y, st: stf };
      }
    }
    if (bf) best.set(id, { f: bf, d: 0 });
    else if (process.env.HOLES_LIST) console.error(`hole at (${mx.toFixed(0)}, ${my.toFixed(0)}), ${reg.length} px: no head's shape around it`);
  });
  if (!LM) for (const f of fits) {
    const ids = new Set<number>();
    for (const [dx, dy] of band(f.k, 0, 0.95, f.st ?? 0)) {
      const X = f.mx + dx, Y = f.my + dy;
      if (X >= 0 && Y >= 0 && X < W && Y < H && REGION[Y * W + X] >= 0) ids.add(REGION[Y * W + X]);
    }
    for (const id of ids) {
      const reg = REGIONS[id];
      let mx = 0, my = 0;
      for (const p of reg) { mx += p % W; my += (p - (p % W)) / W; }
      const d = Math.hypot(mx / reg.length - f.mx, my / reg.length - f.my);
      const b = best.get(id);
      if (!b || d < b.d) best.set(id, { f, d });
    }
  }
  const holes: H[] = [];
  let rejected = 0;
  for (const [id, { f }] of best) {
    const reg = REGIONS[id], h = shape(reg, f), why = belongs(reg, f, h);
    if (list) console.error(`hole at (${h.x.toFixed(0)}, ${h.y.toFixed(0)}), ${reg.length} px, ${(h.area * 100).toFixed(0)}% of the head, off ${h.off.toFixed(2)}: ${why || "kept"}`);
    dump.push({ kind: "region", why, pts: reg, shape: { ...h, ring: HOLEV >= 7 ? ringOk(f, new Set(reg)) : -1, k: f.k, fx: f.mx, fy: f.my, tiltOff: tiltOff(h.th) } });
    if (why) { rejected++; continue; }
    holes.push(h);
  }
  console.error(`holes: ${holes.length} kept, ${rejected} rejected`);
  // 4.: from hollow heads found with the default slit
  if (HOLEV >= 4 && holes.length < 3) {
    HOLE = { a: 0.8 * T.a, b: 0.3 * T.b, th: T.th };
    const slits = STAVES.map((_, st) => [0.9, 1, 1.1].map((k) => slit(k, st)));
    const cands: Fit[] = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (raw[y * W + x]) continue;
      const stf = nearestStaff(x, y);
      let bf: Fit | null = null;
      for (const sh of slits[stf]) {
        const st = count(PSTRIP, sh.strip, x, y, NaN, 0.3 * sh.strip.n); if (st < 0 || st / sh.strip.n > 0.3) continue;
        const bo = count(PRAW, sh.body, x, y, 0.8 * sh.body.n, NaN); if (bo < 0 || bo / sh.body.n < 0.8) continue;
        const o = count(PFAT, sh.ring, x, y, NaN, RING_MAX * sh.ring.n); if (o < 0 || o / sh.ring.n > RING_MAX) continue;
        const score = bo / sh.body.n - st / sh.strip.n - o / sh.ring.n;
        if (!bf || score > bf.score) bf = { kind: "hollow", x, y, score, k: sh.k, mx: x, my: y, st: stf };
      }
      if (bf) cands.push(bf);
    }
    cands.sort((p, q) => q.score - p.score);
    const heads: Fit[] = [];
    for (const f of cands) if (!heads.some((g) => Math.hypot(g.x - f.x, g.y - f.y) < Math.max(T.a, T.b) * 0.9)) heads.push(f);
    for (const f of heads) {
      // the paper nearest the centre, then the paper connected to it within 0.85 of the ellipse
      let seed = -1, sd = Infinity;
      for (const [dx, dy] of band(f.k, 0, 0.3, f.st ?? 0)) { const X = f.mx + dx, Y = f.my + dy; if (!rawNL[Y * W + X] && Math.hypot(dx, dy) < sd) { sd = Math.hypot(dx, dy); seed = Y * W + X; } }
      if (seed < 0) continue;
      const pts = [seed], seen = new Set([seed]);
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], x = p % W, y = (p - x) / W;
        for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const X = x + ex, Y = y + ey, q = Y * W + X;
          if (X < 0 || Y < 0 || X >= W || Y >= H || seen.has(q) || rawNL[q] || rEll(X - f.mx, Y - f.my, f.k, f.st ?? 0) > 0.85) continue;
          seen.add(q); pts.push(q);
        }
      }
      // ROUND: a line's pixels stay in the hole only in columns where the hole's own paper is right above or below the
      // line; the flood runs on the image without the lines, so it also runs along a line through the ring's ink
      if (ROUND && LM) {
        const inH = new Set(pts), keep = (q: number) => {
          if (!LM[q]) return true;
          let u = q; while (u >= W && LM[u]) u -= W;
          let d = q; while (d < W * (H - 1) && LM[d]) d += W;
          return (inH.has(u) && !raw[u]) || (inH.has(d) && !raw[d]);
        };
        const kept2 = pts.filter(keep); pts.length = 0; pts.push(...kept2);
      }
      const h = shape(pts, f);
      // (the flood stops at 0.85, so only the centre and the size are checked here)
      const ring = HOLEV >= 7 ? ringOk(f, new Set(pts)) : 16;
      const why = h.off > 0.3 ? `off centre (${h.off.toFixed(2)})` : h.area < 0.1 ? `small (${(h.area * 100).toFixed(0)}%)` : ring < 12 ? `no ring (${ring}/16)` : HOLEV >= 8 && tiltOff(h.th) > 15 ? `tilted ${tiltOff(h.th).toFixed(0)}° from the head` : HOLEV >= 9 && h.sym < SYM_MIN ? `not symmetric (${h.sym.toFixed(2)})` : "";
      if (list) console.error(`hollow head at (${f.x}, ${f.y}): paper ${pts.length} px, ${(h.area * 100).toFixed(0)}% of the head, off ${h.off.toFixed(2)}: ${why || "kept"}`);
      dump.push({ kind: "bootstrap", why, pts, shape: { ...h, ring, k: f.k, fx: f.mx, fy: f.my, tiltOff: tiltOff(h.th) } });
      if (!why) holes.push(h);
    }
    console.error(`holes from ${heads.length} hollow heads found with the default slit: ${holes.length} kept`);
    HOLE = null;
  }
  // HOLES_DUMP=file: every hole looked at, with its pixels (x, y pairs) and why it was rejected ("" when kept)
  if (process.env.HOLES_DUMP) writeFileSync(process.env.HOLES_DUMP, JSON.stringify({ W, used: holes.length >= 3, holes: dump.map((d) => ({ kind: d.kind, why: d.why, shape: d.shape, pts: process.env.HOLES_PTS === "0" ? [] : d.pts.flatMap((p) => [p % W, (p - (p % W)) / W]) })) }));
  const HOLE_MIN = Number(process.env.HOLE_MIN ?? 3);
  if (holes.length < HOLE_MIN) { console.error(`only ${holes.length} holes`); return null; }
  const q = (xs: number[], t: number) => { const s2 = [...xs].sort((p, r) => p - r); return s2[Math.floor(t * (s2.length - 1))]; };
  const spread = (xs: number[]) => (q(xs, 0.75) - q(xs, 0.25)) / median(xs);
  const sa = spread(holes.map((h) => h.a)), sb = spread(holes.map((h) => h.b));
  const out = { a: median(holes.map((h) => h.a)) * T.a, b: median(holes.map((h) => h.b)) * T.b, th: median(holes.map((h) => h.th)) };
  console.error(`slit from ${holes.length} holes: semi-axes ${(out.a / T.a).toFixed(2)} and ${(out.b / T.b).toFixed(2)} of the head's, tilt ${((-out.th * 180) / Math.PI).toFixed(1)}° to its staff (the head's ${((-T.th * 180) / Math.PI).toFixed(1)}°); spread ${sa.toFixed(2)} and ${sb.toFixed(2)}; centres off by a median of ${median(holes.map((h) => h.off)).toFixed(2)} of the radius`);
  if (HOLEV >= 5 && (sa > 0.3 || sb > 0.3)) { console.error(`the holes disagree: the default slit instead`); return null; }
  return out;
}
// Without enough holes, the slit falls back to default proportions of the head (not the rectangle): semi-axes 0.8 and
// 0.3 of the head's, the head's tilt. HOLE_FORCE="a,b,tilt" sets it by hand (shares of the head's semi-axes, tilt in
// degrees up to the right, relative to the staff).
if (process.env.HOLE_FORCE) {
  const [fa, fb, ft] = process.env.HOLE_FORCE.split(",").map(Number);
  HOLE = { a: fa * T.a, b: fb * T.b, th: (-ft * Math.PI) / 180 };
  console.error(`slit set by hand: semi-axes ${fa} and ${fb} of the head's, tilt ${ft}°`);
} else if (!HOLE && (TIN || process.env.HOLE_MEASURED)) {
  HOLE = { a: 0.8 * T.a, b: 0.3 * T.b, th: T.th };
  console.error(`slit by default: semi-axes 0.8 and 0.3 of the head's, the head's tilt`);
}
if (process.env.TEMPLATE_OUT) {
  writeFileSync(process.env.TEMPLATE_OUT, JSON.stringify({ a: T.a / S, b: T.b / S, th: T.th, hole: HOLE && { a: HOLE.a / S, b: HOLE.b / S, th: HOLE.th } }) + "\n");
  process.exit(0);
}
const SLITSBY = STAVES.map((_, st) => [0.9, 1, 1.1].map((k) => slit(k, st)));
// BAND_FAR=d (2026-12-10): with the line mask, the slit template has no horizontal band, since the lines in a hole are
// masked; but a staff that wasn't detected isn't masked. So farther than d staff spaces from every detected staff
// (from its top or bottom line), where an undetected staff may be, the template with the band is used.
const BAND_FAR = process.env.BAND_FAR ? Number(process.env.BAND_FAR) : Infinity;
const SLITSBAND = LM && isFinite(BAND_FAR) ? STAVES.map((_, st) => [0.9, 1, 1.1].map((k) => slit(k, st, true))) : SLITSBY;
const farFromStaves = (x: number, y: number) => STAVES.every((st, i) => {
  const sp = st.height / 4, mid = st.y + (x - st.x) * Math.tan(ANG[i]);
  return Math.abs(y - mid) - 2 * sp > BAND_FAR * sp;
});
const SLITS = SLITSBY[0];
function testSlit(x: number, y: number, loose: number): Fit | null {
  const stf = nearestStaff(x, y);
  // (no rule that the middle be paper: a line through a hollow head puts ink exactly there)
  let best: Fit | null = null;
  for (const sh of (isFinite(BAND_FAR) && farFromStaves(x, y) ? SLITSBAND : SLITSBY)[stf]) {
    const st = count(PSTRIP, sh.strip, x, y, NaN, (0.3 + loose) * sh.strip.n);
    if (st < 0 || st / sh.strip.n > 0.3 + loose) continue;
    const bo = count(PB, sh.body, x, y, (0.8 - loose) * sh.body.n, NaN);
    if (bo < 0 || bo / sh.body.n < 0.8 - loose) continue;
    if (STROKES) { const sb = count(PSTR, sh.body, x, y, NaN, STROKE_MAX * sh.body.n); if (sb < 0 || sb / sh.body.n > STROKE_MAX) continue; }
    const o = count(PR, sh.ring, x, y, NaN, (RING_MAX + loose) * sh.ring.n);
    if (o < 0 || o / sh.ring.n > RING_MAX + loose) continue;
    if (!edgeOk(x, y, sh.k, stf, 0.75)) continue;
    const score = bo / sh.body.n - st / sh.strip.n - o / sh.ring.n;
    if (!best || score > best.score) best = { kind: "hollow", x, y, score, k: sh.k, mx: x, my: y, st: stf };
  }
  return best;
}
// CLUSTERS=1 (2026-12-10, the project owner): touching heads that rule each other out. A chord's heads can each fail
// alone, the ring (or the edge test) catching the neighbours, so none is found in pass 1 and later passes can't add
// any. Pass 1 collects candidates: positions where a template passes everything but the ring (at most CL_RING, 0.6)
// or the edge test. When the passes find nothing more, the candidates that touch are grouped into clusters, and each
// cluster's subsets are judged as outcomes: a subset is valid when no two members' bodies overlap (beyond 5% of the
// smaller), none overlaps a head found, and every member passes the ring with the other members' ellipses (1.1)
// discounted, and the edge test with them as excuses. The valid subset with the most members wins (then the best
// summed score); it is accepted, and the passes go on from it (and the clusters again, at most 3 rounds). A false
// head among real ones is built from their ink, so it overlaps them, and only the real ones can be chosen together.
// (CLUSTERS, CL_RING and the candidates are declared before pass 1, which collects them)
function candFilled(x: number, y: number) {
  const st = nearestStaff(x, y);
  let best: Cand | null = null;
  for (const sh of SHAPES[st]) {
    const fin = count(PF, sh.inside, x, y, 0.9 * sh.inside.n, NaN);
    if (fin < 0 || fin / sh.inside.n < 0.9) continue;
    if (STROKES) { const si = count(PSTR, sh.inside, x, y, NaN, STROKE_MAX * sh.inside.n); if (si < 0 || si / sh.inside.n > STROKE_MAX) continue; }
    const fr = count(PR, sh.ring, x, y, NaN, CL_RING * sh.ring.n);
    if (fr < 0) continue;
    const score = fin / sh.inside.n - fr / sh.ring.n;
    if (!best || score > best.score) best = { kind: "filled", x, y, score, k: sh.k, mx: x, my: y, st, inside: fin / sh.inside.n };
  }
  if (best) cands0.push(best);
}
function candSlit(x: number, y: number) {
  const stf = nearestStaff(x, y);
  let best: Cand | null = null;
  for (const sh of (isFinite(BAND_FAR) && farFromStaves(x, y) ? SLITSBAND : SLITSBY)[stf]) {
    const so = count(PSTRIP, sh.strip, x, y, NaN, 0.3 * sh.strip.n);
    if (so < 0 || so / sh.strip.n > 0.3) continue;
    const bo = count(PB, sh.body, x, y, 0.8 * sh.body.n, NaN);
    if (bo < 0 || bo / sh.body.n < 0.8) continue;
    if (STROKES) { const sb = count(PSTR, sh.body, x, y, NaN, STROKE_MAX * sh.body.n); if (sb < 0 || sb / sh.body.n > STROKE_MAX) continue; }
    const o = count(PR, sh.ring, x, y, NaN, CL_RING * sh.ring.n);
    if (o < 0) continue;
    const score = bo / sh.body.n - so / sh.strip.n - o / sh.ring.n;
    if (!best || score > best.score) best = { kind: "hollow", x, y, score, k: sh.k, mx: x, my: y, st: stf, inside: bo / sh.body.n };
  }
  if (best) cands0.push(best);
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
const toPaper = FILTER ? nearest((i) => rawNL[i] === 0) : new Float64Array(0);
const dInk = Math.max(...SLITSBY.flat().map((sh) => bound(sh.body, 0.8)));
const dPaper = Math.max(...SLITSBY.flat().concat(SLITSBAND.flat()).map((sh) => bound(sh.strip, 0.7)));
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
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!possible(x, y)) continue; tests++; const f = testSlit(x, y, 0);
    if (f) { fits.push(f); continue; }
    if (CLUSTERS) candSlit(x, y);
    if (!NEAR) continue;
    const stf = nearestStaff(x, y);
    for (const sh of (isFinite(BAND_FAR) && farFromStaves(x, y) ? SLITSBAND : SLITSBY)[stf]) {
      const bo = count(PRAW, sh.body, x, y, 0.7 * sh.body.n, NaN) / sh.body.n;
      if (bo < 0.7) continue;
      const so = count(PSTRIP, sh.strip, x, y, NaN, NaN) / sh.strip.n;
      if (so > 0.4) continue;
      const o = count(PFAT, sh.ring, x, y, NaN, NaN) / sh.ring.n;
      if (o > 0.35) continue;
      const sb = count(PSTR, sh.body, x, y, NaN, NaN) / sh.body.n;
      nears.push({ kind: "hollow", x, y, k: sh.k, st: stf, m: { strip: so, body: bo, ring: o, bodyStroke: sb }, score: bo - so - o });
    }
  }
}
const t2 = performance.now();

// One per head, as in templates.ts.
const NMS = Math.max(T.a, T.b) * 0.9;
function oneEach(cands: Fit[], already: Fit[]): Fit[] {
  cands.sort((p, q) => q.score - p.score);
  const out: Fit[] = [];
  for (const f of cands) {
    if (already.some((g) => Math.hypot(g.x - f.x, g.y - f.y) < NMS) || out.some((g) => Math.hypot(g.x - f.x, g.y - f.y) < NMS)) continue;
    out.push(f);
  }
  return out;
}
const kept: (Fit & { pass?: number })[] = oneEach(fits, []).map((f) => ({ ...f, pass: 1 }));
ACCEPTED.push(...kept);

// FILLED_BOX="x0,x1,y0,y1;...": the filled template's measures (pass 1's counts) at every position in each box, the
// best size by inside minus ring, as JSON lines {x, y, k, inside, ring} into FILLED_BOX_OUT.
if (process.env.FILLED_BOX) {
  const lines: string[] = [];
  for (const box of process.env.FILLED_BOX.split(";")) {
    const [x0, x1, y0, y1] = box.split(",").map(Number);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const st = nearestStaff(x, y);
      let b: any = null;
      for (const sh of SHAPES[st]) {
        const fin = count(PFAT, sh.inside, x, y, NaN, NaN) / sh.inside.n, fr = count(PFAT, sh.ring, x, y, NaN, NaN) / sh.ring.n;
        if (!b || fin - fr > b.inside - b.ring) b = { x, y, k: sh.k, inside: fin, ring: fr };
      }
      lines.push(JSON.stringify(b));
    }
  }
  writeFileSync(process.env.FILLED_BOX_OUT!, lines.join("\n"));
}
// PROBE="x,y;x,y": both templates placed by hand near each point (within 0.35 staff spaces), the best placement of
// each by its score whatever the limits, each measure against its limit (pass 1's counts).
if (process.env.PROBE) {
  const M = Math.ceil(0.35 * S);
  for (const pt of process.env.PROBE.split(";")) {
    const [px, py] = pt.split(",").map(Number);
    const st = nearestStaff(px, py);
    let bf: any = null, bs: any = null;
    for (let y = py - M; y <= py + M; y++) for (let x = px - M; x <= px + M; x++) {
      for (const sh of SHAPES[st]) {
        const fin = count(PFAT, sh.inside, x, y, NaN, NaN) / sh.inside.n, fr = count(PFAT, sh.ring, x, y, NaN, NaN) / sh.ring.n;
        if (!bf || fin - fr > bf.score) bf = { x, y, k: sh.k, fin, fr, score: fin - fr };
      }
      for (const sh of SLITSBY[st]) {
        const so = count(PRAW, sh.strip, x, y, NaN, NaN) / sh.strip.n, bo = count(PRAW, sh.body, x, y, NaN, NaN) / sh.body.n, o = count(PFAT, sh.ring, x, y, NaN, NaN) / sh.ring.n;
        if (!bs || bo - so - o > bs.score) bs = { x, y, k: sh.k, so, bo, o, score: bo - so - o };
      }
    }
    const pc = (v: number) => (v * 100).toFixed(0) + "%";
    console.error(`probe (${px}, ${py}), staff ${st}: filled best at (${bf.x}, ${bf.y}) size ${bf.k}: inside ${pc(bf.fin)} fat (min 90), ring ${pc(bf.fr)} (max ${RING_MAX * 100})` +
      ` | slit best at (${bs.x}, ${bs.y}) size ${bs.k}: slit ${pc(bs.so)} ink (max 30), body ${pc(bs.bo)} (min 80), ring ${pc(bs.o)} (max ${RING_MAX * 100})`);
  }
}

// With PASSES: the heads found are masked, and the ring tests discount their ink (notes don't count as ink around
// other notes). The masked heads' ellipses (1.1 times the fit) are taken out of a second set of running counts of
// the fat ink, which the ring tests read; only the rows a head covers are recounted. Then both templates are tried
// again, but only where a ring can reach a masked head (anywhere else nothing changed) and not inside a head found.
// New heads are masked in turn, until a pass finds nothing new. The heads already found stay as they are.
const t3 = performance.now();
if (process.env.PASSES) {
  const masked = new Uint8Array(W * H);
  const BODYFREE = !!process.env.BODYFREE, used = new Uint8Array(W * H);
  const PFU = BODYFREE ? PF.slice() : PF, PBU = BODYFREE ? PB.slice() : PB;
  if (BODYFREE) for (let i = 0; i < W * H; i++) if (ACC[i]) used[i] = 1;
  if (BODYFREE) { PF = PFU; PB = PBU; }
  const recountUsed = (y: number) => {
    let a = 0, b = 0;
    for (let x = 0; x < W; x++) {
      PFU[y * (W + 1) + x] = a; PBU[y * (W + 1) + x] = b;
      if (!used[y * W + x]) { a += fat[y * W + x]; b += raw[y * W + x]; }
    }
    PFU[y * (W + 1) + W] = a; PBU[y * (W + 1) + W] = b;
  };
  MASKED = masked;
  const PRING = PFAT.slice();
  PR = PRING;
  const recount = (y: number) => {
    let c = 0;
    for (let x = 0; x < W; x++) { PRING[y * (W + 1) + x] = c; c += fat[y * W + x] && !masked[y * W + x] ? 1 : 0; }
    PRING[y * (W + 1) + W] = c;
  };
  const reach = Math.ceil(1.6 * T.a * 1.1 + 1.1 * T.a * 1.1 + 1);
  let fresh: Fit[] = kept;
  // CLUSTERS (see candFilled): when a pass finds nothing more, the clusters of candidates, at most 3 rounds
  const clusterStep = (pass: number): Fit[] => {
    const R11 = (f: Fit) => band(f.k * 1.1, 0, 1, f.st ?? 0).map(([dx, dy]) => (f.my + dy) * W + f.mx + dx).filter((q) => q >= 0 && q < W * H);
    const body = (f: Fit) => band(f.k, 0, 0.95, f.st ?? 0).map(([dx, dy]) => (f.my + dy) * W + f.mx + dx).filter((q) => q >= 0 && q < W * H);
    // the candidates still free: not inside a head found, not near one, their body still passing on the free ink
    const live = cands0.filter((c) => !masked[c.my * W + c.mx] && kept.every((g) => Math.hypot(g.x - c.x, g.y - c.y) >= NMS) && (() => {
      if (c.kind === "filled") { const sh = SHAPES[c.st ?? 0].find((z) => z.k === c.k)!; return count(PF, sh.inside, c.mx, c.my, NaN, NaN) / sh.inside.n >= 0.9; }
      const sh = (isFinite(BAND_FAR) && farFromStaves(c.mx, c.my) ? SLITSBAND : SLITSBY)[c.st ?? 0].find((z) => z.k === c.k)!;
      return count(PB, sh.body, c.mx, c.my, NaN, NaN) / sh.body.n >= 0.8;
    })());
    // one per 0.35 staff spaces, the best kept
    live.sort((p, q) => q.score - p.score);
    const C: Cand[] = [];
    for (const c of live) if (C.every((g) => Math.hypot(g.mx - c.mx, g.my - c.my) > 0.35 * S)) C.push(c);
    // clusters: candidates within reach of each other's ring
    const linkD = 2 * T.a * 1.1, comp = C.map((_, i) => i);
    const find = (i: number): number => (comp[i] === i ? i : (comp[i] = find(comp[i])));
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) if (Math.hypot(C[i].mx - C[j].mx, C[i].my - C[j].my) <= linkD) comp[find(j)] = find(i);
    const groups = new Map<number, number[]>();
    C.forEach((_, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r)!.push(i); });
    const out: Fit[] = [];
    let skipped = 0, judged = 0;
    for (const g of groups.values()) {
      if (g.length < 2) continue;
      if (g.length > 14) { skipped++; continue; }
      judged++;
      const bodies = g.map((i) => new Set(body(C[i]))), r11 = g.map((i) => new Set(R11(C[i])));
      // members that overlap a head found can't be chosen
      const taken = BODYFREE ? used : masked, free = g.map((_, a) => [...bodies[a]].filter((q) => taken[q]).length <= 0.05 * bodies[a].size);
      const clash = g.map((_, a) => g.map((_, b) => { if (a === b) return false; let n = 0; for (const q of bodies[a]) if (bodies[b].has(q)) n++; return n > 0.05 * Math.min(bodies[a].size, bodies[b].size); }));
      const valid = (set: number[]) => {
        let total = 0;
        for (const a of set) {
          const c = C[g[a]];
          const sh = c.kind === "filled" ? SHAPES[c.st ?? 0].find((z) => z.k === c.k)! : (isFinite(BAND_FAR) && farFromStaves(c.mx, c.my) ? SLITSBAND : SLITSBY)[c.st ?? 0].find((z) => z.k === c.k)!;
          const ringOffs = band(c.k, 1.2, 1.6, c.st ?? 0);
          let ink = 0;
          for (const [dx, dy] of ringOffs) {
            const X = c.mx + dx, Y = c.my + dy;
            if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
            const q = Y * W + X;
            if (!fat[q] || masked[q] || set.some((b) => b !== a && r11[b].has(q))) continue;
            ink++;
          }
          const ring = ink / ringOffs.length;
          if (ring > RING_MAX) return -1;
          const others = set.filter((b) => b !== a).map((b) => C[g[b]]);
          ACCEPTED.push(...others);
          const ok = edgeOk(c.mx, c.my, c.k, c.st ?? 0, c.kind === "filled" ? 0 : 0.75);
          ACCEPTED.length -= others.length;
          if (!ok) return -1;
          total += c.inside - ring;
          void sh;
        }
        return total;
      };
      // the subsets without clashes, largest first: the first size with a valid subset wins, the best score among them
      let best: number[] | null = null, bestScore = -Infinity, bestSize = 0;
      const n = g.length, sets: number[][] = [];
      const grow = (i: number, cur: number[]) => {
        if (i === n) { if (cur.length >= 2) sets.push([...cur]); return; }
        if (free[i] && cur.every((b) => !clash[i][b])) { cur.push(i); grow(i + 1, cur); cur.pop(); }
        grow(i + 1, cur);
      };
      grow(0, []);
      sets.sort((p, q) => q.length - p.length);
      for (const set of sets) {
        if (set.length < bestSize) break;
        const sc = valid(set);
        if (sc < 0) continue;
        if (set.length > bestSize || sc > bestScore) { best = set; bestScore = sc; bestSize = set.length; }
      }
      if (!best) continue;
      for (const a of best) {
        const c = C[g[a]];
        let fit: Fit = { kind: c.kind, x: c.mx, y: c.my, score: c.score, k: c.k, mx: c.mx, my: c.my, st: c.st };
        if (c.kind === "filled") {
          let m = 0, sx = 0, sy = 0;
          for (const [dx, dy] of band(c.k * 1.1, 0, 1, c.st ?? 0)) if (fatAt(c.mx + dx, c.my + dy)) { m++; sx += c.mx + dx; sy += c.my + dy; }
          if (m) fit = { ...fit, x: sx / m, y: sy / m };
        }
        out.push(fit);
      }
    }
    for (const f of out) { kept.push({ ...f, pass }); ACCEPTED.push(f); }
    console.error(`clusters (pass ${pass}): ${C.length} candidates, ${judged} clusters judged, ${skipped} too large; ${out.length} heads: ${out.map((f) => `${f.kind} (${f.x.toFixed(0)}, ${f.y.toFixed(0)})`).join(", ")}`);
    return out;
  };
  let clusterRounds = 0;
  for (let pass = 2; ; pass++) {
    if (!fresh.length) {
      if (!CLUSTERS || clusterRounds >= 3) break;
      clusterRounds++;
      fresh = clusterStep(pass);
      if (!fresh.length) break;
      continue;
    }
    const rows = new Set<number>(), near = new Uint8Array(W * H);
    for (const f of fresh) {
      for (const [dx, dy] of band(f.k * 1.1, 0, 1, f.st ?? 0)) {
        const X = f.mx + dx, Y = f.my + dy;
        if (X >= 0 && Y >= 0 && X < W && Y < H) { masked[Y * W + X] = 1; rows.add(Y); }
      }
      for (let y = Math.max(0, f.my - reach); y <= Math.min(H - 1, f.my + reach); y++) for (let x = Math.max(0, f.mx - reach); x <= Math.min(W - 1, f.mx + reach); x++) near[y * W + x] = 1;
    }
    if (BODYFREE) {
      const urows = new Set<number>();
      for (const f of fresh) for (const [dx, dy] of band(f.k, 0, 0.95, f.st ?? 0)) {
        const X = f.mx + dx, Y = f.my + dy;
        if (X >= 0 && Y >= 0 && X < W && Y < H) { used[Y * W + X] = 1; urows.add(Y); }
      }
      for (const y of urows) recountUsed(y);
    }
    for (const y of rows) recount(y);
    const cands: Fit[] = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!near[y * W + x] || masked[y * W + x]) continue;
      if (y % step === 0 && x % step === 0 && dist[y * W + x] >= CORE) { const f = testFilled(x, y); if (f) cands.push(f); }
      if (possible(x, y)) { const f = testSlit(x, y, 0); if (f) cands.push(f); }
    }
    fresh = oneEach(cands, kept);
    for (const f of fresh) { kept.push({ ...f, pass }); ACCEPTED.push(f); }
    if (fresh.length) console.error(`pass ${pass}: ${fresh.length} more: ${fresh.map((f) => `${f.kind} (${f.x.toFixed(0)}, ${f.y.toFixed(0)})`).join(", ")}`);
  }
}
// EDGE2=1: the edge test after all passes, with every head found known. In each of the 16 directions the ink is
// followed outwards; it agrees when it turns to paper between 0.8 and 1.25 of the ellipse's radius, fails when it
// stops sooner, and where it runs on, the direction is ignored if what it runs into (the point at 1.3 of the radius)
// is another head found, a staff line or ledger line's row (bits of lines stay on heads after removal), or a thin
// vertical stroke (a stem: ink at most 0.3 staff spaces wide across and at least 1 staff space tall); else it fails.
// A head is kept when at least 75% of the directions not ignored agree (and at least 6 are left).
if (process.env.EDGE2) {
  const owner = new Int32Array(W * H).fill(-1);
  kept.forEach((f, i) => { for (const [dx, dy] of band(f.k * 1.1, 0, 1, f.st ?? 0)) { const X = f.mx + dx, Y = f.my + dy; if (X >= 0 && Y >= 0 && X < W && Y < H) owner[Y * W + X] = i; } });
  const onLine = (x: number, y: number) => STAVES.some((st, i) => {
    const sp = st.height / 4, mid = st.y + (x - st.x) * Math.tan(ANG[i]);
    const k = Math.round((y - mid) / sp);
    if (Math.abs(k) > 2 + 6) return false; // the five lines and up to six ledger lines beyond each side
    if (Math.abs(k) % 1 !== 0) return false;
    return Math.abs(y - (mid + k * sp)) <= Math.max(1.5, 0.12 * sp) && (Math.abs(k) <= 2 || true);
  });
  const thinVertical = (x: number, y: number) => {
    if (!raw[y * W + x]) return false;
    let a = x, b = x, c = y, d = y;
    while (a > 0 && raw[y * W + a - 1]) a--;
    while (b < W - 1 && raw[y * W + b + 1]) b++;
    while (c > 0 && raw[(c - 1) * W + x]) c--;
    while (d < H - 1 && raw[(d + 1) * W + x]) d++;
    return b - a + 1 <= 0.3 * S && d - c + 1 >= S;
  };
  // within 1.5 of another head's ellipse: touching chord heads leave a bulge of ink just beyond the edge
  const EDGE_NEAR = Number(process.env.EDGE_NEAR ?? 1.5);
  const nearOther = (X: number, Y: number, i: number) => kept.some((g, j) => {
    if (j === i || Math.abs(X - g.mx) > 3 * T.a * g.k || Math.abs(Y - g.my) > 3 * T.a * g.k) return false;
    const c = Math.cos(T.th + ANG[g.st ?? 0]), s = Math.sin(T.th + ANG[g.st ?? 0]), dx = X - g.mx, dy = Y - g.my;
    const u = dx * c + dy * s, v = -dx * s + dy * c;
    return (u / (T.a * g.k)) ** 2 + (v / (T.b * g.k)) ** 2 <= EDGE_NEAR ** 2;
  });
  const before = kept.length, removed: string[] = [];
  const keep = kept.filter((f, i) => {
    const st = f.st ?? 0, a = T.a * f.k, b = T.b * f.k, c = Math.cos(T.th + ANG[st]), sn = Math.sin(T.th + ANG[st]);
    const cx = f.mx, cy = f.my;
    let agree = 0, counted = 0;
    const rs: string[] = [];
    for (let j = 0; j < 16; j++) {
      const ph = (j * Math.PI) / 8, ux = a * Math.cos(ph), vy = b * Math.sin(ph);
      const dx = ux * c - vy * sn, dy = ux * sn + vy * c;
      const pt = (r: number): [number, number] => [Math.round(cx + r * dx), Math.round(cy + r * dy)];
      const at = (r: number) => { const [X, Y] = pt(r); return X >= 0 && Y >= 0 && X < W && Y < H && ink[Y * W + X] === 1; };
      // in steps of 0.05, counted in whole steps (adding 0.05 drifts: 1.25 came out as 1.2500000000000002)
      let q = f.kind === "hollow" ? 15 : 0;
      while (q <= 20 && !at(q / 20)) q++;
      while (q <= 32 && at(q / 20)) q++;
      const r = q / 20;
      const dbg = process.env.EDGEDBG && Math.hypot(f.x - Number(process.env.EDGEDBG.split(',')[0]), f.y - Number(process.env.EDGEDBG.split(',')[1])) < 4;
      if (dbg) { const [X, Y] = pt(1.3); console.error(`  dir ${j}: ink ends at ${r.toFixed(2)}; at 1.3: owner ${X >= 0 && Y >= 0 && X < W && Y < H ? owner[Y * W + X] : '-'} (self ${i}), line ${onLine(X, Y)}, stem ${X >= 0 && Y >= 0 && X < W && Y < H ? thinVertical(X, Y) : '-'}`); }
      rs.push(r.toFixed(2));
      if (r >= 0.8 && r <= 1.25) { agree++; counted++; continue; }
      if (r > 1.25) {
        // the ink goes on past the edge: ignore the direction if, anywhere along that ink (followed from 1.25 up to 2.5),
        // it runs into another head, a staff or ledger line's row, or a thin vertical stroke
        let excuse = false;
        for (let q2 = 25; q2 <= 50 && !excuse; q2++) {
          const [X, Y] = pt(q2 / 20);
          if (X < 0 || Y < 0 || X >= W || Y >= H || ink[Y * W + X] !== 1) break;
          excuse = (owner[Y * W + X] >= 0 && owner[Y * W + X] !== i) || nearOther(X, Y, i) || onLine(X, Y) || thinVertical(X, Y);
          if (dbg && excuse) console.error(`    dir ${j} at ${(q2 / 20).toFixed(2)} (${X}, ${Y}): owner ${owner[Y * W + X]}, near ${nearOther(X, Y, i)}, line ${onLine(X, Y)}, stem ${thinVertical(X, Y)}`);
        }
        if (excuse) continue;
      }
      counted++;
    }
    const ok = counted >= 6 && agree >= 0.75 * counted;
    if (process.env.EDGEALL) console.error(`edgeall ${f.kind} ${f.x.toFixed(1)} ${f.y.toFixed(1)} ${agree} ${counted} ${rs.join(',')}`);
    if (!ok) removed.push(`${f.kind} (${f.x.toFixed(0)}, ${f.y.toFixed(0)}) ${agree}/${counted}`);
    return ok;
  });
  kept.length = 0; kept.push(...keep);
  console.error(`edge test: ${before - kept.length} removed${removed.length ? ": " + removed.join(", ") : ""}`);
}
const t4 = performance.now();
if (process.env.PASSES) console.error(`passes ${((t4 - t3) / 1000).toFixed(2)} s`);
// MEASURES_OUT=file (2026-12-10): for every head kept, every measure of both templates at its fit (position, size),
// the edge test's directions, and where it sits against its staff; JSON lines, for tuning.
function edgeStats(cx: number, cy: number, k: number, st: number, from: number) {
  const a = T.a * k, b = T.b * k, c = Math.cos(T.th + ANG[st]), sn = Math.sin(T.th + ANG[st]);
  const radii: number[] = [], excused: boolean[] = [];
  for (let i = 0; i < 16; i++) {
    const ph = (i * Math.PI) / 8, ux = a * Math.cos(ph), vy = b * Math.sin(ph);
    const dx = ux * c - vy * sn, dy = ux * sn + vy * c;
    const pt = (r: number): [number, number] => [Math.round(cx + r * dx), Math.round(cy + r * dy)];
    const at = (r: number) => { const [X, Y] = pt(r); return X >= 0 && Y >= 0 && X < W && Y < H && ink[Y * W + X] === 1; };
    let q = Math.round(from * 20);
    while (q <= 20 && !at(q / 20)) q++;
    while (q <= 32 && at(q / 20)) q++;
    radii.push(q / 20);
    let ex = false;
    if (q / 20 > 1.25) for (let q2 = 25; q2 <= 50 && !ex; q2++) { const [X, Y] = pt(q2 / 20); if (X < 0 || Y < 0 || X >= W || Y >= H || ink[Y * W + X] !== 1) break; ex = onLineG(X, Y) || thinVerticalG(X, Y) || nearAccepted(X, Y); }
    excused.push(ex);
  }
  return { radii, excused };
}
if (process.env.MEASURES_OUT) {
  const lines: string[] = [];
  const fr = (P: Int32Array, z: Zone, x: number, y: number) => count(P, z, x, y, NaN, NaN) / z.n;
  for (const f of kept) {
    const st = f.st ?? 0, kIdx = [0.9, 1, 1.1].indexOf(f.k), x = f.mx, y = f.my;
    const sh = SHAPES[st][kIdx], useBand = isFinite(BAND_FAR) && farFromStaves(x, y), sl = (useBand ? SLITSBAND : SLITSBY)[st][kIdx];
    const S0 = STAVES[st], sp = S0.height / 4, mid = S0.y + (x - S0.x) * Math.tan(ANG[st]);
    const steps = (y - mid) / (sp / 2);
    lines.push(JSON.stringify({
      kind: f.kind, x: f.x, y: f.y, mx: x, my: y, k: f.k, pass: f.pass, score: f.score, staff: st,
      steps, stepsOff: steps - Math.round(steps), beyond: Math.max(0, Math.abs(y - mid) / sp - 2), band: useBand,
      filled: { inside: fr(PFAT, sh.inside, x, y), ring: fr(PFAT, sh.ring, x, y), insideStroke: fr(PSTR, sh.inside, x, y) },
      slit: { strip: fr(PSTRIP, sl.strip, x, y), stripRaw: fr(PRAW, sl.strip, x, y), body: fr(PRAW, sl.body, x, y), ring: fr(PFAT, sl.ring, x, y), bodyStroke: fr(PSTR, sl.body, x, y) },
      edge: edgeStats(x, y, f.k, st, f.kind === "hollow" ? 0.75 : 0),
    }));
  }
  writeFileSync(process.env.MEASURES_OUT, lines.join("\n") + "\n");
}
if (NEAR) {
  nears.sort((p, q) => q.score - p.score);
  const keptN: typeof nears = [];
  for (const n of nears) if (!keptN.some((g) => Math.hypot(g.x - n.x, g.y - n.y) < 0.35 * S)) keptN.push(n);
  writeFileSync(process.env.NEAR_OUT!, keptN.map((n) => JSON.stringify({ ...n, nearestHead: Math.min(...kept.map((g) => Math.hypot(g.mx - n.x, g.my - n.y) / S), 99) })).join("\n") + "\n");
}
writeFileSync(outPath, kept.map((f) => `${f.kind} ${f.x.toFixed(1)} ${f.y.toFixed(1)} ${f.pass}`).join("\n") + "\n");
console.error(`${kept.length} heads; filled ${((t1 - t0) / 1000).toFixed(2)} s, slit ${((t2 - t1) / 1000).toFixed(2)} s (${tests} positions)`);

if (process.argv[7]) {
  // the templates at size 1, 8 times enlarged, side by side: the filled template (inside magenta, outer ring orange)
  // and the slit template (body cyan, slit light blue, outer ring orange)
  const Z = 8, R = Math.ceil(T.a * 1.7), C = (2 * R + 1) * Z, Wd = 2 * C + 4 * Z, img = Buffer.alloc(Wd * C * 3, 255);
  const put = (ox: number, z: Zone, c: [number, number, number]) => { for (let i = 0; i < z.dy.length; i++) for (let dx = z.x0[i]; dx <= z.x1[i]; dx++) for (let j = 0; j < Z; j++) for (let q = 0; q < Z; q++) { const o = 3 * (((z.dy[i] + R) * Z + j) * Wd + ox + (dx + R) * Z + q); img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2]; } };
  put(0, shapes[1].inside, [230, 0, 200]); put(0, shapes[1].ring, [255, 140, 0]);
  const sh = SLITS[1], ox = C + 4 * Z;
  put(ox, sh.body, [0, 170, 230]); put(ox, sh.strip, [170, 220, 250]); put(ox, sh.ring, [255, 140, 0]);
  writeFileSync(process.argv[7], Buffer.concat([Buffer.from(`P6\n${Wd} ${C}\n255\n`), img]));
}
