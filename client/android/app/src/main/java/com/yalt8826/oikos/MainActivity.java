package com.yalt8826.oikos;

import android.content.Intent;
import android.os.Bundle;
import android.os.Environment;
import androidx.activity.EdgeToEdge;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;
import com.yalt8826.oikos.lock.LockPlugin;
import com.yalt8826.oikos.widgets.WidgetsPlugin;
import java.io.File;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        registerPlugin(FocusPlugin.class);
        registerPlugin(LockPlugin.class);
        registerPlugin(UpdaterPlugin.class);
        registerPlugin(WidgetsPlugin.class);
        // Opened again from the list of recent apps, which is no new tap on a widget.
        boolean again = (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        if (again || savedInstanceState != null) getIntent().setData(null);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        if (savedInstanceState == null) forgetPhotos();
    }

    /** The camera leaves its full-size photos here. The app has made its own small copy by now. */
    private void forgetPhotos() {
        File folder = getExternalFilesDir(Environment.DIRECTORY_PICTURES);
        File[] photos = folder == null ? null : folder.listFiles();
        if (photos == null) return;
        long yesterday = System.currentTimeMillis() - 24 * 3600_000L;
        for (File photo : photos) if (photo.lastModified() < yesterday) photo.delete();
    }
}
