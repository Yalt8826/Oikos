package com.yalt8826.oikos;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.VibrationEffect;
import android.os.Vibrator;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Rings when a round or a break is over. The app sleeps while the phone is locked, so it hands over the
 * whole list at the start, and each bell sets the alarm for the next one.
 */
public class Bell extends BroadcastReceiver {
    private static final String CHANNEL = "rounds", LIST = "list";
    private static final int ID = 1;
    private static final long[] BUZZ = {0, 350, 200, 350};

    /** These instead of all from before. None: the rounds are over. */
    static void plan(Context context, JSONArray bells) {
        kept(context).edit().putString(LIST, bells.toString()).apply();
        setNext(context, bells);
        if (bells.length() == 0) hush(context);
    }

    /** What rang last has been seen. */
    static void hush(Context context) {
        context.getSystemService(NotificationManager.class).cancel(ID);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        try {
            Rung rung = Rung.at(System.currentTimeMillis(), new JSONArray(kept(context).getString(LIST, "[]")));
            kept(context).edit().putString(LIST, rung.left().toString()).apply();
            setNext(context, rung.left());
            if (rung.bell() != null) ring(context, rung.bell());
        } catch (JSONException broken) {
            kept(context).edit().clear().apply();
        }
    }

    /** Bell: the one that is due now, or null. Of several that were missed, the last one tells it all. */
    record Rung(JSONObject bell, JSONArray left) {
        static Rung at(long now, JSONArray bells) throws JSONException {
            JSONObject due = null;
            JSONArray left = new JSONArray();
            for (int i = 0; i < bells.length(); i++) {
                JSONObject bell = bells.getJSONObject(i);
                if (bell.getLong("at") <= now) due = bell;
                else left.put(bell);
            }
            return new Rung(due, left);
        }
    }

    private static void setNext(Context context, JSONArray bells) {
        PendingIntent ring = PendingIntent.getBroadcast(context, 0, new Intent(context, Bell.class), PendingIntent.FLAG_IMMUTABLE);
        JSONObject next = bells.optJSONObject(0);
        if (next == null) context.getSystemService(AlarmManager.class).cancel(ring);
        else Alarms.at(context, next.optLong("at"), ring);
    }

    private static void ring(Context context, JSONObject bell) {
        if (FocusPlugin.watched) { // the picture shows it already
            context.getSystemService(Vibrator.class).vibrate(VibrationEffect.createWaveform(BUZZ, -1));
            return;
        }
        NotificationManager notifications = context.getSystemService(NotificationManager.class);
        NotificationChannel channel = new NotificationChannel(CHANNEL, context.getString(R.string.rounds),
            NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription(context.getString(R.string.rounds_about));
        channel.enableVibration(true);
        channel.setVibrationPattern(BUZZ);
        notifications.createNotificationChannel(channel); // does nothing when it is there
        Intent voyage = new Intent(Intent.ACTION_VIEW, Uri.parse("oikos://open/voyage"), context, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        notifications.notify(ID, new Notification.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.icon_tasks)
            .setColor(context.getColor(R.color.tasks))
            .setContentTitle(bell.optString("title"))
            .setContentText(bell.optString("text"))
            .setContentIntent(PendingIntent.getActivity(context, 0, voyage, PendingIntent.FLAG_IMMUTABLE))
            .setCategory(Notification.CATEGORY_ALARM)
            .setAutoCancel(true)
            .build());
    }

    private static SharedPreferences kept(Context context) {
        return context.getSharedPreferences("bells", Context.MODE_PRIVATE);
    }
}
