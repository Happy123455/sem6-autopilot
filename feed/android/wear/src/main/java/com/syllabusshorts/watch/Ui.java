package com.syllabusshorts.watch;

import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;
import java.util.ArrayList;
import java.util.List;

/** Text, arcs and little icons on black. Black pixels are switched off on this screen, so nothing is filled that needn't be. */
final class Ui {
    static final int INK = 0xFFF1F4F6, DIM = 0xFF9AA7B1, LINE = 0xFF2A323A, CARD = 0xFF171D22, GOOD = 0xFF57D98A, WARN = 0xFFFFC24B, BAD = 0xFFFF7A6E, ACC = 0xFF8AB8FF;
    static final float W = 438, C = 219;
    final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
    final Typeface reg = Typeface.create("sans-serif", Typeface.NORMAL), bold = Typeface.create("sans-serif", Typeface.BOLD);
    private final RectF r = new RectF();
    private final Path path = new Path();

    static int alpha(int color, float a) { return (color & 0xFFFFFF) | (Math.round(Math.max(0, Math.min(1, a)) * (color >>> 24)) << 24); }
    static int mix(int a, int b, float t) {
        return Color.rgb((int) (Color.red(a) + (Color.red(b) - Color.red(a)) * t), (int) (Color.green(a) + (Color.green(b) - Color.green(a)) * t), (int) (Color.blue(a) + (Color.blue(b) - Color.blue(a)) * t));
    }
    static int score(int v) { return v < 0 ? 0xFF55616B : v < 35 ? BAD : v < 65 ? WARN : GOOD; }

    /** width of the round screen at this height */
    static float chord(float y) { float d = Math.abs(y - C); return d >= C ? 0 : 2 * (float) Math.sqrt(C * C - d * d); }

    Paint font(float size, boolean b, int color) {
        p.setStyle(Paint.Style.FILL); p.setTextSize(size); p.setTypeface(b ? bold : reg); p.setColor(color); p.setTextAlign(Paint.Align.CENTER);
        return p;
    }
    void text(Canvas c, String s, float x, float y, float size, boolean b, int color) { font(size, b, color); c.drawText(s, x, y, p); }
    /** one line, made smaller (to 70%) and then cut with … to fit */
    void fit(Canvas c, String s, float x, float y, float size, boolean b, int color, float max) {
        font(size, b, color);
        float w = p.measureText(s);
        if (w > max) { p.setTextSize(Math.max(size * 0.7f, size * max / w)); s = cut(s, max); }
        c.drawText(s, x, y, p);
    }
    String cut(String s, float max) {
        if (p.measureText(s) <= max) return s;
        int n = p.breakText(s, true, max - p.measureText("…"), null);
        return s.substring(0, Math.max(0, n)).trim() + "…";
    }
    List<String> wrap(String s, float size, boolean b, float max, int lines) {
        font(size, b, INK);
        List<String> out = new ArrayList<>();
        for (String para : s.split("\n")) {
            StringBuilder line = new StringBuilder();
            for (String w : para.trim().split("\\s+")) {
                String t = line.length() == 0 ? w : line + " " + w;
                if (p.measureText(t) <= max || line.length() == 0) { line.setLength(0); line.append(t); }
                else { out.add(line.toString()); line.setLength(0); line.append(w); }
            }
            out.add(line.toString());
        }
        if (out.size() > lines) {
            String last = out.get(lines - 1) + " " + out.get(lines);
            out = new ArrayList<>(out.subList(0, lines));
            out.set(lines - 1, cut(last, max));
        }
        for (int i = 0; i < out.size(); i++) out.set(i, cut(out.get(i), max));
        return out;
    }
    /** centred lines around cy */
    void block(Canvas c, List<String> l, float x, float cy, float size, boolean b, int color) {
        float lh = size * 1.2f, y = cy - lh * (l.size() - 1) / 2 + size * 0.36f;
        font(size, b, color);
        for (String s : l) { c.drawText(s, x, y, p); y += lh; }
    }
    /** small words along the top edge */
    void top(Canvas c, String s, int color) {
        font(21, true, color);
        path.reset(); r.set(C - 197, C - 197, C + 197, C + 197); path.addArc(r, 205, 130);
        c.drawTextOnPath(cut(s, 430), path, 0, 7, p);
    }
    void arc(Canvas c, float rad, float from, float sweep, float w, int color, boolean round) {
        p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(w); p.setStrokeCap(round ? Paint.Cap.ROUND : Paint.Cap.BUTT); p.setColor(color);
        r.set(C - rad, C - rad, C + rad, C + rad); c.drawArc(r, from, sweep, false, p);
        p.setStyle(Paint.Style.FILL);
    }
    void disc(Canvas c, float x, float y, float rad, int color) { p.setStyle(Paint.Style.FILL); p.setColor(color); c.drawCircle(x, y, rad, p); }
    void ring(Canvas c, float x, float y, float rad, float w, int color) { p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(w); p.setColor(color); c.drawCircle(x, y, rad, p); p.setStyle(Paint.Style.FILL); }
    void pill(Canvas c, float x, float y, float w, float h, float rad, int color) { p.setStyle(Paint.Style.FILL); p.setColor(color); r.set(x - w / 2, y - h / 2, x + w / 2, y + h / 2); c.drawRoundRect(r, rad, rad, p); }
    /** where you are in a list: a short bright piece on a thin arc at the right edge */
    void where(Canvas c, float at, int n, int color) {
        if (n < 2) return;
        float sweep = Math.max(6, 50f / n);
        arc(c, 213, -25, 50, 5, LINE, true); arc(c, 213, -25 + (50 - sweep) * Math.max(0, Math.min(1, at / (n - 1))), sweep, 6, color, true);
    }
    void wait(Canvas c, float part, String what, long now) {
        ring(c, C, C, 46, 7, LINE);
        if (part > 0) { r.set(C - 46, C - 46, C + 46, C + 46); p.setStyle(Paint.Style.STROKE); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeWidth(7); p.setColor(ACC); c.drawArc(r, -90, 360 * part, false, p); p.setStyle(Paint.Style.FILL); text(c, Math.round(part * 100) + "%", C, C + 8, 23, true, INK); }
        fit(c, what, C, C + 92, 22, false, DIM, 340);
    }

