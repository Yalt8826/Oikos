package com.yalt8826.oikos.widgets;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.text.TextPaint;
import android.text.TextUtils;
import android.util.DisplayMetrics;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import com.yalt8826.oikos.R;

/**
 * One line of text in one of the app's own faces, as a picture: a widget is drawn by the home screen,
 * which may not load fonts from an app. Screen readers get the words themselves. The picture is only the
 * shape, a quarter of the size of a coloured one: a widget may not hold more than one and a half screens.
 */
enum Words {
    TITLE(R.font.fraunces_semibold, 22),
    SMALL_TITLE(R.font.fraunces_semibold, 17),
    HABIT(R.font.fraunces_semibold, 16),
    NAME(R.font.source_sans_semibold, 16),
    BUTTON(R.font.source_sans_semibold, 15),
    LABEL(R.font.source_sans_semibold, 13),
    QUIET(R.font.source_sans, 13),
    LINE(R.font.plex_mono, 13),
    COUNT(R.font.plex_mono_semibold, 14);

    /** A title is made a little smaller before it is cut off. */
    private static final float SMALLEST = 0.86f;

    private final int font;
    private final float size;

    Words(int font, float size) {
        this.font = font;
        this.size = size;
    }

    /** Width: the room for it, in dp. What is longer ends in "…". Empty words take no room at all. */
    void put(Context context, RemoteViews view, int id, String words, int colour, float width) {
        view.setViewVisibility(id, words.isEmpty() ? View.GONE : View.VISIBLE);
        if (words.isEmpty()) return;
        DisplayMetrics screen = context.getResources().getDisplayMetrics();
        TextPaint paint = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
        paint.setTypeface(context.getResources().getFont(font));
        paint.setTextSize(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, size, screen)); // the text size of the phone
        float fits = width * screen.density / paint.measureText(words);
        if (font == R.font.fraunces_semibold && fits < 1) paint.setTextSize(paint.getTextSize() * Math.max(fits, SMALLEST));
        String shown = TextUtils.ellipsize(words, paint, width * screen.density, TextUtils.TruncateAt.END).toString();
        Paint.FontMetrics line = paint.getFontMetrics();
        Bitmap bitmap = Bitmap.createBitmap(screen, Math.max(1, (int) Math.ceil(paint.measureText(shown))),
            (int) Math.ceil(line.descent - line.ascent), Bitmap.Config.ALPHA_8);
        new Canvas(bitmap).drawText(shown, 0, -line.ascent, paint);
        view.setImageViewBitmap(id, bitmap);
        view.setInt(id, "setColorFilter", context.getColor(colour));
        view.setContentDescription(id, words);
    }
}
