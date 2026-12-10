# run2.py <dir> <page png> <scale> <x0 frac> <x1 frac> <system staves "c1,c2"> : the template measured on all systems
# of the page (every staff the staves script found), then the method run on one system with it.
import json, os, subprocess, sys, time
d, page, scale, x0, x1, sysc = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), float(sys.argv[5]), [float(v) for v in sys.argv[6].split(",")]
X = "/home/user/score3ly/packages/imaging/scripts/notehead-experiment"
info = json.load(open(f"{d}/staves.json"))[0]
# scale "auto" (2026-12-10): every page scaled to a standard staff space, TARGET_SP px (20 by default), from the median
# height of the staves found on it
if scale == "auto":
    hs = sorted(s["height"] for s in info["staves"])
    scale = float(os.environ.get("TARGET_SP", 20)) / (hs[len(hs) // 2] * info["height"] / 4)
else:
    scale = float(scale)
W, H = round(info["width"] * scale), round(info["height"] * scale)
staves = info["staves"]
h = staves[0]["height"] * H
sp = h / 4
def sh(cmd, env=None):
    t = time.time(); r = subprocess.run(cmd, shell=True, capture_output=True, text=True, env=env); return time.time() - t, r.stderr
import os
subprocess.run(f"convert {page} -colorspace gray -resize {W}x{H}! -depth 8 {d}/page-s.png", shell=True, check=True)
def crop(name, top, bot, cs):
    l, r = int(x0 * W), int(x1 * W); top, bot = max(0, int(top)), min(H, int(bot))
    w, hh = r - l, bot - top
    subprocess.run(f"convert {d}/page-s.png -crop {w}x{hh}+{l}+{top} +repage -depth 8 {d}/{name}.png && convert {d}/{name}.png -depth 8 gray:{d}/{name}.raw", shell=True, check=True)
    st = json.dumps([{"y": c * H - top, "x": W / 2 - l, "height": s["height"] * H, "angle": s["angle"]} for c, s in cs])
    return w, hh, st
# all systems of the page
cs = [(s["center"], s) for s in staves]
w, hh, st = crop("region", min(c for c, _ in cs) * H - 6 * sp, max(c for c, _ in cs) * H + 6 * sp, cs)
tl, _ = sh(f"LEDGERS=1 node {X}/stafflines.ts {d}/region.raw {w} {hh} '{st}' {d}/region && convert {d}/region.removed.pgm -depth 8 gray:{d}/region-l.raw")
# LINES=1: the lines are kept and masked (LINEMASK) instead of removed
LINES = bool(os.environ.get("LINES"))
env = dict(os.environ, HOLE_MEASURED="1", TEMPLATE_OUT=f"{d}/tpl.json", HOLES_DUMP=f"{d}/holes.json", STAVES=st)
if LINES: env["LINEMASK"] = f"{d}/region.lines.raw"
tm, log = sh(f"node {X}/fast.ts {d}/{'region' if LINES else 'region-l'}.raw {w} {hh} {sp} /dev/null", env)
print(f"{d} at {scale}: page {W}×{H}, staff space {sp:.1f} px; template from all systems ({w}×{hh} px): lines {tl:.2f} s, measuring {tm:.2f} s")
print("  " + log.strip().replace("\n", "\n  "))
# the system
sc = [(c, s) for c, s in cs if round(c, 4) in [round(v, 4) for v in sysc]]
w, hh, st = crop("sys", sysc[0] * H - 6 * sp, sysc[-1] * H + 6 * sp, sc)
tl, _ = sh(f"LEDGERS=1 node {X}/stafflines.ts {d}/sys.raw {w} {hh} '{st}' {d}/sysl && convert {d}/sysl.removed.pgm -depth 8 gray:{d}/sysl.raw")
env = dict(os.environ, FILTER="1", PASSES="1", TEMPLATE_IN=f"{d}/tpl.json", STAVES=st)
if LINES: env["LINEMASK"] = f"{d}/sysl.lines.raw"
tm, log = sh(f"node {X}/fast.ts {d}/{'sys' if LINES else 'sysl'}.raw {w} {hh} {sp} {d}/c.txt {d}/tpl.ppm", env)
print(f"  system {w}×{hh} px: line removal {tl:.2f} s, matching {tm:.2f} s")
print("  " + log.strip().replace("\n", "\n  "))
r = max(2.5, 0.15 * sp)
args = []
for line in open(f"{d}/c.txt"):
    k, x, y, p = line.split(); c = "lime" if int(p) > 1 else ("cyan" if k == "hollow" else "magenta")
    args += ["-fill", c, "-draw", f"circle {x},{y} {float(x)+r},{y}"]
subprocess.run(["convert", f"{d}/sys.png", "-type", "truecolor", "-stroke", "none", *args, f"{d}/centres.png"], check=True)
subprocess.run(f"convert {d}/tpl.ppm {d}/templates.png", shell=True, check=True)
