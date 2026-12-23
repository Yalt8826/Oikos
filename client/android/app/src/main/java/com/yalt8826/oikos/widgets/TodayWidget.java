package com.yalt8826.oikos.widgets;

import static com.yalt8826.oikos.widgets.Widgets.opening;
import static com.yalt8826.oikos.widgets.Widgets.views;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.util.SizeF;
import android.view.View;
import android.widget.RemoteViews;
import com.yalt8826.oikos.R;
import java.util.ArrayList;
import java.util.List;

/** Today's tasks. Drawn in docs/design/mockups/widgets.html, Today A. */
public class TodayWidget extends Widgets.Widget {
    private static final int SMALL = 250, BOX = 38;
    /** Android refuses a widget with too many pictures. */
    private static final int MOST = 40;
    private static final String END_DAY = "end-day";

    @Override
    RemoteViews draw(Context context, SizeF size, Widgets.Page page) {
        if (page == null) return Widgets.signedOut(context, size);
        Today today = page.today();
        if (today.tasks().isEmpty()) {
            String tomorrow = today.tomorrow() == 0 ? "" : today.tomorrow() + (today.tomorrow() == 1 ? " task " : " tasks ")
                + (page.night() ? "on " + today.nextWeekday() : "tomorrow");
            return page.night()
                ? Widgets.message(context, size, R.drawable.icon_tasks, "No tasks", tomorrow,
                    "Start " + today.nextWeekday(), END_DAY)
                : Widgets.message(context, size, R.drawable.icon_tasks, "Nothing for today", tomorrow, "Add a task", "new/task");
        }
        boolean small = size.getWidth() < SMALL;
        RemoteViews view = views(context, small ? R.layout.widget_today_small : R.layout.widget_today);
        float room = size.getWidth() - 2 * (small ? 15 : 16);
        (small ? Words.SMALL_TITLE : Words.TITLE).put(context, view, R.id.title, today.weekday(), R.color.text, room - 60);
        Words.COUNT.put(context, view, R.id.count, today.tasksDone() + (small ? "/" : " of ") + today.tasks().size(),
            R.color.tasks, 90);
        view.setOnClickPendingIntent(R.id.head, opening(context, "today"));
        if (!small) view.setOnClickPendingIntent(R.id.add, opening(context, "new/task"));

        List<Today.Task> tasks = new ArrayList<>(today.tasks());
        if (small) tasks.sort((a, b) -> Boolean.compare(a.done(), b.done())); // what is still to do comes first
        RemoteViews.RemoteCollectionItems.Builder rows =
            new RemoteViews.RemoteCollectionItems.Builder().setHasStableIds(true).setViewTypeCount(2);
        if (page.night()) rows.addItem(END_DAY.hashCode(), nextDay(context, today, small, room));
        for (int i = 0; i < Math.min(MOST, tasks.size()); i++) rows.addItem(tasks.get(i).id().hashCode(), row(context, page, tasks.get(i), i == 0 && !page.night(), small, room - BOX));
        view.setRemoteAdapter(R.id.list, rows.build());
        view.setPendingIntentTemplate(R.id.list, PendingIntent.getActivity(context, 0, new Intent(context, WidgetDoor.class),
            PendingIntent.FLAG_MUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        return view;
    }

    /** The day can be ended by hand. Never at one tap: there is no way back. */
    private static RemoteViews nextDay(Context context, Today today, boolean small, float room) {
        RemoteViews row = views(context, R.layout.widget_next_day);
        Words.QUIET.put(context, row, R.id.text, small ? "" : "It's past midnight", R.color.text_quiet, room - 180);
        Words.BUTTON.put(context, row, R.id.button, "Start " + today.nextWeekday(), R.color.text, Math.min(room, 180) - 30);
        row.setOnClickFillInIntent(R.id.words, new Intent().putExtra(WidgetDoor.PATH, END_DAY));
        return row;
    }

    private static RemoteViews row(Context context, Widgets.Page page, Today.Task task, boolean first, boolean small, float room) {
        String mark = page.mark(Tick.TASKS, task.id(), task.done());
        boolean stuck = mark.equals("stuck");
        RemoteViews row = views(context, small ? R.layout.widget_task_small : R.layout.widget_task);
        row.setViewVisibility(R.id.rule, first ? View.INVISIBLE : View.VISIBLE);
        Words.NAME.put(context, row, R.id.name, task.name(), task.done() ? R.color.text_quiet : R.color.text, room);
        if (!small) {
            String line = stuck ? "Didn't save. Open to retry" : mark.equals("queued") ? "Ticked, will sync when online" : task.line();
            Words.LINE.put(context, row, R.id.line, line, stuck ? R.color.problem : R.color.text_quiet, room);
        }
        boolean plain = mark.equals("done") || mark.equals("open");
        row.setInt(R.id.box, "setButtonDrawable", plain ? R.drawable.tick_task : Widgets.box(mark, 0, R.drawable.tick_tasks_queued));
        row.setCompoundButtonChecked(R.id.box, task.done());
        row.setContentDescription(R.id.box, "Done: " + task.name());
        row.setOnCheckedChangeResponse(R.id.box, RemoteViews.RemoteResponse.fromFillInIntent(
            WidgetEvents.tick(Tick.TASKS, task.id(), page.today().day().toString(), !task.done(), task.name())));
        row.setOnClickFillInIntent(R.id.words, new Intent().putExtra(WidgetDoor.PATH, stuck ? "today" : "task/" + task.id()));
        return row;
    }
}
