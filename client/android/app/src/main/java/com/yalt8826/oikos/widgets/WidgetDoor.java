package com.yalt8826.oikos.widgets;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/**
 * Never seen. All taps in one list of a widget have to go to the same place, and only an activity may
 * open the app. So the taps on Today's list come here: a tick goes on to WidgetEvents, a name opens
 * its task.
 */
public class WidgetDoor extends Activity {
    static final String PATH = "path";

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        String path = getIntent().getStringExtra(PATH);
        if (path != null) startActivity(Widgets.open(this, path));
        else sendBroadcast(new Intent(this, WidgetEvents.class).setAction(WidgetEvents.TICK)
            .addFlags(Intent.FLAG_RECEIVER_FOREGROUND).putExtras(getIntent()));
        finish();
    }
}
