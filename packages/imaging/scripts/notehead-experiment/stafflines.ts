// A draft: removing the staff lines from an image of a system, keeping whatever crosses them.
//
//   node stafflines.ts <gray.raw> <width> <height> '<staves JSON>' <out prefix>
//
// The staves: [{ "y": row of the staff's middle line at x = "x", "x": ..., "height": top line to bottom line in
// px, "angle": degrees }], as `layout` stores them (here measured by the staves script).
// 1. Ink: darker than Otsu's threshold.
// 2. Each of a staff's five lines is followed along the image: from the row the staff predicts, in steps of a
//    staff space, the row with the most ink within a third of a staff space of the previous one (scanned lines
//    bend). The rows between steps are interpolated.
// 3. The lines' thickness: the most common length of the vertical runs of ink that contain a line's row.
// 4. At each column, the run of ink containing the line's row is erased when it is no longer than the thickness
//    plus a pixel or two: there the line is alone. A longer run is something crossing the line (a notehead, a stem,
//    an accidental, a beam, a clef) and is kept, line and all.
// Writes <prefix>.removed.pgm (the image without the lines) and <prefix>.marked.ppm (the image, the erased pixels
// in red).

import { readFileSync, writeFileSync } from "node:fs";

const [rawPath, wArg, hArg, stavesArg, prefix] = process.argv.slice(2);
const W = Number(wArg), H = Number(hArg);
const gray = readFileSync(rawPath);
const staves: { y: number; x: number; height: number; angle: number }[] = JSON.parse(stavesArg);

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
const ink = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) ink[i] = gray[i] <= threshold ? 1 : 0;
const at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : ink[y * W + x]);

// 2. Follow each line.
type Line = Float64Array; // the line's row at each column
const lines: Line[] = [];
for (const st of staves) {
  const s = st.height / 4, tan = Math.tan((st.angle * Math.PI) / 180);
  const step = Math.max(4, Math.round(s));
  for (let k = 0; k < 5; k++) {
    const predicted = (x: number) => st.y + (x - st.x) * tan + (k - 2) * s;
    const knots: [number, number][] = [];
    // from the middle outwards in both directions, each step searching near the previous
    const mid = Math.round(Math.min(W - 1, Math.max(0, st.x)));
    for (const dir of [1, -1]) {
      let prev = predicted(mid);
      for (let x0 = dir === 1 ? mid : mid - step; dir === 1 ? x0 < W : x0 >= 0; x0 += dir * step) {
        let bestRow = prev, bestInk = -1;
        const r = Math.max(2, Math.round(s / 3));
        for (let y = Math.round(prev) - r; y <= Math.round(prev) + r; y++) {
          let n = 0;
          for (let x = x0; x < Math.min(W, x0 + step); x++) n += at(x, y);
          // prefer rows near the prediction when the ink is equal
          if (n > bestInk || (n === bestInk && Math.abs(y - prev) < Math.abs(bestRow - prev))) { bestInk = n; bestRow = y; }
        }
        // a step with little ink (a gap in the line, or a big blob) keeps the previous row
        const row = bestInk >= 0.5 * Math.min(step, W - x0) ? bestRow : prev;
        knots.push([x0 + step / 2, row]);
        prev = row;
      }
    }
    knots.sort((a, b) => a[0] - b[0]);
    const line = new Float64Array(W);
    let j = 0;
    for (let x = 0; x < W; x++) {
      while (j < knots.length - 2 && knots[j + 1][0] < x) j++;
      const [xa, ya] = knots[j], [xb, yb] = knots[Math.min(j + 1, knots.length - 1)];
      line[x] = xb === xa ? ya : ya + ((yb - ya) * (x - xa)) / (xb - xa);
    }
    lines.push(line);
  }
}

// The vertical run of ink through (x, y): its top and bottom rows, or null.
function run(x: number, y: number): [number, number] | null {
  // the line's row may be a pixel off: start from the nearest ink within 1 px
  let y0 = -1;
  for (const d of [0, -1, 1]) if (at(x, y + d)) { y0 = y + d; break; }
  if (y0 < 0) return null;
  let top = y0, bottom = y0;
  while (at(x, top - 1)) top--;
  while (at(x, bottom + 1)) bottom++;
  return [top, bottom];
}

// 3. Thickness.
const counts = new Map<number, number>();
for (const line of lines) for (let x = 0; x < W; x++) {
  const r = run(x, Math.round(line[x]));
  if (r) counts.set(r[1] - r[0] + 1, (counts.get(r[1] - r[0] + 1) ?? 0) + 1);
}
const thickness = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];

// 4. Erase.
const removed = new Uint8Array(W * H);
for (const line of lines) for (let x = 0; x < W; x++) {
  const r = run(x, Math.round(line[x]));
  if (!r || r[1] - r[0] + 1 > thickness + 2) continue;
  for (let y = r[0]; y <= r[1]; y++) removed[y * W + x] = 1;
}

