# Images for the two-phase layout experiment, drawn with ImageMagick.
# phase1 <out> [y,y,...]         whole page with rulers on both sides, bands at the ys (page fractions)
# phase2 <out> <ytop> <ybot> [json]  crop of the page between ytop and ybot (page fractions), rulers on all sides;
#                                 json: {"left","right","top","bottom","barLines"} in crop fractions, drawn as bands
import json, subprocess, sys, os
EXP = os.path.dirname(os.path.abspath(__file__))
PAGE = os.environ["PAGE"]
PW, PH = map(int, subprocess.run(["identify", "-format", "%w %h", PAGE], capture_output=True, text=True, check=True).stdout.split())
MARGIN = 0.01  # added above and below each phase 2 crop, as a fraction of the page height
MAG = "rgb(255,130,255)"
FONT = "DejaVu-Sans"

def run(args):
    subprocess.run(["convert", *args], check=True)

def vruler(path, h, side, labels_every, minor, mid, label_fmt):
    w = 70
    d = []
    n = round(1 / minor)
    for i in range(n + 1):
        f = i * minor
        y = min(h - 1, round(f * h))
        major = abs(f / labels_every - round(f / labels_every)) < 1e-6
        medium = abs(f / mid - round(f / mid)) < 1e-6
        L = 26 if major else 16 if medium else 8
        x0, x1 = (w - L, w - 1) if side == "left" else (0, L - 1)
        d += ["-draw", f"line {x0},{y} {x1},{y}"]
        if major:
            tx = 2 if side == "left" else 28
            ty = min(max(y + 5, 13), h - 2)
            d += ["-draw", f"text {tx},{ty} '{label_fmt(f)}'"]
    run(["-size", f"{w}x{h}", "xc:white", "-stroke", "black", "-strokewidth", "2", "-font", FONT, "-pointsize", "15",
         "-fill", "black", *d, path])
    return w

def hruler(path, w, side, labels_every, minor, mid, label_fmt):
    h = 50
    d = []
    n = round(1 / minor)
    for i in range(n + 1):
        f = i * minor
        x = min(w - 1, round(f * w))
        major = abs(f / labels_every - round(f / labels_every)) < 1e-6
        medium = abs(f / mid - round(f / mid)) < 1e-6
        L = 22 if major else 14 if medium else 7
        y0, y1 = (h - L, h - 1) if side == "top" else (0, L - 1)
        d += ["-draw", f"line {x},{y0} {x},{y1}"]
        if major:
            ty = 16 if side == "top" else 46
            tx = min(max(x - 12, 0), w - 30)
            d += ["-draw", f"text {tx},{ty} '{label_fmt(f)}'"]
    run(["-size", f"{w}x{h}", "xc:white", "-stroke", "black", "-strokewidth", "2", "-font", FONT, "-pointsize", "15",
         "-fill", "black", *d, path])
    return h

fmt = lambda f: ("%.2f" % f).rstrip("0").rstrip(".") if f not in (0, 1) else str(int(f))

def phase1(out, ys):
    H = min(PH, 2120)
    W = round(PW * H / PH)
    while (W + 140) * H > 3_750_000:
        H -= 10
        W = round(PW * H / PH)
    tmp = out + ".d"
    os.makedirs(tmp, exist_ok=True)
    run([PAGE, "-resize", f"{W}x{H}!", "-colorspace", "sRGB", f"{tmp}/page.png"])
    R = vruler(f"{tmp}/rl.png", H, "left", 0.05, 0.01, 0.05, fmt)
    vruler(f"{tmp}/rr.png", H, "right", 0.05, 0.01, 0.05, fmt)
    run([f"{tmp}/rl.png", f"{tmp}/page.png", f"{tmp}/rr.png", "+append", f"{tmp}/base.png"])
    TW = W + 2 * R
    t = round(0.004 * max(TW, H))
    if ys:
        d = []
        for y in ys:
            yc = y * H
            d += ["-draw", f"rectangle 0,{round(yc - t / 2)} {TW - 1},{round(yc + t / 2) - 1}"]
        run(["-size", f"{TW}x{H}", "xc:white", "-fill", MAG, "-stroke", "none", *d, f"{tmp}/bands.png"])
        run([f"{tmp}/base.png", f"{tmp}/bands.png", "-compose", "Multiply", "-composite", out])
    else:
        run([f"{tmp}/base.png", out])
    print(out, TW, H, "band", t)

