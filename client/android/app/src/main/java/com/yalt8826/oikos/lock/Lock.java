package com.yalt8826.oikos.lock;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ResolveInfo;
import android.provider.Settings;
import android.telecom.TelecomManager;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** What is closed, and when. Both stay on this phone: the server knows nothing of them. */
final class Lock {
    private static final String APPS = "apps", PLAN = "plan";
    /** Asked for with every app that is opened, so they are read only once. */
    private static Plan plan;
    private static Map<String, String> apps;

    private Lock() {}

    static synchronized Plan plan(Context context) {
        if (plan != null) return plan;
        try {
            String kept = kept(context).getString(PLAN, null);
            plan = kept == null ? Plan.NONE : Plan.from(kept);
        } catch (JSONException broken) {
            plan = Plan.NONE;
        }
        return plan;
    }

    static synchronized void hold(Context context, JSONArray held) throws JSONException {
        plan = plan(context).then(Plan.heldIn(held), System.currentTimeMillis());
        // At once, not some time later: it has to be there after the phone was switched off.
        kept(context).edit().putString(PLAN, plan.toJson()).commit();
        LockService.look();
    }

    /** Null: nothing is closed, and the list can be changed. */
    static Plan.Now now(Context context) {
        return plan(context).at(System.currentTimeMillis());
    }

    /** The names of the chosen apps, by package. */
    static synchronized Map<String, String> apps(Context context) {
        if (apps != null) return apps;
        apps = new LinkedHashMap<>();
        try {
            JSONObject kept = new JSONObject(kept(context).getString(APPS, "{}"));
            for (var ids = kept.keys(); ids.hasNext(); ) {
                String id = ids.next();
                apps.put(id, kept.getString(id));
            }
        } catch (JSONException broken) {
            apps.clear();
        }
        return apps;
    }

    /** False while it is closed: the list is for later then. */
    static synchronized boolean choose(Context context, Map<String, String> chosen) {
        if (now(context) != null) return false;
        Map<String, String> allowed = new LinkedHashMap<>(chosen);
        allowed.keySet().removeAll(neverClosed(context));
        kept(context).edit().putString(APPS, new JSONObject(allowed).toString()).commit();
        apps = allowed;
        LockService.look();
        return true;
    }

    /** OIKOS, the home screen, the phone for a call, and Settings, which has rules of its own. */
    static Set<String> neverClosed(Context context) {
        Set<String> never = new HashSet<>(settings(context));
        never.add(context.getPackageName());
        for (ResolveInfo home : context.getPackageManager().queryIntentActivities(home(), 0)) never.add(home.activityInfo.packageName);
        String phone = context.getSystemService(TelecomManager.class).getDefaultDialerPackage();
        if (phone != null) never.add(phone);
        return never;
    }

    /** Where the lock could be switched off. Usually one app, but a maker can split it. */
    static Set<String> settings(Context context) {
        Set<String> found = new HashSet<>();
        for (String page : List.of(Settings.ACTION_SETTINGS, Settings.ACTION_ACCESSIBILITY_SETTINGS)) {
            ComponentName opens = new Intent(page).resolveActivity(context.getPackageManager());
            if (opens != null) found.add(opens.getPackageName());
        }
        return found;
    }

    static Intent home() {
        return new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
    }

    /** Whether Android tells OIKOS which app is open. It can be taken away at any time. */
    static boolean allowed(Context context) {
        String on = Settings.Secure.getString(context.getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        ComponentName service = new ComponentName(context, LockService.class);
        List<ComponentName> all = new ArrayList<>();
        if (on != null) for (String one : on.split(":")) all.add(ComponentName.unflattenFromString(one));
        return all.contains(service);
    }

    private static SharedPreferences kept(Context context) {
        return context.getSharedPreferences("lock", Context.MODE_PRIVATE);
    }
}
