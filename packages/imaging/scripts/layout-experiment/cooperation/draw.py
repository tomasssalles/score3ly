# draw.py <out.png> <staves.json>: the page with rulers on both sides and each staff as a numbered magenta band (by
# multiply) from its top line to its bottom line, at its angle, across the music's width. staves.json:
# {"window": [left, right], "staves": [{"n", "center", "height", "angle", "x"}]} (page fractions; centre at x).
import json, math, os, subprocess, sys
D = os.path.dirname(os.path.abspath(__file__))
PAGE = os.path.join(D, "k6-000.png")
PW, PH = 2000, 2578
MAG = "rgb(255,130,255)"
FONT = "DejaVu-Sans"
out, spec = sys.argv[1], json.load(open(sys.argv[2]))

def run(a): subprocess.run(["convert", *a], check=True)

H = 2110; W = round(PW * H / PH); R = 70
tmp = out + ".d"; os.makedirs(tmp, exist_ok=True)
def ruler(path, side):
    d = []
    for i in range(101):
        f = i / 100; y = min(H - 1, round(f * H))
        major = i % 5 == 0; L = 26 if major else 8
        x0, x1 = (R - L, R - 1) if side == "left" else (0, L - 1)
        d += ["-draw", f"line {x0},{y} {x1},{y}"]
        if major:
            lab = ("%.2f" % f).rstrip("0").rstrip(".") if 0 < f < 1 else str(int(f))
            d += ["-draw", f"text {2 if side == 'left' else 28},{min(max(y + 5, 13), H - 2)} '{lab}'"]
    run(["-size", f"{R}x{H}", "xc:white", "-stroke", "black", "-strokewidth", "2", "-font", FONT, "-pointsize", "15", "-fill", "black", *d, path])
ruler(f"{tmp}/rl.png", "left"); ruler(f"{tmp}/rr.png", "right")
run([PAGE, "-resize", f"{W}x{H}!", f"{tmp}/page.png"])
# bands on the page area
l, r = spec["window"]
polys, labels = [], []
for s in spec["staves"]:
    t = math.tan(math.radians(s["angle"])) * (W / H)  # dy (fraction of H) per dx (fraction of W)... in pixels below
    def y(xf, off):  # pixel row at page x fraction xf, offset in page-height fractions from the centre
        return (s["center"] + off) * H + (xf - s["x"]) * W * math.tan(math.radians(s["angle"]))
    hh = s["height"] / 2
    pts = [(l * W, y(l, -hh)), (r * W, y(r, -hh)), (r * W, y(r, hh)), (l * W, y(l, hh))]
    polys += ["-draw", "polygon " + " ".join(f"{px:.1f},{py:.1f}" for px, py in pts)]
    labels += ["-draw", f"text {l * W - 46:.0f},{y(l, 0) + 7:.0f} '{s['n']}'"]
run(["-size", f"{W}x{H}", "xc:white", "-fill", MAG, "-stroke", "none", *polys, f"{tmp}/bands.png"])
run([f"{tmp}/page.png", f"{tmp}/bands.png", "-compose", "Multiply", "-composite", "-font", FONT + "-Bold", "-pointsize", "22",
     "-fill", "black", "-undercolor", "white", *labels, f"{tmp}/drawn.png"])
run([f"{tmp}/rl.png", f"{tmp}/drawn.png", f"{tmp}/rr.png", "+append", out])
print(out)
