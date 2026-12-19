package com.syllabusshorts.watch;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.widget.FrameLayout;
import java.io.File;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** Pictures, Shorts and Sum 1's moving drawings. */
final class Media {

    // ---------- pictures: the bezel zooms an infographic, and turns the pages of slides ----------
    static final class Pics extends Screen {
        final List<String[]> l; final String title; int at; final boolean pages;
        Bitmap b; String shown = "", bad = ""; float part, z = 1, x, y, tz = 1; final Matrix mx = new Matrix(); final Paint pp = new Paint(Paint.FILTER_BITMAP_FLAG);
        Pics(List<String[]> l, int at, String title) { this.l = l; this.at = at; this.title = title; pages = true; }
        Pics(Data.Lec x, int at) { l = new ArrayList<>(); l.add(new String[]{x.img, x.name()}); if (!x.img2.isEmpty()) l.add(new String[]{x.img2, x.name() + ", 2"}); this.at = at; title = x.title; pages = false; }
        @Override void enter() { if (b == null) load(); }
        @Override void leave() { if (m.top() != this) { b = null; shown = ""; } }
        void load() {
            String n = l.get(at)[0]; bad = ""; part = 0;
            m.net.get(n, false, new Net.Got() {
                public void file(File f) {
                    if (!l.get(at)[0].equals(n)) return;
                    new Thread(() -> {
                        BitmapFactory.Options o = new BitmapFactory.Options(); o.inPreferredConfig = Bitmap.Config.RGB_565;
                        Bitmap q = BitmapFactory.decodeFile(f.getPath(), o);
                        m.ui.post(() -> { if (!l.get(at)[0].equals(n)) return; if (q == null) { f.delete(); bad = "Couldn't open it"; } else { b = q; shown = n; z = tz = 1; x = y = 0; } draw(); });
                    }).start();
                    if (pages && at + 1 < l.size() && m.net.have(l.get(at + 1)[0]) == null) m.net.get(l.get(at + 1)[0], false, g -> {});   // only the next page, so turning feels instant
                }
                public void part(float p) { part = p; draw(); }
                public void fail(String why) { if (l.get(at)[0].equals(n)) { bad = why; draw(); } }
            });
        }
        @Override void turn(int d) {
            if (pages && tz <= 1.01f) {
                int n = at + d;
                if (n < 0 || n >= l.size()) { m.feel(Main.LIMIT); return; }
                at = n; m.feel(Main.ITEM); load(); draw(); return;
            }
            float q = Math.max(1, Math.min(6, tz * (d > 0 ? 1.16f : 1 / 1.16f)));
            if (q < 1.05f) q = 1;
            m.feel(q == tz ? Main.LIMIT : q == 1 ? Main.ITEM : Main.TICK);
            tz = q; draw();
        }
        float base() { return b == null ? 1 : 384f / (float) Math.hypot(b.getWidth(), b.getHeight()) * 1.1f; }
        void clamp() { if (b == null) return; float w = Math.max(0, b.getWidth() * base() * z / 2 - 130), h = Math.max(0, b.getHeight() * base() * z / 2 - 130); if (z <= 1.01f) w = h = 0; x = Math.max(-w, Math.min(w, x)); y = Math.max(-h, Math.min(h, y)); }
        @Override boolean drag(float dx, float dy, boolean first) { if (tz <= 1.01f) { if (!first || Math.abs(dx) < Math.abs(dy) || l.size() < 2 || pages || dx > 0) return false; } if (first) return true; x += dx; y += dy; clamp(); draw(); return true; }
        @Override boolean wantsDouble() { return true; }
        @Override void doubleTap(float px, float py) {
            m.feel(Main.CLICK);
            if (tz > 1.01f) tz = 1;
            else { float q = 2.6f; x = -(px - Ui.C) * q / z; y = -(py - Ui.C) * q / z; tz = q; }
            draw();
        }
        @Override void tap(float px, float py) {
            if (!bad.isEmpty()) { m.feel(Main.CLICK); load(); draw(); return; }
            if (!pages && l.size() > 1 && tz <= 1.01f) { at = (at + 1) % l.size(); b = null; m.feel(Main.ITEM); load(); draw(); }
        }
        @Override void draw(Canvas c) {
            if (b == null) { if (!bad.isEmpty()) u.block(c, u.wrap(bad + ". Tap to try again.", 25, false, 300, 4), Ui.C, Ui.C, 25, false, Ui.BAD); else u.wait(c, part, title, 0); return; }
            if (Math.abs(tz - z) > 0.004f) { float o = z; z += (tz - z) * 0.4f; if (tz > 1.01f || o > 1) { if (Math.abs(z - o) > 0 && o != z) { float r = z / o; if (o > 1.02f) { x *= r; y *= r; } } } draw(); } else z = tz;
            clamp();
            float s = base() * z;
            mx.setScale(s, s); mx.postTranslate(Ui.C + x - b.getWidth() * s / 2, Ui.C + y - b.getHeight() * s / 2);
            c.drawBitmap(b, mx, pp);
            if (tz <= 1.01f) {
                float h = b.getHeight() * base() / 2;
                boolean old = !shown.equals(l.get(at)[0]);
                u.fit(c, l.get(at)[1] + (old ? " …" : ""), Ui.C, Ui.C + h + 40, 25, true, Ui.INK, 260);
                u.fit(c, pages ? (at + 1) + " of " + l.size() : l.size() > 1 ? "tap for the other one" : "turn to zoom", Ui.C, Ui.C + h + 68, 20, false, Ui.DIM, 200);
                u.fit(c, title, Ui.C, Ui.C - h - 20, 20, false, Ui.DIM, 250);
                if (pages) u.where(c, at, l.size(), Ui.ACC);
            } else u.arc(c, 213, -90, 360 * (tz - 1) / 5, 5, Ui.alpha(Ui.ACC, 0.8f), true);
        }
    }

