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
            LocalDate day = nextOn(event, now.plusMinutes(event.getInt("remind")).toLocalDate());
            // The hour of that day may be past, and then it is the one after.
            if (day != null && !moment(event, day, now).isAfter(now)) day = nextOn(event, day.plusDays(1));
            if (day == null) continue;
            ZonedDateTime at = moment(event, day, now);
            if (at.isAfter(now) && (next == null || at.isBefore(next))) next = at;
        }
        return next;
    }

    /** The days it begins on, of so many. One that does not repeat has only its own. */
    private static List<LocalDate> days(JSONObject event, LocalDate from, int count) throws JSONException {
        if (event.isNull("repeat_days")) return List.of(date(event, "day"));
        List<LocalDate> days = new ArrayList<>();
        for (int n = 0; n < count; n++) {
            if (takesPlace(event, from.plusDays(n))) days.add(from.plusDays(n));
        }
        return days;
    }

    /** The first day it begins on from this one on, or null. One that does not repeat has only its own. */
    private static LocalDate nextOn(JSONObject event, LocalDate from) throws JSONException {
        LocalDate first = date(event, "day");
        if (event.isNull("repeat_days")) return first;
        // One of so many days in a row is one of its days, whatever is left out.
        int longest = switch (event.getString("repeat_days")) {
            case "month" -> 31;
            case "year" -> 366;
            default -> 7;
        };
        int left = longest * (event.isNull("skip") ? 1 : event.getString("skip").split(" ").length + 1);
        for (LocalDate day = first.isAfter(from) ? first : from; left > 0; left--, day = day.plusDays(1)) {
            if (takesPlace(event, day)) return day;
        }
        return null;
    }

    /** For one that repeats. The same as in the app's street/series.ts. */
    private static boolean takesPlace(JSONObject event, LocalDate day) throws JSONException {
        LocalDate first = date(event, "day");
        if (day.isBefore(first) || !event.isNull("until") && day.isAfter(date(event, "until"))) return false;
        if (!event.isNull("skip") && event.getString("skip").contains(day.toString())) return false;
        String repeat = event.getString("repeat_days");
        boolean yearly = repeat.equals("year");
        if (!yearly && !repeat.equals("month")) return Today.falls(day, first, repeat);
        // A month that is too short has it on its last day.
        return day.getDayOfMonth() == Math.min(first.getDayOfMonth(), day.lengthOfMonth())
            && (!yearly || day.getMonth() == first.getMonth());
    }

    private static ZonedDateTime moment(JSONObject event, LocalDate day, ZonedDateTime now) throws JSONException {
        int start = event.isNull("starts_at") ? WHOLE_DAYS_FROM : minutes(event, "starts_at");
        return wallClock(day, start - event.getInt("remind"), now);
    }

    /** A reminder ends when it starts, so its hours come to a whole day: that long it can still ring late. */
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

    /** "10:00 to 11:00. Hall 2", "Tomorrow, 14:30 to 16:30", "Tomorrow, until 2 January", "Birthday today, turns 28" */
    private static String text(JSONObject event, LocalDate day, LocalDate today) throws JSONException {
        List<String> when = new ArrayList<>();
        String date = day.equals(today) ? "today" : Today.dayFrom(day, today);
        String kind = event.optString("kind"); // missing from a copy kept before there were any
        if (kind.equals("birthday")) {
            int age = event.isNull("born") ? 0 : day.getYear() - event.getInt("born");
            return "Birthday " + date + (age > 0 ? ", turns " + age : "");
        }
        boolean whole = event.isNull("starts_at");
        if (whole || !day.equals(today)) when.add(date);
        if (!whole) when.add(event.getString("starts_at") + (kind.equals("reminder") ? "" : " to " + event.getString("ends_at")));
        LocalDate last = date(event, "last_day");
        if (event.isNull("repeat_days") && last.isAfter(day)) when.add("until " + Today.date(last));
        String all = String.join(", ", when);
        return Today.join(all.substring(0, 1).toUpperCase(Locale.UK) + all.substring(1), event.optString("place"));
    }
}
