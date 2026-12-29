package app.turtlemode.nativemodule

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
   * The raw events behind screen time, for the TypeScript side to add up
   * (src/lib/usage.ts). Keeping the arithmetic out of Kotlin is deliberate: the
   * previous totals() here counted the STOPPED that follows every PAUSED as a
   * second close, measured from the start of the window, and inflated totals by
   * days. That logic is now unit-tested in TypeScript instead.
   *
   * Only four event types are passed on: resumed, paused, screen off and
   * shutdown. Class names are sent as hashes — they only need to tell one
   * activity of an app from another — which keeps the bridge payload small.
   */
  fun events(startMs: Long, endMs: Long): RawEvents {
    val names = ArrayList<String>()
    val index = HashMap<String, Int>()
    val packages = ArrayList<Int>()
    val components = ArrayList<Int>()
    val kinds = ArrayList<Int>()
    val times = ArrayList<Double>()

    val usage = manager ?: return RawEvents(names, packages, components, kinds, times)
    val events = usage.queryEvents(startMs, endMs)
    val event = UsageEvents.Event()

    while (events.hasNextEvent()) {
      events.getNextEvent(event)
      val kind = when (event.eventType) {
        EVENT_RESUMED -> KIND_RESUME
        EVENT_PAUSED -> KIND_PAUSE
        EVENT_SCREEN_NON_INTERACTIVE, EVENT_DEVICE_SHUTDOWN -> KIND_SCREEN_OFF
        else -> continue
      }
      val pkg = event.packageName ?: "android"
      val i = index.getOrPut(pkg) {
        names.add(pkg)
        names.size - 1
      }
      packages.add(i)
      components.add(event.className?.hashCode() ?: 0)
      kinds.add(kind)
      times.add(event.timeStamp.toDouble())
    }

    return RawEvents(names, packages, components, kinds, times)
  }

  /** Parallel lists: event n is (names[packageIndex[n]], component[n], kind[n], time[n]). */
  data class RawEvents(
    val names: List<String>,
    val packageIndex: List<Int>,
    val component: List<Int>,
    val kind: List<Int>,
    val time: List<Double>,
  )

  companion object {
    // Raw values rather than the named constants: ACTIVITY_RESUMED/PAUSED and
    // DEVICE_SHUTDOWN were only named in API 29, and minSdk is 28. The numbers
    // themselves are the same on every version (1 and 2 were MOVE_TO_FOREGROUND
    // and MOVE_TO_BACKGROUND before API 29).
    private const val EVENT_RESUMED = 1
    private const val EVENT_PAUSED = 2
    private const val EVENT_SCREEN_NON_INTERACTIVE = 16
    private const val EVENT_DEVICE_SHUTDOWN = 26

    const val KIND_RESUME = 1
    const val KIND_PAUSE = 2
    const val KIND_SCREEN_OFF = 3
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
      if (event.eventType == EVENT_RESUMED && event.timeStamp >= latestAt) {
        latestAt = event.timeStamp
        latest = event.packageName
      }
    }
    return latest
  }

  /**
   * The app that is open right now, looking back further than a moment: the
   * last one that came forward and has not gone away since. Null when the
   * screen is off, or when Android logged nothing.
   */
  fun openApp(lookbackMs: Long): String? {
    val usage = manager ?: return null
    val now = System.currentTimeMillis()
    val events = usage.queryEvents(now - lookbackMs, now)
    val event = UsageEvents.Event()
    var front: String? = null
    while (events.hasNextEvent()) {
      events.getNextEvent(event)
      when (event.eventType) {
        EVENT_RESUMED -> front = event.packageName
        EVENT_PAUSED -> if (front == event.packageName) front = null
        EVENT_SCREEN_NON_INTERACTIVE, EVENT_DEVICE_SHUTDOWN -> front = null
      }
    }
    return front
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
