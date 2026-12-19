package com.syllabusshorts.app;

import android.app.Activity;
import android.content.pm.ActivityInfo;
import android.os.Build;
import android.provider.Settings;
import android.view.OrientationEventListener;
import android.view.Window;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Full screen like YouTube's: status and navigation bars hidden (swipe from an edge to peek), and turned to landscape
 * for a wide video. Also tells the app when the phone is turned sideways or back ("tilt"), so turning it can enter or
 * leave full screen, and can send the app to the background (Back on the Home screen).
 */
@CapacitorPlugin(name = "Screen")
public class ScreenPlugin extends Plugin {
    private OrientationEventListener tilt;
    private Boolean land = null;

    @PluginMethod
    public void full(PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        final boolean landscape = Boolean.TRUE.equals(call.getBoolean("landscape", true));
        final Activity a = getActivity();
        a.runOnUiThread(() -> {
            Window w = a.getWindow();
            WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, w.getDecorView());
            if (on) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    WindowManager.LayoutParams lp = w.getAttributes();
                    lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
                    w.setAttributes(lp);
                }
                c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsetsCompat.Type.systemBars());
                w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                a.setRequestedOrientation(landscape ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
            } else {
                c.show(WindowInsetsCompat.Type.systemBars());
                w.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                a.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_FULL_USER);   // back to turning with the phone
            }
            call.resolve();
        });
    }

    /** Listen for the phone being turned (only while a video page is open). Respects the phone's auto-rotate switch. */
    @PluginMethod
    public void tilt(PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            if (on && tilt == null) {
                land = null;
                tilt = new OrientationEventListener(getContext()) {
                    @Override
                    public void onOrientationChanged(int deg) {
                        if (deg == ORIENTATION_UNKNOWN) return;
                        boolean l = (deg > 60 && deg < 120) || (deg > 240 && deg < 300);
                        boolean p = deg < 25 || deg > 335;
                        if (!l && !p) return;
                        if (land != null && land == l) return;
                        boolean first = land == null;
                        land = l;
                        if (first) return; // only changes, not how it's held right now
                        int auto = Settings.System.getInt(getContext().getContentResolver(), Settings.System.ACCELEROMETER_ROTATION, 0);
                        JSObject o = new JSObject();
                        o.put("landscape", l);
                        o.put("auto", auto == 1);
                        notifyListeners("tilt", o);
                    }
                };
                if (tilt.canDetectOrientation()) tilt.enable();
            } else if (!on && tilt != null) {
                tilt.disable();
                tilt = null;
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void background(PluginCall call) {
        getActivity().runOnUiThread(() -> getActivity().moveTaskToBack(true));
        call.resolve();
    }
}
