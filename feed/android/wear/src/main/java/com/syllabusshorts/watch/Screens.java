package com.syllabusshorts.watch;

import android.graphics.Canvas;
import java.io.File;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;
import org.json.JSONArray;
import org.json.JSONObject;

/** The screens you walk through with the bezel: home, day, month, lists, mind map, reading. */
final class Screens {
    static int now() { LocalTime t = LocalTime.now(); return t.getHour() * 60 + t.getMinute(); }
    static float polarX(float deg, float rad) { return Ui.C + (float) Math.cos(Math.toRadians(deg)) * rad; }
    static float polarY(float deg, float rad) { return Ui.C + (float) Math.sin(Math.toRadians(deg)) * rad; }

    // ---------- home: nine icons on the ring; the bezel walks round them, the middle already shows the answer ----------
    static final class Home extends Screen {
        static final String[] KEY = {"today", "month", "tasks", "map", "lec", "info", "short", "sum", "book"};
        static final String[] NAME = {"Today", "Month", "Tasks", "Mind maps", "Lectures", "Infographics", "Shorts", "Sum 1", "Subjects"};
        int at = 0; float pos = 0;

        float deg(int i) { return -90 + i * 40; }
        @Override void turn(int d) { at = (at + d + 9) % 9; m.feel(at == 0 ? Main.EDGE : Main.ITEM); draw(); }
        @Override void tap(float x, float y) {
            float dx = x - Ui.C, dy = y - Ui.C;
            if (Math.hypot(dx, dy) > 130) {
                int i = Math.floorMod(Math.round(((float) Math.toDegrees(Math.atan2(dy, dx)) + 90) / 40), 9);
                at = i;
            }
            open();
        }
        void open() {
            m.feel(Main.CLICK);
            if (!m.data.ready) { m.data.error = ""; m.load(true); draw(); return; }
            switch (KEY[at]) {
                case "today": m.push(new Day(nextDay())); break;
                case "month": m.push(new Month(LocalDate.now())); break;
                case "tasks": m.push(new TaskList()); break;
                case "map": m.push(Lists.units()); break;
                case "lec": case "info": case "short": m.push(new Lists.Lectures(KEY[at])); break;
                case "sum": m.push(new Media.Sum()); break;
                default: m.push(Lists.subjects()); break;
            }
        }
        /** today, or the next day with classes once today's are over */
        LocalDate nextDay() {
            LocalDate d = LocalDate.now(); List<Data.Slot> l = m.data.day(d);
            if (!l.isEmpty() && l.get(l.size() - 1).to > now()) return d;
            for (int i = 1; i < 30; i++) if (!m.data.day(d.plusDays(i)).isEmpty()) return d.plusDays(i);
            return d;
        }
        @Override void draw(Canvas c) {
            int col = Ui.ACC;
            float t = at - pos; if (t > 4.5f) t -= 9; if (t < -4.5f) t += 9;
            if (Math.abs(t) > 0.01f) { pos = (pos + t * 0.35f + 9) % 9; draw(); } else pos = at;
            float hx = polarX(deg(0) + pos * 40, 178), hy = polarY(deg(0) + pos * 40, 178);
            u.disc(c, hx, hy, 37, Ui.ACC);
            for (int i = 0; i < 9; i++) {
                float x = polarX(deg(i), 178), y = polarY(deg(i), 178);
                boolean on = i == at;
                if (!on) u.ring(c, x, y, 29, 2, Ui.LINE);
                u.icon(c, KEY[i], x, y, on ? 32 : 27, on ? 0xFF000000 : Ui.DIM);
            }
            u.text(c, LocalTime.now().toString().substring(0, 5), Ui.C, 108, 25, true, Ui.INK);
            Data d = m.data;
            if (!d.ready) {
                u.text(c, NAME[at], Ui.C, 190, 28, true, Ui.INK);
                u.block(c, u.wrap(d.error.isEmpty() ? "Getting your data…" : d.error + ". Tap to try again.", 22, false, 230, 3), Ui.C, 245, 22, false, d.error.isEmpty() ? Ui.DIM : Ui.BAD);
                return;
            }
            String big = "", a = "", b = "";
            LocalDate td = LocalDate.now();
            int open = 0, late = 0;
            switch (KEY[at]) {
                case "today": {
                    LocalDate nd = nextDay(); List<Data.Slot> l = d.day(nd); Data.Slot cur = null, nx = null; int n = now();
                    for (Data.Slot s : l) { if (nd.equals(td)) { if (s.from <= n && n < s.to) cur = s; else if (s.from > n && nx == null) nx = s; } else if (nx == null) nx = s; }
                    Data.Slot s = cur != null ? cur : nx;
                    if (s == null) { big = "No classes"; a = d.hol.getOrDefault(td.toString(), ""); }
                    else {
                        big = d.shortName(s.s); col = d.color(s.s);
                        a = cur != null ? (cur.to - n) + " min left" : nd.equals(td) ? "in " + (s.from - n < 60 ? (s.from - n) + " min" : Data.clock(s.from - n)) : nd.format(Data.DAY) + ", " + Data.clock(s.from);
                        b = cur != null ? (nx != null ? "then " + d.shortName(nx.s) + " " + Data.clock(nx.from) : "last class") : (s.lab() ? "Lab work" : s.type) + " " + (nd.equals(td) ? Data.clock(s.from) : "");
                    }
                    break; }
                case "month": { big = String.valueOf(td.getDayOfMonth()); a = td.format(Data.WD); for (String s : d.tests) if (Data.days(s) >= 0) { b = "Test " + (d.tests.indexOf(s) + 1) + " " + Data.due(s); break; } break; }
                case "tasks": for (Data.Task x : d.tasks) if (!x.done) { open++; if (Data.days(x.due) < 0) late++; } big = open + " open"; a = late > 0 ? late + " late" : "nothing late"; col = late > 0 ? Ui.BAD : Ui.GOOD; b = d.imps.size() + " important topics"; break;
                case "map": big = d.units.size() + " units"; a = "bubbles coloured by"; b = "how well you know them"; break;
                case "lec": big = String.valueOf(d.lecs.size()); a = "newest"; b = d.lecs.isEmpty() ? "" : d.lecs.get(0).name(); break;
                case "info": { int n = 0; for (Data.Lec l : d.lecs) { if (!l.img.isEmpty()) n++; if (!l.img2.isEmpty()) n++; } big = String.valueOf(n); a = "turn to zoom"; break; }
                case "short": { int n = 0; for (Data.Lec l : d.lecs) { if (!l.sh.isEmpty()) n++; if (!l.sh2.isEmpty()) n++; } big = String.valueOf(n); a = "turn for volume"; break; }
                case "sum": big = "Wind load"; a = "12 moving steps"; col = 0xFF79A8F5; break;
                default: big = "5 subjects"; a = "credits, units, topics"; break;
            }
            u.text(c, at == 0 && !nextDay().equals(td) ? "Next class" : NAME[at], Ui.C, 152, 23, false, Ui.DIM);
            u.fit(c, big, Ui.C, 214, 52, true, col, 238);
            u.fit(c, a, Ui.C, 254, 25, false, Ui.INK, 244);
            u.fit(c, b, Ui.C, 286, 22, false, Ui.DIM, 230);
            int w = m.net.ticks().length();
            if (w > 0) u.text(c, w + " to send", Ui.C, 320, 19, false, Ui.WARN);
        }
    }

