# conv.py <system> '<answer json>': the answer (strip fractions) as page fractions, shrunk by half a band, beside the
# project owner's fixed box and bar lines.
import json, sys
PH = 3755; Wc = 2436; s = Wc / 2850; band = 6
crops = {1: (0, 0.209), 2: (0.150, 0.276), 6: (0.411, 0.549), 12: (0.820, 1.0)}
ref = {1: (.124, .177, .097, .942, [.424, .682]), 2: (.1865, .243, .058, .942, [.314, .52, .725]),
       6: (.4441, .512, .058, .942, [.314, .528, .738]), 12: (.85, .913, .058, .942, [.359, .613, .875])}
n = int(sys.argv[1]); a = json.loads(sys.argv[2])
y0, y1 = crops[n]; Hc = round((round(y1 * PH) - round(y0 * PH)) * s)
hy = band / 2 / Hc; hx = band / 2 / Wc
Y = lambda f: y0 + f * (y1 - y0)
top, bottom = Y(a["top"] + hy), Y(a["bottom"] - hy)
left, right = a["left"] + hx, a["right"] - hx
t, b, l, r, bars = ref[n]
print(f"system {n}: top {top:.4f} (fixed {t})  bottom {bottom:.4f} (fixed {b})  left {left:.4f} (fixed {l})  right {right:.4f} (fixed {r})")
print("   bars", [round(x, 3) for x in a["barLines"]], "fixed", bars)
