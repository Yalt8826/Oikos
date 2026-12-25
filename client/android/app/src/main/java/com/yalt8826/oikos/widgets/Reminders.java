package com.yalt8826.oikos.widgets;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import com.yalt8826.oikos.Alarms;
import com.yalt8826.oikos.R;
import java.time.ZonedDateTime;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Rings before an event, also while the app is closed: docs/adr/008-reminders.md. It goes by the widgets'
 * copy of the data. There is one alarm, for the next reminder of all. Android forgets it when the phone is
 * restarted, so it comes here then too.
 */
public class Reminders extends BroadcastReceiver {
    private static final String CHANNEL = "reminders", KNOWN = "known";
    private static final int ID = 2;
    /** How long it waits for news. After that it goes by what it knows. */
    private static final long PATIENCE = 5_000;

    @Override
    public void onReceive(Context context, Intent intent) {
        PendingResult busy = goAsync();
        new Thread(() -> {
            try {
                // It may have been deleted or moved on the PC a minute ago.
                Thread news = new Thread(() -> Server.fetch(context));
                news.start();
                news.join(PATIENCE);
            } catch (InterruptedException impossible) {
                throw new IllegalStateException(impossible);
            } finally {
                look(context, List.of());
                Widgets.redraw(context);
                busy.finish();
            }
        }).start();
    }

    /**
     * Rings for what has come, takes back what is over, moved or deleted, and plans the next. Written are the
     * events that were just changed in the app: when theirs is past already, nobody needs to hear of it.
     */
    static synchronized void look(Context context, Collection<String> written) {
        List<Reminder> due = List.of();
        ZonedDateTime now = ZonedDateTime.now(), next = null;
        boolean signedIn = false;
        try {
            JSONObject state = Copy.lastSeen(context);
            signedIn = state != null;
            if (signedIn) {
                due = Reminder.due(state, now);
                next = Reminder.next(state, now);
            }
        } catch (JSONException broken) {
            // The app hands over a new copy when it is opened.
        }
        SharedPreferences kept = context.getSharedPreferences("reminders", Context.MODE_PRIVATE);
        // Null right after signing in: those from before it are no news.
        Set<String> known = kept.getStringSet(KNOWN, null), keys = new HashSet<>();
        for (Reminder one : due) {
            keys.add(one.key());
            if (known != null && !known.contains(one.key()) && !written.contains(one.id())) ring(context, one);
        }
        NotificationManager notifications = context.getSystemService(NotificationManager.class);
        if (known != null) for (String key : known) if (!keys.contains(key)) notifications.cancel(key, ID);
        kept.edit().putStringSet(KNOWN, signedIn ? keys : null).commit();

        PendingIntent ring = PendingIntent.getBroadcast(context, 0, new Intent(context, Reminders.class), PendingIntent.FLAG_IMMUTABLE);
        if (next == null) context.getSystemService(AlarmManager.class).cancel(ring);
        else Alarms.at(context, next.toInstant().toEpochMilli(), ring);
    }

    private static void ring(Context context, Reminder one) {
        NotificationManager notifications = context.getSystemService(NotificationManager.class);
        NotificationChannel channel = new NotificationChannel(CHANNEL, context.getString(R.string.reminders),
            NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription(context.getString(R.string.reminders_about));
        channel.enableVibration(true);
        notifications.createNotificationChannel(channel); // does nothing when it is there
        notifications.notify(one.key(), ID, new Notification.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.icon_calendar)
            .setColor(context.getColor(R.color.calendar))
            .setContentTitle(one.title())
            .setContentText(one.text())
            .setContentIntent(Widgets.opening(context, "calendar/" + one.day()))
            .setCategory(Notification.CATEGORY_EVENT)
            .setAutoCancel(true)
            .build());
    }
}
