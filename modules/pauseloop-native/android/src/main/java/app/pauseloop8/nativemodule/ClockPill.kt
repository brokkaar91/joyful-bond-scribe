package app.pauseloop8.nativemodule

import android.accessibilityservice.AccessibilityService
import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.PixelFormat
import android.graphics.Point
import android.graphics.Rect
import android.graphics.Typeface
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.text.format.DateFormat
import android.util.Log
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import androidx.core.graphics.PathParser
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.atomic.AtomicInteger
import kotlin.math.ceil

/**
 * The time that is left of a turn, in a green bar next to the phone's own clock
 * (Geoff, 2026-12-27, with a picture of it). Android gives an app no say in the
 * color of the chip it makes of a notification, so the accessibility service
 * draws this bar itself, over the status bar. That needs no permission of its
 * own, every phone gets the same bar, and a finger goes straight through it.
 *
 * To stand next to the clock it has to know where that is. So while the bar is
 * up, and only then, it looks for the clock in the phone's own status bar, and
 * in no other window. Is the clock out of sight (a film that fills the screen,
 * the notifications pulled down, a message dropping in), then so is the bar.
 *
 * Everything but `find` happens on the main thread.
 */
internal class ClockPill(
  private val service: AccessibilityService,
  /** False: it finds no place, so the time has to be shown in another way. True: it found one after all. */
  private val onPlace: (found: Boolean) -> Unit,
) {

  /** The left edge and the middle of the bar, how high it may be, and the room to its right. */
  private data class Spot(val left: Int, val middle: Int, val height: Int, val room: Int)

  private val main = Handler(Looper.getMainLooper())
  /** Asking the status bar takes a moment, and the main thread also draws the shield. */
  private val eyes = Executors.newSingleThreadExecutor()
  private val asked = AtomicInteger()

  private val windows = service.getSystemService(WindowManager::class.java)
  private var view: PillView? = null
  private var until = 0L
  private var shownAt = 0L
  /** The clock was found on this phone before. Then not finding it means it is out of sight, not that it is unknown. */
  private var known = false
  private var misses = 0
  /** `onPlace(false)` was said for this turn. */
  private var lost = false
  /** The turn in which Android would not let it be drawn. */
  private var refused = 0L

  private val tick = object : Runnable {
    override fun run() {
      val left = until - System.currentTimeMillis()
      if (left <= 0) return hide()
      val seconds = secondsLeft()
      view?.show(seconds)
      // Turning the phone does not always tell us; this does.
      if (seconds % 2 == 0) look()
      main.postDelayed(this, (left - 1) % 1000 + 1)
    }
  }

  fun show(until: Long) {
    if (until == refused) return onPlace(false)
    this.until = until
    shownAt = System.currentTimeMillis()
    misses = 0
    lost = false
    main.removeCallbacks(tick)
    listen(true)
    look()
    tick.run()
  }

  fun hide() {
    until = 0L
    main.removeCallbacks(tick)
    listen(false)
    val old = view ?: return
    view = null
    try {
      windows?.removeViewImmediate(old)
    } catch (t: Throwable) {
      Log.w(ForegroundBus.TAG, "Could not take the time away: ${t.message}")
    }
  }

  /** The service is going away, and its windows with it. */
  fun close() {
    hide()
    eyes.shutdown()
  }

  /** Something on the screen moved: is the clock still where it was? */
  fun look() {
    if (until == 0L || asked.getAndIncrement() > 0) return
    try {
      eyes.execute {
        // Whoever asks from here on is not answered by this look.
        asked.set(0)
        val spot = try {
          find()
        } catch (t: Throwable) {
          Log.w(ForegroundBus.TAG, "Could not find the clock: ${t.message}")
          UNKNOWN
        }
        main.post { place(spot) }
      }
    } catch (_: RejectedExecutionException) {
      // The service is going away.
    }
  }

  /** Told about windows that come and go, only for as long as there is a bar to move. */
  private fun listen(on: Boolean) {
    try {
      val info = service.serviceInfo ?: return
      val types = AccessibilityEvent.TYPE_WINDOWS_CHANGED
      val want = if (on) info.eventTypes or types else info.eventTypes and types.inv()
      if (want == info.eventTypes) return
      info.eventTypes = want
      service.serviceInfo = info
    } catch (t: Throwable) {
      Log.w(ForegroundBus.TAG, "Could not follow the windows: ${t.message}")
    }
  }

  private fun secondsLeft() = ((until - System.currentTimeMillis() + 999) / 1000).toInt().coerceAtLeast(0)

  // ---------------------------------------------------------------- where the clock is

  /** Null: it is not to be seen now. UNKNOWN: the phone gave no answer, which says nothing about the clock. */
  private fun find(): Spot? {
    val screen = Point().also {
      @Suppress("DEPRECATION")
      windows?.defaultDisplay?.getRealSize(it)
    }
    val all = service.windows
    if (all.isEmpty()) return UNKNOWN
    val system = all.filter { it.type == AccessibilityWindowInfo.TYPE_SYSTEM }
    var silent = false
    var bar: AccessibilityWindowInfo? = null
    var clock: Rect? = null
    for (window in system) {
      val at = window.place()
      // The status bar and nothing else: at the very top, all the way across, and low.
      if (at.top > 0 || at.width() < screen.x * 0.9f || at.height() > maxOf(screen.x, screen.y) / 6) continue
      val root = window.root
      if (root == null) {
        silent = true
        continue
      }
      if (root.packageName?.toString() != SYSTEM_UI) continue
      val found = clocksIn(root)
      if (found.isEmpty()) {
        if (bar == null) bar = window
        continue
      }
      bar = window
      // There, but not to be seen now.
      clock = found.firstOrNull { it.isVisibleToUser }?.let { node -> Rect().also(node::getBoundsInScreen) } ?: return null
      break
    }
    if (bar == null) return if (silent) UNKNOWN else null
    val at = bar.place()
    // A status bar that keeps its clock to itself: where one usually ends.
    val spot = beside(clock ?: usualClock(at), at)
    // The notifications, a message or a menu of the phone over it: those go first.
    val mine = Rect(spot.left, spot.middle - spot.height / 2, spot.left + spot.height * 3, spot.middle + spot.height / 2)
    if (system.any { it.layer > bar.layer && Rect.intersects(mine, it.place()) }) return null
    return spot
  }

  /** By the name Android gives it; on a phone that calls it something else, whatever shows the time of now. */
  private fun clocksIn(bar: AccessibilityNodeInfo): List<AccessibilityNodeInfo> =
    bar.findAccessibilityNodeInfosByViewId("$SYSTEM_UI:id/clock").orEmpty().ifEmpty {
      bar.findAccessibilityNodeInfosByText(DateFormat.format("mm", Date()).toString()).orEmpty()
        .filter { TIME.containsMatchIn(it.text ?: it.contentDescription ?: "") }
    }

  private fun AccessibilityWindowInfo.place() = Rect().also(::getBoundsInScreen)

  private fun usualClock(bar: Rect): Rect {
    val paint = Paint().apply { textSize = dp(14f); typeface = Typeface.DEFAULT_BOLD }
    val time = DateFormat.format(if (DateFormat.is24HourFormat(service)) "H:mm" else "h:mm", Date()).toString()
    val left = dp(26f).toInt()
    return Rect(left, bar.top, left + paint.measureText(time).toInt(), bar.bottom)
  }

  private fun beside(clock: Rect, bar: Rect): Spot {
    val height = minOf(dp(HEIGHT_DP), bar.height() - dp(4f)).toInt()
    val gap = dp(GAP_DP).toInt()
    // A clock on the right (some phones let you choose) has the battery next to it: then the free corner on the left.
    var left = if (clock.centerX() < bar.centerX()) clock.right + gap else maxOf(dp(14f).toInt(), bar.right - clock.right)
    // The camera: a bit smaller if that is enough to stay clear of it, else on the other side of it.
    val hole = holes().filter { it.top < bar.bottom && it.right > left }.minByOrNull { it.left }
    var room = (hole?.left ?: bar.right) - gap - left
    if (hole != null && room < height * NEEDS * SMALLEST) {
      left = hole.right + gap
      room = bar.right - gap - left
    }
    return Spot(left, clock.centerY().coerceIn(bar.top + height / 2, maxOf(bar.top + height / 2, bar.bottom - height / 2)), height, room)
  }

  private fun holes(): List<Rect> {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return emptyList()
    @Suppress("DEPRECATION")
    return windows?.defaultDisplay?.cutout?.boundingRects.orEmpty()
  }

  // ---------------------------------------------------------------- the bar itself

  private fun place(spot: Spot?) {
    if (until == 0L) return
    if (spot == null || spot == UNKNOWN) {
      // No answer: it stays where it was, or it would blink whenever the phone is busy.
      if (spot == null) view?.visibility = View.INVISIBLE
      // Never seen on this phone, and looked for it long enough: another way then. It goes on looking.
      misses += 1
      if (!known && !lost && misses >= PATIENCE_LOOKS && System.currentTimeMillis() - shownAt > PATIENCE_MS) {
        Log.w(ForegroundBus.TAG, "No clock in the status bar to stand next to")
        lost = true
        onPlace(false)
      }
      return
    }
    known = true
    if (lost) {
      lost = false
      onPlace(true)
    }
    try {
      val now = view ?: PillView(service)
      now.show(secondsLeft())
      now.tall = minOf(spot.height, (spot.room / now.shape).toInt())
      val at = now.layoutParams as? WindowManager.LayoutParams ?: params()
      val top = spot.middle - now.tall / 2
      val moved = at.x != spot.left || at.y != top
      at.x = spot.left
      at.y = top
      now.visibility = View.VISIBLE
      if (view == null) {
        windows?.addView(now, at)
        view = now
      } else if (moved) {
        windows?.updateViewLayout(now, at)
      }
    } catch (t: Throwable) {
      Log.w(ForegroundBus.TAG, "The time cannot stand next to the clock: ${t.message}")
      refused = until
      hide()
      onPlace(false)
    }
  }

  private fun params() = WindowManager.LayoutParams(
    WindowManager.LayoutParams.WRAP_CONTENT,
    WindowManager.LayoutParams.WRAP_CONTENT,
    WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
      WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
      WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
      WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
    PixelFormat.TRANSLUCENT,
  ).apply {
    // Not START: the places come from the screen itself, counted from the left.
    @Suppress("RtlHardcoded")
    gravity = Gravity.TOP or Gravity.LEFT
    layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
      fitInsetsTypes = 0
    }
    title = "ScreenLimit"
  }

  private fun dp(n: Float) = n * service.resources.displayMetrics.density

  private companion object {
    const val SYSTEM_UI = "com.android.systemui"
    /** "6:21", "18.21", "6:21 PM". */
    val TIME = Regex("""^\d{1,2}\D\d{2}\b""")
    const val HEIGHT_DP = 28f
    /** Small: a clock has some room of its own behind it, and more leaves half an icon of a notification in sight. */
    const val GAP_DP = 3f
    /** How wide it is for its height, about, and how small it may get before it goes past the camera. */
    const val NEEDS = 2.6f
    const val SMALLEST = 0.75f
    val UNKNOWN = Spot(-1, -1, -1, -1)
    const val PATIENCE_LOOKS = 4
    const val PATIENCE_MS = 6_000L
  }
}

