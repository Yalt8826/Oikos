package com.yalt8826.oikos.widgets;

import android.content.Context;
import android.view.View;
import android.view.inputmethod.InputMethodManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONException;

/** The app's side of the widgets: client/src/widgets.ts. */
@CapacitorPlugin(name = "Widgets")
public class WidgetsPlugin extends Plugin {

    /** What to show from now on. Without a token: signed out, but what waits stays. */
    @PluginMethod
    public void show(PluginCall call) {
        Copy.keep(getContext(), new Copy.Handed(call.getString("server", ""), call.getString("token"),
            call.getObject("street", new JSObject()), call.getObject("marks", new JSObject()),
            call.getString("day", ""), call.getBoolean("waits", false)));
        List<String> written = new ArrayList<>();
        JSArray ids = call.getArray("written", new JSArray());
        for (int i = 0; i < ids.length(); i++) written.add(ids.optString(i));
        Reminders.look(getContext(), written);
        done(call);
    }

    /** Signed out: nothing stays on the home screen. */
    @PluginMethod
    public void forget(PluginCall call) {
        Copy.forget(getContext());
        Reminders.look(getContext(), List.of());
        done(call);
    }

    /** The ticks made on a widget that the app has not seen yet. */
    @PluginMethod
    public void ticks(PluginCall call) {
        JSArray ticks = new JSArray();
        for (Tick tick : Copy.ticks(getContext())) ticks.put(tick.toJson());
        call.resolve(new JSObject().put("ticks", ticks));
    }

    /** The app has these now, and sends those that wait. */
    @PluginMethod
    public void took(PluginCall call) {
        try {
            List<Tick> ticks = new ArrayList<>();
            JSArray all = call.getArray("ticks", new JSArray());
            for (int i = 0; i < all.length(); i++) ticks.add(Tick.from(all.getJSONObject(i)));
            Copy.took(getContext(), ticks);
            done(call);
        } catch (JSONException broken) {
            call.reject("These are no ticks.", broken);
        }
    }

    private void done(PluginCall call) {
        Widgets.sendLater(getContext());
        Widgets.redraw(getContext());
        call.resolve();
    }

    /** Android shows it by itself only after a tap in the app, and a widget is outside of it. */
    @PluginMethod
    public void keyboard(PluginCall call) {
        View web = getBridge().getWebView();
        web.post(() -> {
            web.requestFocus();
            ((InputMethodManager) getContext().getSystemService(Context.INPUT_METHOD_SERVICE)).showSoftInput(web, 0);
            call.resolve();
        });
    }
}
