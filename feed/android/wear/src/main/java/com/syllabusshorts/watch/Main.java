package com.syllabusshorts.watch;

import android.app.Activity;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.HapticFeedbackConstants;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.VelocityTracker;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.FrameLayout;
import java.util.ArrayDeque;

/** The one activity: a stack of screens drawn on a single view, the bezel, the finger and the small clicks you feel. */
public class Main extends Activity {
    Net net;
    Data data;
    Ui u;
    Face face;
    FrameLayout root;
    float k = 1;                                   // real pixels per drawing unit
    final Handler ui = new Handler(Looper.getMainLooper());
    private final ArrayDeque<Screen> stack = new ArrayDeque<>();
    boolean shown;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        net = new Net(this); u = new Ui(); data = new Data();
        root = new FrameLayout(this);
        face = new Face(this);
        root.addView(face, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        push(new Screens.Home());
    }
    @Override protected void onResume() {
        super.onResume();
        shown = true;
        face.requestFocus();
        load(false);
        minute.run();
        Screen s = top();
        if (s != null) s.enter();
    }
    @Override protected void onPause() {
        super.onPause();
        shown = false;
        ui.removeCallbacks(minute);
        Screen s = top();
        if (s != null) s.leave();
    }
    /** redraw when the clock's minute changes, only while you're looking */
    private final Runnable minute = new Runnable() { public void run() { ui.removeCallbacks(this); if (!shown) return; face.invalidate(); ui.postDelayed(this, 60_000 - System.currentTimeMillis() % 60_000 + 50); } };

    void load(boolean force) {
        net.sendTicks(null);
        net.get("home.json", force, new Net.Got() {
            public void file(java.io.File f) {
                try { data = Data.read(Net.read(f), net.ticks()); if (!data.mac.isEmpty()) net.prefs.edit().putString("mac", data.mac).apply(); } catch (Exception e) { android.util.Log.w("SSWatch", "home", e); }
                for (Screen s : stack) s.refreshed();
                face.invalidate();
            }
            public void fail(String why) { data.error = why; face.invalidate(); }
        });
    }

    // ---------- the stack ----------
    Screen top() { return stack.peek(); }
    void push(Screen s) {
        if (!stack.isEmpty()) top().leave();
        s.m = this; s.u = u; s.born = System.currentTimeMillis();
        stack.push(s); s.enter(); face.invalidate();
    }
    void back() {
        if (stack.size() < 2) { finish(); return; }
        stack.pop().leave();
        top().born = System.currentTimeMillis(); top().enter();
        face.invalidate();
    }
    @Override public boolean onKeyDown(int code, KeyEvent e) {
        if (code == KeyEvent.KEYCODE_BACK) { feel(CLICK); back(); return true; }
        if (code == KeyEvent.KEYCODE_STEM_1 || code == KeyEvent.KEYCODE_STEM_2) { feel(CLICK); back(); return true; }
        return super.onKeyDown(code, e);
    }

    // ---------- what you feel ----------
    static final int TICK = 0, ITEM = 1, LIMIT = 2, CLICK = 3, DONE = 4, EDGE = 5;
    /** the watch's own clicks (so its touch-vibration setting is respected): a light one per step, a firm one at the end of a list */
    void feel(int what) {
        boolean n = Build.VERSION.SDK_INT >= 34;      // made for exactly this: steps of a dial
        int c = what == TICK ? (n ? HapticFeedbackConstants.SEGMENT_FREQUENT_TICK : HapticFeedbackConstants.CLOCK_TICK)
            : what == ITEM ? (n ? HapticFeedbackConstants.SEGMENT_TICK : HapticFeedbackConstants.CLOCK_TICK)
            : what == LIMIT ? HapticFeedbackConstants.REJECT
            : what == DONE ? HapticFeedbackConstants.CONFIRM : what == EDGE ? HapticFeedbackConstants.GESTURE_START : HapticFeedbackConstants.CONTEXT_CLICK;
        face.performHapticFeedback(c);
    }

