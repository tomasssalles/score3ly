# accidentals-params.py <glyphs.json> <out.json> (2026-12-11, the plan "Detecting accidentals"): each glyph rendered
# by accidentals-fonts.ts measured as a few parameters, in staff spaces (SP = 20 px), vertical positions relative to the
# note's staff position (positive downwards); then the median over the fonts, the default per kind.
#   sharp, natural: the two vertical strokes (x of their middles from the glyph's left, thickness, top, bottom), the
#     two bars (their middle at the glyph's centre, thickness, slope: rise per staff space to the right, positive up)
#   flat: the stem (thickness, top, bottom), the bowl (width right of the stem, top, bottom, the hole's height)
#   doublesharp: width, height, ink share of its box
#   doubleflat: width, the two stems' spacing, top, bottom
import json, os, sys, statistics as st
CAP = float(os.environ.get("CAP", 1.0))
SP = None  # from the glyphs (rendered at accidentals-fonts.ts SP px per staff space)
G = json.load(open(sys.argv[1]))
SP = round(next(iter(next(iter(G.values())).values()))["sp"])
med = lambda xs: st.median(xs) if xs else None
def cols_runs(R):
    h, w = len(R), len(R[0])
    out = []
    for x in range(w):
        runs, y = [], 0
        while y < h:
            if R[y][x] == "1":
                y0 = y
                while y < h and R[y][x] == "1": y += 1
                runs.append((y0, y - 1))
            else: y += 1
        out.append(runs)
    return out
def strokes(R, minlen):
    # column groups whose longest run is at least minlen (px)
    C = cols_runs(R); groups = []
    for x, runs in enumerate(C):
        long = [r for r in runs if r[1] - r[0] + 1 >= minlen]
        if long:
            r = max(long, key=lambda r: r[1] - r[0])
            if groups and groups[-1][-1][0] == x - 1: groups[-1].append((x, r))
            else: groups.append([(x, r)])
    return C, groups
def stroke_desc(g, ny, x0=0):
    xs = [x for x, _ in g]
    return {"x": ((xs[0] + xs[-1]) / 2 - x0) / SP, "thick": len(xs) / SP, "top": (min(r[0] for _, r in g) - ny) / SP, "bottom": (max(r[1] for _, r in g) - ny) / SP}
def bars(R, C, skip, ny, between=None, expect=None):
    # the runs of the columns outside the strokes (with `between`, only those between them: a natural's bars), two
    # per column: upper and lower bar. With `expect` (the template's bars at a score's match: y at a column, slope,
    # that column), each bar takes the run whose centre is closest to the template's bar at that column; else the
    # topmost and the bottommost run.
    up, lo = [], []
    for x, runs in enumerate(C):
        if x in skip or (between and not between[0] < x < between[1]): continue
        # (a bar's run: at most CAP staff spaces long, 1 by default since 2026-12-11; it was 0.6, which dropped the heavy
        # bars of Villa-Lobos where they touch a line or a stroke)
        rs = [r for r in runs if r[1] - r[0] + 1 <= CAP * SP]
        if expect:
            if not rs: continue
            for (yc, sl, xc), L in zip(expect, (up, lo)):
                ye = yc - sl * (x - xc)
                L.append((x, min(rs, key=lambda r: abs((r[0] + r[1]) / 2 - ye))))
        elif len(rs) >= 2:
            rs.sort(); up.append((x, rs[0])); lo.append((x, rs[-1]))
    def line(L):
        xs = [x for x, _ in L]; ys = [(r[0] + r[1]) / 2 for _, r in L]
        mx, my = sum(xs) / len(xs), sum(ys) / len(ys)
        sxx = sum((x - mx) ** 2 for x in xs); m = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sxx if sxx else 0
        return m, mx, my
    def fit(L):
        # robust (the project owner's rule): the column that changes the slope most when left out is dropped, if it
        # changes it by more than 0.1 (rise per staff space), and the slope computed again; while at least half the
        # columns, and at least 3, are left
        if len(L) < 3: return None
        keep = list(L)
        while len(keep) - 1 >= max(3, len(L) / 2):
            m0 = line(keep)[0]
            eff = [abs(line(keep[:i] + keep[i + 1:])[0] - m0) for i in range(len(keep))]
            i = max(range(len(keep)), key=lambda j: eff[j])
            if eff[i] <= 0.1: break
            keep = keep[:i] + keep[i + 1:]
        m, mx, my = line(keep)
        cx = len(R[0]) / 2
        return {"y": (my + m * (cx - mx) - ny) / SP, "thick": med([r[1] - r[0] + 1 for _, r in keep]) / SP, "slope": -m, "cols": len(keep), "dropped": len(L) - len(keep)}
    return fit(up), fit(lo)
