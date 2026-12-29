package com.yalt8826.oikos.lock;

import android.accessibilityservice.AccessibilityService;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Handler;
import android.os.Looper;
import android.view.accessibility.AccessibilityEvent;
import java.util.List;
import java.util.Set;

/**
 * Hears which app is opened, and puts the lock in front of a closed one. Android starts it with the phone once it was
 * allowed. It is told the name of the app and of its page, and nothing of what is on the screen: res/xml/lock_service.xml
 */
public class LockService extends AccessibilityService {
    /** Pages of Settings that other apps need, and where nothing can be switched off. */
    private static final List<String> HARMLESS = List.of(
        ".FallbackHome", // for a moment after the phone was started
        ".password.Confirm", // a bank that asks for the PIN of the phone
        ".bluetooth.BluetoothPairing", ".bluetooth.BluetoothKeyMissing",
        ".panel.SettingsPanel", ".wifi.WifiDialog", ".wifi.NetworkRequestDialog", ".wifi.WifiNoInternetDialog",
        ".sim.SimDialog", ".nfc.PaymentDefaultDialog");

    private static LockService running;

    private final Handler clock = new Handler(Looper.getMainLooper());
    private final Runnable lookAgain = this::lookAgain;
    private final BroadcastReceiver wakes = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            lookAgain();
        }
    };
    private Set<String> settings = Set.of();
    /** The app that is open, and its page. */
    private String app = "", page = "";

    /** Something about the lock has changed. */
    static void look() {
        LockService service = running;
        if (service != null) service.clock.post(service.lookAgain);
    }

    @Override
    protected void onServiceConnected() {
        running = this;
        settings = Lock.settings(this);
        // Its own clock stands still while the phone sleeps.
        IntentFilter waking = new IntentFilter(Intent.ACTION_SCREEN_ON);
        waking.addAction(Intent.ACTION_USER_PRESENT);
        waking.addAction(Intent.ACTION_TIME_CHANGED);
        registerReceiver(wakes, waking);
        lookAgain();
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED || event.getPackageName() == null) return;
        String from = event.getPackageName().toString();
        String name = String.valueOf(event.getClassName());
        // The keyboard and the panel at the top lie over an app that stays open. Theirs are plain windows, without a page.
        if (!name.startsWith("android.")) {
            app = from;
            page = name;
        } else if (!from.equals(app)) {
            // A window over another app, like a chat head: closed as well, but the app below is still the open one.
            if (isClosed(from, name)) LockActivity.show(this, from);
            return;
        }
        if (isClosed(app, page)) LockActivity.show(this, app);
    }

    /** At the start of a round the app may be open already, from the break. */
    private void lookAgain() {
        clock.removeCallbacks(lookAgain);
        Plan.Now now = Lock.now(this);
        if (now == null) return;
        if (now.until() != Plan.NO_END) clock.postDelayed(lookAgain, now.until() - System.currentTimeMillis() + 20);
        if (isClosed(app, page)) LockActivity.show(this, app);
    }

    private boolean isClosed(String app, String page) {
        Plan.Now now = Lock.now(this);
        if (now == null || Lock.apps(this).isEmpty()) return false;
        // Also in a break: switched off then, the next round would close nothing.
        if (settings.contains(app)) return HARMLESS.stream().noneMatch(page::contains);
        // The page behind Android's warning about apps like this one, with a button that switches them off.
        if (page.contains(".safetycenter.")) return true;
        return now.closesApps() && Lock.apps(this).containsKey(app);
    }

    @Override
    public void onInterrupt() {}

    @Override
    public void onDestroy() {
        if (running == this) {
            running = null;
            clock.removeCallbacksAndMessages(null);
            unregisterReceiver(wakes);
        }
        super.onDestroy();
    }
}