    // ---------- one day: 07:45 to 13:50 round the ring ----------
    static final class Day extends Screen {
        LocalDate d; int at;
        Day(LocalDate d) { this.d = d; }
        Day(LocalDate d, int at) { this.d = d; this.at = at; }
        static final float A0 = 125, SW = 290, T0 = 465, T1 = 830;
        float deg(float min) { return A0 + SW * (Math.max(T0, Math.min(T1, min)) - T0) / (T1 - T0); }
        boolean set;
        @Override void enter() {
            if (set || !d.equals(LocalDate.now())) return;
            set = true;
            List<Data.Slot> l = m.data.day(d);
            for (int i = 0; i < l.size(); i++) if (l.get(i).to > now()) { at = i; break; }
        }
        @Override void turn(int dir) {
            List<Data.Slot> l = m.data.day(d);
            int n = at + dir;
            if (n >= 0 && n < l.size()) { at = n; m.feel(Main.ITEM); }
            else {                                                   // past the last class: the next day, with a firmer click
                LocalDate q = d.plusDays(dir);
                if (q.isBefore(LocalDate.of(2026, 12, 7)) || q.isAfter(LocalDate.of(2027, 4, 30))) { m.feel(Main.LIMIT); return; }
                d = q; at = dir > 0 ? 0 : Math.max(0, m.data.day(d).size() - 1); m.feel(Main.EDGE);
            }
            draw();
        }
        @Override void tap(float x, float y) {
            List<Data.Slot> l = m.data.day(d);
            if (l.isEmpty()) return;
            if (Math.hypot(x - Ui.C, y - Ui.C) > 155) {
                float a = (float) Math.toDegrees(Math.atan2(y - Ui.C, x - Ui.C)); if (a < A0 - 25) a += 360;
                for (int i = 0; i < l.size(); i++) if (a >= deg(l.get(i).from) - 2 && a <= deg(l.get(i).to) + 2) { if (at != i) { at = i; m.feel(Main.ITEM); draw(); } return; }
                return;
            }
            Data.Lec r = m.data.lec(l.get(Math.min(at, l.size() - 1)).lec);
            if (r != null) { m.feel(Main.CLICK); m.push(Lists.lecture(m, r)); }
        }
        @Override void draw(Canvas c) {
            List<Data.Slot> l = m.data.day(d);
            boolean today = d.equals(LocalDate.now());
            at = Math.max(0, Math.min(at, l.size() - 1));
            u.arc(c, 196, A0, SW, 4, Ui.LINE, true);
            for (int i = 0; i < l.size(); i++) {
                Data.Slot s = l.get(i); boolean on = i == at; float a = deg(s.from) + 1.5f, w = deg(s.to) - 1.5f - a;
                int col = m.data.color(s.s);
                if (s.lab()) u.arc(c, 196, a, w, on ? 34 : 24, Ui.mix(0xFF000000, col, on ? 0.45f : 0.22f), false);
                else u.arc(c, 196, a, w, on ? 38 : 24, on ? col : Ui.mix(0xFF000000, col, 0.42f), false);
            }
            if (today && now() >= T0 && now() <= T1) { float a = deg(now()); u.p.setStrokeWidth(6); u.p.setColor(Ui.INK); c.drawLine(polarX(a, 170), polarY(a, 170), polarX(a, 217), polarY(a, 217), u.p); }
            u.text(c, (today ? "Today · " : "") + d.format(Data.DAY), Ui.C, 118, 23, true, today ? Ui.ACC : Ui.DIM);
            Integer test = m.data.test(d);
            if (l.isEmpty()) {
                String h = m.data.hol.get(d.toString());
                u.text(c, h != null ? "Holiday" : "No classes", Ui.C, 222, 42, true, Ui.INK);
                if (h != null) u.fit(c, h, Ui.C, 260, 24, false, Ui.DIM, 300);
                if (test != null) u.text(c, "Unit " + test + " tests due", Ui.C, 300, 24, true, Ui.WARN);
                return;
            }
            Data.Slot s = l.get(at); Data.Lec r = m.data.lec(s.lec); int col = m.data.color(s.s);
            u.fit(c, m.data.shortName(s.s), Ui.C, 176, 56, true, col, 280);
            u.text(c, Data.clock(s.from) + " – " + Data.clock(s.to), Ui.C, 213, 27, true, Ui.INK);
            u.text(c, s.lab() ? "Lab work" : s.type, Ui.C, 244, 23, false, Ui.DIM);
            String x = s.lab() ? "Nothing to study" : r != null ? r.title : !s.note.isEmpty() ? s.note : m.data.subs.containsKey(s.s) ? m.data.subs.get(s.s).name : "";
            u.block(c, u.wrap(x, 22, false, 270, 2), Ui.C, 287, 22, false, r != null ? Ui.INK : Ui.DIM);
            if (r != null) u.text(c, "tap to open", Ui.C, 340, 19, true, col);
            if (test != null) u.text(c, "Unit " + test + " tests due", Ui.C, 376, 21, true, Ui.WARN);
            else u.text(c, (at + 1) + " of " + l.size(), Ui.C, 384, 20, false, Ui.DIM);
        }
    }

