# run-score.py <file.pdf> <output folder> [pages, e.g. 3-5,8]
#
# The notehead detection on a whole score, with the head template and the slit measured on all its pages at once
# (2026-12-10). Everything the measurement and the matching see is kept, for tuning the parameters later.
#
# 1. The staves script on every page (strips, as `staves.ts`), saving the page images.
# 2. Each page with staves: scaled to a staff space of 20 px (from the median height of its staves); the region of
#    its staves (the music's width when found, 6 staff spaces above the first staff and below the last); staff and
#    ledger lines found and masked (stafflines.ts with LEDGERS and STRICT_LEDGERS).
# 3. The head: the seeds of every page (fast.ts, SEEDS_DUMP), their median.
# 4. The slit: the holes of every page measured against that head (HEAD_IN, HOLEV=9: point-symmetric holes only; HOLES_DUMP), the kept ones of all
#    pages pooled; the bootstrap's (from hollow heads found with the default slit) only if fewer than 3 others; their
#    median, unless they disagree (spread over 0.3) or are fewer than 3: then the default (0.8 x 0.3 of the head, its
#    tilt).
# 5. The matching on every page with both: line mask, no hole filling, the horizontal band farther than 4 staff
#    spaces from every staff, body ink not shared, beams, the position filter, passes, the edge test during the matching (EDGE3:
#    16 directions, at least 75% of those counted agree; a direction whose ink runs on into a head from an earlier pass,
#    a line's row or a stem isn't counted), and, with RS_CLUSTERS=1, the clusters of touching candidates (CLUSTERS; off since 2026-12-11); with ACC_DIR, a folder of accidentals-match.ts's
#    p<n>.json, the accidentals found there are no head's ink (ACCIDENTALS). Each head's measures
#    (MEASURES_OUT) and the near misses (NEAR_OUT).
#
# Writes into the output folder: score.json (pages, staves, scales, thresholds, the template and how it was decided,
# counts and times), and per page p<n>/: heads.txt, measures.jsonl, near.jsonl, seeds.json, holes.json (shapes and
# verdicts), lines.txt (the line removal's threshold and thickness), centres.png (the heads drawn on the region).

import json, os, re, subprocess, sys, time

X = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(X, "../../../.."))
pdf, out = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
pages_arg = sys.argv[3] if len(sys.argv) > 3 else None
os.makedirs(out, exist_ok=True)
TARGET = 20.0


def run(cmd, env=None, cwd=None):
    t = time.time()
    r = subprocess.run(cmd, shell=True, capture_output=True, text=True, env=dict(os.environ, **(env or {})), cwd=cwd)
    if r.returncode != 0:
        raise RuntimeError(f"{cmd}\n{r.stderr[-2000:]}")
    return r, time.time() - t


