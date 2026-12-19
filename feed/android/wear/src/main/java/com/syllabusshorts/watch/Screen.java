package com.syllabusshorts.watch;

import android.graphics.Canvas;

/** One thing on the watch's screen. Everything is drawn and touched in a 438 × 438 space, whatever the real pixels are. */
abstract class Screen {
    Main m;
    Ui u;
    long born;

    void enter() {}
    void leave() {}
    abstract void draw(Canvas c);
    /** the bezel moved one click: +1 clockwise, −1 back */
    void turn(int dir) {}
    void tap(float x, float y) {}
    /** true if a double tap means something here (then a single tap waits a moment) */
    boolean wantsDouble() { return false; }
    void doubleTap(float x, float y) {}
    /** the finger moves; true if it's used here (else a swipe to the right goes back) */
    boolean drag(float dx, float dy, boolean first) { return false; }
    void dragEnd(float vy) {}
    /** data arrived again from the Mac */
    void refreshed() {}
    void draw() { m.face.postInvalidateOnAnimation(); }
}
