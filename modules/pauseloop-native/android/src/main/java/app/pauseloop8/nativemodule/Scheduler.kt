package app.pauseloop8.nativemodule

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.util.Log

/**
 * Alarms for Deep Pause windows and hard-block rules that start and end at a
 * wall-clock time.
 *
 * Exact alarms are used only where Android allows them without the special
 * permission; otherwise we set an inexact window, which is fine because a Deep
 * Pause starting a minute late is not a correctness problem. We never ask for
 * battery-optimisation exemptions to make this tighter.
 */
class Scheduler(private val context: Context) {

  companion object {
    const val ACTION_DEEP_PAUSE_START = "app.pauseloop8.DEEP_PAUSE_START"
    const val ACTION_DEEP_PAUSE_END = "app.pauseloop8.DEEP_PAUSE_END"
    const val EXTRA_ID = "id"
  }

  private val alarms: AlarmManager? =
    context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager

  fun scheduleDeepPause(id: String, startMs: Long, endMs: Long) {
    schedule(ACTION_DEEP_PAUSE_START, id, startMs)
    schedule(ACTION_DEEP_PAUSE_END, id, endMs)
  }

  fun cancelDeepPause(id: String) {
    cancel(ACTION_DEEP_PAUSE_START, id)
    cancel(ACTION_DEEP_PAUSE_END, id)
  }

  private fun schedule(action: String, id: String, atMs: Long) {
    val manager = alarms ?: return
    if (atMs <= System.currentTimeMillis()) return

    val pending = pendingIntent(action, id)
    try {
      if (manager.canScheduleExactAlarms()) {
        manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMs, pending)
      } else {
        // Inexact is acceptable here, and is the honest choice: the alternative
        // is asking the user for a permission this feature does not need.
        manager.setWindow(AlarmManager.RTC_WAKEUP, atMs, 60_000L, pending)
      }
    } catch (t: SecurityException) {
      Log.w(ForegroundBus.TAG, "Could not schedule $action for $id: ${t.message}")
    }
  }

  private fun cancel(action: String, id: String) {
    alarms?.cancel(pendingIntent(action, id))
  }

  private fun pendingIntent(action: String, id: String): PendingIntent {
    val intent = Intent(context, ScheduleReceiver::class.java).apply {
      this.action = action
      putExtra(EXTRA_ID, id)
      // The id must be part of the intent's identity, or two sessions would
      // share one alarm.
      data = android.net.Uri.parse("pauseloop8://$action/$id")
    }
    return PendingIntent.getBroadcast(
      context,
      "$action:$id".hashCode(),
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }
}