def median(xs):
    s = sorted(xs)
    return s[len(s) // 2]


def q(xs, t):
    s = sorted(xs)
    return s[int(t * (len(s) - 1))]


log = {"pdf": os.path.relpath(pdf, REPO), "target_staff_space": TARGET, "pages": [], "times": {}}

# 1. staves and page images
t0 = time.time()
run(f"npm run staves -w packages/imaging -- {pdf} {out}/staves --save-pages" + (f" --pages {pages_arg}" if pages_arg else ""), cwd=REPO)
staves = json.load(open(f"{out}/staves/staves.json"))
log["times"]["staves"] = time.time() - t0

# 2. pages: scale, region, line mask
for info in staves:
    n, Wp, Hp = info["page"], info["width"], info["height"]
    page = {"page": n, "width": Wp, "height": Hp, "staves": len(info["staves"]), "music": info.get("music")}
    log["pages"].append(page)
    if not info["staves"]:
        continue
    d = f"{out}/p{n}"
    os.makedirs(d, exist_ok=True)
    hs = sorted(s["height"] for s in info["staves"])
    sp1 = hs[len(hs) // 2] * Hp / 4
    sc = TARGET / sp1
    W, H = round(Wp * sc), round(Hp * sc)
    sp = hs[len(hs) // 2] * H / 4
    m = info.get("music") or {"left": 0, "right": 1}
    left, right = int(m["left"] * W), int(m["right"] * W)
    cs = [s["center"] for s in info["staves"]]
    top, bot = max(0, int(min(cs) * H - 6 * sp)), min(H, int(max(cs) * H + 6 * sp))
    w, h = right - left, bot - top
    st = [{"y": s["center"] * H - top, "x": W / 2 - left, "height": s["height"] * H, "angle": s["angle"]} for s in info["staves"]]
    json.dump(st, open(f"{d}/staves.json", "w"))
    run(f"convert {out}/staves/page-{n}.png -colorspace gray -resize {W}x{H}! -crop {w}x{h}+{left}+{top} +repage -depth 8 gray:{d}/region.raw")
    r, tl = run(f"node {X}/stafflines.ts {d}/region.raw {w} {h} '{json.dumps(st)}' {d}/region", env={"LEDGERS": "1", "STRICT_LEDGERS": "1"})
    open(f"{d}/lines.txt", "w").write(r.stdout)
    page.update({"scale": sc, "scaled": [W, H], "region": [left, top, w, h], "staff_space": sp, "line_removal_s": tl, "lines": r.stdout.strip()})

work = [p for p in log["pages"] if p.get("region")]
base = {"LINEMASK": "", "NOFILL": "1", "STROKES": "1", "BEAMS2": "1"}


def env_for(p, **extra):
    d = f"{out}/p{p['page']}"
    e = dict(base, LINEMASK=f"{d}/region.lines.raw", STAVES=open(f"{d}/staves.json").read())
    th = re.search(r"line thickness (\d+)", open(f"{d}/lines.txt").read())
    if th: e["LINE_THICK"] = th.group(1)  # beams at least twice as thick as the staff lines
    e.update(extra)
    return e


def fast(p, outfile, **extra):
    d = f"{out}/p{p['page']}"
    w, h = p["region"][2], p["region"][3]
    return run(f"node {X}/fast.ts {d}/region.raw {w} {h} {p['staff_space']} {outfile}", env=env_for(p, **extra))


# 3. the head, from every page's seeds
t0 = time.time()
seeds = []
for p in work:
    d = f"{out}/p{p['page']}"
    r, t = fast(p, "/dev/null", SEEDS_DUMP=f"{d}/seeds.json", TEMPLATE_OUT=f"{d}/tpl-page.json")
    ss = json.load(open(f"{d}/seeds.json"))
    p["seeds"] = len(ss)
    p["template_page"] = json.load(open(f"{d}/tpl-page.json"))
    seeds += [(a / p["staff_space"], b / p["staff_space"], th) for _, _, a, b, th in ss]
head = {"a": median([s[0] for s in seeds]), "b": median([s[1] for s in seeds]), "th": median([s[2] for s in seeds])}
json.dump(head, open(f"{out}/head.json", "w"))
log["head"] = dict(head, seeds=len(seeds))
log["times"]["seeds"] = time.time() - t0

# 4. the slit, from every page's holes against that head
t0 = time.time()
kept, kept_boot = [], []
for p in work:
    d = f"{out}/p{p['page']}"
    fast(p, "/dev/null", HEAD_IN=f"{out}/head.json", HOLE_MEASURED="1", HOLEV="9", HOLES_DUMP=f"{d}/holes.json", HOLES_PTS="0", TEMPLATE_OUT="/dev/null")
    hd = json.load(open(f"{d}/holes.json"))
    p["holes"] = {"looked_at": len(hd["holes"]), "kept": sum(1 for x in hd["holes"] if not x["why"] and x["kind"] == "region"), "kept_bootstrap": sum(1 for x in hd["holes"] if not x["why"] and x["kind"] == "bootstrap")}
    for x in hd["holes"]:
        if not x["why"]:
            (kept if x["kind"] == "region" else kept_boot).append(dict(x["shape"], page=p["page"]))
# the bootstrap's holes only where no region hole of the same page is (the same hole is often found both ways)
boot_new = [b for b in kept_boot if not any(k["page"] == b["page"] and ((k["x"] - b["x"]) ** 2 + (k["y"] - b["y"]) ** 2) ** 0.5 < 0.5 * TARGET for k in kept)]
pool = kept if len(kept) >= 3 else kept + boot_new
slit = {"from": "region holes" if len(kept) >= 3 else "region and bootstrap holes", "holes": len(pool)}
if len(pool) >= 3:
    sa = (q([h["a"] for h in pool], 0.75) - q([h["a"] for h in pool], 0.25)) / median([h["a"] for h in pool])
    sb = (q([h["b"] for h in pool], 0.75) - q([h["b"] for h in pool], 0.25)) / median([h["b"] for h in pool])
    slit.update(a=median([h["a"] for h in pool]), b=median([h["b"] for h in pool]), th=median([h["th"] for h in pool]), spread=[sa, sb])
    if sa > 0.3 or sb > 0.3:
        slit["decision"] = "default (the holes disagree)"
    else:
        slit["decision"] = "measured"
else:
    slit["decision"] = "default (fewer than 3 holes)"
if slit["decision"] == "measured":
    hole = {"a": slit["a"] * head["a"], "b": slit["b"] * head["b"], "th": slit["th"]}
else:
    hole = {"a": 0.8 * head["a"], "b": 0.3 * head["b"], "th": head["th"]}
tpl = dict(head, hole=hole)
json.dump(tpl, open(f"{out}/tpl.json", "w"))
json.dump({"kept": kept, "kept_bootstrap": kept_boot}, open(f"{out}/holes-kept.json", "w"))
log["slit"] = slit
log["template"] = tpl
log["times"]["holes"] = time.time() - t0

# 5. the matching
t0 = time.time()
for p in work:
    d = f"{out}/p{p['page']}"
    r, t = fast(p, f"{d}/heads.txt", TEMPLATE_IN=f"{out}/tpl.json", BAND_FAR="4", BODYFREE="1", FILTER="1", PASSES="1", EDGE3="1", **({"CLUSTERS": "1"} if os.environ.get("RS_CLUSTERS", "0") == "1" else {}),
                **({"ACCIDENTALS": f"{os.environ['ACC_DIR']}/p{p['page']}.json"} if os.environ.get("ACC_DIR") and os.path.exists(f"{os.environ['ACC_DIR']}/p{p['page']}.json") else {}),
                MEASURES_OUT=f"{d}/measures.jsonl", NEAR_OUT=f"{d}/near.jsonl")
    heads = [l.split() for l in open(f"{d}/heads.txt") if l.strip()]
    p["heads"] = {"all": len(heads), "filled": sum(1 for x in heads if x[0] == "filled"), "hollow": sum(1 for x in heads if x[0] == "hollow"), "later_passes": sum(1 for x in heads if int(x[3]) > 1)}
    p["matching_s"] = t
    w, h = p["region"][2], p["region"][3]
    rr = max(2.5, 0.15 * p["staff_space"])
    draws = " ".join(f"-fill {'lime' if int(x[3]) > 1 else ('cyan' if x[0] == 'hollow' else 'magenta')} -draw 'circle {float(x[1]):.0f},{float(x[2]):.0f} {float(x[1]) + rr:.0f},{float(x[2]):.0f}'" for x in heads)
    open(f"{d}/draw.sh", "w").write(f"convert -size {w}x{h} -depth 8 gray:{d}/region.raw -type truecolor -stroke none {draws} {d}/centres.png\n")
    run(f"sh {d}/draw.sh")
log["times"]["matching"] = time.time() - t0
log["heads"] = sum(p.get("heads", {}).get("all", 0) for p in work)
json.dump(log, open(f"{out}/score.json", "w"), indent=1)
print(f"{os.path.basename(pdf)}: {len(work)} pages with staves, head {2 * head['a']:.2f} x {2 * head['b']:.2f} sp from {len(seeds)} seeds, slit {slit['decision']} ({slit['holes']} holes), {log['heads']} heads; times {log['times']}")
