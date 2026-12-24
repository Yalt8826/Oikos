package com.yalt8826.oikos;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.os.Build;

/** Wakes the phone at a time, also while it is locked and lies still. */
public final class Alarms {
    private Alarms() {}

    /** Instead of what was planned with the same intent. */
    public static void at(Context context, long time, PendingIntent then) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        // Android 12 allows this only after a visit to its settings. There it may come up to an hour late.
        boolean exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms();
        if (exact) alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, time, then);
        else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, time, then);
    }
}
