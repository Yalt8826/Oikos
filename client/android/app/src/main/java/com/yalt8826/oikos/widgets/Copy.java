package com.yalt8826.oikos.widgets;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.ArrayList;
import java.util.List;
import java.util.function.UnaryOperator;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * What the widgets know: the data as the app or a widget last saw it, and the ticks made on a widget.
 * Only OIKOS itself can read this.
 */
final class Copy {
    /** What the widgets need of the app's data, and the reminders: the events. */
    private static final String[] PARTS = {"tasks", "done", "habits", "subtasks", "day_ends", "events"};

    private Copy() {}

    private static SharedPreferences kept(Context context) {
        return context.getSharedPreferences("widgets", Context.MODE_PRIVATE);
    }

    /** What the app hands over. Its street has the app's own waiting changes in it. */
    record Handed(String server, String token, JSONObject street, JSONObject marks, String day, boolean waits) {}

    static synchronized void keep(Context context, Handed from) {
        kept(context).edit().putString("server", from.server).putString("token", from.token)
            .putString("state", parts(from.street).toString())
            .putString("marks", from.marks.toString()).putString("marks-day", from.day)
            .putBoolean("app-waits", from.waits).remove("heard").commit();
    }

    /** From the server, after a widget asked. Heard is the newest change in it. */
    static synchronized void refresh(Context context, JSONObject state, long heard) {
        kept(context).edit().putString("state", parts(state).toString()).putString("marks", "{}")
            .putLong("heard", heard).commit();
    }

    /** -1 when what the server had last is not known. */
    static synchronized long heard(Context context) {
        return kept(context).getLong("heard", -1);
    }

    static synchronized void forget(Context context) {
        kept(context).edit().clear().commit();
    }

    /** The login ran out. What waits stays, for after signing in. */
    static synchronized void signedOut(Context context) {
        kept(context).edit().remove("token").commit();
    }

    static synchronized String server(Context context) {
        return kept(context).getString("server", "");
    }

    /** Null when signed out. */
    static synchronized String token(Context context) {
        return kept(context).getString("token", null);
    }

    /** The app has changes to send, which the server's data would be without. */
    static synchronized boolean appWaits(Context context) {
        return kept(context).getBoolean("app-waits", false);
    }

    /** Whether the last try to reach the server failed. */
    static synchronized boolean offline(Context context) {
        return kept(context).getBoolean("offline", false);
    }

    static synchronized void offline(Context context, boolean is) {
        kept(context).edit().putBoolean("offline", is).commit();
    }

    /** The data with every waiting tick on top, or null when signed out. */
    static synchronized JSONObject state(Context context) throws JSONException {
        String state = kept(context).getString("state", null);
        if (state == null || token(context) == null) return null;
        List<Tick> ticks = ticks(context);
        ticks.removeIf(tick -> !tick.is(Tick.WAITING));
        return Today.with(new JSONObject(state), ticks);
    }

    /** The data without what waits, also after the login ran out: events still take place. Null when nobody signed in. */
    static synchronized JSONObject lastSeen(Context context) throws JSONException {
        String state = kept(context).getString("state", null);
        return state == null ? null : new JSONObject(state);
    }

    /** By the id of a task or habit: "queued" or "stuck", for a tick of this day that waits in the app. */
    static synchronized JSONObject marks(Context context, String day) throws JSONException {
        boolean current = day.equals(kept(context).getString("marks-day", ""));
        return new JSONObject(current ? kept(context).getString("marks", "{}") : "{}");
    }

    static synchronized List<Tick> ticks(Context context) {
        List<Tick> ticks = new ArrayList<>();
        try {
            JSONArray all = new JSONArray(kept(context).getString("ticks", "[]"));
            for (int i = 0; i < all.length(); i++) ticks.add(Tick.from(all.getJSONObject(i)));
        } catch (JSONException broken) {
            return new ArrayList<>();
        }
        return ticks;
    }

    static synchronized boolean waits(Context context) {
        return ticks(context).stream().anyMatch(tick -> tick.is(Tick.WAITING));
    }

    /** One box has one tick: the last one. */
    static synchronized void add(Context context, Tick tick) {
        change(context, ticks -> {
            ticks.removeIf(each -> each.isFor(tick.kind(), tick.id(), tick.day()));
            // Saved ones are for the app to see, which fetches everything anyway.
            ticks.removeIf(each -> each.is(Tick.SAVED) && !each.day().equals(tick.day()));
            ticks.add(tick);
            return ticks;
        });
    }

    /** On the server now, so in our copy of its data too. A newer tick of the same box still waits. */
    static synchronized void saved(Context context, Tick tick) throws JSONException {
        learn(context, List.of(tick));
        become(context, tick, Tick.SAVED);
    }

    static synchronized void refused(Context context, Tick tick) {
        become(context, tick, Tick.REFUSED);
    }

    /** The app has these ticks in its own list now, and sends those that wait. */
    static synchronized void took(Context context, List<Tick> taken) throws JSONException {
        List<Tick> unsent = new ArrayList<>(taken);
        unsent.removeIf(tick -> !tick.is(Tick.WAITING));
        learn(context, unsent);
        if (!unsent.isEmpty()) kept(context).edit().putBoolean("app-waits", true).commit();
        change(context, ticks -> {
            // One that was saved meanwhile is as good as taken.
            ticks.removeIf(each -> taken.stream().anyMatch(tick -> tick.now("").equals(each.now(""))));
            return ticks;
        });
    }

    private static void learn(Context context, List<Tick> ticks) throws JSONException {
        String state = kept(context).getString("state", null);
        if (state == null || ticks.isEmpty()) return;
        kept(context).edit().putString("state", Today.with(new JSONObject(state), ticks).toString()).commit();
    }

    private static void become(Context context, Tick tick, String state) {
        change(context, ticks -> {
            ticks.replaceAll(each -> each.equals(tick) ? tick.now(state) : each);
            return ticks;
        });
    }

    private static void change(Context context, UnaryOperator<List<Tick>> how) {
        JSONArray all = new JSONArray();
        for (Tick tick : how.apply(ticks(context))) all.put(tick.toJson());
        kept(context).edit().putString("ticks", all.toString()).commit();
    }

    private static JSONObject parts(JSONObject state) {
        JSONObject some = new JSONObject();
        try {
            for (String part : PARTS) some.put(part, state.has(part) ? state.getJSONArray(part) : new JSONArray());
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
        return some;
    }
}
