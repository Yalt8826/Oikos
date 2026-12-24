package com.yalt8826.oikos.widgets;

import static com.yalt8826.oikos.widgets.Widgets.DP;
import static com.yalt8826.oikos.widgets.Widgets.views;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.util.SizeF;
import android.widget.RemoteViews;
import com.yalt8826.oikos.MainActivity;
import com.yalt8826.oikos.R;

/**
 * One button on a small stack of three: a task, a meal and a note. A swipe in any direction puts the front one at
 * the back, or fetches it from there, without an end.
 *
 * <p>Android's stack only feels a finger move up and down. So it lies turned by an eighth, where a swipe sideways is
 * partly one up or down as well, and its cards are turned back. It is also laid out larger than it is shown, for
 * the same reason as the list in {@link HabitsWidget}: it moves before the home screen turns its page. At three
 * times the first swipe was often missed, at five it was not.
 */
public class AddWidget extends Widgets.Widget {
    private static final int LARGEST = 62;
    /** As in widget_add.xml, where it is shown at a fifth, and in widget_add_card.xml. */
    private static final int LARGER = 5;
    /** A card that is turned by an eighth needs this much more room. */
    private static final float TURNED = 1.42f;
    /** The rest of the stack's room is for the cards behind; Android sets it. */
    private static final float FRONT = 0.9f;

    /**
     * Each card is in the stack twice. When a stack without an end is drawn again, Android empties the cards from the
     * end of the list on (AdapterViewAnimator.refreshChildren), and with three of them that is one you can see.
     */
    private static final int ROUNDS = 2;

    /** In the order they come round. */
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

    /** Nothing on it comes from the data. Drawn only when Android asks, it stays on the card it was left on. */
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) put(context, manager, id, null);
    }

    @Override
    RemoteViews draw(Context context, SizeF size, Widgets.Page page) {
        float side = Math.min(LARGEST, Math.min(size.getWidth(), size.getHeight()) - 12);
        float room = side * TURNED * LARGER;
        RemoteViews view = views(context, R.layout.widget_add);
        view.setViewLayoutWidth(R.id.stack, room / FRONT, DP);
        view.setViewLayoutHeight(R.id.stack, room / FRONT, DP);
        RemoteViews.RemoteCollectionItems.Builder cards =
            new RemoteViews.RemoteCollectionItems.Builder().setHasStableIds(true).setViewTypeCount(1);
        for (int i = 0; i < ROUNDS * Card.values().length; i++) {
            Card card = Card.values()[i % Card.values().length];
            RemoteViews one = views(context, R.layout.widget_add_card);
            one.setViewLayoutWidth(R.id.turned, room, DP);
            one.setViewLayoutHeight(R.id.turned, room, DP);
            one.setViewLayoutWidth(R.id.card, side, DP);
            one.setViewLayoutHeight(R.id.card, side, DP);
            one.setInt(R.id.card, "setBackgroundResource", card.ground);
            one.setImageViewResource(R.id.icon, card.icon);
            Words.LABEL.put(context, one, R.id.label, card.label, R.color.ink, side);
            one.setOnClickFillInIntent(R.id.turned, new Intent().setData(Uri.parse("oikos://open/" + card.path)));
            cards.addItem(i, one);
        }
        view.setRemoteAdapter(R.id.stack, cards.build());
        view.setDisplayedChild(R.id.stack, Card.TASK.ordinal());
        view.setPendingIntentTemplate(R.id.stack, PendingIntent.getActivity(context, 1,
            new Intent(Intent.ACTION_VIEW).setClass(context, MainActivity.class), PendingIntent.FLAG_MUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        return view;
    }
}