    // ---------- the view ----------
    final class Face extends View {
        private float acc, x0, y0, lx, ly, ox, oy;
        private boolean moved, drag, gone;
        private long lastTurn, tapAt;
        private VelocityTracker vt;
        private Runnable single;

        Face(Context c) { super(c); setFocusable(true); setFocusableInTouchMode(true); setBackgroundColor(Color.TRANSPARENT); setHapticFeedbackEnabled(true); }

        @Override protected void onSizeChanged(int w, int h, int a, int b) { k = Math.min(w, h) / Ui.W; ox = (w - k * Ui.W) / 2; oy = (h - k * Ui.W) / 2; }
        @Override protected void onDraw(Canvas c) {
            Screen s = top();
            if (s == null) return;
            c.save(); c.translate(ox, oy); c.scale(k, k);
            float t = Math.min(1, (System.currentTimeMillis() - s.born) / 160f);
            if (t < 1) { float z = 0.9f + 0.1f * (1 - (1 - t) * (1 - t)); c.scale(z, z, Ui.C, Ui.C); postInvalidateOnAnimation(); }
            s.draw(c);
            c.restore();
        }

        /** the rotating bezel: one click is ±1 on the Classic; a touch bezel sends parts of a click, added up here */
        @Override public boolean onGenericMotionEvent(MotionEvent e) {
            if (e.getAction() != MotionEvent.ACTION_SCROLL || !e.isFromSource(InputDevice.SOURCE_ROTARY_ENCODER)) return super.onGenericMotionEvent(e);
            long now = e.getEventTime();
            float d = -e.getAxisValue(MotionEvent.AXIS_SCROLL);
            if (now - lastTurn > 400 || d * acc < 0) acc = 0;
            lastTurn = now; acc += d;
            for (int n = 0; Math.abs(acc) >= 0.99f && n < 6; n++) { int s = acc > 0 ? 1 : -1; acc -= s; Screen t = top(); if (t != null) t.turn(s); }
            return true;
        }

        @Override public boolean onTouchEvent(MotionEvent e) {
            float x = (e.getX() - ox) / k, y = (e.getY() - oy) / k;
            Screen s = top();
            if (s == null) return true;
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    x0 = lx = x; y0 = ly = y; moved = drag = gone = false;
                    vt = VelocityTracker.obtain(); vt.addMovement(e); break;
                case MotionEvent.ACTION_MOVE:
                    if (vt != null) vt.addMovement(e);
                    if (!moved && Math.hypot(x - x0, y - y0) > 14) { moved = true; drag = s.drag(x - x0, y - y0, true); lx = x; ly = y; }
                    else if (moved && drag) { s.drag(x - lx, y - ly, false); lx = x; ly = y; }
                    break;
                case MotionEvent.ACTION_UP:
                    float vy = 0;
                    if (vt != null) { vt.addMovement(e); vt.computeCurrentVelocity(1000); vy = vt.getYVelocity() / k; vt.recycle(); vt = null; }
                    if (moved) {
                        if (drag) s.dragEnd(vy);
                        else if (x - x0 > 70 && Math.abs(y - y0) < (x - x0)) { feel(CLICK); back(); }
                    } else if (!gone) {
                        if (!s.wantsDouble()) s.tap(x, y);
                        else if (single != null && System.currentTimeMillis() - tapAt < 280) { ui.removeCallbacks(single); single = null; s.doubleTap(x, y); }
                        else { tapAt = System.currentTimeMillis(); single = () -> { single = null; if (top() == s) s.tap(x, y); }; ui.postDelayed(single, 280); }
                    }
                    break;
                case MotionEvent.ACTION_CANCEL: if (vt != null) { vt.recycle(); vt = null; } if (drag) s.dragEnd(0); break;
                default: break;
            }
            return true;
        }
    }

    /** the screen stays on only while a video plays */
    void awake(boolean on) { if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }
}
