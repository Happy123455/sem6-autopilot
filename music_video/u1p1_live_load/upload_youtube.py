"""Upload the finished song video to the owner's channel as Unlisted, with the hub's own YouTube Studio code (youtube.py)."""
import sys, threading, http.server, shutil
from pathlib import Path
sys.path.insert(0, str(Path.home() / ".gemini/antigravity/scratch/lecture-mac-hub"))
import youtube as y
ROOT = Path(__file__).resolve().parents[2]
F = ROOT / "videos/DRCS_Unit1_Part1_Song_Dead_Load_Live_Load.mp4"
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
_fin = y._upload_finished; y._upload_finished = lambda s: _fin(2400)      # 358 MB: allow 40 minutes
meta = {"title": "Dead Load, Live Load 🎵 The Building Song (IS 875 loads, 3D animated)",
  "description": """If it can move, it's live. If it's fixed, it's dead. And Bunty? He hasn't left the sofa since June.

An animated song that teaches the loads on a building: dead, live, wind and earthquake.

0:00 The guest list (IS 875, IS 1893)
0:24 Dead loads: unit weights
0:36 Live loads
0:45 Dead or live?
0:55 Chorus: the combinations
1:16 Auntie Wind: Vb, k1, k2, k3
1:36 Wind pressure and force
2:05 Where the load goes: slab to soil
2:21 Wind vs earthquake
3:13 Quick quiz

For revision only: check values against the current IS codes.""",
  "tags": ["dead load", "live load", "wind load", "load combinations", "IS 875", "IS 456", "IS 1893", "civil engineering", "structural engineering", "RCC design", "engineering song"]}
draft = IDF.read_text().strip() if IDF.exists() else ""
vid = y.upload("song", "Dead Load Live Load.mp4", meta, "", "", log=lambda s: print(s, flush=True), draft=draft, on_draft=IDF.write_text)
print("RESULT", vid or "FAILED: " + y.LAST_ERROR)
if vid: IDF.write_text(vid)
