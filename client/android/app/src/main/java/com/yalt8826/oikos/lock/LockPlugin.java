package com.yalt8826.oikos.lock;

import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.json.JSONException;
import org.json.JSONObject;

/** For the app, and for the page in front of a closed one: client/src/lock/plugin.ts. */
@CapacitorPlugin(name = "Lock")
public class LockPlugin extends Plugin {
    private static final int ICON = 96;

    /** The sessions and rounds, each time one of them changes. */
    @PluginMethod
    public void hold(PluginCall call) {
        try {
            Lock.hold(getContext(), call.getArray("held", new JSArray()));
            call.resolve();
        } catch (JSONException broken) {
            call.reject("These are no sessions.", broken);
        }
    }

    @PluginMethod
    public void state(PluginCall call) {
        JSObject state = new JSObject().put("allowed", Lock.allowed(getContext())).put("now", now());
        JSArray apps = new JSArray();
        Lock.apps(getContext()).forEach((id, name) -> apps.put(new JSObject().put("id", id).put("name", name)));
        call.resolve(state.put("apps", apps));
    }

    private Object now() {
        Plan.Now now = Lock.now(getContext());
        if (now == null) return JSONObject.NULL;
        JSObject is = new JSObject().put("why", now.why().name().toLowerCase(Locale.ROOT)).put("since", now.since())
            .put("until", Plan.endOrNull(now.until())).put("ends", Plan.endOrNull(now.ends()));
        Plan.Held held = now.held();
        if (held != null) is.put("task", held.task()).put("round", held.round()).put("rounds", held.rounds());
        return is;
    }

    /** Every app that can be opened and closed, with its picture. */
    @PluginMethod
    public void apps(PluginCall call) {
        // Its own thread: there are a hundred of them, and Capacitor runs every plugin on one.
        new Thread(() -> {
            PackageManager phone = getContext().getPackageManager();
            Set<String> seen = new HashSet<>(Lock.neverClosed(getContext()));
            JSArray apps = new JSArray();
            Intent launcher = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
            for (ResolveInfo app : phone.queryIntentActivities(launcher, 0)) {
                String id = app.activityInfo.packageName;
                if (!seen.add(id)) continue;
                apps.put(new JSObject().put("id", id).put("name", app.activityInfo.applicationInfo.loadLabel(phone).toString())
                    .put("icon", picture(app.activityInfo.applicationInfo.loadIcon(phone))));
            }
            call.resolve(new JSObject().put("apps", apps));
        }).start();
    }

    private static String picture(Drawable icon) {
        Bitmap bitmap = Bitmap.createBitmap(ICON, ICON, Bitmap.Config.ARGB_8888);
        icon.setBounds(0, 0, ICON, ICON);
        icon.draw(new Canvas(bitmap));
        ByteArrayOutputStream png = new ByteArrayOutputStream();
        bitmap.compress(Bitmap.CompressFormat.PNG, 100, png);
        bitmap.recycle();
        return "data:image/png;base64," + Base64.encodeToString(png.toByteArray(), Base64.NO_WRAP);
    }

    /** These from now on. Refused while work goes on, whatever the screen shows. */
    @PluginMethod
    public void choose(PluginCall call) {
        try {
            JSArray apps = call.getArray("apps", new JSArray());
            Map<String, String> chosen = new LinkedHashMap<>();
            for (int i = 0; i < apps.length(); i++) {
                JSONObject app = apps.getJSONObject(i);
                chosen.put(app.getString("id"), app.getString("name"));
            }
            if (Lock.choose(getContext(), chosen)) call.resolve();
            else call.reject("The list can't be changed while you work.");
        } catch (JSONException broken) {
            call.reject("These are no apps.", broken);
        }
    }

    /** To the list in Android's Settings where OIKOS is switched on, with its row marked. */
    @PluginMethod
    public void allow(PluginCall call) {
        String row = new ComponentName(getContext(), LockService.class).flattenToString();
        Bundle marked = new Bundle();
        marked.putString(":settings:fragment_args_key", row);
        open(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).putExtra(":settings:fragment_args_key", row)
            .putExtra(":settings:show_fragment_args", marked));
        call.resolve();
    }

    /** Where a "restricted setting" is unlocked, for an app that did not come from the Play Store. */
    @PluginMethod
    public void info(PluginCall call) {
        open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null)));
        call.resolve();
    }

    private void open(Intent page) {
        getContext().startActivity(page.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }

    // --- The page in front of a closed app

    /** Which one it is. Android's Settings are closed for another reason, and for longer. */
    @PluginMethod
    public void closed(PluginCall call) {
        String id = getActivity() instanceof LockActivity lock ? lock.app() : "";
        String name = Lock.apps(getContext()).get(id);
        call.resolve(new JSObject().put("app", name == null ? JSONObject.NULL : name).put("now", now()));
    }

    /** 'work', 'home', or 'app': it is open again, and right behind this. */
    @PluginMethod
    public void leave(PluginCall call) {
        call.resolve();
        if (!(getActivity() instanceof LockActivity lock)) return;
        lock.runOnUiThread(() -> {
            switch (call.getString("to", "home")) {
                case "work" -> lock.goToWork();
                case "app" -> lock.finish();
                default -> lock.goHome();
            }
        });
    }
}
