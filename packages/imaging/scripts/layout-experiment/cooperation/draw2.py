# draw2.py <system> <out.png> [answer.json]: the system's straightened crop with rulers on all sides and the layout
# (code's proposal from prep2.json, or an answer) as magenta bands by multiply: the frame drawn outside the box (its
# inner edges on the box's edges), the bar lines centred on their positions and numbered above the frame, with stubs
# on the rulers.
import json, os, subprocess, sys
D = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(D, "..", "exp2"))
n, out = int(sys.argv[1]), sys.argv[2]
P = json.load(open(os.path.join(D, "prep2.json")))[str(n)]
lay = json.load(open(sys.argv[3])) if len(sys.argv) > 3 else {**P["box"], "barLines": P["barLines"]}
MAG = "rgb(255,130,255)"; FONT = "DejaVu-Sans"
def run(a): subprocess.run(["convert", *a], check=True)
Wc, Hc, R, RT = P["w"], P["h"], 70, 50
tmp = out + ".d"; os.makedirs(tmp, exist_ok=True)
fmt = lambda f: ("%.2f" % f).rstrip("0").rstrip(".") if 0 < f < 1 else str(int(round(f)))
def vr(path, side):
    d = []
    for i in range(21):
        f = i / 20; y = min(Hc - 1, round(f * Hc)); major = i % 2 == 0; L = 26 if major else 14
        x0, x1 = (R - L, R - 1) if side == "l" else (0, L - 1)
        d += ["-draw", f"line {x0},{y} {x1},{y}"]
        if major: d += ["-draw", f"text {2 if side == 'l' else 28},{min(max(y + 5, 13), Hc - 2)} '{fmt(f)}'"]
    run(["-size", f"{R}x{Hc}", "xc:white", "-stroke", "black", "-strokewidth", "2", "-font", FONT, "-pointsize", "15", "-fill", "black", *d, path])
def hr(path, side):
    d = []
    for i in range(101):
        f = i / 100; x = min(Wc - 1, round(f * Wc)); major = i % 10 == 0; L = 22 if major else 14 if i % 5 == 0 else 7
        y0, y1 = (RT - L, RT - 1) if side == "t" else (0, L - 1)
        d += ["-draw", f"line {x},{y0} {x},{y1}"]
        if major: d += ["-draw", f"text {min(max(x - 12, 0), Wc - 30)},{16 if side == 't' else 46} '{fmt(f)}'"]
    run(["-size", f"{Wc}x{RT}", "xc:white", "-stroke", "black", "-strokewidth", "2", "-font", FONT, "-pointsize", "15", "-fill", "black", *d, path])
vr(f"{tmp}/l.png", "l"); vr(f"{tmp}/r.png", "r"); hr(f"{tmp}/t.png", "t"); hr(f"{tmp}/b.png", "b")
run([f"{tmp}/l.png", os.path.join(D, f"s{n}-crop.png"), f"{tmp}/r.png", "+append", f"{tmp}/mid.png"])
for s in ("t", "b"): run([f"{tmp}/{s}.png", "-bordercolor", "white", "-border", f"{R}x0", f"{tmp}/{s}w.png"])
run([f"{tmp}/tw.png", f"{tmp}/mid.png", f"{tmp}/bw.png", "-append", f"{tmp}/base.png"])
TW, TH = Wc + 2 * R, Hc + 2 * RT
t = round(0.0025 * max(TW, TH))
X = lambda f: R + f * Wc; Y = lambda f: RT + f * Hc
l, r, tp, bo = X(lay["left"]), X(lay["right"]), Y(lay["top"]), Y(lay["bottom"])
rects = [(l - t, tp - t, r + t, tp), (l - t, bo, r + t, bo + t), (l - t, tp - t, l, bo + t), (r, tp - t, r + t, bo + t)]
for x in lay["barLines"]: rects.append((X(x) - t / 2, tp, X(x) + t / 2, bo))
for x in [lay["left"], lay["right"], *lay["barLines"]]:
    rects += [(X(x) - t / 2, 0, X(x) + t / 2, RT * 0.55), (X(x) - t / 2, TH - RT * 0.55, X(x) + t / 2, TH)]
for y in (lay["top"], lay["bottom"]):
    rects += [(0, Y(y) - t / 2, R * 0.55, Y(y) + t / 2), (TW - R * 0.55, Y(y) - t / 2, TW, Y(y) + t / 2)]
d = []
for a, b, c, e in rects: d += ["-draw", f"rectangle {round(a)},{round(b)} {round(c) - 1},{round(e) - 1}"]
labels = []
for k, x in enumerate(lay["barLines"], 1): labels += ["-draw", f"text {X(x) - 7:.0f},{tp - t - 6:.0f} '{k}'"]
run(["-size", f"{TW}x{TH}", "xc:white", "-fill", MAG, "-stroke", "none", *d, f"{tmp}/bands.png"])
run([f"{tmp}/base.png", f"{tmp}/bands.png", "-compose", "Multiply", "-composite", "-font", FONT + "-Bold", "-pointsize", "20",
     "-fill", "black", "-undercolor", "white", *labels, out])
print(out, TW, TH, "band", t)
