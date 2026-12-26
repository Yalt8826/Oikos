package com.yalt8826.oikos.widgets;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The tasks and habits of one day, worked out from the data the app keeps. The same rules as the app's
 * street/views.ts and screens/words.ts: client/src/widgets.examples.json holds both to them. Tomorrow is
 * how many tasks there are then.
 */
record Today(LocalDate day, List<Task> tasks, List<Habit> habits, int tomorrow) {

    record Task(String id, String name, String line, boolean done) {}

    /**
     * Brief is the line where there is no room for all of it. Meant: for this day, as any without set days is.
     * Ahead: the set days that this week still has.
     */
    record Habit(String id, String name, String line, String brief, boolean done, boolean meant, Set<String> days, Set<String> ahead) {}

    /** A day runs from 04:00 to 04:00. One that was ended by hand after midnight ends there. */
    static LocalDate dayOf(ZonedDateTime now, JSONObject state) throws JSONException {
        if (now.getHour() >= 4) return now.toLocalDate();
        LocalDate day = now.toLocalDate().minusDays(1);
        for (JSONObject end : objects(state, "day_ends")) {
            boolean ended = !Instant.parse(end.getString("ended_at")).isAfter(now.toInstant());
            if (ended && end.getString("day").equals(day.toString())) return now.toLocalDate();
        }
        return day;
    }

    String weekday() {
        return name(day);
    }

    String nextWeekday() {
        return name(day.plusDays(1));
    }

