package com.yalt8826.oikos.widgets;

import android.app.job.JobParameters;
import android.app.job.JobService;
import java.util.List;

/** With a connection: sends the ticks that wait, and looks for what was changed elsewhere. */
public class WidgetJob extends JobService {

    @Override
    public boolean onStartJob(JobParameters job) {
        new Thread(() -> {
            Server.send(this);
            Server.fetch(this);
            Reminders.look(this, List.of());
            Widgets.redraw(this);
            // The one for news comes back by itself.
            jobFinished(job, job.getJobId() == Widgets.SEND && Copy.waits(this) && Copy.token(this) != null);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters job) {
        return true; // the connection went away meanwhile
    }
}
