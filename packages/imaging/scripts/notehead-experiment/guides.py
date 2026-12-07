# Draws pitch guides on a stretch crop: tint (spaces 1 and 3 from the top, magenta by multiply), ruler (a white strip
# at the left with ticks at every line and space, 3 ledger positions above and below, lines labelled), or both.
import subprocess, sys
name, mode, *ys = sys.argv[1:]
lines = [float(y) for y in ys]  # the staff's five lines, top to bottom, in pixels of the crop
s = (lines[-1] - lines[0]) / 4
w, h = map(int, subprocess.check_output(["identify", "-format", "%w %h", f"{name}.png"]).split())
src = f"{name}.png"
cmd = ["convert", src]
if mode in ("tint", "both"):
    rects = " ".join(f"rectangle 0,{lines[a]:.1f} {w},{lines[a+1]:.1f}" for a in (0, 2))
    cmd = ["convert", src, "(", "-size", f"{w}x{h}", "xc:white", "-fill", "rgb(255,185,255)", "-draw", rects, ")",
           "-compose", "multiply", "-composite"]
if mode in ("ruler", "both"):
    R = 96
    draws = []
    top = lines[0]
    for k in range(-6, 15):  # positions: half staff spaces from 3 ledger lines above to 3 below
        y = top + k * s / 2
        if y < 2 or y > h - 2: continue
        if k % 2 == 0:
            i = k // 2  # 0..4 the staff's lines from the top; <0 ledger above; >4 ledger below
            if 0 <= i <= 4: label, x0, wd = f"line {5 - i}", 50, 3
            elif i < 0: label, x0, wd = f"+{-i}", 62, 1
            else: label, x0, wd = f"-{i - 4}", 62, 1
            draws += ["-stroke", "black", "-strokewidth", str(wd), "-draw", f"line {x0},{y:.1f} {R-1},{y:.1f}",
                      "-stroke", "none", "-fill", "black", "-pointsize", "13", "-annotate", f"+2+{y - 7:.1f}", label]
        else:
            draws += ["-stroke", "black", "-strokewidth", "1", "-draw", f"line {R-14},{y:.1f} {R-1},{y:.1f}"]
    cmd += ["-gravity", "west", "-background", "white", "-splice", f"{R}x0", "-gravity", "northwest", *draws]
cmd.append(f"{name}.{mode}.png")
subprocess.check_call(cmd)
