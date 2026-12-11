# accidentals-template.py <defaults.json> <score params.json> <out.json> (2026-12-11, the plan "Detecting accidentals"):
# the score's template: per kind with at least 3 excellent matches, each parameter is the median of the score's
# matches (accidentals-params.py on accidentals-bootstrap.py's glyphs) when they agree (interquartile range at most
# 0.15: staff spaces, or rise per staff space for slopes), else the default's. Written as the defaults are ({kind:
# {"default": params}}), for accidentals-match.ts's PARAMS.
import json, sys
D, S = json.load(open(sys.argv[1])), json.load(open(sys.argv[2]))
q = lambda xs, t: sorted(xs)[int(t * (len(xs) - 1))]
out, report = {}, []
for kind, d in D.items():
    p = dict(d["default"])
    F = S.get(kind, {}).get("fonts", {})
    if len(F) >= 3:
        for k in p:
            xs = [f[k] for f in F.values() if k in f]
            if len(xs) >= 3 and q(xs, .75) - q(xs, .25) <= 0.15:
                p[k] = S[kind]["default"][k]
            else: report.append(f"{kind}.{k}")
    else: report.append(f"{kind} (all: {len(F)} matches)")
    out[kind] = {"default": p}
json.dump(out, open(sys.argv[3], "w"), indent=1)
print("defaults kept for: " + ", ".join(report), file=sys.stderr)
