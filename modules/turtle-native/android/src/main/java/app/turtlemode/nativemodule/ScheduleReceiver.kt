package app.turtlemode.nativemodule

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

  companion object {
    /** Only for someone who is really still there: screen on, same app in front. */
    fun checkStillInFront(context: Context, target: String) {
      ForegroundBus.attach(context)
      val power = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
      if (power?.isInteractive == false) return
      val usage = UsageReader(context)
      val front = ForegroundBus.lastForeground ?: usage.currentForegroundPackage()
      if (front != target) return
      // Android's own log has the last word where it can be read: a switch the
      // detector missed (a home screen that does not report itself) must not
      // put a pause over something else. Then report that switch instead.
      val since = System.currentTimeMillis() - ForegroundBus.lastForegroundAt + 2_000L
      val really = usage.currentForegroundPackage(since.coerceIn(10_000L, MAX_LOOK_BACK_MS))
      if (really != null && really != target && ForegroundBus.countsAsSwitch(really)) {
        ForegroundBus.publishForeground(really, "usage-stats")
        return
      }
      ForegroundBus.publishStillInFront(target)
    }

    private const val MAX_LOOK_BACK_MS = 60 * 60_000L
  }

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

    if (action == Scheduler.ACTION_CHECK) {
      if (context == null) return
      val target = intent.getStringExtra(Scheduler.EXTRA_PACKAGE) ?: return
      Scheduler(context).dropTimer()
      checkStillInFront(context, target)
      return
    }

    // Nudging the bus makes the next foreground event report unconditionally, so
    // a session that just started pauses the app already in front.
    ForegroundBus.reset()

    if (action == Scheduler.ACTION_DEEP_PAUSE_START && context != null) {
      ForegroundBus.attach(context)
      // Re-evaluate the app in front right now, so a Deep Pause that begins
      // while the user is already scrolling takes effect immediately.
      // With the screen off that waits until someone picks the phone up.
      val power = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
      val current = if (power?.isInteractive == false) null else UsageReader(context).currentForegroundPackage()
      if (current != null) ForegroundBus.publishForeground(current, "usage-stats")
    }
  }
}
