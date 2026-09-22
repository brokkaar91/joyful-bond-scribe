package app.pauseloop8.nativemodule

import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context

/**
 * Reads the user's OWN screen-time totals from UsageStatsManager.
 *
 * We use queryEvents rather than queryUsageStats: the aggregated buckets are
 * rounded to the interval and do not respect local midnight, while events let us
 * add up real foreground stretches and attribute each one to the calendar day it
 * actually happened on — including the 23- and 25-hour days around DST.
 */
class UsageReader(private val context: Context) {

  private val manager: UsageStatsManager? =
    context.getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager

  /**
   * Total foreground milliseconds per package between `startMs` and `endMs`.
   *
   * A session that was still open when the window ended is counted up to the
   * end of the window, not discarded — otherwise "today" would always be
   * missing whatever app is open right now.
   */
  fun totals(startMs: Long, endMs: Long): Map<String, Long> {
    val usage = manager ?: return emptyMap()
    val totals = HashMap<String, Long>()
    val openedAt = HashMap<String, Long>()

    val events = usage.queryEvents(startMs, endMs)
    val event = UsageEvents.Event()

    while (events.hasNextEvent()) {
      events.getNextEvent(event)
      val pkg = event.packageName ?: continue

      when (event.eventType) {
        UsageEvents.Event.ACTIVITY_RESUMED -> openedAt[pkg] = event.timeStamp

        UsageEvents.Event.ACTIVITY_PAUSED, UsageEvents.Event.ACTIVITY_STOPPED -> {
          val start = openedAt.remove(pkg)
          if (start != null && event.timeStamp > start) {
            totals[pkg] = (totals[pkg] ?: 0L) + (event.timeStamp - start)
          } else {
            // The app was already in front when the window opened, so the
            // resume event is outside our range.
            totals[pkg] = (totals[pkg] ?: 0L) + (event.timeStamp - startMs).coerceAtLeast(0L)
          }
        }
      }
    }

    // Whatever is still open at the end of the window counts up to the end.
    for ((pkg, start) in openedAt) {
      if (endMs > start) totals[pkg] = (totals[pkg] ?: 0L) + (endMs - start)
    }

    return totals
  }

  /**
   * The package most recently brought to the foreground, for the fallback
   * detector. Null when usage access has not been granted.
   */
  fun currentForegroundPackage(lookbackMs: Long = 10_000L): String? {
    val usage = manager ?: return null
    val now = System.currentTimeMillis()
    val events = usage.queryEvents(now - lookbackMs, now)
    val event = UsageEvents.Event()

    var latest: String? = null
    var latestAt = 0L
    while (events.hasNextEvent()) {
      events.getNextEvent(event)
      if (event.eventType == UsageEvents.Event.ACTIVITY_RESUMED && event.timeStamp >= latestAt) {
        latestAt = event.timeStamp
        latest = event.packageName
      }
    }
    return latest
  }

  /** True when usage access is granted; queryEvents returns nothing without it. */
  fun hasPermission(): Boolean {
    val usage = manager ?: return false
    val now = System.currentTimeMillis()
    val events = usage.queryEvents(now - 60_000L, now)
    // A granted permission normally yields at least one event in a minute of
    // real use; an empty result on a freshly booted device is indistinguishable,
    // so the module also checks AppOpsManager (see PermissionStatus).
    return events.hasNextEvent()
  }
}
