# stems.py <score folder of run-score.py> <out.json> (2026-12-11, the project owner's idea): which heads found have a
# stem. On the gray image (region.raw), a pixel is "dark" when it is darker than the paper's gray (the median of the
# page's pixels lighter than the Otsu threshold) by at least DARK (0.2) of the way to that threshold: far more lenient than the ink, so that faint stems (Kinderscenen's, 183 to 211 on paper at 228)
# still count. A stem in one of four places:
#   up-right: a column within the head's right part (from 0.3 to 1.4 of its semi-axis right of its centre), dark from the
#     head's centre upwards to at least MINLEN (2) staff spaces above it, gaps of up to GAP (0.5) staff spaces bridged (thin stems scaled
#     down break into pieces: Bendel's had white gaps of 7 px);
#   down-left: the same, mirrored; up-left and down-right: the odd sides.
# A stem that leaves the region (dark up to its edge) counts, whatever its length inside it (the region cuts it).
# Other heads along a stem are dark too, so a stem through a chord is followed. For each head: which of the four it has,
# and for a stem on an odd side, whether another head found lies along it (its centre within 0.6 staff spaces of the
# stem's column, between the head and the stem's end, which is followed up to 8 staff spaces), or the other head of a
# second: on the stem's other side, 0.25 to 0.75 staff spaces behind (not level with it, as a head after an accidental is).
import json, os, sys
score, out = sys.argv[1:3]
MINLEN = float(os.environ.get("MINLEN", 2.0)); GAP = float(os.environ.get("GAP", 0.5)); DARK = float(os.environ.get("DARK", 0.2)); FAR = 8
d = json.load(open(f"{score}/score.json")); head = json.load(open(f"{score}/head.json"))
res = {}
for p in d["pages"]:
    if not p.get("region"): continue
    pg = p["page"]; w, h = p["region"][2], p["region"][3]; S = p["staff_space"]
    g = open(f"{score}/p{pg}/region.raw", "rb").read()
    hist = [0] * 256
    for v in g: hist[v] += 1
    tot = len(g); sT = sum(i * hist[i] for i in range(256)); sB = wB = 0; best = -1; th = 128
    for t in range(256):
        wB += hist[t]
        if not wB or wB == tot: continue
        sB += t * hist[t]; mB = sB / wB; mF = (sT - sB) / (tot - wB); b = wB * (tot - wB) * (mB - mF) ** 2
        if b > best: best = b; th = t
    light = [v for v in range(th + 1, 256) for _ in range(hist[v])]
    paper = light[len(light) // 2] if light else 255
    soft = paper - DARK * (paper - th)
    dark = lambda x, y: 0 <= x < w and 0 <= y < h and g[y * w + x] <= soft
    a = head["a"] * S
    heads = [(l.split()[0], float(l.split()[1]), float(l.split()[2])) for l in open(f"{score}/p{pg}/heads.txt") if l.strip()]
    gap = round(GAP * S); need = MINLEN * S
    def reach(cx, cy, dx0, dx1, dy):
        # the farthest any column in [cx+dx0, cx+dx1] stays dark from the head's centre in direction dy, and that column
        bestr, bx = 0, None
        for x in range(round(cx + dx0), round(cx + dx1) + 1):
            y, last, miss = round(cy), round(cy), 0
            while 0 <= y < h and abs(y - cy) <= FAR * S:  # (far enough to find a chord's other heads on it)
                if dark(x, y) or dark(x + 1, y): last = y; miss = 0
                else:
                    miss += 1
                    if miss > gap: break
                y += dy
            r = abs(last - cy)
            if not 0 <= y < h and abs(y - last) <= gap + 1: r = need  # it leaves the region still dark: may go on, so it counts
            if r > bestr: bestr, bx = r, x
        return bestr, bx
    out_p = []
    for kind, cx, cy in heads:
        places = {}
        for name, dx0, dx1, dy in (("up-right", 0.3 * a, 1.4 * a, -1), ("down-left", -1.4 * a, -0.3 * a, 1), ("up-left", -1.4 * a, -0.3 * a, -1), ("down-right", 0.3 * a, 1.4 * a, 1)):
            r, bx = reach(cx, cy, dx0, dx1, dy)
            if r >= need:
                others = any(abs(ox - bx) <= 0.6 * S + a and (0.5 * S < (oy - cy) * dy <= r or (0.25 * S <= -(oy - cy) * dy <= 0.75 * S and (ox - bx) * (cx - bx) < 0))
                             for _, ox, oy in heads if (ox, oy) != (cx, cy))
                places[name] = {"len": r / S, "x": bx, "others": others}
        out_p.append({"kind": kind, "x": cx, "y": cy, "stems": places})
    res[pg] = out_p
    print(f"p{pg}: {len(out_p)} heads; filled without any stem: {sum(1 for o in out_p if o['kind'] == 'filled' and not o['stems'])}", file=sys.stderr)
json.dump(res, open(out, "w"))
