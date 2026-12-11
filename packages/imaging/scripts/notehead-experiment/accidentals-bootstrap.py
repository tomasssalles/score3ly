# accidentals-bootstrap.py <score folder of run-score.py> <matches folder> <out glyphs.json> (2026-12-11, the plan
# "Detecting accidentals", step 2): the score's own accidentals, from its excellent matches (accidentals-match.ts, one
# p<n>.json per page): ink zone at least INK (0.92) ink, paper zone at most PAPER (0.05), its surroundings at most ISO
# (0.15) ink, and in context: a notehead to its right at its height (the matcher's `head`), or left of its staff's first
# notehead (a key signature; heads within 1 staff space of a match don't count, being often false heads on
# accidentals). Each glyph is cut out: the ink within 3 px of the template drawn at the match, staff-line pixels kept
# only where the glyph's ink continues above and below them. Written in accidentals-fonts.ts's format, one "font" per
# match, so that accidentals-params.py measures each and takes the median per kind: the score's template.
import json, glob, os, sys
score, mdir, out = sys.argv[1:4]
INK, PAPER, ISO = (float(os.environ.get(k, d)) for k, d in (("INK", 0.92), ("PAPER", 0.05), ("ISO", 0.15)))
d = json.load(open(f"{score}/score.json"))
G, n = {}, 0
for p in d["pages"]:
    if not p.get("region"): continue
    pg = p["page"]; w, h = p["region"][2], p["region"][3]
    f = f"{mdir}/p{pg}.json"
    if not os.path.exists(f): continue
    D = json.load(open(f)); S = D["S"]; th = D["threshold"]
    T = {(t["kind"], t["k"]): t for t in D["tpls"]}
    g = open(f"{score}/p{pg}/region.raw", "rb").read(); lm = open(f"{score}/p{pg}/region.lines.raw", "rb").read()
    staves = json.load(open(f"{score}/p{pg}/staves.json"))
    heads = [(float(a), float(b)) for _, a, b, _ in (l.split() for l in open(f"{score}/p{pg}/heads.txt") if l.strip())]
    M = D["matches"]
    # each staff's first notehead (not one sitting on a match)
    first = []
    for st in staves:
        xs = [x for x, y in heads if abs(y - st["y"]) <= st["height"] / 2 + 2 * S and all(abs(x - (m["x"] + T[(m["kind"], m["k"])]["box"][1] / 2)) > S or abs(y - m["y"]) > S for m in M)]
        first.append(min(xs) if xs else float("inf"))
    for m in M:
        if m["ink"] < INK or m["paper"] > PAPER or m["iso"] > ISO: continue
        si = min(range(len(staves)), key=lambda i: abs(staves[i]["y"] - m["y"]))
        if not (m["head"] or m["x"] < first[si]): continue
        t = T[(m["kind"], m["k"])]
        near = set()
        for a, b in t["ink"]:
            for dy in range(-3, 4):
                for dx in range(-3, 4):
                    if dx * dx + dy * dy <= 9: near.add((m["x"] + a + dx, m["y"] + b + dy))
        xs = [x for x, _ in near]; ys = [y for _, y in near]
        x0, x1, y0, y1 = max(0, min(xs)), min(w - 1, max(xs)), max(0, min(ys)), min(h - 1, max(ys))
        ink = lambda x, y: 0 <= x < w and 0 <= y < h and g[y * w + x] <= th
        def keep(x, y):
            if (x, y) not in near or not ink(x, y): return False
            if not lm[y * w + x]: return True
            # a line's pixel: kept where the glyph's ink continues right above and below the line
            u = y
            while u > 0 and lm[u * w + x]: u -= 1
            dn = y
            while dn < h - 1 and lm[dn * w + x]: dn += 1
            return ink(x, u) and ink(x, dn) and (x, u) in near and (x, dn) in near
        rows = ["".join("1" if keep(x, y) else "0" for x in range(x0, x1 + 1)) for y in range(y0, y1 + 1)]
        G.setdefault(f"p{pg}:{m['x']},{m['y']}", {})[m["kind"]] = {"rows": rows, "noteY": m["y"] - y0, "noteX": 0, "sp": S, "x0": x0, "y0": y0, "k": m["k"]}
        n += 1
json.dump(G, open(out, "w"))
print(f"{n} excellent matches", file=sys.stderr)
