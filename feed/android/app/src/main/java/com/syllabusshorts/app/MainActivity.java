package com.syllabusshorts.app;

import android.content.pm.ActivityInfo;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(LanPlugin.class);
        registerPlugin(ScreenPlugin.class);
        registerPlugin(NotesPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // turns with the phone (owner's request, 10 Dec 2026), following the phone's auto-rotate switch;
        // a video in full screen still picks its own way round (ScreenPlugin)
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_FULL_USER);
        // the Back button steps back through the app (closes a menu, full screen, the video page, goes Home);
        // the app itself decides, and only leaves (to the background) from the Home screen
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (bridge != null) bridge.triggerWindowJSEvent("ssback");
                else finish();
            }
        });
    }
}
