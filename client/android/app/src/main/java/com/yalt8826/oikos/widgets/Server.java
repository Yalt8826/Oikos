package com.yalt8826.oikos.widgets;

import android.content.Context;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONException;
import org.json.JSONObject;

/** Sends the ticks of the widgets and fetches news, while the app is closed. Not on the main thread. */
final class Server {
    /** A tick's own receiver may take ten seconds in all. */
    private static final int PATIENCE = 4_000;

    private Server() {}

    /** Sends what waits, in order. Without a connection it stays, for the next time. */
    static synchronized void send(Context context) {
        for (Tick tick : Copy.ticks(context)) {
            if (!tick.is(Tick.WAITING)) continue;
            try {
                int status = ask(context, tick.on() ? "PUT" : "DELETE", tick.path()).status;
                if (status == 401) Copy.signedOut(context);
                else if (status == 429 || status >= 500) throw new IOException("Not now");
                else if (status >= 400) Copy.refused(context, tick);
                else Copy.saved(context, tick);
                if (status == 401) return;
            } catch (IOException | JSONException unreachable) {
                Copy.offline(context, true);
                return;
            }
        }
        Copy.offline(context, false);
    }

    /** Leaves everything as it is when there is no connection. */
    static synchronized void fetch(Context context) {
        if (Copy.token(context) == null || Copy.appWaits(context)) return;
        try {
            Answer news = ask(context, "GET", "/changes/last");
            if (news.status == 401) Copy.signedOut(context);
            if (news.status != 200) return;
            long last = new JSONObject(news.text).getLong("last");
            if (last == Copy.heard(context)) return; // the usual answer, and a short one
            Answer answer = ask(context, "GET", "/state");
            if (answer.status == 200) Copy.refresh(context, new JSONObject(answer.text), last);
        } catch (IOException | JSONException unreachable) {
            // The next time will do.
        }
    }

    private record Answer(int status, String text) {}

    private static Answer ask(Context context, String method, String path) throws IOException {
        URL url = new URL(Copy.server(context) + "/api" + path);
        HttpURLConnection connection = (HttpURLConnection) url.openConnection();
        try {
            connection.setRequestMethod(method);
            connection.setConnectTimeout(PATIENCE);
            connection.setReadTimeout(PATIENCE);
            connection.setInstanceFollowRedirects(false);
            connection.setRequestProperty("Authorization", "Bearer " + Copy.token(context));
            int status = connection.getResponseCode();
            String type = connection.getContentType();
            // A login page of some Wi-Fi, or a proxy's error page, is not our server's answer.
            if (type == null || !type.contains("application/json")) throw new IOException("Not our server");
            try (InputStream in = status < 400 ? connection.getInputStream() : connection.getErrorStream()) {
                return new Answer(status, in == null ? "" : text(in));
            }
        } finally {
            connection.disconnect();
        }
    }

    private static String text(InputStream in) throws IOException {
        ByteArrayOutputStream all = new ByteArrayOutputStream();
        byte[] part = new byte[16_384];
        for (int read; (read = in.read(part)) > 0; ) all.write(part, 0, read);
        return all.toString(StandardCharsets.UTF_8.name());
    }
}