    private static String name(LocalDate day) {
        return day.getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.UK);
    }

    long tasksDone() {
        return tasks.stream().filter(Task::done).count();
    }

    long habitsDone() {
        return habits.stream().filter(Habit::done).count();
    }

    /** Those meant for this day, and any that was ticked all the same. */
    long habitsInAll() {
        return habits.stream().filter(habit -> habit.meant() || habit.done()).count();
    }

    static Today of(JSONObject state, LocalDate day) throws JSONException {
        List<JSONObject> habits = objects(state, "habits");
        List<Task> own = new ArrayList<>(), carried = new ArrayList<>();
        int tomorrow = 0;
        Map<String, Set<String>> doneDays = new HashMap<>();
        for (JSONObject done : objects(state, "done")) {
            doneDays.computeIfAbsent(done.getString("task_id"), id -> new HashSet<>()).add(done.getString("day"));
        }
        for (JSONObject task : objects(state, "tasks")) {
            String id = task.getString("id"), due = task.getString("due");
            Set<String> days = doneDays.getOrDefault(id, Set.of());
            boolean done = days.contains(day.toString());
            LocalDate from = LocalDate.parse(due), next = day.plusDays(1);
            String line;
            boolean late = false;
            if (!task.isNull("repeat_days")) {
                String repeat = task.getString("repeat_days");
                if (falls(next, from, repeat)) tomorrow++;
                if (!falls(day, from, repeat) && !done) continue;
                line = join(hours(task), repeats(repeat) + countsFor(id, habits));
            } else {
                if (days.isEmpty() && from.equals(next)) tomorrow++;
                if (!done && !(days.isEmpty() && !from.isAfter(day))) continue;
                late = from.isBefore(day);
                line = late ? "From " + dayFrom(from, day) : from.equals(day) ? hours(task) : "";
            }
            line = join(line, subtasks(id, objects(state, "subtasks")));
            (late ? carried : own).add(new Task(id, task.getString("subject"), line, done));
        }
        own.addAll(carried);

        List<Habit> shown = new ArrayList<>();
        for (JSONObject habit : habits) shown.add(habit(habit, day));
        return new Today(day, own, shown, tomorrow);
    }

    static boolean falls(LocalDate day, LocalDate from, String repeat) {
        return !day.isBefore(from) && repeat.indexOf('0' + weekday(day)) >= 0;
    }

    /** The data as it is once these ticks are saved. */
    static JSONObject with(JSONObject state, Iterable<Tick> ticks) throws JSONException {
        JSONObject now = new JSONObject(state.toString());
        for (Tick tick : ticks) {
            String task = tick.kind().equals(Tick.TASKS) ? tick.id() : null, alone = null;
            if (task == null) {
                for (JSONObject habit : objects(now, "habits")) {
                    if (!habit.getString("id").equals(tick.id())) continue;
                    if (habit.isNull("task_id")) alone = tick.id();
                    else task = habit.getString("task_id");
                }
            }
            if (task != null && !tickTask(now, task, tick)) continue;
            for (JSONObject habit : objects(now, "habits")) {
                boolean follows = task != null && task.equals(habit.optString("task_id"));
                if (follows || habit.getString("id").equals(alone)) set(habit, tick.day(), tick.on());
            }
        }
        return now;
    }

    private static boolean tickTask(JSONObject state, String id, Tick tick) throws JSONException {
        boolean once = false, there = false;
        for (JSONObject task : objects(state, "tasks")) {
            if (!task.getString("id").equals(id)) continue;
            there = true;
            once = task.isNull("repeat_days");
        }
        if (!there) return false;
        JSONArray others = new JSONArray();
        boolean before = false;
        for (JSONObject done : objects(state, "done")) {
            boolean own = done.getString("task_id").equals(id);
            if (own && done.getString("day").equals(tick.day())) continue;
            before |= own;
            others.put(done);
        }
        if (tick.on() && once && before) return false; // a one-time task is done once
        if (tick.on()) others.put(new JSONObject().put("task_id", id).put("day", tick.day()));
        state.put("done", others);
        return true;
    }

    private static void set(JSONObject habit, String day, boolean on) throws JSONException {
        Set<String> days = strings(habit.getJSONArray("days"));
        if (on) days.add(day);
        else days.remove(day);
        habit.put("days", new JSONArray(days));
    }

    private static Habit habit(JSONObject habit, LocalDate day) throws JSONException {
        Set<String> days = strings(habit.getJSONArray("days"));
        int target = habit.getInt("per_week"), running = 0;
        boolean done = days.contains(day.toString());
        // Data from before there were set days does not have them.
        String set = habit.isNull("repeat_days") ? "" : habit.getString("repeat_days");
        boolean meant = set.isEmpty() || falls(day, day, set);
        List<LocalDate> ahead = new ArrayList<>();
        for (LocalDate next = day.plusDays(1); weekday(next) > 0; next = next.plusDays(1)) if (falls(next, next, set)) ahead.add(next);
        String line, brief;
        if (target == 7) {
            LocalDate at = done ? day : day.minusDays(1);
            for (; days.contains(at.toString()); at = at.minusDays(1)) running++;
            brief = running == 0 ? "Not yet" : plural(running, "day");
            line = done ? brief + " running" : running == 0 ? "Not yet today" : brief + ", tick to keep it";
        } else {
            LocalDate monday = day.minusDays(weekday(day));
            int thisWeek = inWeek(days, monday);
            if (thisWeek >= target) running++;
            for (LocalDate week = monday.minusWeeks(1); inWeek(days, week) >= target; week = week.minusWeeks(1)) running++;
            brief = thisWeek + " of " + target;
            line = !meant && !done && thisWeek < target && !ahead.isEmpty() ? brief + ", next on " + name(ahead.get(0))
                : running == 0 ? brief + " this week" : brief + ", " + plural(running, "week") + " running";
        }
        Set<String> coming = new HashSet<>();
        for (LocalDate next : ahead) coming.add(next.toString());
        return new Habit(habit.getString("id"), habit.getString("name"), line, brief, done, meant, days, coming);
    }

    private static int inWeek(Set<String> days, LocalDate monday) {
        int count = 0;
        for (int n = 0; n < 7; n++) if (days.contains(monday.plusDays(n).toString())) count++;
        return count;
    }

    /** "17:00 to 18:30". Data from before there were any does not have them. */
    private static String hours(JSONObject task) throws JSONException {
        boolean has = !task.isNull("starts_at") && !task.isNull("ends_at");
        return has ? task.getString("starts_at") + " to " + task.getString("ends_at") : "";
    }

    private static String countsFor(String task, List<JSONObject> habits) throws JSONException {
        List<String> names = new ArrayList<>();
        for (JSONObject habit : habits) if (task.equals(habit.optString("task_id"))) names.add(habit.getString("name"));
        return names.isEmpty() ? "" : ". Counts for " + String.join(" and ", names);
    }

    private static String subtasks(String task, List<JSONObject> subtasks) throws JSONException {
        int all = 0, done = 0;
        for (JSONObject step : subtasks) {
            if (!step.getString("task_id").equals(task)) continue;
            all++;
            if (!step.isNull("done_on")) done++;
        }
        return all == 0 ? "" : done + " of " + all + (all == 1 ? " subtask" : " subtasks");
    }

    private static String repeats(String days) {
        if (days.length() == 7) return "Every day";
        if (days.equals("01234")) return "Weekdays";
        List<String> names = new ArrayList<>();
        for (char digit : days.toCharArray()) {
            names.add(DayOfWeek.of(digit - '0' + 1).getDisplayName(TextStyle.FULL, Locale.UK));
        }
        if (names.size() == 1) return "Every " + names.get(0);
        names.replaceAll(name -> name.substring(0, 3));
        return String.join(", ", names);
    }

    /** "yesterday", "Monday" within a week, otherwise "12 December" */
    static String dayFrom(LocalDate day, LocalDate today) {
        if (day.equals(today.minusDays(1))) return "yesterday";
        if (day.equals(today.plusDays(1))) return "tomorrow";
        return day.isAfter(today.minusDays(7)) && day.isBefore(today.plusDays(7)) ? name(day) : date(day);
    }

    static String date(LocalDate day) {
        return day.format(DateTimeFormatter.ofPattern("d MMMM", Locale.UK));
    }

    static String join(String one, String two) {
        return one.isEmpty() ? two : two.isEmpty() ? one : one + ". " + two;
    }

    private static String plural(int count, String one) {
        return count + " " + one + (count == 1 ? "" : "s");
    }

    /** Monday 0 to Sunday 6. */
    static int weekday(LocalDate day) {
        return day.getDayOfWeek().getValue() - 1;
    }

    static List<JSONObject> objects(JSONObject from, String name) throws JSONException {
        JSONArray array = from.optJSONArray(name);
        List<JSONObject> all = new ArrayList<>();
        for (int i = 0; array != null && i < array.length(); i++) all.add(array.getJSONObject(i));
        return all;
    }

    private static Set<String> strings(JSONArray array) throws JSONException {
        Set<String> all = new HashSet<>();
        for (int i = 0; i < array.length(); i++) all.add(array.getString(i));
        return all;
    }
}
