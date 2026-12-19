"""
On-screen timer for the hub's automations: a small panel in the top-right corner that says whether
you can use the Mac right now, and how long is left. It never takes focus and clicks go through it,
so it can't disturb the automation's clicks and typing. It closes itself when the run is over.

    python3 hud.py ~/College_Lectures/.automation_now.json
"""
import json
import sys
import time

import warnings

import AppKit
import objc

warnings.filterwarnings("ignore", category=objc.ObjCPointerWarning)
from Foundation import NSObject, NSTimer, NSMakeRect

STATE = sys.argv[1]
W, H = 340, 92


def fmt(s):
    s = max(0, int(round(s)))
    return f"{s // 60}:{s % 60:02d}"


def label(frame, size, weight=AppKit.NSFontWeightRegular):
    t = AppKit.NSTextField.alloc().initWithFrame_(frame)
    t.setBezeled_(False)
    t.setDrawsBackground_(False)
    t.setEditable_(False)
    t.setSelectable_(False)
    t.setFont_(AppKit.NSFont.systemFontOfSize_weight_(size, weight))
    t.setTextColor_(AppKit.NSColor.whiteColor())
    t.cell().setLineBreakMode_(AppKit.NSLineBreakByTruncatingTail)
    return t


class Hud(NSObject):
    def init(self):
        self = objc.super(Hud, self).init()
        scr = AppKit.NSScreen.mainScreen().visibleFrame()
        rect = NSMakeRect(scr.origin.x + scr.size.width - W - 14, scr.origin.y + scr.size.height - H - 10, W, H)
        style = AppKit.NSWindowStyleMaskBorderless | AppKit.NSWindowStyleMaskNonactivatingPanel
        p = AppKit.NSPanel.alloc().initWithContentRect_styleMask_backing_defer_(rect, style, AppKit.NSBackingStoreBuffered, False)
        p.setLevel_(AppKit.NSStatusWindowLevel)
        p.setIgnoresMouseEvents_(True)
        p.setOpaque_(False)
        p.setHasShadow_(True)
        p.setBackgroundColor_(AppKit.NSColor.clearColor())
        p.setHidesOnDeactivate_(False)
        p.setCollectionBehavior_(AppKit.NSWindowCollectionBehaviorCanJoinAllSpaces
                                 | AppKit.NSWindowCollectionBehaviorStationary
                                 | AppKit.NSWindowCollectionBehaviorFullScreenAuxiliary)
        box = AppKit.NSView.alloc().initWithFrame_(NSMakeRect(0, 0, W, H))
        box.setWantsLayer_(True)
        box.layer().setCornerRadius_(12)
        self.box = box
        self.head = label(NSMakeRect(14, H - 34, W - 28, 24), 16, AppKit.NSFontWeightBold)
        self.what = label(NSMakeRect(14, H - 56, W - 28, 18), 12)
        self.left = label(NSMakeRect(14, 10, W - 28, 18), 11)
        self.bar = AppKit.NSView.alloc().initWithFrame_(NSMakeRect(0, 0, 0, 3))
        self.bar.setWantsLayer_(True)
        self.bar.layer().setBackgroundColor_(AppKit.NSColor.whiteColor().colorWithAlphaComponent_(0.8).CGColor())
        for v in (self.head, self.what, self.left, self.bar):
            box.addSubview_(v)
        p.setContentView_(box)
        self.panel = p
        self.idle_since = None
        self.tick_(None)
        p.orderFrontRegardless()
        NSTimer.scheduledTimerWithTimeInterval_target_selector_userInfo_repeats_(0.5, self, "tick:", None, True)
        return self

    def tick_(self, _):
        try:
            s = json.loads(open(STATE).read())
        except Exception:
            s = {"active": False}
        now = time.time()
        stale = s.get("active") and now - s.get("at", now) > max(1500, 3 * s.get("step_est", 0))   # hub stopped updating
        if not s.get("active") or stale:
            self.idle_since = self.idle_since or now
            if now - self.idle_since > 2.5:        # leave "Done" up for a moment, then quit
                AppKit.NSApp().terminate_(None)
            self.head.setStringValue_("✓ Done. The Mac is yours")
            self.what.setStringValue_("")
            self.left.setStringValue_("")
            self.box.layer().setBackgroundColor_(AppKit.NSColor.colorWithCalibratedRed_green_blue_alpha_(0.12, 0.45, 0.25, 0.92).CGColor())
            return
        self.idle_since = None
        el = now - s["step_start"]
        step_left = s["step_est"] - el
        rest = sum(p[1] for p in s.get("plan", []))
        total_left = max(0, step_left) + rest
        if s.get("hands_off"):
            self.head.setStringValue_("✋ Don't touch the Mac · " + (fmt(step_left) if step_left > 0 else "almost done"))
            color = (0.70, 0.13, 0.13, 0.94)
        else:
            nxt, acc = None, max(0, step_left)
            for _, sec, hands in s.get("plan", []):
                if hands:
                    nxt = acc
                    break
                acc += sec
            self.head.setStringValue_("✓ You can use the Mac" + (f" · hands off in {fmt(nxt)}" if nxt is not None else ""))
            color = (0.15, 0.17, 0.21, 0.92) if nxt is None or nxt > 20 else (0.62, 0.40, 0.05, 0.94)
        self.box.layer().setBackgroundColor_(AppKit.NSColor.colorWithCalibratedRed_green_blue_alpha_(*color).CGColor())
        self.what.setStringValue_(s["label"])
        self.left.setStringValue_(f"About {fmt(total_left)} left in all  ·  keep Chrome open  ·  {s['title']}")
        frac = min(1.0, el / s["step_est"]) if s["step_est"] else 0
        self.bar.setFrame_(NSMakeRect(0, 0, W * frac, 3))


app = AppKit.NSApplication.sharedApplication()
app.setActivationPolicy_(AppKit.NSApplicationActivationPolicyAccessory)   # no Dock icon, never takes focus
hud = Hud.alloc().init()
app.run()
