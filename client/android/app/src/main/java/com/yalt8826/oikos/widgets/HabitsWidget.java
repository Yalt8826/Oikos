package com.yalt8826.oikos.widgets;

import static com.yalt8826.oikos.widgets.Widgets.DP;
import static com.yalt8826.oikos.widgets.Widgets.opening;
import static com.yalt8826.oikos.widgets.Widgets.views;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.util.SizeF;
import android.view.View;
import android.widget.RemoteViews;
import com.yalt8826.oikos.R;
import java.util.List;

/**
 * The habits side by side, each a button with its last weeks. Drawn in docs/design/mockups/widgets.html,
 * Habits B. From the fourth on they scroll sideways.
 *
 * <p>Android only lets a widget scroll up and down, so that list lies on its side, turned a quarter, and
 * what is in it is turned back. It is also laid out twice as large and shown at half its size: it then
 * feels a finger move twice as far, and starts to scroll before the home screen turns its page.
 */
public class HabitsWidget extends Widgets.Widget {
    private static final int EDGE = 5, INSIDE = 18, NARROWEST = 108, LOWEST = 148, SMALL = 230, BOX = 28;
    /** Android refuses a widget with too many pictures. */
    private static final int MOST = 20;
    /** A bit of the next one shows that there are more. */
    private static final float PEEK = 0.25f;

