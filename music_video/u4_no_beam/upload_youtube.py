"""Upload the finished song video to the owner's channel as Unlisted, with the hub's own YouTube Studio code (youtube.py)."""
import sys, threading, http.server, shutil
from pathlib import Path
sys.path.insert(0, str(Path.home() / ".gemini/antigravity/scratch/lecture-mac-hub"))
import youtube as y
ROOT = Path(__file__).resolve().parents[2]
F = ROOT / "videos/DRCS_Unit4_Song_I_Dont_Need_a_Beam.mp4"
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
_fin = y._upload_finished; y._upload_finished = lambda s: _fin(2400)      # 397 MB: allow 40 minutes
meta = {"title": "I Don't Need a Beam 🎵 The Flat Slab Breakup Song (IS 456, 3D animated)",
  "description": """Slab is done with Beam. She's flat, she's free, and Column is about to punch right through her.

An animated song that teaches flat slabs: why they exist, how they fail, and how the code designs them.

0:00 Beam calls. Slab hangs up
0:15 Why flat slabs (IS 456 clause 31)
0:37 Punching shear, drop panel, column head
1:04 Chorus: total moment W·Ln/8, split 65 and 35
1:24 Column strip and middle strip
1:40 Direct design method: the five rules
2:02 Chorus: the club version
2:25 The storm: why a shear wall
2:47 The punching check at d/2
3:02 Last chorus
3:21 Quick quiz

For revision only: check values against the current IS codes.""",
  "tags": ["flat slab", "punching shear", "drop panel", "column head", "direct design method", "equivalent frame method", "shear wall", "IS 456", "civil engineering", "structural engineering", "RCC design", "engineering song"]}
draft = IDF.read_text().strip() if IDF.exists() else ""
vid = y.upload("song", "I Dont Need a Beam.mp4", meta, "", "", log=lambda s: print(s, flush=True), draft=draft, on_draft=IDF.write_text)
print("RESULT", vid or "FAILED: " + y.LAST_ERROR)
if vid: IDF.write_text(vid)
