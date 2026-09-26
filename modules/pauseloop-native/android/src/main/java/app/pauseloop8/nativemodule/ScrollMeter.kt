package app.pauseloop8.nativemodule

import android.content.Context
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * The scroll meter of the Doomscroll limit: how far the user's thumb travelled
 * in the apps they chose, per app per day.
 *
 * Only scroll events are used — how many pixels a list moved, or how many
 * items a paging feed (Reels, Shorts) moved on — never what is on screen.
 * Only packages the user chose are counted, and the totals stay on the phone.
 */
object ScrollMeter {

  private const val PREFS = "pauseloop_scroll"

  /** Days kept; older totals are dropped as new ones are written. */
  private const val KEEP_DAYS = 35

  /** A jump larger than this is a list reset, not a thumb movement. */
  private const val MAX_DELTA_PX = 20_000

  /** A paging feed moving more than this many items at once is a jump, not scrolling. */
  private const val MAX_ITEMS = 3

  private val unsaved = HashMap<String, Long>()
  private val lastIndex = HashMap<String, Int>()
  private var eventsSinceFlush = 0

  private fun dayKey(ms: Long): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date(ms))

  /**
   * One TYPE_VIEW_SCROLLED event. `deltaY` is what the list reported (0 when it
   * does not say); `toIndex` is the last visible item, for feeds that page.
   */
  @Synchronized
  fun record(context: Context, packageName: String, deltaY: Int, toIndex: Int, now: Long = System.currentTimeMillis()) {
    if (!ForegroundBus.watchedPackages.contains(packageName)) return
    val screen = context.resources.displayMetrics.heightPixels
    var px = 0L
    val magnitude = kotlin.math.abs(deltaY)
    if (magnitude in 1 until MAX_DELTA_PX) {
      px = magnitude.toLong()
    } else if (toIndex >= 0) {
      val before = lastIndex[packageName]
      if (before != null && before != toIndex) {
        px = kotlin.math.min(kotlin.math.abs(toIndex - before), MAX_ITEMS).toLong() * screen
      }
    }
    if (toIndex >= 0) lastIndex[packageName] = toIndex
    if (px <= 0) return

    val key = "${dayKey(now)}|$packageName"
    unsaved[key] = (unsaved[key] ?: 0L) + px
    eventsSinceFlush++
    if (eventsSinceFlush >= 40) flush(context)
  }

  /** Write what was counted to disk. Called often enough that little is lost. */
  @Synchronized
  fun flush(context: Context) {
    eventsSinceFlush = 0
    if (unsaved.isEmpty()) return
    val prefs = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val edit = prefs.edit()
    for ((key, px) in unsaved) edit.putLong(key, prefs.getLong(key, 0L) + px)
    val oldest = dayKey(System.currentTimeMillis() - KEEP_DAYS * 86_400_000L)
    for (key in prefs.all.keys) {
      if (key.substringBefore('|') < oldest) edit.remove(key)
    }
    edit.apply()
    unsaved.clear()
  }

  /** Meters scrolled per package on one day ("2026-09-25"), unsaved counts included. */
  @Synchronized
  fun metersFor(context: Context, day: String): Map<String, Double> {
    flush(context)
    val metrics = context.resources.displayMetrics
    // ydpi is the physical density; a few phones report nonsense, so fall back.
    val dpi = if (metrics.ydpi in 100f..1000f) metrics.ydpi else metrics.densityDpi.toFloat()
    val prefs = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val out = HashMap<String, Double>()
    for ((key, value) in prefs.all) {
      if (key.substringBefore('|') != day) continue
      val px = (value as? Long) ?: continue
      out[key.substringAfter('|')] = px / dpi * 0.0254
    }
    return out
  }
}