    // ---------- the month ----------
    static final class Month extends Screen {
        LocalDate d; long flash;
        Month(LocalDate d) { this.d = d; }
        static final float X = 73, Y = 108, CW = 48.6f, CH = 41;
        @Override void enter() { flash = System.currentTimeMillis(); }
        @Override void turn(int dir) {
            LocalDate q = d.plusDays(dir);
            if (q.isBefore(LocalDate.of(2026, 12, 1)) || q.isAfter(LocalDate.of(2027, 4, 30))) { m.feel(Main.LIMIT); return; }
            m.feel(q.getMonthValue() != d.getMonthValue() ? Main.LIMIT : q.getDayOfWeek().getValue() == (dir > 0 ? 1 : 7) ? Main.ITEM : Main.TICK);
            d = q; draw();
        }
        int first() { return d.withDayOfMonth(1).getDayOfWeek().getValue() - 1; }
        @Override void tap(float x, float y) {
            if (y > 355) { open(); return; }
            int col = Math.round((x - X) / CW), row = Math.round((y - Y - 34) / CH), n = row * 7 + col - first() + 1;
            if (col < 0 || col > 6 || n < 1 || n > d.lengthOfMonth()) return;
            LocalDate q = d.withDayOfMonth(n);
            if (q.equals(d)) open(); else { d = q; m.feel(Main.ITEM); draw(); }
        }
        void open() { m.feel(Main.CLICK); m.push(new Day(d)); }
        /** a swipe up or down turns the month */
        float sum;
        @Override boolean drag(float dx, float dy, boolean first) { if (first) { sum = 0; if (Math.abs(dx) > Math.abs(dy)) return false; } sum += dy; return true; }
        @Override void dragEnd(float vy) {
            if (Math.abs(sum) < 40) return;
            LocalDate q = d.plusMonths(sum < 0 ? 1 : -1).withDayOfMonth(1);
            if (q.isBefore(LocalDate.of(2026, 12, 1)) || q.isAfter(LocalDate.of(2027, 4, 30))) m.feel(Main.LIMIT); else { d = q; m.feel(Main.EDGE); draw(); }
        }
        @Override void draw(Canvas c) {
            LocalDate td = LocalDate.now();
            u.text(c, d.format(Data.MONTH), Ui.C, 58, 29, true, Ui.INK);
            String wd = "MTWTFSS";
            for (int i = 0; i < 7; i++) u.text(c, wd.substring(i, i + 1), X + i * CW, 92, 18, true, Ui.DIM);
            int f = first(), len = d.lengthOfMonth();
            for (int n = 1; n <= len; n++) {
                int i = f + n - 1; float x = X + i % 7 * CW, y = Y + 26 + i / 7 * CH;
                LocalDate q = d.withDayOfMonth(n); List<Data.Slot> l = m.data.day(q);
                boolean on = n == d.getDayOfMonth(), now = q.equals(td), hol = m.data.hol.containsKey(q.toString()), test = m.data.test(q) != null;
                // today flashes for a few seconds, as it does on the planner
                if (now) { float t = (System.currentTimeMillis() - flash) / 1000f; boolean blink = t < 6; float a = blink ? 0.55f + 0.45f * (float) Math.cos(t * Math.PI * 2) : 1; u.pill(c, x, y - 1, 44, 38, 12, Ui.alpha(Ui.ACC, a)); if (blink) m.face.postInvalidateDelayed(60); }
                if (on) { u.p.setStyle(android.graphics.Paint.Style.STROKE); u.p.setStrokeWidth(3); u.p.setColor(Ui.INK); c.drawRoundRect(x - 23, y - 21, x + 23, y + 19, 13, 13, u.p); u.p.setStyle(android.graphics.Paint.Style.FILL); }
                u.text(c, String.valueOf(n), x, y + 3, 22, on || now || test, now ? 0xFF000000 : test ? Ui.WARN : hol ? Ui.BAD : l.isEmpty() ? 0xFF66727C : Ui.INK);
                // one dot per subject that day
                List<String> seen = new ArrayList<>();
                for (Data.Slot s : l) if (!s.lab() && !seen.contains(s.s)) seen.add(s.s);
                for (int j = 0; j < seen.size(); j++) u.disc(c, x + (j - (seen.size() - 1) / 2f) * 8, y + 12, 3, now ? 0xFF000000 : m.data.color(seen.get(j)));
            }
            String h = m.data.hol.get(d.toString()); Integer t = m.data.test(d); int n = m.data.day(d).size();
            int due = 0; for (Data.Task x : m.data.tasks) if (!x.done && x.due.equals(d.toString())) due++;
            String s = h != null ? h : t != null ? "Unit " + t + " tests due" : n == 0 ? "No classes" : n + " classes" + (due > 0 ? ", " + due + " due" : "");
            float y = f + len > 35 ? 396 : 372;
            u.fit(c, d.format(Data.DAY), Ui.C, y - 2, f + len > 35 ? 19 : 22, true, Ui.DIM, 220);
            u.fit(c, s, Ui.C, y + 24, 21, true, h != null ? Ui.BAD : t != null ? Ui.WARN : Ui.INK, 190);
        }
    }