def phase2(out, ytop, ybot, ans):
    R, RT = 70, 50
    Wc = min(PW, 2576 - 2 * R)
    s = Wc / PW
    ytop, ybot = max(0.0, ytop - MARGIN), min(1.0, ybot + MARGIN)
    y0, y1 = round(ytop * PH), round(ybot * PH)
    Hc = round((y1 - y0) * s)
    tmp = out + ".d"
    os.makedirs(tmp, exist_ok=True)
    run([PAGE, "-crop", f"{PW}x{y1 - y0}+0+{y0}", "+repage", "-resize", f"{Wc}x{Hc}!", "-colorspace", "sRGB", f"{tmp}/crop.png"])
    vruler(f"{tmp}/rl.png", Hc, "left", 0.1, 0.05, 0.05, fmt)
    vruler(f"{tmp}/rr.png", Hc, "right", 0.1, 0.05, 0.05, fmt)
    run([f"{tmp}/rl.png", f"{tmp}/crop.png", f"{tmp}/rr.png", "+append", f"{tmp}/mid.png"])
    TW = Wc + 2 * R
    hruler(f"{tmp}/rt.png", Wc, "top", 0.1, 0.01, 0.05, fmt)
    hruler(f"{tmp}/rb.png", Wc, "bottom", 0.1, 0.01, 0.05, fmt)
    for n in ("rt", "rb"):
        run([f"{tmp}/{n}.png", "-bordercolor", "white", "-border", f"{R}x0", f"{tmp}/{n}w.png"])
    run([f"{tmp}/rtw.png", f"{tmp}/mid.png", f"{tmp}/rbw.png", "-append", f"{tmp}/base.png"])
    TH = Hc + 2 * RT
    t = round(0.0025 * max(TW, TH))
    if ans:
        X = lambda f: R + f * Wc
        Y = lambda f: RT + f * Hc
        l, r, tp, b = X(ans["left"]), X(ans["right"]), Y(ans["top"]), Y(ans["bottom"])
        h = t / 2
        rects = [(l - h, tp - h, r + h, tp + h), (l - h, b - h, r + h, b + h), (l - h, tp - h, l + h, b + h), (r - h, tp - h, r + h, b + h)]
        xs = [ans["left"], ans["right"], *ans["barLines"]]
        for x in ans["barLines"]:
            rects.append((X(x) - h, tp, X(x) + h, b))
        for x in xs:  # stubs on the top and bottom rulers
            rects.append((X(x) - h, 0, X(x) + h, RT * 0.55))
            rects.append((X(x) - h, TH - RT * 0.55, X(x) + h, TH))
        for y in (ans["top"], ans["bottom"]):  # stubs on the side rulers
            rects.append((0, Y(y) - h, R * 0.55, Y(y) + h))
            rects.append((TW - R * 0.55, Y(y) - h, TW, Y(y) + h))
        d = []
        for a, bb, c, e in rects:
            d += ["-draw", f"rectangle {round(a)},{round(bb)} {round(c) - 1},{round(e) - 1}"]
        run(["-size", f"{TW}x{TH}", "xc:white", "-fill", MAG, "-stroke", "none", *d, f"{tmp}/bands.png"])
        run([f"{tmp}/base.png", f"{tmp}/bands.png", "-compose", "Multiply", "-composite", out])
    else:
        run([f"{tmp}/base.png", out])
    print(out, TW, TH, "crop", Wc, Hc, "band", t, "strip", round(ytop, 4), round(ybot, 4))

if sys.argv[1] == "phase1":
    phase1(sys.argv[2], [float(v) for v in sys.argv[3].split(",")] if len(sys.argv) > 3 else [])
else:
    phase2(sys.argv[2], float(sys.argv[3]), float(sys.argv[4]), json.loads(sys.argv[5]) if len(sys.argv) > 5 else None)
