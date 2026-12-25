package com.yalt8826.oikos.widgets;

import static org.junit.Assert.assertEquals;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

public class ReminderTest {

    /** client/src/street/reminders.test.ts holds the app to the same examples. */
    @Test
    public void ringsWhenTheAppWould() throws Exception {
        JSONObject examples = new JSONObject(Files.readString(Path.of("../../src/reminders.examples.json")));
        ZoneId zone = ZoneId.of(examples.getString("zone"));
        JSONArray cases = examples.getJSONArray("cases");
        for (int i = 0; i < cases.length(); i++) {
            JSONObject one = cases.getJSONObject(i);
            String about = one.getString("about");
            ZonedDateTime now = LocalDateTime.parse(one.getString("now")).atZone(zone);
            JSONArray due = new JSONArray();
            for (Reminder each : Reminder.due(examples, now)) {
                due.put(new JSONArray().put(each.key()).put(each.title()).put(each.text()));
            }
            assertEquals(about, one.getJSONArray("due").toString(1), due.toString(1));
            ZonedDateTime next = one.isNull("next") ? null : LocalDateTime.parse(one.getString("next")).atZone(zone);
            assertEquals(about, next, Reminder.next(examples, now));
        }
    }
}
