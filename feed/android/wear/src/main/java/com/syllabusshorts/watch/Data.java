package com.syllabusshorts.watch;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

/** home.json, read once. */
final class Data {
    static final class Sub { String id, name, code, src; int color; JSONObject all; JSONArray units; }
    static final class Slot { int from, to; String s, type, fac, note, lec; boolean lab() { return type.equals("Lab"); } }
    static final class Lec { String id, s, title, date, time, img, img2, sh, sh2; int no, secs, secs2, slides; String name() { return s.toUpperCase() + " L" + String.format(Locale.US, "%02d", no); } }
    static final class Unit { String s, u, name; int v; }
    static final class Task { String id, what, due, s, from, exam, marks, set; boolean done; int no; }

    final Map<String, Sub> subs = new HashMap<>();
    final List<String> order = List.of("drcs", "ppv", "bad", "bum", "es");
    final Map<String, List<Slot>> days = new HashMap<>();
    final Map<String, String> hol = new HashMap<>();
    final List<String> tests = new ArrayList<>();
    final List<Lec> lecs = new ArrayList<>();
    final List<Unit> units = new ArrayList<>();
    final List<Task> tasks = new ArrayList<>(), imps = new ArrayList<>();
    String error = "", sum1 = "", mac = "";
    boolean ready;

    static int min(String t) { try { return Integer.parseInt(t.substring(0, 2)) * 60 + Integer.parseInt(t.substring(3, 5)); } catch (Exception e) { return 0; } }
    static String clock(int m) { return String.format(Locale.US, "%02d:%02d", m / 60, m % 60); }
    static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("EEE d MMM", Locale.US), MONTH = DateTimeFormatter.ofPattern("MMMM", Locale.US), WD = DateTimeFormatter.ofPattern("EEEE", Locale.US);

    static Data read(String text, JSONObject ticks) throws Exception {
        JSONObject j = new JSONObject(text);
        Data d = new Data();
        JSONObject s = j.getJSONObject("subjects");
        for (java.util.Iterator<String> i = s.keys(); i.hasNext(); ) {
            String id = i.next(); JSONObject o = s.getJSONObject(id); Sub x = new Sub();
            x.id = id; x.name = o.optString("n"); x.code = o.optString("code"); x.src = o.optString("src"); x.color = android.graphics.Color.parseColor(o.optString("c", "#9AA7B1")); x.all = o; x.units = o.optJSONArray("units");
            d.subs.put(id, x);
        }
        JSONObject days = j.getJSONObject("days");
        for (java.util.Iterator<String> i = days.keys(); i.hasNext(); ) {
            String k = i.next(); JSONArray a = days.getJSONArray(k); List<Slot> l = new ArrayList<>();
            for (int n = 0; n < a.length(); n++) { JSONArray r = a.getJSONArray(n); Slot x = new Slot(); x.from = min(r.optString(0)); x.to = min(r.optString(1)); x.s = r.optString(2); x.type = r.optString(3); x.fac = r.optString(4); x.note = r.optString(5); x.lec = r.optString(6); l.add(x); }
            d.days.put(k, l);
        }
        JSONObject h = j.optJSONObject("hol");
        if (h != null) for (java.util.Iterator<String> i = h.keys(); i.hasNext(); ) { String k = i.next(); d.hol.put(k, h.optString(k)); }
        JSONArray t = j.optJSONArray("tests");
        for (int i = 0; t != null && i < t.length(); i++) d.tests.add(t.optString(i));
        JSONArray l = j.getJSONArray("lec");
        for (int i = 0; i < l.length(); i++) {
            JSONObject o = l.getJSONObject(i); Lec x = new Lec();
            x.id = o.optString("id"); x.s = o.optString("s"); x.no = o.optInt("no"); x.title = o.optString("t"); x.date = o.optString("d"); x.time = o.optString("h");
            x.img = o.optString("i"); x.img2 = o.optString("i2"); x.sh = o.optString("v"); x.sh2 = o.optString("v2"); x.secs = o.optInt("vs"); x.secs2 = o.optInt("v2s"); x.slides = o.optInt("sl");
            d.lecs.add(x);
        }
        JSONArray u = j.getJSONArray("units");
        for (int i = 0; i < u.length(); i++) { JSONArray o = u.getJSONArray(i); Unit x = new Unit(); x.s = o.optString(0); x.u = o.optString(1); x.name = o.optString(2); x.v = o.isNull(3) ? -1 : o.optInt(3); d.units.add(x); }
        list(j.optJSONArray("tasks"), d.tasks, ticks); list(j.optJSONArray("imps"), d.imps, ticks);
        d.sum1 = j.optString("sum1");
        d.mac = j.optString("mac");
        d.ready = true;
        return d;
    }
    private static void list(JSONArray a, List<Task> to, JSONObject ticks) {
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i); Task x = new Task();
            x.id = o.optString("id"); x.what = o.optString("w"); x.due = o.optString("due"); x.s = o.optString("s"); x.from = o.optString("t"); x.exam = o.optString("exam"); x.marks = o.isNull("m") ? "" : o.optString("m"); x.set = o.optString("set"); x.no = o.optInt("no");
            x.done = ticks.has(x.id) ? ticks.optBoolean(x.id) : o.optBoolean("done");
            to.add(x);
        }
    }

    int color(String s) { Sub x = subs.get(s); return x == null ? Ui.DIM : x.color; }
    String shortName(String s) { return s.equals("st") ? "Software" : s.equals("gl") ? "Guest" : s.equals("lab") ? "Lab" : s.toUpperCase(); }
    Lec lec(String id) { for (Lec l : lecs) if (l.id.equals(id)) return l; return null; }
    List<Slot> day(LocalDate d) { List<Slot> l = days.get(d.toString()); return l == null ? List.of() : l; }
    Integer test(LocalDate d) { int i = tests.indexOf(d.toString()); return i < 0 ? null : i + 1; }

    /** "today", "in 3 days", "2 days late" */
    static String due(String iso) {
        if (iso.isEmpty()) return "";
        try {
            long n = ChronoUnit.DAYS.between(LocalDate.now(), LocalDate.parse(iso));
            return n == 0 ? "today" : n == 1 ? "tomorrow" : n > 1 ? "in " + n + " days" : n == -1 ? "1 day late" : -n + " days late";
        } catch (Exception e) { return iso; }
    }
    static int days(String iso) { try { return (int) ChronoUnit.DAYS.between(LocalDate.now(), LocalDate.parse(iso)); } catch (Exception e) { return 9999; } }
}
