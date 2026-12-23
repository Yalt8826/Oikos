package com.yalt8826.oikos;

import android.content.Intent;
import android.net.Uri;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;

/**
 * Downloads a new version and hands it to Android's installer, which asks the user and refuses
 * anything not signed with the key of the installed app.
 */
@CapacitorPlugin(name = "Updater")
public class UpdaterPlugin extends Plugin {

    @PluginMethod
    public void install(PluginCall call) {
        String url = call.getString("url");
        // Its own thread: Capacitor runs every plugin on one, and ticks buzz meanwhile.
        new Thread(() -> {
            try {
                show(download(new URL(url)));
                call.resolve();
            } catch (IOException | RuntimeException error) {
                call.reject("The download didn't work.", error);
            }
        }).start();
    }

    private File download(URL url) throws IOException {
        // The only folder the installer may read from: res/xml/file_paths.xml
        File folder = new File(getContext().getCacheDir(), "updates");
        Files.createDirectories(folder.toPath());
        File apk = new File(folder, "oikos.apk");
        HttpURLConnection connection = (HttpURLConnection) url.openConnection();
        connection.setConnectTimeout(15_000);
        connection.setReadTimeout(30_000);
        try (InputStream in = connection.getInputStream()) {
            Files.copy(in, apk.toPath(), StandardCopyOption.REPLACE_EXISTING);
        } finally {
            connection.disconnect();
        }
        return apk;
    }

    private void show(File apk) {
        String provider = getContext().getPackageName() + ".fileprovider";
        Uri uri = FileProvider.getUriForFile(getContext(), provider, apk);
        Intent install = new Intent(Intent.ACTION_VIEW)
            .setDataAndType(uri, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(install);
    }
}
