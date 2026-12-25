package com.yalt8826.oikos.widgets;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

/** A tick on a widget, and a new day: at midnight and 04:00, or because the clock was set. */
public class WidgetEvents extends BroadcastReceiver {
    static final String TICK = "com.yalt8826.oikos.TICK", NEW_DAY = "com.yalt8826.oikos.NEW_DAY";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (!TICK.equals(intent.getAction())) {
            Reminders.look(context, List.of());
            Widgets.redraw(context);
            return;
        }
        Tick tick = tickIn(intent);
        if (tick.id() == null || tick.day() == null) return;
        Copy.add(context, tick);
        Widgets.redraw(context); // shown before it is sent
        Widgets.sendLater(context); // in case the next lines are cut short
        PendingResult busy = goAsync();
        new Thread(() -> {
            try {
                Server.send(context);
                Widgets.sendLater(context);
                Widgets.redraw(context);
            } finally {
                busy.finish();
            }
        }).start();
    }

    static Intent tick(String kind, String id, String day, boolean on, String name) {
        return new Intent().putExtra("kind", kind).putExtra("id", id).putExtra("day", day).putExtra("on", on)
            .putExtra("name", name);
    }

    private static Tick tickIn(Intent intent) {
        // A tick box says itself how it stands now.
        boolean on = intent.getBooleanExtra(RemoteViews.EXTRA_CHECKED, intent.getBooleanExtra("on", true));
        String now = Instant.now().truncatedTo(ChronoUnit.SECONDS).toString();
        return new Tick(intent.getStringExtra("kind"), intent.getStringExtra("id"), intent.getStringExtra("day"), on, now,
            String.valueOf(intent.getStringExtra("name")), Tick.WAITING);
    }
}
