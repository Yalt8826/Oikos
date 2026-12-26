package com.yalt8826.oikos.widgets;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.util.DisplayMetrics;
import com.yalt8826.oikos.R;
import java.time.LocalDate;

/** A square for every day of the last weeks, a column for each week. As in the app: parts/grid.ts. */
final class Squares {
    /** Of the space between two squares' corners; the app has 9.4 of 12.6. */
    private static final float SQUARE = 9.4f / 12.6f, ROUND = 2.5f / 12.6f;
    private static final float RING = 3, SMALLEST = 10, LARGEST = 18;
    private static final int AT_LEAST = 8, AT_MOST = 26;

    private Squares() {}

    /** Width and height: the room there is, in dp. It takes what it needs of that. */
    static Bitmap draw(Context context, Today.Habit habit, LocalDate today, String mark, float width, float height) {
        float byHeight = (height - 2 * RING) / 7, byWidth = (width - 2 * RING) / AT_LEAST;
        float step = Math.max(SMALLEST, Math.min(LARGEST, Math.min(byHeight, Math.max(byWidth, 12.6f))));
        int weeks = Math.max(1, Math.min(AT_MOST, (int) ((width - 2 * RING + step * (1 - SQUARE)) / step)));
        float side = step * SQUARE, round = step * ROUND;

        DisplayMetrics screen = context.getResources().getDisplayMetrics();
        Bitmap bitmap = Bitmap.createBitmap(screen, Math.round((weeks * step - step + side + 2 * RING) * screen.density),
            Math.round((6 * step + side + 2 * RING) * screen.density), Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        canvas.scale(screen.density, screen.density);
        canvas.translate(RING, RING);
        Paint full = new Paint(Paint.ANTI_ALIAS_FLAG), line = new Paint(Paint.ANTI_ALIAS_FLAG);
        full.setColor(context.getColor(R.color.habits));
        line.setStyle(Paint.Style.STROKE);

        LocalDate monday = today.minusDays(Today.weekday(today)).minusWeeks(weeks - 1);
        for (LocalDate day = monday; day.isBefore(monday.plusWeeks(weeks)); day = day.plusDays(1)) {
            long n = day.toEpochDay() - monday.toEpochDay();
            float x = (n / 7) * step, y = (n % 7) * step;
            boolean isToday = day.equals(today), isAhead = day.isAfter(today);
            // Of the days still to come only the set ones are drawn.
            if (isAhead && !habit.ahead().contains(day.toString())) continue;
            if (habit.days().contains(day.toString())) {
                // Half there while it waits for a connection.
                full.setAlpha(isToday && mark.equals("queued") ? 115 : 255);
                canvas.drawRoundRect(x, y, x + side, y + side, round, round, full);
            } else {
                line.setStrokeWidth(1);
                line.setColor(context.getColor(isAhead ? R.color.habits : R.color.edge));
                canvas.drawRoundRect(x + .5f, y + .5f, x + side - .5f, y + side - .5f, round, round, line);
            }
            if (!isToday) continue;
            line.setColor(context.getColor(mark.equals("stuck") ? R.color.problem : R.color.text));
            line.setStrokeWidth(1.6f);
            canvas.drawRoundRect(x - 2, y - 2, x + side + 2, y + side + 2, round + 1.5f, round + 1.5f, line);
        }
        return bitmap;
    }
}