    // ---------- a list: the bezel moves one row at a time, the middle row is the one a tap opens ----------
    static class Item {
        String t, s = "", badge = ""; int c; Runnable go; float h; List<String> tl, sl; boolean pill;
        Item(String t, String s, int c, Runnable go) { this.t = t; this.s = s; this.c = c; this.go = go; }
        Item badge(String b) { badge = b; return this; }
        Item pill() { pill = true; return this; }
    }
    static class ListS extends Screen {
        String title; int col = Ui.ACC; String empty = "Nothing here";
        final List<Item> items = new ArrayList<>();
        int at; float pos = -1, kick; boolean held; float[] mid;
        Consumer<ListS> fill;
        ListS(String title, Consumer<ListS> fill) { this.title = title; this.fill = fill; }
        boolean built;
        @Override void enter() { if (!built || fill != null) { items.clear(); if (fill != null) fill.accept(this); built = true; mid = null; at = Math.max(0, Math.min(at, items.size() - 1)); } }
        @Override void refreshed() { if (built) enter(); }
        void measure() {
            mid = new float[items.size()]; float y = 0;
            for (int i = 0; i < mid.length; i++) {
                Item x = items.get(i);
                x.tl = u.wrap(x.t, 27, true, x.badge.isEmpty() ? 310 : 262, 3); x.sl = x.s.isEmpty() ? List.of() : u.wrap(x.s, 21, false, 310, 2);
                x.h = x.pill ? 58 : 34 + x.tl.size() * 32 + x.sl.size() * 25;
                mid[i] = y + x.h / 2; y += x.h + 9;
            }
            if (pos < 0 && mid.length > 0) pos = mid[at];
        }
        @Override void turn(int d) {
            int n = at + d;
            if (n < 0 || n >= items.size()) { m.feel(Main.LIMIT); kick = d * 16; draw(); return; }
            at = n; m.feel(Main.ITEM); draw();
        }
        @Override boolean drag(float dx, float dy, boolean first) {
            if (first && Math.abs(dx) > Math.abs(dy)) return false;
            if (mid == null || mid.length == 0) return false;
            held = true; pos = Math.max(mid[0] - 60, Math.min(mid[mid.length - 1] + 60, pos - dy));
            int n = near(pos); if (n != at) { at = n; m.feel(Main.TICK); }
            draw(); return true;
        }
        int near(float y) { int b = 0; for (int i = 1; i < mid.length; i++) if (Math.abs(mid[i] - y) < Math.abs(mid[b] - y)) b = i; return b; }
        @Override void dragEnd(float vy) { held = false; if (mid == null || mid.length == 0) return; int n = near(pos - vy * 0.16f); if (n != at) m.feel(Main.ITEM); at = n; draw(); }
        @Override void tap(float x, float y) {
            if (mid == null || mid.length == 0) return;
            float w = pos + (y - Ui.C);
            for (int i = 0; i < mid.length; i++) if (Math.abs(w - mid[i]) <= items.get(i).h / 2 + 4) { at = i; if (items.get(i).go != null) { m.feel(Main.CLICK); items.get(i).go.run(); } draw(); return; }
        }
        @Override void draw(Canvas c) {
            if (mid == null) measure();
            if (items.isEmpty()) { u.block(c, u.wrap(empty, 26, false, 300, 4), Ui.C, Ui.C, 26, false, Ui.DIM); u.top(c, title, col); return; }
            if (!held) { float t = mid[at] + kick - pos; kick *= 0.6f; if (Math.abs(t) > 0.5f || Math.abs(kick) > 0.5f) { pos += t * 0.34f; draw(); } else pos = mid[at]; }
            for (int i = 0; i < items.size(); i++) {
                Item x = items.get(i); float y = Ui.C + mid[i] - pos;
                if (y + x.h / 2 < 8 || y - x.h / 2 > 430) continue;
                float far = Math.min(1, Math.abs(y - Ui.C) / 235), z = 1 - 0.26f * far * far, al = 1 - 0.75f * far * far;
                boolean on = i == at;
                if (!on && y - x.h / 2 < 56) al *= Math.max(0, Math.min(1, (y + x.h / 2 - 40) / (x.h + 16)));      // fades out under the title
                c.save(); c.translate(Ui.C, y); c.scale(z, z);
                float w = x.pill ? 250 : 362;
                u.pill(c, 0, 0, w, x.h, x.pill ? 29 : 30, Ui.alpha(on ? Ui.mix(Ui.CARD, x.c, 0.24f) : Ui.CARD, al));
                if (x.pill) { u.fit(c, x.t, 0, 8, 23, true, Ui.alpha(x.c, al), 226); c.restore(); continue; }
                float ty = -x.h / 2 + 17 + 24, bx = x.badge.isEmpty() ? 0 : -24;
                for (String s : x.tl) { u.text(c, s, bx, ty, 27, true, Ui.alpha(Ui.INK, al)); ty += 32; }
                for (String s : x.sl) { u.text(c, s, 0, ty - 3, 21, false, Ui.alpha(on ? Ui.mix(Ui.DIM, x.c, 0.6f) : Ui.DIM, al)); ty += 25; }
                if (!x.badge.isEmpty()) u.text(c, x.badge, 146, x.s.isEmpty() ? 9 : -x.h / 2 + 41, 24, true, Ui.alpha(x.c, al));
                c.restore();
            }
            // the title sits on the black top edge
            u.arc(c, 206, 200, 140, 30, 0xFF000000, false);
            u.top(c, title, col);
            u.where(c, at, items.size(), col);
        }
    }