P = {}
for font, kinds in G.items():
    for kind, g in kinds.items():
        R, ny = g["rows"], g["noteY"]
        h, w = len(R), len(R[0])
        ink = [(x, y) for y in range(h) for x in range(w) if R[y][x] == "1"]
        x0, x1 = min(x for x, _ in ink), max(x for x, _ in ink); y0, y1 = min(y for _, y in ink), max(y for _, y in ink)
        d = {"width": (x1 - x0 + 1) / SP, "height": (y1 - y0 + 1) / SP, "top": (y0 - ny) / SP, "bottom": (y1 - ny) / SP}
        if kind in ("sharp", "natural"):
            C, gs = strokes(R, 0.5 * (y1 - y0 + 1))
            if len(gs) >= 2:
                a, b = gs[0], gs[-1]
                d["left"], d["right"] = stroke_desc(a, ny, x0), stroke_desc(b, ny, x0)
                d["spacing"] = d["right"]["x"] - d["left"]["x"]
                skip = {x for grp in gs for x, _ in grp}
                u, l = bars(R, C, skip, ny, (a[-1][0], b[0][0]) if kind == "natural" else None, g.get("expect"))
                d["bar1"], d["bar2"] = u, l
                if u and l: d["barGap"] = l["y"] - u["y"]
        elif kind == "flat":
            C, gs = strokes(R, 0.6 * (y1 - y0 + 1))
            if not gs: P.setdefault(kind, {})[font] = d; continue
            s = gs[0]; d["stem"] = stroke_desc(s, ny, x0)
            sr = s[-1][0]
            bowl = [(x, y) for x, y in ink if x > sr + 0.15 * SP]  # (beyond a serif at the stem's top)
            if not bowl: P.setdefault(kind, {})[font] = d; continue
            d["bowlWidth"] = (max(x for x, _ in bowl) - sr) / SP
            d["bowlTop"] = (min(y for _, y in bowl) - ny) / SP; d["bowlBottom"] = (max(y for _, y in bowl) - ny) / SP
            # the hole: paper right of the stem enclosed by the bowl, rows where paper lies between stem and ink
            hole = 0
            for y in range(h):
                row = R[y]; xs = [x for x in range(sr + 1, w) if row[x] == "1"]
                if xs and any(row[x] == "0" for x in range(sr + 1, max(xs))): hole += 1
            d["holeHeight"] = hole / SP
        elif kind == "doublesharp":
            d["ink"] = len(ink) / ((x1 - x0 + 1) * (y1 - y0 + 1))
        elif kind == "doubleflat":
            C, gs = strokes(R, 0.6 * (y1 - y0 + 1))
            if len(gs) >= 2: d["stemSpacing"] = stroke_desc(gs[-1], ny)["x"] - stroke_desc(gs[0], ny)["x"]
        P.setdefault(kind, {})[font] = d
def flat(d, pre=""):
    out = {}
    for k, v in d.items():
        if isinstance(v, dict): out.update(flat(v, pre + k + "."))
        elif v is not None: out[pre + k] = v
    return out
res = {}
for kind, fonts in P.items():
    F = {f: flat(d) for f, d in fonts.items()}
    keys = sorted(set(k for d in F.values() for k in d))
    res[kind] = {"fonts": F, "default": {k: med([d[k] for d in F.values() if k in d]) for k in keys}}
    print(f"\n{kind} ({len(F)})")
    if len(F) <= 6:
        print(f"{'':16}" + "".join(f"{f[:8]:>9}" for f in F) + "   default")
        for k in keys:
            print(f"{k:16}" + "".join(f"{F[f].get(k, float('nan')):9.2f}" for f in F) + f"{res[kind]['default'][k]:10.2f}")
    else:
        # many (a score's matches): the median, and the spread (interquartile range) of each parameter
        q = lambda xs, t: sorted(xs)[int(t * (len(xs) - 1))]
        for k in keys:
            xs = [d[k] for d in F.values() if k in d]
            print(f"{k:16}{res[kind]['default'][k]:8.2f}   ({q(xs, .25):.2f} to {q(xs, .75):.2f}, {len(xs)})")
json.dump(res, open(sys.argv[2], "w"), indent=1)
