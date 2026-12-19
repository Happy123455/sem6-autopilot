package com.syllabusshorts.watch;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import com.google.android.gms.tasks.Tasks;
import com.google.android.gms.wearable.Node;
import com.google.android.gms.wearable.Wearable;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.zip.GZIPInputStream;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Gets one named file at a time, only when a screen asks for it, and keeps it (feed/server/watch.mjs makes them).
 * First from the phone app over Bluetooth (it has a copy, or asks the Mac); if the phone isn't there, from the Mac itself
 * on the same Wi-Fi. No listening, no checking in the background: the radio is only used while a screen waits for something.
 */
final class Net {
    interface Got { void file(File f); default void part(float p) {} default void fail(String why) {} }

    private static final int CHUNK = 80 * 1024;
    private static final long FRESH = 10 * 60_000, KEEP = 220_000_000;
    final Context app;
    final File dir;
    final SharedPreferences prefs;
    private final Handler ui = new Handler(Looper.getMainLooper());
    // two at once: a JSON isn't stuck behind a video. Threads end when idle.
    private final ExecutorService ex;
    private String node;
    private long nodeAt, phoneDead;
    /** what the last try used: "phone", "wifi" or "" (neither answered) */
    volatile String via = "";
    private final Set<String> busy = new HashSet<>();

    Net(Context c) {
        app = c.getApplicationContext();
        dir = new File(app.getFilesDir(), "c");
        dir.mkdirs();
        prefs = app.getSharedPreferences("net", Context.MODE_PRIVATE);
        java.util.concurrent.ThreadPoolExecutor t = (java.util.concurrent.ThreadPoolExecutor) Executors.newFixedThreadPool(2);
        t.setKeepAliveTime(8, TimeUnit.SECONDS);
        t.allowCoreThreadTimeOut(true);
        ex = t;
    }

    File have(String name) { File f = new File(dir, name); return f.isFile() ? f : null; }
    static String read(File f) throws IOException { try (FileInputStream in = new FileInputStream(f)) { return new String(all(in), StandardCharsets.UTF_8); } }

