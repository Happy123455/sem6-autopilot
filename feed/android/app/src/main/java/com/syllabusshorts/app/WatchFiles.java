package com.syllabusshorts.app;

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
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.GZIPOutputStream;

/**
 * What the watch gets, piece by piece (only plain Java, so it can be tested on the Mac). Files come from files/watch, copied
 * there by web/src/media.ts; what isn't there is asked from the Mac (its address is in base.txt) and kept.
 * Data (.json) is asked from the Mac first, so the watch sees the newest when the Mac is reachable.
 */
final class WatchFiles {
    static final byte PLAIN = 0, GZIP = 1, MISSING = 2, NO_MAC = 3;
    private static final int MAX_PIECE = 90 * 1024;
    static String CABLE = "http://localhost:5180";
    private final File dir;
    private long deadUntil;

    WatchFiles(File dir) { this.dir = dir; dir.mkdirs(); }

    static byte[] head(byte code, int total) { return ByteBuffer.allocate(5).put(code).putInt(total).array(); }

    /** 1 byte how (see above), 4 bytes the whole length, then the piece that starts at `at` */
    synchronized byte[] piece(String name, int at, int len) throws IOException {
        if (!name.matches("[a-z0-9-]{1,80}\\.(json|webp|mp4)") || at < 0) return head(MISSING, 0);
        File used = new File(dir, "used");
        if (!used.exists()) used.createNewFile();
        boolean json = name.endsWith(".json");
        File f = new File(dir, name), z = new File(dir, name + ".gz");
        if (at == 0) {
            int got = json || !f.isFile() ? download(name, f) : 200;
            if (got == 404) return head(MISSING, 0);
            if (!f.isFile()) return head(NO_MAC, 0);
            if (json) try (FileInputStream in = new FileInputStream(f); GZIPOutputStream o = new GZIPOutputStream(new FileOutputStream(z))) { copy(in, o); }
        }
        File from = json ? z : f;
        if (!from.isFile()) return head(NO_MAC, 0);
        try (RandomAccessFile r = new RandomAccessFile(from, "r")) {
            int total = (int) r.length(), n = Math.max(0, Math.min(Math.min(len, MAX_PIECE), total - at));
            byte[] out = new byte[5 + n];
            System.arraycopy(head(json ? GZIP : PLAIN, total), 0, out, 0, 5);
            r.seek(at); r.readFully(out, 5, n);
            return out;
        }
    }

    private static void copy(InputStream in, java.io.OutputStream o) throws IOException { byte[] b = new byte[32768]; for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n); }

    private static String text(File f) {
        try (FileInputStream in = new FileInputStream(f)) { ByteArrayOutputStream o = new ByteArrayOutputStream(); copy(in, o); return new String(o.toByteArray(), StandardCharsets.UTF_8); }
        catch (IOException e) { return ""; }
    }
    /** where the Mac may be: what the app last used (over the cable that is localhost), then the Wi-Fi addresses the Mac gave in home.json */
    private Set<String> bases() {
        Set<String> l = new LinkedHashSet<>();
        String s = text(new File(dir, "base.txt")).trim();
        if (s.startsWith("http")) l.add(s);
        l.add(CABLE);                  // refused at once when the cable isn't in
        Matcher m = Pattern.compile("\"mac\":\"([^\"]*)\"").matcher(text(new File(dir, "home.json")));
        if (m.find()) for (String q : m.group(1).split(",")) if (q.startsWith("http://")) l.add(q);
        return l;
    }

    /** 200 saved, 404 the Mac doesn't have it, 0 no Mac (then it isn't tried again for 45 s, so the watch isn't kept waiting) */
    private int download(String name, File to) {
        if (System.currentTimeMillis() < deadUntil) return 0;
        for (String base : bases()) { int got = from(base, name, to); if (got != 0) return got; }
        deadUntil = System.currentTimeMillis() + 45_000;
        return 0;
    }
    private int from(String base, String name, File to) {
        File part = new File(dir, name + ".w.part");
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(base + "/watch/" + name).openConnection();
            c.setConnectTimeout(1800); c.setReadTimeout(35_000);
            try {
                int code = c.getResponseCode();
                if (code != 200) return code == 404 ? 404 : 0;
                try (InputStream in = c.getInputStream(); FileOutputStream o = new FileOutputStream(part)) { copy(in, o); }
                return part.renameTo(to) ? 200 : 0;
            } finally { c.disconnect(); }
        } catch (IOException e) { part.delete(); return 0; }
    }

    /** a task ticked off on the watch: passed to the Mac as it is. {0} when the Mac has it; the watch keeps it until then. */
    byte[] task(byte[] body) {
        String s = new String(body, StandardCharsets.UTF_8);
        if (body.length > 500 || !s.matches("\\{\"id\":\"[\\w:.-]{1,60}\",\"done\":(true|false)\\}")) return new byte[]{NO_MAC};
        for (String base : bases()) try {
            HttpURLConnection c = (HttpURLConnection) new URL(base + "/api/tasks").openConnection();
            c.setConnectTimeout(1800); c.setReadTimeout(8000); c.setRequestMethod("POST"); c.setDoOutput(true); c.setRequestProperty("Content-Type", "application/json");
            c.getOutputStream().write(body);
            int code = c.getResponseCode(); c.disconnect();
            if (code == 200) return new byte[]{PLAIN};
        } catch (IOException e) { /* the next address */ }
        return new byte[]{NO_MAC};
    }
}
