package com.yalt8826.oikos.widgets;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * One that has come, and whose event is not over. The same rules as the app's street/reminders.ts:
 * client/src/reminders.examples.json holds both to them. The key is another one for another day of the event,
 * and when it is moved.
 */
record Reminder(String key, String id, LocalDate day, String title, String text) {
    /** Whole days have no hour, so theirs counts from this one on the first day. */
    private static final int WHOLE_DAYS_FROM = 9 * 60;
    private static final int DAY = 24 * 60;
    /** One can be four weeks ahead: Remind in api_events.py */
    private static final int FARTHEST_DAYS = 28;

    static List<Reminder> due(JSONObject state, ZonedDateTime now) throws JSONException {
        List<Reminder> due = new ArrayList<>();
        LocalDate today = now.toLocalDate();
        for (JSONObject event : Today.objects(state, "events")) {
            if (event.isNull("remind")) continue; // also when it is missing
            // From yesterday on, for what goes on past midnight.
            for (LocalDate day : days(event, today.minusDays(1), FARTHEST_DAYS + 2)) {
                ZonedDateTime at = moment(event, day, now);
                if (at.isAfter(now) || !end(event, day, now).isAfter(now)) continue;
                String id = event.getString("id"), clock = at.format(DateTimeFormatter.ofPattern("HH:mm", Locale.UK));
                due.add(new Reminder(id + " " + day + " " + clock, id, day, event.getString("title"), text(event, day, today)));
            }
        }
        return due;
    }

    /** When one comes next, or null. */
    static ZonedDateTime next(JSONObject state, ZonedDateTime now) throws JSONException {
        ZonedDateTime next = null;
        for (JSONObject event : Today.objects(state, "events")) {
            if (event.isNull("remind")) continue;
            LocalDate from = now.plusMinutes(event.getInt("remind")).toLocalDate(), first = date(event, "day");
            for (LocalDate day : days(event, first.isAfter(from) ? first : from, 8)) {
                ZonedDateTime at = moment(event, day, now);
                if (at.isAfter(now) && (next == null || at.isBefore(next))) next = at;
            }
        }
        return next;
    }

    /** The days it begins on, of so many. One that does not repeat has only its own. */
    private static List<LocalDate> days(JSONObject event, LocalDate from, int count) throws JSONException {
        LocalDate first = date(event, "day");
        if (event.isNull("repeat_days")) return List.of(first);
        LocalDate until = event.isNull("until") ? LocalDate.MAX : date(event, "until");
        String repeat = event.getString("repeat_days");
        List<LocalDate> days = new ArrayList<>();
        for (int n = 0; n < count; n++) {
            LocalDate day = from.plusDays(n);
            if (Today.falls(day, first, repeat) && !day.isAfter(until)) days.add(day);
        }
        return days;
    }

    private static ZonedDateTime moment(JSONObject event, LocalDate day, ZonedDateTime now) throws JSONException {
        int start = event.isNull("starts_at") ? WHOLE_DAYS_FROM : minutes(event, "starts_at");
        return wallClock(day, start - event.getInt("remind"), now);
    }

    private static ZonedDateTime end(JSONObject event, LocalDate day, ZonedDateTime now) throws JSONException {
        if (event.isNull("starts_at")) {
            return wallClock(event.isNull("repeat_days") ? date(event, "last_day") : day, DAY, now);
        }
        int from = minutes(event, "starts_at"), to = minutes(event, "ends_at");
        return wallClock(day, to > from ? to : to + DAY, now);
    }

    /** The minutes can be of another day: below 0, or beyond 24 hours. */
    private static ZonedDateTime wallClock(LocalDate day, int minutes, ZonedDateTime now) {
        return day.atStartOfDay().plusMinutes(minutes).atZone(now.getZone());
    }

    private static int minutes(JSONObject event, String name) throws JSONException {
        return LocalTime.parse(event.getString(name)).toSecondOfDay() / 60;
    }

    private static LocalDate date(JSONObject event, String name) throws JSONException {
        return LocalDate.parse(event.getString(name));
    }

    /** "10:00 to 11:00. Hall 2", "Tomorrow, 14:30 to 16:30", "Tomorrow, until 2 January" */
    private static String text(JSONObject event, LocalDate day, LocalDate today) throws JSONException {
        List<String> when = new ArrayList<>();
        boolean whole = event.isNull("starts_at");
        if (whole || !day.equals(today)) when.add(day.equals(today) ? "today" : Today.dayFrom(day, today));
        if (!whole) when.add(event.getString("starts_at") + " to " + event.getString("ends_at"));
        LocalDate last = date(event, "last_day");
        if (event.isNull("repeat_days") && last.isAfter(day)) when.add("until " + Today.date(last));
        String all = String.join(", ", when);
        return Today.join(all.substring(0, 1).toUpperCase(Locale.UK) + all.substring(1), event.optString("place"));
    }
}