    /** the video sits under the drawing; made when needed, gone when you leave */
    abstract static class Video extends Screen implements SurfaceHolder.Callback {
        SurfaceView sv; MediaPlayer mp; File file; boolean ready, loop, wantPlay = true; float vx, vy, vw, vh;
        void open() { if (sv != null) return; sv = new SurfaceView(m); sv.getHolder().addCallback(this); m.root.addView(sv, 0, box()); }
        FrameLayout.LayoutParams box() {
            FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(Math.round(vw * m.k), Math.round(vh * m.k));
            p.leftMargin = Math.round((m.root.getWidth() - vw * m.k) / 2 + vx * m.k); p.topMargin = Math.round((m.root.getHeight() - vh * m.k) / 2 + vy * m.k);
            p.rightMargin = p.bottomMargin = -4000; return p;
        }
        void place() { if (sv != null) sv.setLayoutParams(box()); }
        void close() { stop(); if (sv != null) { SurfaceView s = sv; sv = null; m.root.removeView(s); } m.awake(false); }
        void stop() { ready = false; if (mp != null) { mp.release(); mp = null; } }
        void load() {
            stop();
            if (sv == null || file == null || !sv.getHolder().getSurface().isValid()) return;
            MediaPlayer p = mp = new MediaPlayer();
            try {
                p.setDataSource(file.getPath()); p.setDisplay(sv.getHolder()); p.setLooping(loop);
                p.setOnPreparedListener(q -> { if (mp != p) return; ready = true; if (wantPlay) play(); draw(); });
                p.setOnCompletionListener(q -> { if (mp == p) ended(); });
                p.setOnErrorListener((q, a, b) -> { file.delete(); return true; });
                p.prepareAsync();
            } catch (Exception e) { android.util.Log.w("SSWatch", "video", e); }
        }
        void play() { if (ready) { mp.start(); m.awake(true); } wantPlay = true; draw(); }
        void pause() { if (ready && mp.isPlaying()) mp.pause(); wantPlay = false; m.awake(false); draw(); }
        boolean playing() { return ready && mp != null && mp.isPlaying(); }
        void ended() { wantPlay = false; m.awake(false); draw(); }
        @Override public void surfaceCreated(SurfaceHolder h) { load(); }
        @Override public void surfaceChanged(SurfaceHolder h, int f, int w, int x) {}
        @Override public void surfaceDestroyed(SurfaceHolder h) { stop(); }
        @Override void enter() { open(); }
        @Override void leave() { close(); }
    }

