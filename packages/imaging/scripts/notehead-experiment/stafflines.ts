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
// A ledger passes the runs its detection accepted (`runs`, by column): they are where the ledger really is. Measuring
// again at the row tried (as before 2026-12-10) could miss the ledger by a pixel and, with run()'s pixel of tolerance,
// take a stem or a head touching it instead, whose height was then copied to the whole ledger's width.
function markBand(xs: number[], rowAt: (x: number) => number, clean: (r: [number, number]) => boolean, maxGap: number, runs?: Map<number, [number, number]>) {
  const top = new Map<number, number>(), bot = new Map<number, number>();
  for (const x of xs) { const r = runs ? runs.get(x) : run(x, rowAt(x)); if (r && clean(r)) { top.set(x, r[0] - rowAt(x)); bot.set(x, r[1] - rowAt(x)); } }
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
const STRICT = !!process.env.STRICT_LEDGERS;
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
            if (process.env.LEDGER_BOX && len >= 0.5 * S) { const [bx0, bx1, by0, by1] = process.env.LEDGER_BOX.split(",").map(Number); if (x1 >= bx0 && x <= bx1 && rowAt(x) >= by0 && rowAt(x) <= by1) console.error(`stretch of ink ${x}..${x1} row ${rowAt(x)} (offset ${o}): ${(len / S).toFixed(2)} staff spaces (need 1.2 to 4, i.e. ${(1.2 * S).toFixed(1)} to ${(4 * S).toFixed(1)} px)`); }
            if (len >= 1.2 * S && len <= 4 * S) {
              if (process.env.LEDGER_BOX) { const [bx0, bx1, by0, by1] = process.env.LEDGER_BOX.split(",").map(Number); if (x1 >= bx0 && x <= bx1 && rowAt(x) >= by0 && rowAt(x) <= by1) console.error(`candidate ${x}..${x1} row ${rowAt(x)} (offset ${o}), ${((x1 - x + 1) / S).toFixed(2)} staff spaces`); }
              let crossed = false;
              for (let c = x; c <= x1 && !crossed; c++) { const rr = run(c, rowAt(c)); if (rr && rr[1] - rr[0] + 1 > 0.5 * S) crossed = true; }
              if (crossed) {
                // STRICT_LEDGERS (2026-12-09): a ledger only where it looks like one. Its clean columns (runs no longer
                // than twice a staff line) must agree: lengths within max(1.5 px, 20%) of their median, middles within
                // max(1 px, 0.05 staff spaces) of their straight-line fit; at least 80% of the clean columns agree, and
                // those that do add up to at least 0.35 staff spaces (LEDGER_MINCLEAN; 0.5 missed ledgers shortened beside an accidental). Only they are erased, and the rest of the
                // stretch is completed from them (the mask's rows).
                // a ledger may be much heavier than a staff line (Clair de lune at 20 px: lines 2 px, ledgers 5): its clean runs
                // are at most max(twice a staff line, 0.3 staff spaces) with STRICT_LEDGERS
                const maxL = STRICT ? Math.max(2 * thickness, 0.3 * S) : 2 * thickness;
                const cl: { c: number; r: [number, number] }[] = [];
                for (let c = x; c <= x1; c++) { const rr = run(c, rowAt(c)); if (rr && rr[1] - rr[0] + 1 <= maxL) cl.push({ c, r: rr }); }
                let good = cl, stretchL = x, stretchR = x1;
                if (STRICT) {
                  good = [];
                  if (cl.length) {
                    const lens = cl.map((q) => q.r[1] - q.r[0] + 1).sort((a, b) => a - b), Lm = lens[Math.floor(lens.length / 2)];
                    const byLen = cl.filter((q) => Math.abs(q.r[1] - q.r[0] + 1 - Lm) <= Math.max(1.5, 0.2 * Lm));
                    if (byLen.length >= 2) {
                      const n = byLen.length, mx = byLen.reduce((a, q) => a + q.c, 0) / n, my = byLen.reduce((a, q) => a + (q.r[0] + q.r[1]) / 2, 0) / n;
                      let sxy = 0, sxx = 0;
                      for (const q of byLen) { sxy += (q.c - mx) * ((q.r[0] + q.r[1]) / 2 - my); sxx += (q.c - mx) ** 2; }
                      const m = sxx ? sxy / sxx : 0, tol = Math.max(1, 0.05 * S);
                      good = byLen.filter((q) => Math.abs((q.r[0] + q.r[1]) / 2 - (my + m * (q.c - mx))) <= tol);
                      if (process.env.LEDGER_BOX) { const [bx0, bx1, by0, by1] = process.env.LEDGER_BOX.split(",").map(Number); if (x1 >= bx0 && x <= bx1 && rowAt(x) >= by0 && rowAt(x) <= by1) console.error(`stretch ${x}..${x1} row ${rowAt(x)} (offset ${o}): ${cl.length} clean columns ${cl.map((q) => q.c).join(",")}; ${byLen.length} of even thickness; ${good.length} on the line; need at least ${(0.8 * cl.length).toFixed(1)} and ${(0.5 * S).toFixed(1)}`); }
                      if (good.length < 0.8 * cl.length || good.length < Number(process.env.LEDGER_MINCLEAN ?? 0.35) * S) good = [];
                      // FOLLOW (2026-12-09): the stroke is followed beyond the stretch in both directions, as a line:
                      // column by column, a thin run (at most twice a staff line) whose middle stays within 1.5 px of the
                      // previous one; through runs that merge with something (a head, a stem) for up to 1.6 staff spaces;
                      // it ends at paper. The whole stroke must be at most 4 staff spaces long, and the difference
                      // between its two ends' distances to the staff (the drift) at most LEDGER_DRIFT px (0.15 staff
                      // spaces by default): a hairpin or a slur runs on and fails.
                      if (good.length) {
                        const all = [...good];
                        const follow = (from: { c: number; r: [number, number] }, dir: number) => {
                          let c = from.c + dir, y = (from.r[0] + from.r[1]) / 2, gap = 0, end = from.c;
                          while (c >= 0 && c < W) {
                            const rr = run(c, Math.round(y));
                            if (rr && rr[1] - rr[0] + 1 <= maxL && Math.abs((rr[0] + rr[1]) / 2 - y) <= 1.5) { y = (rr[0] + rr[1]) / 2; all.push({ c, r: rr }); end = c; gap = 0; }
                            else if (rr && gap < 1.6 * S) gap++;
                            else break;
                            c += dir;
                          }
                          return end;
                        };
                        const L = Math.min(x, follow(good[0], -1)), R = Math.max(x1, follow(good[good.length - 1], 1));
                        all.sort((a, b) => a.c - b.c);
                        const n2 = all.length, mx2 = all.reduce((a, q) => a + q.c, 0) / n2, my2 = all.reduce((a, q) => a + (q.r[0] + q.r[1]) / 2, 0) / n2;
                        let sxy2 = 0, sxx2 = 0;
                        for (const q of all) { sxy2 += (q.c - mx2) * ((q.r[0] + q.r[1]) / 2 - my2); sxx2 += (q.c - mx2) ** 2; }
                        const m2 = sxx2 ? sxy2 / sxx2 : 0, c0 = all[0].c, c1 = all[n2 - 1].c;
                        const mStaff = c1 > c0 ? (edge[c1] - edge[c0]) / (c1 - c0) : 0;
                        const drift = Math.abs(m2 - mStaff) * (c1 - c0), lim = Number(process.env.LEDGER_DRIFT ?? 0.15 * S);
                        // ...and straight as a whole: every followed column's middle within max(1.5 px, 0.08 staff
                        // spaces) of the straight-line fit (a tie or a slur's arc bends away from it)
                        let dev = 0;
                        for (const q of all) dev = Math.max(dev, Math.abs((q.r[0] + q.r[1]) / 2 - (my2 + m2 * (q.c - mx2))));
                        // ...and its ink must be there all along (COVER, 2026-12-09): what crosses a ledger can only add
                        // ink, so across the whole stroke, crossings included, the band the fit and the clean columns'
                        // median thickness describe must be ink: at least 90% of it, and in every column at least half
                        // (a letter's tops, a series of hills, leave holes in it)
                        let cover = 1, worst = 1;
                        if (process.env.LEDGER_COVER !== "0") {
                          const th = [...all.map((q) => q.r[1] - q.r[0] + 1)].sort((a, b) => a - b)[Math.floor(all.length / 2)];
                          let inkN = 0, tot = 0;
                          // (the two columns at each end left out: a ledger's ends taper)
                          for (let c = c0 + 2; c <= c1 - 2; c++) {
                            const mid = my2 + m2 * (c - mx2), t = Math.round(mid - (th - 1) / 2);
                            let k = 0;
                            for (let y = t; y < t + th; y++) k += at(c, y);
                            inkN += k; tot += th; worst = Math.min(worst, k / th);
                          }
                          cover = tot ? inkN / tot : 0;
                        }
                        const ok = R - L + 1 <= 4 * S && drift <= lim && dev <= Math.max(1.5, 0.08 * S) && cover >= 0.9 && worst >= 0.5;
                        if (process.env.LEDGER_DBG) console.error(`ledger ${L}..${R} (${((R - L + 1) / S).toFixed(1)} sp) at row ${rowAt(x)}: drift ${drift.toFixed(2)} px, off the line ${dev.toFixed(2)} px, ink ${(cover * 100).toFixed(0)}% (worst column ${(worst * 100).toFixed(0)}%): ${ok ? "kept" : "rejected"}`);
                        good = ok ? all : [];
                        if (ok) { stretchL = L; stretchR = R; }
                      }
                    }
                  }
                }
                if (process.env.LEDGER_FAILS && STRICT && !good.length) console.error(`fail ${x}..${x1} row ${rowAt(x)} (offset ${o}): ${cl.length} clean columns (${cl.map((q) => q.r[1] - q.r[0] + 1).join(",")})`);
                for (const q of good) for (let y = q.r[0]; y <= q.r[1]; y++) removed[y * W + q.c] = 1;
                if (good.length) {
                  const runs = new Map(good.map((q) => [q.c, q.r] as [number, [number, number]]));
                  markBand([...Array(stretchR - stretchL + 1).keys()].map((i) => stretchL + i), rowAt, (r) => true, stretchR - stretchL + 1, runs);
                }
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
