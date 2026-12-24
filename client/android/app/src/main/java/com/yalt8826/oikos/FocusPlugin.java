package com.yalt8826.oikos;

import android.Manifest;
import android.app.NotificationManager;
import android.content.pm.ActivityInfo;
import android.os.Build;
import android.view.Window;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/** What the voyage needs of the phone: client/src/rounds.ts. */
@CapacitorPlugin(name = "Focus",
    permissions = @Permission(alias = FocusPlugin.BELLS, strings = Manifest.permission.POST_NOTIFICATIONS))
public class FocusPlugin extends Plugin {
    static final String BELLS = "bells";
    /** The voyage is on the screen right now. */
    static volatile boolean watched;
    private boolean onStage;
    /** Android's question is open. The screen turns after the answer: its hint about full screen would cover it. */
    private volatile boolean asking;

    /** Landscape whichever way it is held, always lit, and nothing around it. */
    @PluginMethod
    public void stage(PluginCall call) {
        boolean on = call.getBoolean("on", false);
        getActivity().runOnUiThread(() -> {
            watched = onStage = on;
            if (!asking) arrange();
            call.resolve();
        });
    }

    private void arrange() {
        Window window = getActivity().getWindow();
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(window, window.getDecorView());
        if (onStage) {
            getActivity().setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
            window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            bars.hide(WindowInsetsCompat.Type.systemBars());
        } else {
            getActivity().setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
            window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            bars.show(WindowInsetsCompat.Type.systemBars());
        }
    }

    @Override
    protected void handleOnResume() {
        watched = onStage;
        Bell.hush(getContext());
    }

    @Override
    protected void handleOnPause() {
        watched = false;
    }

    @PluginMethod
    public void bells(PluginCall call) {
        Bell.plan(getContext(), call.getArray("bells", new JSArray()));
        call.resolve();
    }

    @PluginMethod
    public void check(PluginCall call) {
        call.resolve(new JSObject().put("allowed", allowed()));
    }

    @PluginMethod
    public void ask(PluginCall call) {
        if (allowed().equals("prompt")) {
            asking = true;
            requestPermissionForAlias(BELLS, call, "asked");
        } else check(call);
    }

    @PermissionCallback
    private void asked(PluginCall call) {
        asking = false;
        getActivity().runOnUiThread(this::arrange);
        check(call);
    }

    private String allowed() {
        if (getContext().getSystemService(NotificationManager.class).areNotificationsEnabled()) return "granted";
        // Before Android 13 nobody is asked: then they were turned off by hand.
        boolean no = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || getPermissionState(BELLS) == PermissionState.DENIED;
        return no ? "denied" : "prompt";
    }
}
