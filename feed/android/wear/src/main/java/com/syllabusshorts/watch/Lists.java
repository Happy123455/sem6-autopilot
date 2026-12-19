package com.syllabusshorts.watch;

import com.syllabusshorts.watch.Screens.Item;
import com.syllabusshorts.watch.Screens.ListS;
import java.io.File;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** The lists behind the home icons. */
final class Lists {
    /** one file being fetched, with a ring that fills; opens by itself when it's here */
    static final class Wait extends Screen {
        final String name, what; final java.util.function.Consumer<File> then; float part; String bad = ""; boolean left;
        Wait(String name, String what, java.util.function.Consumer<File> then) { this.name = name; this.what = what; this.then = then; }
        boolean asked;
        @Override void enter() { if (asked) return; asked = true; ask(); }
        void ask() {
            m.net.get(name, false, new Net.Got() {
                boolean got;
                public void file(File f) { if (got || m.top() != Wait.this) return; got = true; m.back(); then.accept(f); }
                public void part(float p) { part = p; draw(); }
                public void fail(String why) { bad = why; draw(); }
            });
        }
        @Override void tap(float x, float y) { if (!bad.isEmpty()) { bad = ""; part = 0; m.feel(Main.CLICK); ask(); draw(); } }
        @Override void draw(android.graphics.Canvas c) {
            if (!bad.isEmpty()) { u.block(c, u.wrap(bad + ". Tap to try again.", 25, false, 300, 4), Ui.C, Ui.C, 25, false, Ui.BAD); return; }
            u.wait(c, part, what, 0);
        }
    }
    /** open what a file gives: at once if it's already on the watch */
    static void with(Main m, String name, String what, java.util.function.Consumer<File> then) {
        File f = m.net.have(name);
        if (f != null) { m.net.get(name, false, x -> {}); then.accept(f); return; }
        m.push(new Wait(name, what, then));
    }

    static ListS units() {
        return new ListS("Mind maps", l -> {
            for (Data.Unit x : l.m.data.units) {
                int c = l.m.data.color(x.s);
                l.items.add(new Item(x.name, x.s.toUpperCase() + (x.u.equals("0") ? "" : " Unit " + x.u), c, () -> with(l.m, "unit-" + x.s + "-" + x.u + ".json", x.name, f -> {
                    try { l.m.push(new Screens.Map(x.s.toUpperCase() + " Unit " + x.u, c, new JSONObject(Net.read(f)).getJSONObject("tree"), "")); } catch (Exception e) { f.delete(); }
                })).badge(x.v < 0 ? "" : String.valueOf(x.v)));
            }
            l.empty = "No mind maps yet";
        });
    }

    /** lectures, or only their infographics or Shorts, newest first, one subject or all */
    static final class Lectures extends ListS {
        final String kind;
        Lectures(String kind) {
            super(kind.equals("lec") ? "Lectures" : kind.equals("info") ? "Infographics" : "Shorts", null);
            this.kind = kind;
            fill = l -> {
                String sub = m.net.prefs.getString("ls", "");
                col = sub.isEmpty() ? Ui.ACC : m.data.color(sub);
                items.add(new Item(sub.isEmpty() ? "All subjects" : sub.toUpperCase(), "", col, () -> m.push(pick())).pill());
                for (Data.Lec x : m.data.lecs) {
                    if (!sub.isEmpty() && !x.s.equals(sub)) continue;
                    int c = m.data.color(x.s); String s = x.name() + ", " + LocalDate.parse(x.date).format(Data.DAY);
                    if (kind.equals("lec")) items.add(new Item(x.title, s, c, () -> m.push(lecture(m, x))));
                    else if (kind.equals("info")) { if (!x.img.isEmpty()) items.add(new Item(x.title, s, c, () -> m.push(new Media.Pics(x, 0)))); }
                    else { if (!x.sh.isEmpty()) items.add(new Item(x.title, s + ", " + x.secs + " s", c, () -> play(m, x, x.sh))); if (!x.sh2.isEmpty()) items.add(new Item(x.title, s + ", part 2", c, () -> play(m, x, x.sh2))); }
                }
                empty = "Nothing recorded yet";
                if (at == 0 && items.size() > 1 && pos < 0) at = 1;
            };
        }
        ListS pick() {
            return new ListS("Subject", p -> {
                p.items.add(new Item("All subjects", "", Ui.ACC, () -> set("")));
                for (String s : m.data.order) p.items.add(new Item(s.toUpperCase(), m.data.subs.get(s).name, m.data.color(s), () -> set(s)));
            });
        }
        void set(String s) { m.net.prefs.edit().putString("ls", s).apply(); at = 0; pos = -1; m.back(); }
    }
    static void play(Main m, Data.Lec x, String name) { with(m, name, "Short, " + x.name(), f -> m.push(new Media.Play(f, x.name()))); }

