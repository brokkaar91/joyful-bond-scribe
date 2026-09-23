package app.pauseloop8.nativemodule

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log

/**
 * Receives the Deep Pause alarms. The receiver itself does nothing clever: it
 * hands the event to the bus, and the TypeScript side decides what a session
 * starting or ending means.
 */
class ScheduleReceiver : BroadcastReceiver() {

  override fun onReceive(context: Context?, intent: Intent?) {
    val action = intent?.action ?: return
    val id = intent.getStringExtra(Scheduler.EXTRA_ID) ?: return
    Log.i(ForegroundBus.TAG, "Schedule fired: $action for $id")

    // Nudging the bus makes the next foreground event report unconditionally, so
    // a session that just started pauses the app already in front.
    ForegroundBus.reset()

    if (action == Scheduler.ACTION_DEEP_PAUSE_START && context != null) {
      ForegroundBus.attach(context)
      // Re-evaluate the app in front right now, so a Deep Pause that begins
      // while the user is already scrolling takes effect immediately.
      val current = UsageReader(context).currentForegroundPackage()
      if (current != null) ForegroundBus.publishForeground(current, "usage-stats")
    }
  }
}
