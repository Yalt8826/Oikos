package com.yalt8826.oikos.widgets;

import org.json.JSONException;
import org.json.JSONObject;

/**
 * A tick made on a widget. Safe to send twice. It is kept until the app has seen it, also once it is
 * saved, so the app shows it from the first moment even without a connection.
 */
record Tick(String kind, String id, String day, boolean on, String at, String name, String state) {
    static final String TASKS = "tasks", HABITS = "habits";
    static final String WAITING = "waiting", SAVED = "saved", REFUSED = "refused";

    boolean is(String state) {
        return this.state.equals(state);
    }

    boolean isFor(String kind, String id, String day) {
        return this.kind.equals(kind) && this.id.equals(id) && this.day.equals(day);
    }

    String path() {
        return "/" + kind + "/" + id + (kind.equals(TASKS) ? "/done/" : "/ticks/") + day;
    }

    Tick now(String state) {
        return new Tick(kind, id, day, on, at, name, state);
    }

    JSONObject toJson() {
        try {
            return new JSONObject().put("kind", kind).put("id", id).put("day", day).put("on", on)
                .put("at", at).put("name", name).put("state", state);
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    static Tick from(JSONObject json) {
        return new Tick(json.optString("kind"), json.optString("id"), json.optString("day"),
            json.optBoolean("on"), json.optString("at"), json.optString("name"), json.optString("state"));
    }
}
