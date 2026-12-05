# apply2.py <system> <answer.json> <out.json>: the model's verdicts applied by code. The box as the model gave it;
# bar lines: "good" kept, "notBarLine" dropped, "off" and missing ones snapped to the clearest vertical stroke within
# 0.01 of the model's x (kept at the model's x when there is none); an old box edge the new box has moved past is
# checked for a bar line there.
import json, os, sys
D = os.path.dirname(os.path.abspath(__file__))
n, ans, outp = sys.argv[1], json.load(open(sys.argv[2])), sys.argv[3]
P = json.load(open(os.path.join(D, "prep2.json")))[n]
cur = json.load(open(sys.argv[4])) if len(sys.argv) > 4 else {**P["box"], "barLines": P["barLines"]}
raw = open(os.path.join(D, f"s{n}-crop.pgm"), "rb").read().split(b"\n", 3)
w, h = map(int, raw[1].split()); d = raw[3]
T, (y0, y1) = P["T"], P["span"]
dark = lambda x, y: 0 <= x < w and d[y * w + x] < T
cov = lambda x: sum(1 for y in range(y0, y1 + 1) if dark(x - 1, y) or dark(x, y) or dark(x + 1, y)) / (y1 - y0 + 1)
def snap(xf):
    best = max(range(round((xf - 0.01) * w), round((xf + 0.01) * w) + 1), key=cov)
    return (best / w, "snapped") if cov(best) >= 0.6 else (xf, "model's x")
box = dict(ans["box"])
# the right edge on the final bar line: a stroke spanning the system within 0.01 of the model's edge; the edge goes to
# the stroke's right side (the box is tight around the ink)
xs = [x for x in range(round((box["right"] - 0.01) * w), round((box["right"] + 0.01) * w) + 1) if cov(x) >= 0.9]
if xs:
    edge = max(xs) + 1
    while edge < w and any(dark(edge, y) for y in range((y0 + y1) // 2 - 3, (y0 + y1) // 2 + 4)): edge += 1
    print("  right edge", round(box["right"], 4), "-> snapped to the final bar line's right side", round(edge / w, 4))
    box["right"] = edge / w
else:
    print("  right edge", round(box["right"], 4), "kept: no bar line within 0.01")
bars, log = [], []
for v in ans["barLines"]:
    x = cur["barLines"][v["n"] - 1]
    if v["verdict"] == "good": bars.append(x)
    elif v["verdict"] == "off":
        nx, how = snap(v["x"]); bars.append(nx); log.append(f"bar {v['n']} off: {x:.4f} -> {nx:.4f} ({how})")
    else: log.append(f"bar {v['n']} dropped ({x:.4f})")
for m in ans.get("missing", []):
    nx, how = snap(m); bars.append(nx); log.append(f"missing {m}: {nx:.4f} ({how})")
for old, side in ((cur["right"], "right"), (cur["left"], "left")):
    moved = box["right"] > old + 0.02 if side == "right" else box["left"] < old - 0.02  # beyond the same line
    if moved and not any(abs(b - old) < 0.005 for b in bars) and cov(round(old * w)) >= 0.6:
        bars.append(old); log.append(f"old {side} edge {old:.4f} is a stroke inside the new box: added as a bar line")
bars = sorted(b for b in bars if box["left"] + 0.003 < b < box["right"] - 0.003)
json.dump({**box, "barLines": bars}, open(outp, "w"))
print(n, {k: round(v, 4) for k, v in box.items()}, [round(b, 4) for b in bars]); [print("  ", l) for l in log]