    /** Pictures and videos: the copy, or fetch once. JSON: the copy at once, then again if it's older than 10 minutes and has changed. */
    void get(String name, boolean force, Got g) {
        File f = have(name);
        boolean json = name.endsWith(".json");
        if (f != null) {
            g.file(f);
            if (!json) { f.setLastModified(System.currentTimeMillis()); return; }
            if (!force && System.currentTimeMillis() - prefs.getLong("at:" + name, 0) < FRESH) return;
        }
        synchronized (busy) { if (json && !busy.add(name)) { if (f == null) ui.postDelayed(() -> get(name, force, g), 800); return; } }
        ex.execute(() -> {
            try {
                File part = new File(dir, name + "." + Thread.currentThread().getId() + ".part");
                fetch(name, part, p -> ui.post(() -> g.part(p)));
                boolean same = f != null && f.length() == part.length() && Arrays.equals(bytes(f), bytes(part));
                File to = new File(dir, name);
                if (same) part.delete(); else if (!part.renameTo(to)) throw new IOException("storage");
                if (json) prefs.edit().putLong("at:" + name, System.currentTimeMillis()).apply(); else trim();
                if (!same) ui.post(() -> g.file(to));
            } catch (Throwable e) {
                Log.w("SSWatch", name + ": " + e);
                if (f == null) ui.post(() -> g.fail(e instanceof Missing ? "Not on the Mac" : "Can't reach the phone or the Mac"));
            } finally { synchronized (busy) { busy.remove(name); } }
        });
    }
    private static byte[] bytes(File f) throws IOException { try (FileInputStream in = new FileInputStream(f)) { return all(in); } }
    private static byte[] all(InputStream in) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[16384];
        for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
        return o.toByteArray();
    }

    private static final class Missing extends IOException {}
    private interface Part { void at(float p); }

    private void fetch(String name, File to, Part p) throws Exception {
        Exception first = null;
        if (System.currentTimeMillis() - phoneDead > 60_000) {
            try { fromPhone(name, to, p); via = "phone"; return; }
            catch (Missing e) { throw e; }
            catch (Exception e) { first = e; node = null; phoneDead = System.currentTimeMillis(); }
        }
        for (String base : prefs.getString("mac", "").split(",")) {
            if (base.isEmpty()) continue;
            try { fromMac(base, name, to, p); via = "wifi"; return; }
            catch (Missing e) { throw e; }
            catch (Exception e) { first = e; }
        }
        via = "";
        throw first != null ? first : new IOException("nobody to ask");
    }

    private synchronized String phone() throws Exception {
        if (node != null && System.currentTimeMillis() - nodeAt < 120_000) return node;
        List<Node> l = Tasks.await(Wearable.getNodeClient(app).getConnectedNodes(), 6, TimeUnit.SECONDS);
        node = null;
        for (Node n : l) if (node == null || n.isNearby()) node = n.getId();
        if (node == null) throw new IOException("no phone");
        nodeAt = System.currentTimeMillis();
        return node;
    }
    private byte[] ask(String path, byte[] data, int secs) throws Exception {
        return Tasks.await(Wearable.getMessageClient(app).sendRequest(phone(), path, data), secs, TimeUnit.SECONDS);
    }
    /** answer: 1 byte (0 plain, 1 gzip, 2 not there, 3 the phone can't reach the Mac), 4 bytes total length, then the piece */
    private void fromPhone(String name, File to, Part p) throws Exception {
        int at = 0, total = 1; boolean gz = false;
        try (RandomAccessFile o = new RandomAccessFile(to, "rw")) {
            o.setLength(0);
            while (at < total) {
                byte[] n = name.getBytes(StandardCharsets.UTF_8);
                byte[] r = ask("/ss/get", ByteBuffer.allocate(8 + n.length).putInt(at).putInt(CHUNK).put(n).array(), at == 0 ? 40 : 15);
                if (r == null || r.length < 5) throw new IOException("bad answer");
                if (r[0] == 2) throw new Missing();
                if (r[0] == 3) throw new IOException("phone has no copy and no Mac");
                gz = r[0] == 1; total = ByteBuffer.wrap(r, 1, 4).getInt();
                if (r.length == 5 && total > at) throw new IOException("cut short");
                o.write(r, 5, r.length - 5); at += r.length - 5;
                p.at(Math.min(1, at / (float) Math.max(1, total)));
            }
        }
        if (gz) { byte[] d; try (GZIPInputStream in = new GZIPInputStream(new FileInputStream(to))) { d = all(in); } try (FileOutputStream o = new FileOutputStream(to)) { o.write(d); } }
    }
    private void fromMac(String base, String name, File to, Part p) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(base + "/watch/" + name).openConnection();
        c.setConnectTimeout(2500); c.setReadTimeout(90_000);
        try {
            if (c.getResponseCode() == 404) throw new Missing();
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
            int total = c.getContentLength(), at = 0;
            try (InputStream in = c.getInputStream(); FileOutputStream o = new FileOutputStream(to)) {
                byte[] b = new byte[32768];
                for (int n; (n = in.read(b)) > 0; ) { o.write(b, 0, n); at += n; if (total > 0) p.at(at / (float) total); }
            }
        } finally { c.disconnect(); }
    }

    /** the oldest pictures and videos go when the copies pass 220 MB */
    private void trim() {
        File[] l = dir.listFiles((d, n) -> !n.endsWith(".json"));
        if (l == null) return;
        long sum = 0;
        for (File f : l) sum += f.length();
        Arrays.sort(l, (a, b) -> Long.compare(a.lastModified(), b.lastModified()));
        for (File f : l) { if (sum < KEEP) break; sum -= f.length(); f.delete(); }
    }

    // ---------- ticking a task off: kept here until the Mac has it ----------
    void tick(String id, boolean done) {
        try {
            JSONObject q = new JSONObject(prefs.getString("ticks", "{}"));
            q.put(id, done);
            prefs.edit().putString("ticks", q.toString()).apply();
        } catch (Exception e) { /* */ }
        sendTicks(null);
    }
    JSONObject ticks() { try { return new JSONObject(prefs.getString("ticks", "{}")); } catch (Exception e) { return new JSONObject(); } }
    void sendTicks(Runnable then) {
        if (ticks().length() == 0) { if (then != null) then.run(); return; }
        ex.execute(() -> {
            JSONObject q = ticks();
            JSONArray ids = q.names();
            for (int i = 0; ids != null && i < ids.length(); i++) {
                String id = ids.optString(i);
                try {
                    byte[] b = new JSONObject().put("id", id).put("done", q.optBoolean(id)).toString().getBytes(StandardCharsets.UTF_8);
                    if (!post(b)) break;
                    synchronized (this) {
                        JSONObject now = ticks();
                        if (now.optBoolean(id) == q.optBoolean(id)) now.remove(id);
                        prefs.edit().putString("ticks", now.toString()).apply();
                    }
                } catch (Exception e) { break; }
            }
            if (then != null) ui.post(then);
        });
    }
    private boolean post(byte[] b) {
        if (System.currentTimeMillis() - phoneDead > 60_000) try { byte[] r = ask("/ss/task", b, 20); if (r != null && r.length > 0 && r[0] == 0) return true; } catch (Exception e) { phoneDead = System.currentTimeMillis(); }
        for (String base : prefs.getString("mac", "").split(",")) {
            if (base.isEmpty()) continue;
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(base + "/api/tasks").openConnection();
                c.setConnectTimeout(2500); c.setReadTimeout(8000); c.setRequestMethod("POST"); c.setDoOutput(true); c.setRequestProperty("Content-Type", "application/json");
                c.getOutputStream().write(b);
                int code = c.getResponseCode(); c.disconnect();
                if (code == 200) return true;
            } catch (Exception e) { /* the next address */ }
        }
        return false;
    }
}