    /** "V_z_ = 44": the piece between two _ hangs low. Returns the width; draws only if c isn't null. Starts at x (left). */
    float rich(Canvas c, String s, float x, float y, float size, boolean b, int color) {
        font(size, b, color); p.setTextAlign(Paint.Align.LEFT);
        float x0 = x; boolean low = false;
        for (String t : s.split("_", -1)) {
            p.setTextSize(low ? size * 0.68f : size);
            if (c != null) c.drawText(t, x, y + (low ? size * 0.2f : 0), p);
            x += p.measureText(t); low = !low;
        }
        p.setTextAlign(Paint.Align.CENTER);
        return x - x0;
    }

    void icon(Canvas c, String k, float x, float y, float s, int color) {
        p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(s * 0.13f); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeJoin(Paint.Join.ROUND); p.setColor(color);
        float a = s * 0.5f;
        switch (k) {
            case "today": c.drawCircle(x, y, a, p); c.drawLine(x, y, x, y - a * 0.6f, p); c.drawLine(x, y, x + a * 0.45f, y + a * 0.2f, p); break;
            case "month": r.set(x - a, y - a * 0.85f, x + a, y + a); c.drawRoundRect(r, s * 0.14f, s * 0.14f, p); c.drawLine(x - a, y - a * 0.3f, x + a, y - a * 0.3f, p); c.drawLine(x - a * 0.5f, y - a * 1.1f, x - a * 0.5f, y - a * 0.7f, p); c.drawLine(x + a * 0.5f, y - a * 1.1f, x + a * 0.5f, y - a * 0.7f, p); break;
            case "tasks": path.reset(); path.moveTo(x - a, y); path.lineTo(x - a * 0.25f, y + a * 0.7f); path.lineTo(x + a, y - a * 0.7f); c.drawPath(path, p); break;
            case "map": c.drawCircle(x, y, a * 0.36f, p); for (int i = 0; i < 4; i++) { double t = Math.PI / 4 + i * Math.PI / 2; float q = (float) Math.cos(t), w = (float) Math.sin(t); c.drawLine(x + q * a * 0.42f, y + w * a * 0.42f, x + q * a * 0.85f, y + w * a * 0.85f, p); c.drawCircle(x + q * a * 1.02f, y + w * a * 1.02f, a * 0.12f, p); } break;
            case "lec": r.set(x - a * 0.38f, y - a, x + a * 0.38f, y + a * 0.2f); c.drawRoundRect(r, a * 0.38f, a * 0.38f, p); r.set(x - a * 0.75f, y - a * 0.75f, x + a * 0.75f, y + a * 0.6f); c.drawArc(r, 20, 140, false, p); c.drawLine(x, y + a * 0.6f, x, y + a, p); break;
            case "info": r.set(x - a, y - a * 0.75f, x + a, y + a * 0.75f); c.drawRoundRect(r, s * 0.12f, s * 0.12f, p); path.reset(); path.moveTo(x - a * 0.75f, y + a * 0.45f); path.lineTo(x - a * 0.2f, y - a * 0.1f); path.lineTo(x + a * 0.2f, y + a * 0.25f); path.lineTo(x + a * 0.5f, y - a * 0.1f); path.lineTo(x + a * 0.8f, y + a * 0.3f); c.drawPath(path, p); break;
            case "short": path.reset(); path.moveTo(x - a * 0.6f, y - a * 0.85f); path.lineTo(x + a * 0.85f, y); path.lineTo(x - a * 0.6f, y + a * 0.85f); path.close(); c.drawPath(path, p); break;
            case "sum": path.reset(); path.moveTo(x + a * 0.65f, y - a * 0.85f); path.lineTo(x - a * 0.65f, y - a * 0.85f); path.lineTo(x + a * 0.15f, y); path.lineTo(x - a * 0.65f, y + a * 0.85f); path.lineTo(x + a * 0.65f, y + a * 0.85f); c.drawPath(path, p); break;
            case "book": path.reset(); path.moveTo(x, y - a * 0.6f); path.lineTo(x, y + a * 0.8f); path.moveTo(x, y - a * 0.6f); path.lineTo(x - a, y - a * 0.8f); path.lineTo(x - a, y + a * 0.6f); path.lineTo(x, y + a * 0.8f); path.lineTo(x + a, y + a * 0.6f); path.lineTo(x + a, y - a * 0.8f); path.close(); c.drawPath(path, p); break;
            default: break;
        }
        p.setStyle(Paint.Style.FILL);
    }
}
