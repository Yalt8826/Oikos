package com.yalt8826.oikos.lock;

import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * When the chosen apps are closed. The app hands over its sessions with their times, and all rounds to come. What
 * holds at any moment follows from that and the clock, also while the app sleeps: docs/adr/014-the-lock.md
 *
 * @param stopped when work last ended before its time, or 0
 */
record Plan(List<Held> all, long stopped) {
    /** Stopping is no way in: it stays closed for so long after that. */
    static final long AFTER_MS = 10 * 60_000;
    /** The end of a session that runs until it is stopped. */
    static final long NO_END = Long.MAX_VALUE;
    static final Plan NONE = new Plan(List.of(), 0);

    /** @param round from 1 on, or 0 for a session without rounds */
    record Held(String id, long from, long to, String task, int round, int rounds) {
        /** One without an end has begun, even if the clock it was started by is ahead of this one. */
        boolean covers(long now) {
            return to == NO_END || (from <= now && now < to);
        }
    }

    enum Why { ROUND, SESSION, STOPPED, BREAK }

    /**
     * @param until when this is over, or NO_END
     * @param ends  when all of it is: the last round, too
     * @param held  what is worked on, or comes after the break. Null once it was stopped
     */
    record Now(Why why, long since, long until, long ends, Held held) {
        boolean closesApps() {
            return why != Why.BREAK;
        }
    }

    /** Null: everything is open, and the list can be changed. */
    Now at(long now) {
        Held runs = null, next = null;
        long ends = 0;
        for (Held held : all) {
            if (held.covers(now) && (runs == null || held.to > runs.to)) runs = held;
            if (held.from > now && (next == null || held.from < next.from)) next = held;
            if (held.covers(now) || held.from > now) ends = Math.max(ends, held.to);
        }
        // Counted from both sides: a clock that was set back must not keep it closed for hours.
        boolean justStopped = Math.abs(now - stopped) < AFTER_MS;
        if (justStopped) ends = Math.max(ends, stopped + AFTER_MS);
        if (runs != null) return new Now(runs.round > 0 ? Why.ROUND : Why.SESSION, runs.from, runs.to, ends, runs);
        if (justStopped) return new Now(Why.STOPPED, stopped, stopped + AFTER_MS, ends, null);
        return next == null ? null : new Now(Why.BREAK, now, next.from, ends, next);
    }

    /** What the app says now takes the place of what it said before. Work that would still go on was stopped. */
    Plan then(List<Held> news, long now) {
        long stop = stopped;
        for (Held was : all) {
            if (!was.covers(now)) continue;
            Held is = null;
            for (Held one : news) if (one.id.equals(was.id)) is = one;
            if (is == null) stop = now; // deleted, or signed out
            else if (is.to < was.to) stop = Math.max(stop, Math.min(is.to, now));
        }
        return new Plan(List.copyOf(news), stop);
    }

    static List<Held> heldIn(JSONArray all) throws JSONException {
        List<Held> held = new ArrayList<>();
        for (int i = 0; i < all.length(); i++) {
            JSONObject one = all.getJSONObject(i);
            held.add(new Held(one.getString("id"), one.getLong("from"), one.isNull("to") ? NO_END : one.getLong("to"),
                one.optString("task"), one.optInt("round"), one.optInt("rounds")));
        }
        return held;
    }

    static Plan from(String json) throws JSONException {
        JSONObject plan = new JSONObject(json);
        return new Plan(heldIn(plan.getJSONArray("held")), plan.getLong("stopped"));
    }

    String toJson() throws JSONException {
        JSONArray held = new JSONArray();
        for (Held one : all) {
            held.put(new JSONObject().put("id", one.id).put("from", one.from).put("to", endOrNull(one.to))
                .put("task", one.task).put("round", one.round).put("rounds", one.rounds));
        }
        return new JSONObject().put("held", held).put("stopped", stopped).toString();
    }

    static Object endOrNull(long end) {
        return end == NO_END ? JSONObject.NULL : end;
    }
}
