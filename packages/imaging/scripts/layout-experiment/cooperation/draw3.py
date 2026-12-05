# draw3.py <system> <out.png> <layout.json>: like draw2.py, with graduated scales. Every stripe, the bands included, is
# one step wide: SY of the strip's height for horizontal lines, SX of its width for vertical ones. The frame's bands lie
# just outside the box (inner edges on the box); beside each band, N cells per side alternating plain and magenta,
# their boundaries at whole steps from the edge. Outside the box the scales run to the corners; inside they stop
# before the other edges' scales. Bar lines: a band one step wide centred on the line, cells beside it, within the
# staves' height. Bar line numbers on the top ruler.
import json, os, subprocess, sys
D = os.path.dirname(os.path.abspath(__file__))
n, out, lay = int(sys.argv[1]), sys.argv[2], json.load(open(sys.argv[3]))
P = json.load(open(os.path.join(D, "prep2.json")))[str(n)]
SY, SX, N = 0.01, 0.0025, 4
MAG = "rgb(255,130,255)"; FONT = "DejaVu-Sans"
def run(a): subprocess.run(["convert", *a], check=True)
Wc, Hc, R, RT = P["w"], P["h"], 70, 50
tmp = out + ".d"; os.makedirs(tmp, exist_ok=True)
fmt = lambda f: ("%.2f" % f).rstrip("0").rstrip(".") if 0 < f < 1 else str(int(round(f)))
def vr(path, side):
    d = []
    for i in range(101):
        f = i / 100; y = min(Hc - 1, round(f * Hc)); major = i % 10 == 0; L = 26 if major else 14 if i % 5 == 0 else 6
        x0, x1 = (R - L, R - 1) if side == "l" else (0, L - 1)
        d += ["-draw", f"line {x0},{y} {x1},{y}"]
        if major: d += ["-draw", f"text {2 if side == 'l' else 28},{min(max(y + 5, 13), Hc - 2)} '{fmt(f)}'"]
    run(["-size", f"{R}x{Hc}", "xc:white", "-stroke", "black", "-strokewidth", "1", "-font", FONT, "-pointsize", "15", "-fill", "black", *d, path])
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
X = lambda f: R + f * Wc; Y = lambda f: RT + f * Hc
L, Rr, T, B = lay["left"], lay["right"], lay["top"], lay["bottom"]
rects = []  # in strip fractions: (x0, y0, x1, y1)
# frame bands, outside the box, one step wide, to the corners
rects += [(L - SX, T - SY, Rr + SX, T), (L - SX, B, Rr + SX, B + SY), (L - SX, T - SY, L, B + SY), (Rr, T - SY, Rr + SX, B + SY)]
# outside cells: step k = 1..N beyond the band (k odd plain, even magenta); outside scales to the corners
for k in range(2, N + 2, 2):
    rects += [(L - SX, T - (k + 1) * SY, Rr + SX, T - k * SY), (L - SX, B + k * SY, Rr + SX, B + (k + 1) * SY)]
    rects += [(L - (k + 1) * SX, T - SY, L - k * SX, B + SY), (Rr + k * SX, T - SY, Rr + (k + 1) * SX, B + SY)]
# inside cells: k = 1..N inside the edge (k=1 plain, k=2 magenta, ...), stopping before the other edges' inside scales
ix0, ix1 = L + (N + 1) * SX, Rr - (N + 1) * SX
iy0, iy1 = T + (N + 1) * SY, B - (N + 1) * SY
for k in range(1, N, 2):
    rects += [(ix0, T + k * SY, ix1, T + (k + 1) * SY), (ix0, B - (k + 1) * SY, ix1, B - k * SY)]
    rects += [(L + k * SX, iy0, L + (k + 1) * SX, iy1), (Rr - (k + 1) * SX, iy0, Rr - k * SX, iy1)]
# bar lines: a band centred on x, one step wide, and cells beside it, within the staves' height
sy0, sy1 = P["span"][0] / Hc, P["span"][1] / Hc
for x in lay["barLines"]:
    rects.append((x - SX / 2, T, x + SX / 2, B))
    for k in range(1, N, 2):
        rects += [(x - SX / 2 - (k + 1) * SX, sy0, x - SX / 2 - k * SX, sy1), (x + SX / 2 + k * SX, sy0, x + SX / 2 + (k + 1) * SX, sy1)]
px = [(X(a), Y(b), X(c), Y(e)) for a, b, c, e in rects]
# stubs on the rulers
for x in [L, Rr, *lay["barLines"]]:
    px += [(X(x) - 2, 0, X(x) + 3, RT * 0.45), (X(x) - 2, TH - RT * 0.45, X(x) + 3, TH)]
for y in (T, B):
    px += [(0, Y(y) - 2, R * 0.45, Y(y) + 3), (TW - R * 0.45, Y(y) - 2, TW, Y(y) + 3)]
d = []
for a, b, c, e in px: d += ["-draw", f"rectangle {round(a)},{round(b)} {max(round(a), round(c) - 1)},{max(round(b), round(e) - 1)}"]
labels = []
for k, x in enumerate(lay["barLines"], 1): labels += ["-draw", f"text {X(x) + 5:.0f},{RT - 4:.0f} '{k}'"]
run(["-size", f"{TW}x{TH}", "xc:white", "-fill", MAG, "-stroke", "none", *d, f"{tmp}/bands.png"])
run([f"{tmp}/base.png", f"{tmp}/bands.png", "-compose", "Multiply", "-composite", "-font", FONT + "-Bold", "-pointsize", "17",
     "-fill", "black", "-undercolor", "white", *labels, out])
print(out, TW, TH, "step px", round(SY * Hc, 1), round(SX * Wc, 1))