    // ---------- reading ----------
    static final class Text extends Screen {
        final String title; final int col; final List<Object[]> parts = new ArrayList<>(); // {text, size, bold, colour}
        String button; int bcol = Ui.GOOD; Runnable act;
        float y, to, h; final List<Object[]> lines = new ArrayList<>();
        Text(String title, int col) { this.title = title; this.col = col; }
        Text add(String s, float size, boolean b, int color) { if (s != null && !s.trim().isEmpty()) parts.add(new Object[]{s.trim(), size, b, color}); return this; }
        Text head(String s) { return add(s, 22, true, col); }
        Text body(String s) { return add(s, 25, false, Ui.INK); }
        Text button(String s, int c, Runnable r) { button = s; bcol = c; act = r; return this; }
        void measure() {
            lines.clear(); h = 0;
            for (Object[] q : parts) { float size = (Float) q[1]; for (String s : u.wrap(Screens.deg(q[0].toString()), size, (Boolean) q[2], 312, 400)) { h += size * 1.27f; lines.add(new Object[]{s, h, size, q[2], q[3]}); } h += 15; }
            if (button != null) h += 78;
        }
        float max() { return Math.max(0, h - 236); }
        @Override void turn(int d) { float n = Math.max(0, Math.min(max(), to + d * 62)); m.feel(n == to ? Main.LIMIT : Main.TICK); to = n; draw(); }
        @Override boolean drag(float dx, float dy, boolean first) { if (first && Math.abs(dx) > Math.abs(dy)) return false; y = to = Math.max(0, Math.min(max(), y - dy)); draw(); return true; }
        @Override void dragEnd(float vy) { to = Math.max(0, Math.min(max(), y - vy * 0.22f)); draw(); }
        @Override void tap(float x, float ty) { if (button != null && act != null && Math.abs(ty - (108 + h - 34 - y)) < 42) { act.run(); } }
        @Override void draw(Canvas c) {
            if (lines.isEmpty()) measure();
            if (Math.abs(to - y) > 0.6f) { y += (to - y) * 0.34f; draw(); } else y = to;
            for (Object[] l : lines) { float ly = 108 + (Float) l[1] - y; if (ly < 30 || ly > 440) continue; float a = ly < 92 ? Math.max(0, (ly - 48) / 44) : ly > 372 ? Math.max(0.12f, (420 - ly) / 48) : 1; u.text(c, (String) l[0], Ui.C, ly, (Float) l[2], (Boolean) l[3], Ui.alpha((Integer) l[4], a)); }
            if (button != null) { float by = 108 + h - 34 - y; if (by < 450) { u.pill(c, Ui.C, by, 236, 62, 31, bcol); u.fit(c, button, Ui.C, by + 9, 26, true, 0xFF000000, 210); } }
            u.arc(c, 206, 200, 140, 30, 0xFF000000, false);
            u.top(c, title, col);
            if (max() > 0) u.where(c, y / max() * 6, 7, col);
        }
    }
    /** tidy what comes from web text */
    static String deg(String s) { return s.replace("\u00a0", " ").replace("\t", "  "); }

