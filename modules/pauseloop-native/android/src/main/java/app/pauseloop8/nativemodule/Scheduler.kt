package app.pauseloop8.nativemodule

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Log

/**
 * Alarms for set times ("Deep Pause" in the code), which start and end at a
 * wall-clock time, and the timer for the end of a visit.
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
    const val ACTION_CHECK = "app.pauseloop8.CHECK"
    const val EXTRA_ID = "id"
    const val EXTRA_PACKAGE = "package"

    /** There is only ever one check waiting. */
    private const val CHECK_ID = "check"

    private val main = Handler(Looper.getMainLooper())
    private var waiting: Runnable? = null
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

  /**
   * At `atMs`, check whether `packageName` is still in front (the minutes in
   * one go are over, or a set time begins).
   *
   * The clock is a timer in our own process: the detector that keeps it alive
   * is running anyway while someone uses an app. An alarm alone is not enough:
   * since Android 12 one without the exact-alarm permission may be stretched by
   * up to ten minutes, which made 15 minutes come at 18 or even 25. The alarm stays behind it, for when Android closes the process.
   */
  fun scheduleCheck(packageName: String, atMs: Long) {
    val app = context.applicationContext
    main.post {
      waiting?.let { main.removeCallbacks(it) }
      val run = Runnable {
        waiting = null
        cancel(ACTION_CHECK, CHECK_ID)
        try {
          ScheduleReceiver.checkStillInFront(app, packageName)
        } catch (t: Throwable) {
          Log.w(ForegroundBus.TAG, "Check failed: ${t.message}")
        }
      }
      waiting = run
      main.postDelayed(run, (atMs - System.currentTimeMillis()).coerceAtLeast(0L))
    }
    schedule(ACTION_CHECK, CHECK_ID, atMs, packageName)
  }

  fun cancelCheck() {
    main.post {
      waiting?.let { main.removeCallbacks(it) }
      waiting = null
    }
    cancel(ACTION_CHECK, CHECK_ID)
  }

  /** The alarm was first (the timer sleeps with the phone): the timer is not needed any more. */
  fun dropTimer() {
    main.post {
      waiting?.let { main.removeCallbacks(it) }
      waiting = null
    }
  }

  private fun schedule(action: String, id: String, atMs: Long, packageName: String? = null) {
    val manager = alarms ?: return
    if (atMs <= System.currentTimeMillis()) return

    val pending = pendingIntent(action, id, packageName)
    try {
      // canScheduleExactAlarms() only exists from Android 12 (API 31); before
      // that exact alarms need no permission. minSdk is 28, so ask first.
      val exactAllowed = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || manager.canScheduleExactAlarms()
      if (exactAllowed) {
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

  private fun pendingIntent(action: String, id: String, packageName: String? = null): PendingIntent {
    val intent = Intent(context, ScheduleReceiver::class.java).apply {
      this.action = action
      putExtra(EXTRA_ID, id)
      if (packageName != null) putExtra(EXTRA_PACKAGE, packageName)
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