    @Override
    RemoteViews draw(Context context, SizeF size, Widgets.Page page) {
        if (page == null) return Widgets.signedOut(context, size);
        List<Today.Habit> habits = shown(page);
        if (habits.isEmpty()) {
            return Widgets.message(context, size, R.drawable.icon_laurel, "No habits yet", "", "Add a habit", "new/habit");
        }
        if (size.getWidth() < SMALL || size.getHeight() < LOWEST) return small(context, size, page);

        float room = size.getWidth() - 2 * EDGE;
        int fit = Math.max(1, (int) (room / NARROWEST));
        RemoteViews view = views(context, R.layout.widget_habits);
        // Always both: the home screen keeps the old views and only changes what it is told.
        boolean allFit = habits.size() <= fit;
        view.setViewVisibility(R.id.row, allFit ? View.VISIBLE : View.GONE);
        view.setViewVisibility(R.id.list, allFit ? View.GONE : View.VISIBLE);
        if (allFit) {
            view.removeAllViews(R.id.row);
            float width = room / habits.size();
            for (int i = 0; i < habits.size(); i++) {
                RemoteViews tile = views(context, R.layout.widget_habit);
                fill(context, page, tile, habits.get(i), i, width, size.getHeight());
                // Each needs its own number, or they would all tick the same habit.
                tile.setOnClickPendingIntent(R.id.tile, PendingIntent.getBroadcast(context, i + 1,
                    new Intent(context, WidgetEvents.class).setAction(WidgetEvents.TICK).addFlags(Intent.FLAG_RECEIVER_FOREGROUND)
                        .putExtras(tick(page, habits.get(i))),
                    PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
                view.addView(R.id.row, tile);
            }
            return view;
        }
        view.setViewLayoutWidth(R.id.list, 2 * size.getHeight(), DP);
        view.setViewLayoutHeight(R.id.list, 2 * size.getWidth(), DP);
        float width = size.getWidth() / (fit + PEEK);
        RemoteViews.RemoteCollectionItems.Builder items =
            new RemoteViews.RemoteCollectionItems.Builder().setHasStableIds(true).setViewTypeCount(1);
        for (int i = 0; i < habits.size(); i++) {
            RemoteViews item = views(context, R.layout.widget_habit_turned);
            item.setViewLayoutHeight(R.id.turned, 2 * width, DP);
            item.setViewLayoutHeight(R.id.tile, size.getHeight(), DP);
            fill(context, page, item, habits.get(i), i, width, size.getHeight());
            item.setOnClickFillInIntent(R.id.tile, tick(page, habits.get(i)));
            items.addItem(habits.get(i).id().hashCode(), item);
        }
        view.setRemoteAdapter(R.id.list, items.build());
        view.setPendingIntentTemplate(R.id.list, ticks(context));
        return view;
    }

    private static List<Today.Habit> shown(Widgets.Page page) {
        List<Today.Habit> all = page.today().habits();
        return all.subList(0, Math.min(MOST, all.size()));
    }

    private static void fill(Context context, Widgets.Page page, RemoteViews tile, Today.Habit habit, int index, float width, float height) {
        String mark = page.mark(Tick.HABITS, habit.id(), habit.done());
        tile.setViewLayoutWidth(R.id.tile, width, DP);
        tile.setViewVisibility(R.id.rule, index == 0 ? View.INVISIBLE : View.VISIBLE);
        boolean wide = width > 160;
        words(context, tile, habit, mark, wide, width - INSIDE);
        tile.setImageViewBitmap(R.id.days, Squares.draw(context, habit, page.today().day(), mark, width - INSIDE, height - 76));
    }

    private static void words(Context context, RemoteViews tile, Today.Habit habit, String mark, boolean wide, float room) {
        boolean stuck = mark.equals("stuck");
        String line = stuck ? (wide ? "Didn't save. Open OIKOS" : "Didn't save") : mark.equals("queued") ? "Will sync"
            : wide ? habit.line() : habit.brief();
        Words.HABIT.put(context, tile, R.id.name, habit.name(), R.color.text, room);
        Words.QUIET.put(context, tile, R.id.line, line, stuck ? R.color.problem : R.color.text_quiet, room - BOX);
        tile.setImageViewResource(R.id.box, Widgets.box(mark, R.drawable.tick_habits_done, R.drawable.tick_habits_queued));
        tile.setContentDescription(R.id.tile, habit.name() + ", " + habit.line() + (habit.done() ? ". Ticked today" : ". Tick for today"));
    }

    private static RemoteViews small(Context context, SizeF size, Widgets.Page page) {
        List<Today.Habit> habits = shown(page);
        RemoteViews view = views(context, R.layout.widget_habits_small);
        float room = size.getWidth() - 2 * 15;
        Words.SMALL_TITLE.put(context, view, R.id.title, "Habits", R.color.habits, room - 40);
        long all = page.today().habitsInAll();
        Words.COUNT.put(context, view, R.id.count, all == 0 ? "0" : page.today().habitsDone() + "/" + all, R.color.habits, 40);
        view.setOnClickPendingIntent(R.id.head, opening(context, "habits"));
        RemoteViews.RemoteCollectionItems.Builder rows =
            new RemoteViews.RemoteCollectionItems.Builder().setHasStableIds(true).setViewTypeCount(1);
        for (int i = 0; i < habits.size(); i++) {
            Today.Habit habit = habits.get(i);
            RemoteViews row = views(context, R.layout.widget_habit_row);
            row.setViewVisibility(R.id.rule, i == 0 ? View.INVISIBLE : View.VISIBLE);
            words(context, row, habit, page.mark(Tick.HABITS, habit.id(), habit.done()), false, room - BOX);
            row.setOnClickFillInIntent(R.id.tile, tick(page, habit));
            rows.addItem(habit.id().hashCode(), row);
        }
        view.setRemoteAdapter(R.id.list, rows.build());
        view.setPendingIntentTemplate(R.id.list, ticks(context));
        return view;
    }

    private static Intent tick(Widgets.Page page, Today.Habit habit) {
        return WidgetEvents.tick(Tick.HABITS, habit.id(), page.today().day().toString(), !habit.done(), habit.name());
    }

    private static PendingIntent ticks(Context context) {
        return PendingIntent.getBroadcast(context, 0,
            new Intent(context, WidgetEvents.class).setAction(WidgetEvents.TICK).addFlags(Intent.FLAG_RECEIVER_FOREGROUND),
            PendingIntent.FLAG_MUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }
}
