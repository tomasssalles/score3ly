# prep2.py: code's phase 2 proposal per system, from the confirmed staves (r2.json) and the systems.
import json, math, os, subprocess
D = os.path.dirname(os.path.abspath(__file__))
PAGE = os.path.join(D, "k6-000.png"); PW, PH = 2000, 2578
SYSTEMS = [[1, 2], [3, 4], [5, 6], [7, 8], [9, 10]]
MARGIN = 0.01
spec = json.load(open(os.path.join(D, "r2.json")))
st = {s["n"]: s for s in spec["staves"]}
def c05(s):  # centre row (page fraction) where the staff crosses x = 0.5
    return s["center"] + (0.5 - s["x"]) * PW * math.tan(math.radians(s["angle"])) / PH
def run(a): subprocess.run(["convert", *a], check=True)
def pgm(path):
    raw = open(path, "rb").read()
    head, rest = raw.split(b"\n", 1)
    dims, rest = rest.split(b"\n", 1)
    mx, data = rest.split(b"\n", 1)
    w, h = map(int, dims.split())
    return w, h, data
out = {}
for i, sys_ in enumerate(SYSTEMS, 1):
    ss = [st[n] for n in sys_]
    ang = sum(s["angle"] for s in ss) / len(ss)
    cy = sum(c05(s) for s in ss) / len(ss)
    top = c05(st[SYSTEMS[i - 2][-1]]) if i > 1 else 0.0
    bot = c05(st[SYSTEMS[i][0]]) if i < len(SYSTEMS) else 1.0
    top, bot = max(0.0, top - MARGIN), min(1.0, bot + MARGIN)
    y0, y1 = round(top * PH), round(bot * PH)
    base = os.path.join(D, f"s{i}")
    # straighten around (0.5, cy): the staves' rows at x = 0.5 stay where they are
    rot = ["-virtual-pixel", "white", "-distort", "SRT", f"{0.5 * PW},{cy * PH} 1 {-ang}"]
    run([PAGE, *rot, "-crop", f"{PW}x{y1 - y0}+0+{y0}", "+repage", base + "-crop.png"])
    run([base + "-crop.png", "-colorspace", "gray", base + "-crop.pgm"])
    w, h, d = pgm(base + "-crop.pgm")
    sample = sorted(d[::97])
    T = sample[len(sample) // 2] - 35  # ink: darker than the paper (the crop's median) by 35
    dark = lambda x, y: 0 <= x < w and 0 <= y < h and d[y * w + x] < T
    staves = []
    for s in ss:
        c = c05(s) * PH - y0; sh = s["height"] * PH
        rows = [round(c - sh / 2 + k * sh / 4) for k in range(5)]
        spaces = [round(c - sh / 2 + (k + 0.5) * sh / 4) for k in range(4)]
        lo, hi = round((spec["window"][0] - 0.05) * w), round((spec["window"][1] + 0.05) * w)
        best = (0, 0)
        staves.append({"rows": rows, "start": best[0], "end": best[1], "height": sh})
    sh = sum(s["height"] for s in staves) / len(staves)
    span = (staves[0]["rows"][0], staves[-1]["rows"][-1])
    lo, hi = round((spec["window"][0] - 0.02) * w), round((spec["window"][1] + 0.02) * w)
    # vertical strokes dark (±1 px) all the way from the top line of the top staff to the bottom line of the bottom one
    cands = []
    for x in range(lo, hi):
        n = sum(1 for y in range(span[0], span[1] + 1) if dark(x, y) or dark(x - 1, y) or dark(x + 1, y))
        if n >= 0.9 * (span[1] - span[0] + 1): cands.append(x)
    groups = []
    for x in cands:
        if groups and x - groups[-1][-1] <= 0.4 * sh: groups[-1].append(x)
        else: groups.append([x])
    # staff lines on a side of x: the share of the columns within one staff height where most of the lines are dark
    def lines_side(x, sign):
        xs = [x + sign * k for k in range(4, round(sh) + 4)]
        ok = 0
        for xx in xs:
            n = sum(1 for st_ in staves for r in st_["rows"] if any(dark(xx, r + o) for o in (-1, 0, 1)))
            if n >= 0.4 * 5 * len(staves): ok += 1
        return ok / len(xs)
    while len(groups) > 1 and lines_side(groups[0][-1], 1) < 0.3: groups.pop(0)
    while len(groups) > 1 and lines_side(groups[-1][0], -1) < 0.3: groups.pop()
    start, end = groups[0][0], groups[-1][-1]
    bars = [round((g[0] + g[-1]) / 2) for g in groups[1:-1]]
    # left: through the ink spanning the system (the brace), gaps of up to 3 columns
    left, x, gap = start, start - 1, 0
    while x > 0 and gap <= 3:
        if sum(1 for y in range(span[0], span[1] + 1) if dark(x, y)) >= 0.3 * (span[1] - span[0]):
            left, gap = x, 0
        else:
            gap += 1
        x -= 1
    # the right edge on the final stroke's right side: walk right through its ink at the system's middle
    right = end + 1
    while right < w and any(dark(right, y) for y in range((span[0] + span[1]) // 2 - 3, (span[0] + span[1]) // 2 + 4)): right += 1
    def rowink(y): return any(dark(x, y) for x in range(left, right + 1))
    G = round(0.7 * sh)
    # never past halfway to the neighbouring staff (the crop's edge is that staff's centre plus the margin)
    mpx = round(MARGIN * PH)
    stop_top = (mpx + span[0]) // 2 if i > 1 else 0
    stop_bot = (h - mpx + span[1]) // 2 if i < len(SYSTEMS) else h - 1
    topy, y, gap = span[0], span[0] - 1, 0
    while y >= stop_top and gap < G:
        if rowink(y): topy, gap = y, 0
        else: gap += 1
        y -= 1
    boty, y, gap = span[1], span[1] + 1, 0
    while y <= stop_bot and gap < G:
        if rowink(y): boty, gap = y, 0
        else: gap += 1
        y += 1
    print(i, "groups", [(round(g[0] / w, 4), round(g[-1] / w, 4)) for g in groups])
    out[i] = {"span": list(span), "T": T, "sh": sh, "strip": [top, bot], "angle": ang, "cy": cy, "w": w, "h": h,
              "box": {"left": left / w, "right": right / w, "top": topy / h, "bottom": boty / h},
              "barLines": [b / w for b in bars], "staves": [(s["start"] / w, s["end"] / w) for s in staves]}
    print(i, "T", T, "angle %.3f" % ang, "strip %.4f-%.4f" % (top, bot), {k: round(v, 4) for k, v in out[i]["box"].items()}, [round(b, 4) for b in out[i]["barLines"]])
json.dump(out, open(os.path.join(D, "prep2.json"), "w"), indent=1)
