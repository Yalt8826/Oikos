package com.yalt8826.oikos.lock;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.PowerManager;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.CapConfig;
import com.yalt8826.oikos.MainActivity;
import java.util.Map;
import org.json.JSONObject;

/**
 * Stands in front of a closed app. What is on it is client/lock.html, a page of its own that opens faster than the app.
 * Until that is there, or if it never comes, it is black, and the app behind it is out of sight all the same.
 */
public class LockActivity extends BridgeActivity {
    private static final String APP = "app";
    /** As in client/capacitor.config.ts, which only the app itself reads. */
    private static final Map<String, String> BARS = Map.of("style", "DARK", "initialViewportFitValueHint", "cover");

    static void show(Context context, String app) {
        context.startActivity(new Intent(context, LockActivity.class).putExtra(APP, app)
            // Without the third, a video would go on in a small window of its own.
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION | Intent.FLAG_ACTIVITY_NO_USER_ACTION));
    }

    /** The app it stands in front of. */
    String app() {
        String app = getIntent().getStringExtra(APP);
        return app == null ? "" : app;
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(LockPlugin.class);
        config = new CapConfig.Builder(this).setStartPath("/lock.html").setBackgroundColor("#000000")
            .setPluginsConfiguration(new JSONObject(Map.of("SystemBars", BARS))).create();
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                goHome();
            }
        });
    }

    /** Another app was opened meanwhile, from a notification. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (bridge != null) bridge.triggerWindowJSEvent("lock");
    }

    /** Left in any way, it is gone. Not when the screen goes dark: then the app behind it would be there on waking. */
    @Override
    public void onStop() {
        super.onStop();
        if (getSystemService(PowerManager.class).isInteractive()) finish();
    }

    void goHome() {
        startActivity(Lock.home().addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        finish();
    }

    /** To what is worked on. */
    void goToWork() {
        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("oikos://open/voyage"), this, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        finish();
    }
}