    // ---------- a Short: bezel = volume, tap = pause, double tap = fill the circle ----------
    static final class Play extends Video {
        final String name; long volAt; final int[] pos = {0}; boolean full;
        Play(File f, String name) { file = f; this.name = name; vw = 246; vh = 438; }
        @Override void turn(int d) {
            AudioManager a = (AudioManager) m.getSystemService(Context.AUDIO_SERVICE);
            int v = a.getStreamVolume(AudioManager.STREAM_MUSIC), mx = a.getStreamMaxVolume(AudioManager.STREAM_MUSIC), n = Math.max(0, Math.min(mx, v + d));
            m.feel(n == v ? Main.LIMIT : Main.TICK);
            if (n != v) a.setStreamVolume(AudioManager.STREAM_MUSIC, n, 0);
            volAt = System.currentTimeMillis(); draw();
        }
        @Override void tap(float x, float y) { m.feel(Main.CLICK); if (playing()) pause(); else play(); }
        @Override boolean wantsDouble() { return true; }
        @Override void doubleTap(float x, float y) { full = !full; vw = full ? 438 : 246; vh = full ? 779 : 438; m.feel(Main.CLICK); place(); draw(); }
        @Override void leave() { if (ready && mp != null) pos[0] = mp.getCurrentPosition(); super.leave(); }
        @Override void play() { if (ready && pos[0] > 0) { mp.seekTo(pos[0]); pos[0] = 0; } super.play(); }
        @Override void draw(Canvas c) {
            long now = System.currentTimeMillis();
            if (ready && mp != null) { float d = Math.max(1, mp.getDuration()); u.arc(c, 214, -90, 360, 4, 0x55333B42, false); u.arc(c, 214, -90, 360 * mp.getCurrentPosition() / d, 5, Ui.ACC, true); }
            if (!playing() && ready) { u.disc(c, Ui.C, Ui.C, 46, 0xB0000000); u.icon(c, "short", Ui.C + 3, Ui.C, 40, Ui.INK); }
            if (now - volAt < 1400) {
                AudioManager a = (AudioManager) m.getSystemService(Context.AUDIO_SERVICE); float v = a.getStreamVolume(AudioManager.STREAM_MUSIC) / (float) a.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
                u.arc(c, 198, 130, 100, 12, 0xC0222A30, true); u.arc(c, 198, 130, 100 * v, 12, Ui.INK, true); u.disc(c, 70, Ui.C, 30, 0xB0000000); u.text(c, Math.round(v * 100) + "", 70, Ui.C + 8, 24, true, Ui.INK);
            }
            if (playing() || now - volAt < 1400) m.face.postInvalidateDelayed(250);     // the thin progress line, four times a second
        }
    }