    // ---------- a unit's mind map: you stand in the middle, its parts on the ring ----------
    static final class Map extends Screen {
        final String name; final int col; final JSONObject node; final String crumb; int at; float pos;
        Map(String name, int col, JSONObject node, String crumb) { this.name = name; this.col = col; this.node = node; this.crumb = crumb; }
        JSONArray kids() { JSONArray a = node.optJSONArray("c"); return a == null ? new JSONArray() : a; }
        static int v(JSONObject o) { return o.isNull("v") || !o.has("v") ? -1 : o.optInt("v"); }
        @Override void turn(int d) { int n = kids().length(); if (n == 0) return; at = Math.floorMod(at + d, n); m.feel(at == 0 && d > 0 || at == n - 1 && d < 0 ? Main.EDGE : Main.ITEM); draw(); }
        float step() { return 360f / Math.max(1, kids().length()); }
        @Override void tap(float x, float y) {
            int n = kids().length(); if (n == 0) return;
            if (Math.hypot(x - Ui.C, y - Ui.C) > 138) {
                int i = Math.floorMod(Math.round(((float) Math.toDegrees(Math.atan2(y - Ui.C, x - Ui.C)) + 90) / step()), n);
                if (i != at) { at = i; m.feel(Main.ITEM); draw(); return; }
            }
            JSONObject k = kids().optJSONObject(at); JSONArray s = k.optJSONArray("s");
            if (k.optJSONArray("c") != null) { m.feel(Main.CLICK); m.push(new Map(name, col, k, node.optString("t"))); }
            else if (s != null && s.length() > 0) { m.feel(Main.CLICK); List<String[]> l = new ArrayList<>(); for (int i = 0; i < s.length(); i++) l.add(new String[]{s.optJSONArray(i).optString(1), "Slide " + s.optJSONArray(i).optInt(0)}); m.push(new Media.Pics(l, 0, k.optString("t"))); }
            else m.feel(Main.LIMIT);
        }
        @Override void draw(Canvas c) {
            JSONArray a = kids(); int n = a.length();
            if (n == 0) { u.text(c, "Nothing here yet", Ui.C, Ui.C, 26, false, Ui.DIM); return; }
            float t = at - pos; if (t > n / 2f) t -= n; if (t < -n / 2f) t += n;
            if (Math.abs(t) > 0.01f) { pos += t * 0.34f; draw(); } else pos = at;
            float rad = Math.min(30, 178f * (float) Math.PI / n - 5), R = 178;
            for (int i = 0; i < n; i++) {
                JSONObject k = a.optJSONObject(i); float g = -90 + i * step(), x = polarX(g, R), y = polarY(g, R); int v = v(k), sc = Ui.score(v); boolean on = i == at;
                if (on) { u.p.setStrokeWidth(4); u.p.setColor(sc); c.drawLine(polarX(g, 128), polarY(g, 128), polarX(g, R - rad), polarY(g, R - rad), u.p); }
                u.disc(c, x, y, on ? rad + 6 : rad, on ? sc : Ui.mix(0xFF000000, sc, 0.28f));
                if (!on) u.ring(c, x, y, rad, 2.5f, sc);
                u.text(c, v < 0 ? "–" : String.valueOf(v), x, y + 7, Math.min(21, rad * 0.8f), true, on ? 0xFF000000 : Ui.INK);
                if (k.optJSONArray("c") != null) u.disc(c, polarX(g, R - rad - 8), polarY(g, R - rad - 8), 3, sc);
            }
            JSONObject k = a.optJSONObject(at); int v = v(k), sc = Ui.score(v);
            String d = k.optString("d"); boolean today = d.equals(LocalDate.now().toString());
            float puls = today ? 0.5f + 0.5f * (float) Math.cos((System.currentTimeMillis() % 1100) / 1100f * Math.PI * 2) : 0;
            u.ring(c, Ui.C, Ui.C, 127, today ? 3 + 5 * puls : 3, today ? Ui.mix(sc, 0xFFFFFFFF, puls) : sc);
            if (today && System.currentTimeMillis() - born < 12_000) m.face.postInvalidateDelayed(50);
            u.font(19, false, Ui.DIM); String cr = crumb.isEmpty() ? name : node.optString("t"); u.text(c, u.cut(cr, 178), Ui.C, 140, 19, false, Ui.DIM);
            List<String> l = u.wrap((k.optInt("k") == 1 ? "Σ " : "") + k.optString("t"), 25, true, 222, 4);
            u.block(c, l, Ui.C, 206, 25, true, Ui.INK);
            u.text(c, today ? "Taught today" : d.isEmpty() ? "" : "Taught " + LocalDate.parse(d).format(Data.DAY), Ui.C, 288, 19, today, today ? Ui.INK : Ui.DIM);
            JSONArray s = k.optJSONArray("s");
            u.text(c, k.optJSONArray("c") != null ? "tap: " + k.optJSONArray("c").length() + " parts" : s != null && s.length() > 0 ? "tap: " + (s.length() == 1 ? "its slide" : s.length() + " slides") : "", Ui.C, 315, 19, true, sc);
        }
    }

