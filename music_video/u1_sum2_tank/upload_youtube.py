"""Upload the finished song video to the owner's channel as Unlisted, with the hub's own YouTube Studio code (youtube.py)."""
import sys, threading, http.server, shutil
from pathlib import Path
sys.path.insert(0, str(Path.home() / ".gemini/antigravity/scratch/lecture-mac-hub"))
import youtube as y
ROOT = Path(__file__).resolve().parents[2]
F = ROOT / "videos/DRCS_Unit1_Sum2_Song_Big_Head_Skinny_Leg.mp4"
IDF = Path(__file__).with_name("youtube_id.txt")
PORT = 5199
class H(http.server.BaseHTTPRequestHandler):          # serves this one file, to YouTube Studio only
    def _h(self, code, n=0):
        self.send_response(code); self.send_header("Access-Control-Allow-Origin", y.STUDIO); self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Access-Control-Allow-Methods", "GET"); self.send_header("Content-Type", "video/mp4"); self.send_header("Content-Length", str(n)); self.end_headers()
    def do_OPTIONS(self): self._h(204)
    def do_GET(self):
        if self.path != "/media/song.mp4" or self.headers.get("Origin") != y.STUDIO: return self._h(404)
        self._h(200, F.stat().st_size)
        with F.open("rb") as f: shutil.copyfileobj(f, self.wfile, 1 << 20)
    def log_message(self, *a): pass
threading.Thread(target=http.server.ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever, daemon=True).start()
_js = y.js
y.js = lambda c: _js(c.replace("http://127.0.0.1:5180/media/song.mp4", f"http://127.0.0.1:{PORT}/media/song.mp4"))
y._pick_playlist = lambda *a: "no playlist"
_fin = y._upload_finished; y._upload_finished = lambda s: _fin(3600)      # 766 MB: allow an hour
meta = {"title": "Big Head, Skinny Leg 🥊 Wind vs Water Tank (IS 875 Part 3, 3D animated)",
  "description": """In the blue corner: 24 metres of water tank. In the red corner: the Wind, 39 metres a second. One of them has to find the moment.

An animated song that solves a full wind load sum: an overhead water tank on a hill in Rajkot, from basic wind speed to the overturning moment at its base.

0:00 Fight night in Rajkot
0:31 Round 1: wind speed (k1, k2, k3)
0:50 The hill factor: Figure 15, C and S
1:07 Chorus: pressure, shape, size, force
1:26 Round 2: the areas
1:44 Force coefficient: which width?
2:02 Chorus: the manga version
2:21 Why a water tank has this shape
2:58 Round 3: four forces, one moment
3:28 Last chorus
3:47 Quick quiz

For revision only: check values against the current IS codes.""",
  "tags": ["wind load", "water tank", "overhead water tank", "IS 875 Part 3", "wind pressure", "force coefficient", "topography factor", "overturning moment", "design wind speed", "civil engineering", "structural engineering", "engineering song"]}
draft = IDF.read_text().strip() if IDF.exists() else ""
vid = y.upload("song", "Big Head Skinny Leg.mp4", meta, "", "", log=lambda s: print(s, flush=True), draft=draft, on_draft=IDF.write_text)
print("RESULT", vid or "FAILED: " + y.LAST_ERROR)
if vid: IDF.write_text(vid)
