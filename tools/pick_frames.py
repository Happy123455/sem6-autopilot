# Print global frame numbers for check stills. Run from the repo root.
# usage: python3 tools/pick_frames.py <video_id> "<scene>:<sentence>@<frac>,...;<scene>:..."
import json, sys
vid = sys.argv[1]; spec = sys.argv[2]
d = json.load(open(f"explainer/src/timing/{vid}.json"))
off = {}; acc = 0
for s in d["scenes"]:
    off[s["id"]] = (acc, s); acc += s["dur"] - 16
frames, names = [], []
for item in spec.split(";"):
    sid, pts = item.split(":")
    o, s = off[sid]
    for pt in pts.split(","):
        i, fr = pt.split("@"); i = int(i); fr = float(fr)
        loc = s["beats"][i] + fr * (s["ends"][i] - s["beats"][i])
        frames.append(int(o + loc)); names.append(f"{sid}{i}@{fr}")
print(",".join(map(str, frames)))
open(f"names_{vid}.txt", "w").write(" ".join(names))