    static ListS lecture(Main m, Data.Lec x) {
        int c = m.data.color(x.s); String js = "lec-" + x.id + ".json";
        ListS s = new ListS(x.name() + ", " + LocalDate.parse(x.date).format(Data.DAY), l -> {
            l.col = c;
            if (!x.img.isEmpty()) l.items.add(new Item("Infographic", x.img2.isEmpty() ? x.title : x.title + " (2)", c, () -> m.push(new Media.Pics(x, 0))));
            if (!x.sh.isEmpty()) l.items.add(new Item(x.sh2.isEmpty() ? "Short" : "Short 1", x.secs + " seconds", c, () -> play(m, x, x.sh)));
            if (!x.sh2.isEmpty()) l.items.add(new Item("Short 2", x.secs2 + " seconds", c, () -> play(m, x, x.sh2)));
            if (x.slides > 0) l.items.add(new Item("Sir's slides", x.slides + " slides", c, () -> with(m, js, "Slides", f -> {
                try { JSONArray a = new JSONObject(Net.read(f)).getJSONArray("sl"); List<String[]> q = new ArrayList<>(); for (int i = 0; i < a.length(); i++) q.add(new String[]{a.getJSONArray(i).getString(1), "Slide " + a.getJSONArray(i).getInt(0)}); m.push(new Media.Pics(q, 0, x.title)); } catch (Exception e) { f.delete(); }
            })));
            l.items.add(new Item("Summary", "and key topics", c, () -> with(m, js, "Summary", f -> {
                try {
                    JSONObject o = new JSONObject(Net.read(f)); Screens.Text t = new Screens.Text(x.name(), c).add(x.title, 28, true, Ui.INK).body(o.optString("sum"));
                    JSONArray k = o.optJSONArray("topics"); if (k != null && k.length() > 0) { t.head("Key topics"); for (int i = 0; i < k.length(); i++) t.body(k.optString(i)); }
                    m.push(t);
                } catch (Exception e) { f.delete(); }
            })));
            l.items.add(new Item("Questions", "flashcards", c, () -> with(m, js, "Questions", f -> {
                try { JSONArray k = new JSONObject(Net.read(f)).getJSONArray("cards"); Screens.Text t = new Screens.Text("Questions", c); for (int i = 0; i < k.length(); i++) t.add(k.getJSONArray(i).getString(0), 24, true, c).body(k.getJSONArray(i).getString(1)); if (k.length() == 0) t.body("None for this lecture."); m.push(t); } catch (Exception e) { f.delete(); }
            })));
        });
        return s;
    }

    static ListS subjects() {
        return new ListS("Subjects", l -> {
            for (String id : l.m.data.order) {
                Data.Sub s = l.m.data.subs.get(id); boolean k = !s.all.isNull("credit");
                l.items.add(new Item(s.name, id.toUpperCase() + (k ? ", " + s.all.optInt("credit") + " credits" : ""), s.color, () -> l.m.push(subject(s))));
            }
        });
    }
    static ListS subject(Data.Sub s) {
        return new ListS(s.id.toUpperCase() + " " + s.code, l -> {
            l.col = s.color;
            JSONObject h = s.all.optJSONObject("hours"), k = s.all.optJSONObject("marks");
            if (!s.all.isNull("credit")) l.items.add(new Item(s.all.optInt("credit") + " credits", h == null ? "" : h.optInt("L") + " lecture + " + (h.optInt("T") + h.optInt("P")) + " tutorial hours a week", s.color, k == null ? null : () -> {
                Screens.Text t = new Screens.Text("Marks", s.color);
                for (java.util.Iterator<String> i = k.keys(); i.hasNext(); ) { String n = i.next(); if (!k.isNull(n) && k.optInt(n) > 0) t.add(String.valueOf(k.optInt(n)), 34, true, Ui.INK).add(n, 22, false, Ui.DIM); }
                l.m.push(t);
            }));
            for (int i = 0; s.units != null && i < s.units.length(); i++) {
                JSONObject u = s.units.optJSONObject(i); List<String> b = new ArrayList<>(); b.add("Unit " + u.optInt("no"));
                if (!u.isNull("h")) b.add(u.optInt("h") + " h"); if (!u.isNull("w")) b.add(u.optInt("w") + "%");
                l.items.add(new Item(u.optString("n"), String.join(", ", b), s.color, () -> {
                    Screens.Text t = new Screens.Text("Unit " + u.optInt("no"), s.color).add(u.optString("n"), 28, true, Ui.INK);
                    for (String x : u.optString("t").split("(?<=\\.)\\s+|\\n")) t.body(x);
                    l.m.push(t);
                }));
            }
            l.empty = "No syllabus PDF yet. UMS is checked twice a day.";
        });
    }
}
