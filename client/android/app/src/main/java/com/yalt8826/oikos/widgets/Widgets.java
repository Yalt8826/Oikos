package com.yalt8826.oikos.widgets;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.SizeF;
import android.util.TypedValue;
import android.widget.RemoteViews;
import com.yalt8826.oikos.MainActivity;
import com.yalt8826.oikos.R;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONException;
import org.json.JSONObject;

/** Draws the widgets on the home screen, and sees to it that they are drawn again when it is time. */
final class Widgets {
    static final int DP = TypedValue.COMPLEX_UNIT_DIP;
    /** Those that show data. AddWidget does not, and is not drawn again with them. */
    private static final List<Class<? extends Widget>> ALL = List.of(HabitsWidget.class, TodayWidget.class);
    static final int NEWS = 1, SEND = 2;
    private static final long QUARTER = 15 * 60_000L;

    private Widgets() {}

    /** What they all have in common. */
    abstract static class Widget extends AppWidgetProvider {
        /** Page is null when nobody is signed in. */
        abstract RemoteViews draw(Context context, SizeF size, Page page);

        @Override
        public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
            redraw(context); // also after a restart of the phone and an update of the app
            sendLater(context);
        }

        @Override
        public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
            put(context, manager, id, Page.now(context));
        }

        @Override
        public void onDisabled(Context context) {
            if (!any(context)) context.getSystemService(JobScheduler.class).cancel(NEWS);
        }

        @SuppressWarnings("deprecation") // the newer getParcelableArrayList needs Android 13
        void put(Context context, AppWidgetManager manager, int id, Page page) {
            List<SizeF> sizes = manager.getAppWidgetOptions(id)
                .getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES);
            if (sizes == null || sizes.isEmpty()) return; // not on the screen yet; Android tells the size next
            Map<SizeF, RemoteViews> views = new HashMap<>();
            for (SizeF size : sizes) views.put(size, draw(context, size, page));
            manager.updateAppWidget(id, new RemoteViews(views));
        }
    }

    /** What there is to show: the day, whether it can be ended by hand, and how the ticks that wait are doing. */
    record Page(Today today, boolean night, JSONObject marks, List<Tick> ticks, boolean offline) {

        static Page now(Context context) {
            try {
                JSONObject state = Copy.state(context);
                if (state == null) return null;
                ZonedDateTime now = ZonedDateTime.now();
                Today today = Today.of(state, Today.dayOf(now, state));
                boolean night = today.day().isBefore(now.toLocalDate());
                return new Page(today, night, Copy.marks(context, today.day().toString()), Copy.ticks(context), Copy.offline(context));
            } catch (JSONException broken) {
                return null;
            }
        }

        /** "done", "open", "queued" or "stuck". A tick on its way for a moment only is simply done. */
        String mark(String kind, String id, boolean done) {
            for (Tick tick : ticks) {
                if (!tick.isFor(kind, id, today.day().toString())) continue;
                if (tick.is(Tick.REFUSED)) return "stuck";
                if (tick.is(Tick.WAITING) && done && offline) return "queued";
            }
            String inApp = marks.optString(id);
            return inApp.equals("stuck") || (done && inApp.equals("queued")) ? inApp : done ? "done" : "open";
        }
    }

    static boolean any(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        for (Class<?> widget : ALL) if (manager.getAppWidgetIds(new ComponentName(context, widget)).length > 0) return true;
        return false;
    }

    static void redraw(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        if (manager == null || !any(context)) return;
        Page page = Page.now(context);
        for (Class<? extends Widget> kind : ALL) {
            try {
                Widget widget = kind.getDeclaredConstructor().newInstance();
                for (int id : manager.getAppWidgetIds(new ComponentName(context, kind))) widget.put(context, manager, id, page);
            } catch (ReflectiveOperationException impossible) {
                throw new IllegalStateException(impossible);
            }
        }
        comeBack(context);
    }

    /** At midnight, when the day can be ended, at 04:00, when it ends, and four times an hour for what was changed elsewhere. */
    private static void comeBack(Context context) {
        LocalDateTime now = LocalDateTime.now(), morning = now.toLocalDate().atTime(4, 0, 5);
        LocalDateTime turn = now.isBefore(morning) ? morning : now.toLocalDate().plusDays(1).atTime(0, 0, 5);
        long at = turn.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
        PendingIntent newDay = PendingIntent.getBroadcast(context, 0,
            new Intent(context, WidgetEvents.class).setAction(WidgetEvents.NEW_DAY), PendingIntent.FLAG_IMMUTABLE);
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        // Android 12 allows this only after a visit to its settings. There it may come up to an hour late.
        boolean exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms();
        if (exact) alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, newDay);
        else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, newDay);

        JobScheduler jobs = context.getSystemService(JobScheduler.class);
        if (jobs.getPendingJob(NEWS) != null) return;
        jobs.schedule(new JobInfo.Builder(NEWS, new ComponentName(context, WidgetJob.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(QUARTER).build());
    }

    /** Has what waits sent once there is a connection. Does nothing when nothing waits. */
    static void sendLater(Context context) {
        JobScheduler jobs = context.getSystemService(JobScheduler.class);
        if (!Copy.waits(context) || Copy.token(context) == null) jobs.cancel(SEND);
        else if (jobs.getPendingJob(SEND) == null) {
            jobs.schedule(new JobInfo.Builder(SEND, new ComponentName(context, WidgetJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setMinimumLatency(10_000)
                .setBackoffCriteria(30_000, JobInfo.BACKOFF_POLICY_LINEAR).build());
        }
    }

    // --- Parts the widgets share

    /** Opens the app at one of the addresses App.tsx knows. */
    static Intent open(Context context, String path) {
        return new Intent(Intent.ACTION_VIEW, Uri.parse("oikos://open/" + path), context, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    }

    static PendingIntent opening(Context context, String path) {
        return PendingIntent.getActivity(context, 0, open(context, path), PendingIntent.FLAG_IMMUTABLE);
    }

    static RemoteViews views(Context context, int layout) {
        return new RemoteViews(context.getPackageName(), layout);
    }

    /** Instead of a list: one sentence, a quiet line, and one thing to do. */
    static RemoteViews message(Context context, SizeF size, int icon, String text, String under, String button, String path) {
        boolean narrow = size.getWidth() < 270;
        RemoteViews view = views(context, narrow ? R.layout.widget_message_narrow : R.layout.widget_message);
        view.setImageViewResource(R.id.icon, icon);
        float room = narrow ? size.getWidth() - 24 : size.getWidth() - 190;
        Words.NAME.put(context, view, R.id.text, text, R.color.text, room);
        Words.QUIET.put(context, view, R.id.under, under, R.color.text_quiet, room);
        Words.BUTTON.put(context, view, R.id.button, button, R.color.text, 120);
        view.setOnClickPendingIntent(android.R.id.background, opening(context, path));
        return view;
    }

    static RemoteViews signedOut(Context context, SizeF size) {
        return message(context, size, R.drawable.icon_tasks, "Sign in to see your day", "This phone was signed out", "Open OIKOS", "today");
    }

    static int box(String mark, int done, int queued) {
        return switch (mark) {
            case "done" -> done;
            case "queued" -> queued;
            case "stuck" -> R.drawable.tick_stuck;
            default -> R.drawable.tick_open;
        };
    }
}