    // ---------- tasks, important topics and tests, with filters ----------
    static final class TaskList extends ListS {
        static final String[] KIND = {"Tasks", "Important", "Tests"}, WHEN = {"Any date", "Late", "Next 7 days", "No date"}, SHOW = {"Open", "Done", "All"};
        int kind, when, show; String sub = "";
        TaskList() { super("", null); fill = l -> build(); }
        void save() { m.net.prefs.edit().putInt("tk", kind).putInt("tw", when).putInt("ts", show).putString("tb", sub).apply(); }
        void build() {
            kind = m.net.prefs.getInt("tk", 0); when = m.net.prefs.getInt("tw", 0); show = m.net.prefs.getInt("ts", 0); sub = m.net.prefs.getString("tb", "");
            Data d = m.data; title = KIND[kind]; col = sub.isEmpty() ? Ui.ACC : d.color(sub); empty = "Nothing matches";
            String f = kind == 2 ? KIND[2] : (sub.isEmpty() ? "All" : sub.toUpperCase()) + " · " + SHOW[show] + (when > 0 ? " · " + WHEN[when] : "");
            items.add(new Item(f, "", col, () -> m.push(new Filter(this))).pill());
            if (kind == 2) { for (int i = 0; i < d.tests.size(); i++) { String s = d.tests.get(i); int n = Data.days(s); items.add(new Item("Unit " + (i + 1) + " MCQ tests", LocalDate.parse(s).format(Data.DAY) + ", " + Data.due(s), n < 0 ? Ui.DIM : n < 8 ? Ui.BAD : n < 21 ? Ui.WARN : Ui.GOOD, () -> m.push(new Month(LocalDate.parse(s))))); } at = Math.min(Math.max(at, 1), items.size() - 1); return; }
            List<Data.Task> l = new ArrayList<>();
            for (Data.Task t : kind == 0 ? d.tasks : d.imps) {
                int n = Data.days(t.due);
                if (!sub.isEmpty() && !t.s.equals(sub) || show == 0 && t.done || show == 1 && !t.done) continue;
                if (when == 1 && !(n < 0) || when == 2 && !(n >= 0 && n <= 7) || when == 3 && !t.due.isEmpty()) continue;
                l.add(t);
            }
            // what's coming first, then what's late (newest first), then the ones without a date
            l.sort((a, b) -> { int x = Data.days(a.due), y = Data.days(b.due), p = x == 9999 ? 2 : x < 0 ? 1 : 0, q = y == 9999 ? 2 : y < 0 ? 1 : 0; return p != q ? p - q : p == 0 ? x - y : p == 1 ? y - x : b.set.compareTo(a.set); });
            for (Data.Task t : l) {
                int n = Data.days(t.due);
                String s = (t.s.isEmpty() ? "" : t.s.toUpperCase()) + (t.due.isEmpty() ? (t.exam.isEmpty() ? "" : ", for the " + t.exam) : ", " + Data.due(t.due));
                items.add(new Item(t.what, s.startsWith(", ") ? s.substring(2) : s, t.done ? Ui.GOOD : n < 0 ? Ui.BAD : n < 4 ? Ui.WARN : d.color(t.s), () -> open(t)).badge(t.done ? "✓" : ""));
            }
            if (at == 0 && items.size() > 1 && pos < 0) at = 1;
        }
        void open(Data.Task t) {
            int c = m.data.color(t.s);
            Text x = new Text(t.s.isEmpty() ? "Yours" : t.s.toUpperCase() + (t.no > 0 ? " L" + t.no : ""), c);
            x.add(t.what, 28, true, Ui.INK);
            if (!t.due.isEmpty()) x.add(LocalDate.parse(t.due).format(Data.DAY) + ", " + Data.due(t.due), 24, true, Data.days(t.due) < 0 ? Ui.BAD : Ui.WARN);
            if (!t.exam.isEmpty() || !t.marks.isEmpty()) x.add((t.exam.isEmpty() ? "" : "For the " + t.exam + " ") + (t.marks.isEmpty() ? "" : t.marks + " marks"), 23, false, Ui.INK);
            x.add("From: " + t.from, 22, false, Ui.DIM);
            x.button(t.done ? "Not done yet" : "Done ✓", t.done ? Ui.DIM : Ui.GOOD, () -> { t.done = !t.done; m.feel(Main.DONE); m.net.tick(t.id, t.done); m.back(); });
            m.push(x);
        }
    }
    static final class Filter extends ListS {
        Filter(TaskList t) {
            super("Filter", null);
            fill = l -> {
                col = Ui.ACC;
                items.add(new Item(TaskList.KIND[t.kind], "what to list", Ui.ACC, () -> { t.kind = (t.kind + 1) % 3; again(t); }));
                items.add(new Item(t.sub.isEmpty() ? "All subjects" : t.sub.toUpperCase(), "subject", t.sub.isEmpty() ? Ui.ACC : m.data.color(t.sub), () -> { int i = m.data.order.indexOf(t.sub) + 1; t.sub = i >= m.data.order.size() ? "" : m.data.order.get(i); again(t); }));
                items.add(new Item(TaskList.WHEN[t.when], "when it's due", Ui.ACC, () -> { t.when = (t.when + 1) % 4; again(t); }));
                items.add(new Item(TaskList.SHOW[t.show], "open or done", Ui.ACC, () -> { t.show = (t.show + 1) % 3; again(t); }));
                items.add(new Item("Show the list", "", Ui.GOOD, () -> { t.at = 0; t.pos = -1; m.back(); }).pill());
            };
        }
        void again(TaskList t) { t.save(); t.at = 0; t.pos = -1; enter(); draw(); }
    }
}
