package com.yalt8826.oikos.widgets;

import static com.yalt8826.oikos.widgets.Widgets.DP;
import static com.yalt8826.oikos.widgets.Widgets.views;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.util.SizeF;
import android.widget.RemoteViews;
import com.yalt8826.oikos.MainActivity;
import com.yalt8826.oikos.R;

/** One button on a small stack of three: a task, pulled down a meal, pushed up a note. */
public class AddWidget extends Widgets.Widget {
    private static final int LARGEST = 62;

    /** From the bottom to the top. */
    private enum Card {
        NOTE("Note", "new/note", R.drawable.card_note, R.drawable.widget_card_note),
        TASK("Task", "new/task", R.drawable.card_task, R.drawable.widget_card_task),
        MEAL("Meal", "new/meal", R.drawable.card_meal, R.drawable.widget_card_meal);

        final String label, path;
        final int icon, ground;

        Card(String label, String path, int icon, int ground) {
            this.label = label;
            this.path = path;
            this.icon = icon;
            this.ground = ground;
        }
    }

    @Override
    RemoteViews draw(Context context, SizeF size, Widgets.Page page) {
        float side = Math.min(LARGEST, Math.min(size.getWidth(), size.getHeight()) - 12);
        RemoteViews view = views(context, R.layout.widget_add);
        RemoteViews.RemoteCollectionItems.Builder cards =
            new RemoteViews.RemoteCollectionItems.Builder().setHasStableIds(true).setViewTypeCount(1);
        for (Card card : Card.values()) {
            RemoteViews one = views(context, R.layout.widget_add_card);
            one.setViewLayoutWidth(R.id.card, side, DP);
            one.setViewLayoutHeight(R.id.card, side, DP);
            one.setInt(R.id.card, "setBackgroundResource", card.ground);
            one.setImageViewResource(R.id.icon, card.icon);
            Words.LABEL.put(context, one, R.id.label, card.label, R.color.ink, side);
            one.setOnClickFillInIntent(R.id.card, new Intent().setData(Uri.parse("oikos://open/" + card.path)));
            cards.addItem(card.ordinal(), one);
        }
        view.setRemoteAdapter(R.id.stack, cards.build());
        view.setDisplayedChild(R.id.stack, Card.TASK.ordinal());
        view.setPendingIntentTemplate(R.id.stack, PendingIntent.getActivity(context, 1,
            new Intent(Intent.ACTION_VIEW).setClass(context, MainActivity.class), PendingIntent.FLAG_MUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        return view;
    }
}
