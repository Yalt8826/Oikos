package com.yalt8826.oikos.widgets;

import static org.junit.Assert.assertEquals;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.junit.Test;

public class WidgetsTest {

    /** client/src/widgets.test.ts holds the app to the same examples. */
    @Test
    public void showsWhatTheAppShows() throws Exception {
        JSONObject examples = new JSONObject(Files.readString(Path.of("../../src/widgets.examples.json")));
        JSONArray cases = examples.getJSONArray("cases");
        for (int i = 0; i < cases.length(); i++) {
            JSONObject one = cases.getJSONObject(i), shown = one.getJSONObject("shown");
            JSONArray made = one.getJSONArray("ticks");
            List<Tick> ticks = new ArrayList<>();
            for (int n = 0; n < made.length(); n++) ticks.add(Tick.from(made.getJSONObject(n)));
            JSONObject state = Today.with(examples.getJSONObject("state"), ticks);
            Today today = Today.of(state, LocalDate.parse(one.getString("day")));

            JSONArray tasks = new JSONArray(), habits = new JSONArray();
            for (Today.Task task : today.tasks()) tasks.put(shown(task.id(), task.line(), task.done()));
            for (Today.Habit habit : today.habits()) habits.put(shown(habit.id(), habit.line(), habit.done()));
            String about = one.getString("about");
            assertEquals(about, shown.getJSONArray("tasks").toString(1), tasks.toString(1));
            assertEquals(about, shown.getInt("tomorrow"), today.tomorrow());
            assertEquals(about, shown.getJSONArray("habits").toString(1), habits.toString(1));
        }
    }

    private static JSONObject shown(String id, String line, boolean done) throws JSONException {
        return new JSONObject().put("id", id).put("line", line).put("done", done);
    }

    @Test
    public void aDayEndsAtFour() {
        assertEquals("2026-12-23", Today.dayOf(LocalDateTime.of(2026, 12, 24, 3, 59)).toString());
        assertEquals("2026-12-24", Today.dayOf(LocalDateTime.of(2026, 12, 24, 4, 0)).toString());
        assertEquals("2026-12-31", Today.dayOf(LocalDateTime.of(2027, 1, 1, 0, 5)).toString());
    }

    @Test
    public void aTickIsTheSameRequestAsTheApps() {
        assertEquals("/tasks/eggs/done/2026-12-23", new Tick("tasks", "eggs", "2026-12-23", true, "", "", "").path());
        assertEquals("/habits/gym/ticks/2026-12-23", new Tick("habits", "gym", "2026-12-23", true, "", "", "").path());
    }
}
