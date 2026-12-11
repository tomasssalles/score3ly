# accidentals-bootstrap.py <score folder of run-score.py> <matches folder> <out glyphs.json> (2026-12-11, the plan
# "Detecting accidentals", step 2): the score's own accidentals, from its excellent matches (accidentals-match.ts, one
# p<n>.json per page): ink zone at least INK (0.92) ink, paper zone at most PAPER (0.05), its surroundings at most ISO
# (0.15) ink, and in context: a notehead to its right at its height (the matcher's `head`), or left of its staff's first
# notehead (a key signature; heads within 1 staff space of a match don't count, being often false heads on
# accidentals). Each glyph is cut out by its own ink: the ink connected to the template's ink at the match, within its box
# widened by 0.5 staff spaces (a glyph reaching that edge is joined to something else and left out), staff-line pixels
# counted as the glyph's where the template expects ink (widened by 2 px), as paper elsewhere. Written in accidentals-fonts.ts's format, one "font" per
# match, so that accidentals-params.py measures each and takes the median per kind: the score's template.
import json, glob, os, sys
score, mdir, out = sys.argv[1:4]
INK, PAPER, ISO = (float(os.environ.get(k, d)) for k, d in (("INK", 0.92), ("PAPER", 0.05), ("ISO", 0.15)))
d = json.load(open(f"{score}/score.json"))
# the template the matches were made with (the defaults unless PARAMS), for the bars' expected places
DP = json.load(open(os.environ.get("PARAMS", os.path.join(os.path.dirname(os.path.abspath(__file__)), "accidentals-defaults.json"))))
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
        bx0, bx1, by0, by1 = t["box"]
        x0, x1 = max(0, int(m["x"] + bx0 - 0.5 * S)), min(w - 1, int(m["x"] + bx1 + 0.5 * S))
        y0, y1 = max(0, int(m["y"] + by0 - 0.5 * S)), min(h - 1, int(m["y"] + by1 + 0.5 * S))
        ink = lambda x, y: x0 <= x <= x1 and y0 <= y <= y1 and g[y * w + x] <= th
        # a line's pixel is part of the glyph where the template expects ink (its ink zone at the match, widened by
        # 2 px), and paper elsewhere: a bar lying on a line keeps its pixels, the lines beside the glyph don't join it
        expect = set()
        for a, b in t["ink"]:
            for dy in range(-2, 3):
                for dx in range(-2, 3):
                    if dx * dx + dy * dy <= 4: expect.add((m["x"] + a + dx, m["y"] + b + dy))
        def ok(x, y):
            if not ink(x, y): return False
            return not lm[y * w + x] or (x, y) in expect
        # the glyph: the ink connected to the template's ink at the match (8-connected), within the widened box
        seeds = [(m["x"] + a, m["y"] + b) for a, b in t["ink"] if ok(m["x"] + a, m["y"] + b)]
        comp, todo = set(seeds), list(seeds)
        while todo:
            x, y = todo.pop()
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    q = (x + dx, y + dy)
                    if q not in comp and ok(*q): comp.add(q); todo.append(q)
        if not comp: continue
        xs = [x for x, _ in comp]; ys = [y for _, y in comp]
        cx0, cx1, cy0, cy1 = min(xs), max(xs), min(ys), max(ys)
        # a glyph that runs into the widened box's edge is joined to something else (a stem, a beam, a head): left out
        if cx0 <= x0 or cx1 >= x1 or cy0 <= y0 or cy1 >= y1: continue
        rows = ["".join("1" if (x, y) in comp else "0" for x in range(cx0, cx1 + 1)) for y in range(cy0, cy1 + 1)]
        x0, y0 = cx0, cy0
        # the template's bars where accidentals-params.py looks for the glyph's (sharp, natural): each bar's centre
        # line in the glyph's pixels (y at the template's middle column, the slope, that column)
        expect = None
        if m["kind"] in ("sharp", "natural"):
            q = DP[m["kind"]]["default"]; sk = S * m["k"]; xc = m["x"] + sk * q["width"] / 2 - x0
            expect = [[m["y"] + sk * q[f"{b}.y"] - y0, q[f"{b}.slope"], xc] for b in ("bar1", "bar2")]
        G.setdefault(f"p{pg}:{m['x']},{m['y']}", {})[m["kind"]] = {"rows": rows, "noteY": m["y"] - y0, "noteX": 0, "sp": S, "x0": x0, "y0": y0, "k": m["k"], "expect": expect}
        n += 1
json.dump(G, open(out, "w"))
print(f"{n} excellent matches", file=sys.stderr)
