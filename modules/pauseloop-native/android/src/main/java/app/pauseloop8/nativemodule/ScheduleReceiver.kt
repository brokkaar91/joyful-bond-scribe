package app.pauseloop8.nativemodule

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.PowerManager
import android.util.Log

/**
 * Receives the Deep Pause alarms. The receiver itself does nothing clever: it
 * hands the event to the bus, and the TypeScript side decides what a session
 * starting or ending means.
 */
class ScheduleReceiver : BroadcastReceiver() {

  override fun onReceive(context: Context?, intent: Intent?) {
    // A receiver that throws crashes the app; an alarm is never worth that.
    try {
      handle(context, intent)
    } catch (t: Throwable) {
      Log.w(ForegroundBus.TAG, "Schedule alarm failed: ${t.message}")
    }
  }

  private fun handle(context: Context?, intent: Intent?) {
    val action = intent?.action ?: return
    val id = intent.getStringExtra(Scheduler.EXTRA_ID) ?: return
    Log.i(ForegroundBus.TAG, "Schedule fired: $action for $id")

    if (action == Scheduler.ACTION_DOOMSCROLL_CHECK) {
      if (context == null) return
      val target = intent.getStringExtra(Scheduler.EXTRA_PACKAGE) ?: return
      ForegroundBus.attach(context)
      // Only for someone who is really still there: screen on, same app in front.
      val power = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
      if (power?.isInteractive == false) return
      val front = ForegroundBus.lastForeground ?: UsageReader(context).currentForegroundPackage()
      if (front == target) ForegroundBus.publishDoomscroll(target)
      return
    }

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