/** The shield of the logo and the time, dark on green; amber in the last minute, as everywhere in ScreenLimit. */
private class PillView(context: Context) : View(context) {

  /** Its height, which everything in it follows. */
  var tall = 0
    set(value) {
      if (field == value) return
      field = value
      requestLayout()
    }

  private var time = ""
  private var low = false

  private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
  private val ink = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    color = DARK
    textAlign = Paint.Align.CENTER
    typeface = try {
      // DM Sans Bold, as in the app; only the digits (SIL Open Font License).
      Typeface.createFromAsset(context.assets, "clock-digits.ttf")
    } catch (_: Throwable) {
      Typeface.create("sans-serif", Typeface.BOLD)
    }
  }
  private val inside = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0x260A1120 }
  private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    color = DARK
    style = Paint.Style.STROKE
    strokeWidth = 20f
    strokeJoin = Paint.Join.ROUND
  }
  private val bars = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0xFFF1EDFF.toInt() }
  private val shield = PathParser.createPathFromPathData(SHIELD)

  init {
    // The seconds are to look at, not to be read out loud one by one.
    importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
    alpha = 0f
    animate().alpha(1f).setDuration(220L)
  }

  fun show(seconds: Int) {
    val now = String.format(Locale.ROOT, "%d:%02d", seconds / 60, seconds % 60)
    if (now == time) return
    val resized = now.substringBefore(':') != time.substringBefore(':')
    time = now
    low = seconds <= 60
    if (resized) requestLayout()
    invalidate()
  }

  // Measured from the picture: 28 high, the shield 18, the letters 15.
  private val iconHigh get() = tall * 18f / 28f
  private val iconWide get() = iconHigh * 272f / 326f
  private val before get() = tall * 8f / 28f
  private val between get() = tall * 6f / 28f
  private val letters get() = tall * 15f / 28f

  /**
   * The room of one character, for letters of size 1. The minutes stand as the
   * font has them; a second always gets the same room, or the bar would tremble.
   */
  private fun room(i: Int): Float {
    if (i > time.indexOf(':')) return 0.65f
    ink.textSize = 100f
    return ink.measureText(time, i, i + 1) / 100f
  }

  /** How wide it is for its height, with the time that is on it now. */
  val shape: Float
    get() = (8f + 18f * 272f / 326f + 6f + 15f * time.indices.sumOf { room(it).toDouble() }.toFloat() + 11f) / 28f

  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    setMeasuredDimension(ceil(tall * shape).toInt(), tall)
  }

  override fun onDraw(canvas: Canvas) {
    fill.color = if (low) AMBER else GREEN
    canvas.drawRoundRect(0f, 0f, width.toFloat(), height.toFloat(), height / 2f, height / 2f, fill)

    canvas.save()
    canvas.translate(before, (height - iconHigh) / 2f)
    canvas.scale(iconHigh / 326f, iconHigh / 326f)
    canvas.drawPath(shield, inside)
    canvas.drawPath(shield, line)
    canvas.drawRoundRect(95f, 112f, 125f, 208f, 15f, 15f, bars)
    canvas.drawRoundRect(147f, 112f, 177f, 208f, 15f, 15f, bars)
    canvas.restore()

    // DM Sans: a digit is 0.7 of the letter size high.
    val foot = height / 2f + letters * 0.35f
    var x = before + iconWide + between
    for (i in time.indices) {
      val room = letters * room(i)
      ink.textSize = letters
      canvas.drawText(time, i, i + 1, x + room / 2f, foot, ink)
      x += room
    }
  }

  private companion object {
    const val GREEN = 0xFF6EE7B7.toInt()
    const val AMBER = 0xFFF3B37A.toInt()
    const val DARK = 0xFF0A1120.toInt()

    /** src/components/shieldShape.ts, 272 × 326. */
    const val SHIELD =
      "M136 20 C172 42 210 54 246 56 C250 56 252 58 252 62 L252 160 C252 226 208 274 136 306 " +
        "C64 274 20 226 20 160 L20 62 C20 58 22 56 26 56 C62 54 100 42 136 20 Z"
  }
}