// The mask (<prefix>.lines.raw) is row-based (2026-12-09): a line's pixels are the ink within its own rows, also
// where it merges with something (a head, a stem). In the columns where the line is alone (the runs erased above),
// its top and bottom rows are taken relative to the followed row; every other column takes those of the nearest
// such column, if one is within maxGap columns.
const mask = new Uint8Array(W * H);
function markBand(xs: number[], rowAt: (x: number) => number, clean: (r: [number, number]) => boolean, maxGap: number) {
  const top = new Map<number, number>(), bot = new Map<number, number>();
  for (const x of xs) { const r = run(x, rowAt(x)); if (r && clean(r)) { top.set(x, r[0] - rowAt(x)); bot.set(x, r[1] - rowAt(x)); } }
  const cleanXs = [...top.keys()].sort((a, b) => a - b);
  if (!cleanXs.length) return;
  let j = 0;
  for (const x of xs) {
    while (j + 1 < cleanXs.length && Math.abs(cleanXs[j + 1] - x) <= Math.abs(cleanXs[j] - x)) j++;
    const c = cleanXs[j];
    if (Math.abs(c - x) > maxGap) continue;
    for (let y = rowAt(x) + top.get(c)!; y <= rowAt(x) + bot.get(c)!; y++) if (at(x, y)) mask[y * W + x] = 1;
  }
}
{
  const S0 = staves.length ? staves[0].height / 4 : 10;
  const all = [...Array(W).keys()];
  for (const line of lines) markBand(all, (x) => Math.round(line[x]), (r) => r[1] - r[0] + 1 <= thickness + 2, Math.round(2 * S0));
}


// 5. Ledger lines (if LEDGERS is set): short straight lines at whole staff spaces above the top line and below the
//    bottom one. For each such row (up to 6 above and below, following the staff's lines) and each small offset from
//    it (a ledger line may sit a few pixels off), the stretches where every column has ink on that row or a pixel
//    above or below it (a scanned ledger line isn't perfectly straight),
//    1.2 to 4 staff spaces long, that something crosses (a column whose vertical run of ink is longer than half a
//    staff space: a notehead or a stem; a ledger line always carries a note, a slur or hairpin seldom has a head on
//    it). In them, the run of ink through the row is erased where it is no thicker than twice a staff line (ledger lines
//    are often heavier than staff lines).
if (process.env.LEDGERS) {
  for (let si = 0; si < staves.length; si++) {
    const top = lines[si * 5], bottom = lines[si * 5 + 4];
    const S = (bottom[Math.floor(W / 2)] - top[Math.floor(W / 2)]) / 4;
    const R = Math.max(2, Math.round(0.2 * S));
    for (const [edge, dir] of [[top, -1], [bottom, 1]] as const) {
      for (let k = 1; k <= 6; k++) {
        for (let o = -R; o <= R; o++) {
          const rowAt = (x: number) => Math.round(edge[x] + dir * k * ((bottom[x] - top[x]) / 4)) + o;
          let x = 0;
          while (x < W) {
            const inkNear = (c: number) => at(c, rowAt(c)) || at(c, rowAt(c) - 1) || at(c, rowAt(c) + 1);
            if (!inkNear(x)) { x++; continue; }
            let x1 = x;
            while (x1 + 1 < W && inkNear(x1 + 1)) x1++;
            const len = x1 - x + 1;
            if (len >= 1.2 * S && len <= 4 * S) {
              let crossed = false;
              for (let c = x; c <= x1 && !crossed; c++) { const rr = run(c, rowAt(c)); if (rr && rr[1] - rr[0] + 1 > 0.5 * S) crossed = true; }
              if (crossed) {
                for (let c = x; c <= x1; c++) {
                  const rr = run(c, rowAt(c));
                  if (!rr || rr[1] - rr[0] + 1 > 2 * thickness) continue;
                  for (let y = rr[0]; y <= rr[1]; y++) removed[y * W + c] = 1;
                }
                markBand([...Array(x1 - x + 1).keys()].map((i) => x + i), rowAt, (r) => r[1] - r[0] + 1 <= 2 * thickness, x1 - x + 1);
              }
            }
            x = x1 + 1;
          }
        }
      }
    }
  }
}

const pgm = Buffer.alloc(W * H), ppm = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) {
  pgm[i] = removed[i] ? 255 : gray[i];
  ppm[3 * i] = removed[i] ? 230 : gray[i];
  ppm[3 * i + 1] = removed[i] ? 0 : gray[i];
  ppm[3 * i + 2] = removed[i] ? 0 : gray[i];
}
writeFileSync(`${prefix}.removed.pgm`, Buffer.concat([Buffer.from(`P5\n${W} ${H}\n255\n`), pgm]));
// <prefix>.lines.raw: the mask, 1 where a staff or ledger line's own pixels are (what removal erases), else 0
writeFileSync(`${prefix}.lines.raw`, Buffer.from(mask));
writeFileSync(`${prefix}.marked.ppm`, Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), ppm]));
console.log(`threshold ${threshold}, line thickness ${thickness} px`);