    // ---------- Sum 1: each bezel click is the next moving drawing (and each height of a step) ----------
    static final class Sum extends Video {
        final List<JSONObject> fr = new ArrayList<>(), st = new ArrayList<>(); final List<String> tag = new ArrayList<>();
        int at, want = -1; String bad = ""; float part, z = 1, ty; boolean card; long till; float h;
        static final float S = 292, OY = -16;
        Sum() { loop = true; size(); }
        void size() { vw = vh = S * z; if (z <= 1) { vx = 0; vy = OY; } else { float q = Math.max(0, vw / 2 - 150); vx = Math.max(-q, Math.min(q, vx)); vy = Math.max(-q, Math.min(q, vy)); } }
        @Override void enter() {
            at = fr.isEmpty() ? 0 : at;
            if (fr.isEmpty()) m.net.get("sum1.json", false, new Net.Got() {
                public void file(File f) { try { read(new JSONObject(Net.read(f))); at = Math.max(0, Math.min(fr.size() - 1, m.net.prefs.getInt("sum1", 0))); want = -1; open(); go(); } catch (Exception e) { bad = "Couldn't read it"; } draw(); }
                public void fail(String why) { bad = why; draw(); }
            });
            else { open(); wantPlay = !card; go(); }
        }
        @Override void refreshed() {}
        void read(JSONObject j) throws Exception {
            fr.clear(); st.clear(); tag.clear();
            JSONArray s = j.getJSONArray("steps");
            for (int i = 0; i < s.length(); i++) { JSONObject x = s.getJSONObject(i); JSONArray f = x.getJSONArray("f"); for (int k = 0; k < f.length(); k++) { fr.add(f.getJSONObject(k)); st.add(x); tag.add((i + 1) + (f.length() > 1 ? "abcd".substring(k, k + 1) : "")); } }
        }
        void go() {
            int me = at; String n = fr.get(at).optString("clip"); bad = ""; part = 0;
            if (want == at && file != null && mp != null) return;
            want = at; stop(); file = null;
            m.net.prefs.edit().putInt("sum1", at).apply();
            till = System.currentTimeMillis() + 45_000;          // it loops for 45 s, then rests until you tap or turn
            m.ui.removeCallbacks(rest); m.ui.postDelayed(rest, 45_000);
            m.net.get(n, false, new Net.Got() {
                public void file(File f) { if (me != at) return; file = f; load(); draw(); int k = at + 1; if (k < fr.size()) { String q = fr.get(k).optString("clip"); if (m.net.have(q) == null) m.net.get(q, false, g -> {}); } }
                public void part(float p) { if (me == at) { part = p; draw(); } }
                public void fail(String why) { if (me == at) { bad = why; draw(); } }
            });
        }
        final Runnable rest = () -> { if (playing()) pause(); };
        @Override void leave() { m.ui.removeCallbacks(rest); super.leave(); }
        @Override void turn(int d) {
            if (card) { ty = Math.max(0, Math.min(Math.max(0, h - 270), ty + d * 60)); m.feel(Main.TICK); draw(); return; }
            int n = at + d;
            if (fr.isEmpty() || n < 0 || n >= fr.size()) { m.feel(Main.LIMIT); return; }
            m.feel(st.get(n) != st.get(at) ? Main.EDGE : Main.TICK);      // a firmer click when the step changes, a light one for the next height
            at = n; wantPlay = true; if (z > 1) { z = 1; size(); place(); } go(); draw();
        }
        @Override boolean wantsDouble() { return !card; }
        @Override void doubleTap(float x, float y) { z = z > 1 ? 1 : 2.1f; vx = -(x - Ui.C) * z; vy = -(y - Ui.C) * z; size(); m.feel(Main.CLICK); place(); draw(); }
        @Override boolean drag(float dx, float dy, boolean first) {
            if (card) { if (first && Math.abs(dx) > Math.abs(dy)) return false; ty = Math.max(0, Math.min(Math.max(0, h - 270), ty - dy)); draw(); return true; }
            if (z <= 1) return false;
            if (!first) { vx += dx; vy += dy; size(); place(); } return true;
        }
        @Override void tap(float x, float y) {
            if (fr.isEmpty()) { if (!bad.isEmpty()) { bad = ""; enter(); draw(); } return; }
            m.feel(Main.CLICK);
            if (!bad.isEmpty()) { want = -1; go(); draw(); return; }
            if (!card && !playing() && ready) { play(); m.ui.removeCallbacks(rest); m.ui.postDelayed(rest, 45_000); return; }
            card = !card; ty = 0; if (z > 1) { z = 1; size(); place(); }
            if (card) pause(); else play();
        }
        /** the formula as coloured pieces: [symbol, value, unit, colour, result?] or an operator */
        float line(Canvas c, JSONArray fx, float x, float y, float size, boolean draw) {
            float w = 0;
            for (int i = 0; i < fx.length(); i++) {
                JSONArray t = fx.optJSONArray(i);
                String s = t == null ? fx.optString(i) : t.optString(1) + (t.optString(2).isEmpty() || t.optInt(4) == 0 ? "" : " " + t.optString(2));
                int col = t == null ? Ui.DIM : color(t.optString(3));
                if (i > 0) w += size * 0.32f;
                w += u.rich(draw ? c : null, s, x + w, y, size, t != null, col);
            }
            return w;
        }
        static int color(String s) { try { return android.graphics.Color.parseColor(s.trim()); } catch (Exception e) { return Ui.INK; } }
        @Override void draw(Canvas c) {
            if (fr.isEmpty()) { if (!bad.isEmpty()) u.block(c, u.wrap(bad + ". Tap to try again.", 25, false, 300, 4), Ui.C, Ui.C, 25, false, Ui.BAD); else u.wait(c, 0, "Sum 1", 0); return; }
            JSONObject f = fr.get(at), s = st.get(at); JSONArray fx = f.optJSONArray("fx"); int res = Ui.ACC;
            for (int i = 0; fx != null && i < fx.length(); i++) if (fx.optJSONArray(i) != null) res = color(fx.optJSONArray(i).optString(3));
            if (card) { card(c, f, s, fx, res); return; }
            if (file == null || !ready) { if (!bad.isEmpty()) u.block(c, u.wrap(bad + ". Tap to try again.", 25, false, 280, 4), Ui.C, Ui.C, 25, false, Ui.BAD); else u.wait(c, part, plain(s.optString("t")), 0); }
            if (z > 1) return;
            float w = u.rich(null, s.optString("t"), 0, 0, 21, true, Ui.INK), q = Math.min(21, 21 * 205 / Math.max(205, w));
            w = u.rich(null, s.optString("t"), 0, 0, q, true, Ui.INK); u.rich(c, s.optString("t"), Ui.C - w / 2, 40, q, true, Ui.INK);
            if (fx != null) { float size = 27, fw = line(c, fx, 0, 0, size, false), max = 272; if (fw > max) { size = Math.max(17, size * max / fw); fw = line(c, fx, 0, 0, size, false); } line(c, fx, Ui.C - fw / 2, 380, size, true); }
            u.text(c, tag.get(at), Ui.C, 418, 20, true, Ui.DIM);
            u.where(c, at, fr.size(), res);
            if (!playing() && ready) { u.disc(c, Ui.C, Ui.C, 40, 0xA0000000); u.icon(c, "short", Ui.C + 3, Ui.C, 34, Ui.INK); }
        }
        static String plain(String s) { return s.replace("_", ""); }
        void card(Canvas c, JSONObject f, JSONObject s, JSONArray fx, int res) {
            c.drawColor(0xFF000000);
            float y = 74 - ty;
            for (String t : u.wrap(plain(s.optString("t")), 26, true, 290, 3)) { y += 31; u.text(c, t, Ui.C, y, 26, true, Ui.INK); }
            y += 22;
            // the pieces stacked: symbol over value, as on the phone, wrapped to the circle
            float x = 0; List<Integer> row = new ArrayList<>(); float rw = 0;
            for (int i = 0; fx != null && i <= fx.length(); i++) {
                float w = i < fx.length() ? cell(null, fx, i, 0, 0) + 12 : 999;
                if (rw + w > 330 || i == fx.length()) { float px = Ui.C - (rw - 12) / 2; for (int k : row) px += cell(c, fx, k, px, y + 30) + 12; y += row.isEmpty() ? 0 : 76; row.clear(); rw = 0; }
                if (i < fx.length()) { row.add(i); rw += w; }
            }
            for (String t : new String[]{f.optString("nt"), f.optString("say"), s.optString("why"), s.optString("cls")}) {
                if (t.isEmpty()) continue;
                y += 12;
                for (String q : u.wrap(Screens.deg(t), 24, false, 304, 60)) { y += 30; if (y > 20 && y < 450) u.text(c, q, Ui.C, y, 24, false, Ui.alpha(t.equals(s.optString("cls")) ? Ui.DIM : Ui.INK, Math.min(1, Math.max(0.1f, Math.min((y - 30) / 50, (425 - y) / 50))))); }
            }
            h = y + ty - 74 + 60;
            if (h > 330) u.where(c, ty / Math.max(1, h - 270) * 5, 6, res);
        }
        float cell(Canvas c, JSONArray fx, int i, float x, float y) {
            JSONArray t = fx.optJSONArray(i);
            if (t == null) { float w = u.rich(null, fx.optString(i), 0, 0, 24, false, Ui.DIM); if (c != null) u.rich(c, fx.optString(i), x, y + 18, 24, false, Ui.DIM); return w; }
            int col = color(t.optString(3)); String v = t.optString(1), un = t.optString(2);
            float a = u.rich(null, t.optString(0), 0, 0, 19, false, col), b = u.rich(null, v, 0, 0, 27, true, col), d = un.isEmpty() ? 0 : u.rich(null, un, 0, 0, 17, false, col), w = Math.max(a, Math.max(b, d)) + 8;
            if (c != null) { u.rich(c, t.optString(0), x + (w - a) / 2, y - 8, 19, false, col); u.rich(c, v, x + (w - b) / 2, y + 20, 27, true, t.optInt(4) == 1 ? Ui.mix(col, 0xFFFFFFFF, 0.25f) : col); if (d > 0) u.rich(c, un, x + (w - d) / 2, y + 40, 17, false, Ui.DIM); }
            return w;
        }
    }
}
