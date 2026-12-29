package app.pauseloop8.nativemodule

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.Typeface
import android.graphics.drawable.Icon
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import org.json.JSONObject

/**
 * What is left of a turn, next to the phone's own clock (Geoff, 2026-12-27:
 * "De klok gaat mee naast de normale klok is heel goed. Doe dit").
 *
 * With the accessibility service on, that is the green bar of ClockPill. Without
 * it (the slower backup) an app cannot draw in the status bar, but the icon of a
 * notification stands there, so then that icon is the number: "8", a minute
 * later "7". Android 16 makes a chip of it with a word behind it, "8 min" (a
 * Live Update; on a Samsung from One UI 8.5). It makes no sound.
 *
 * Either way it is only there while the app with the running turn is in front:
 * left, and it is gone, so it never calls anyone back.
 */
object TurnClock {

  private const val PREFS = "pauseloop_native"
  private const val KEY_LAST = "turn_clock"

  private const val CHANNEL_ID = "turn-clock"
  private const val NOTIFICATION_ID = 8803
  private const val MINUTE_MS = 60_000L

  /** `words`, in the app's language: title, text, unit ("min") and channel (its name in Android's settings). */
  data class Turn(val packageName: String, val until: Long, val words: Map<String, String>)

  private val main = Handler(Looper.getMainLooper())
  private var shown: Turn? = null
  private var next: Runnable? = null

  fun show(context: Context, turn: Turn) {
    val app = context.applicationContext
    main.post {
      begin(app, turn)
      app.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
        .putString(KEY_LAST, JSONObject(turn.words + ("package" to turn.packageName)).toString())
        .apply()
    }
  }

  /** The app was left, or the shield is up. JavaScript says so, and then a turn that ran is forgotten too. */
  fun hide(context: Context) {
    val app = context.applicationContext
    main.post {
      end(app)
      app.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove(KEY_LAST).apply()
    }
  }

  /** Something else came to the front, seen before JavaScript handles it: the number goes at once. */
  fun inFront(context: Context?, packageName: String) {
    val app = context ?: return
    main.post { if (shown != null && shown?.packageName != packageName) end(app) }
  }

  /**
   * Back in an app halfway a turn while no JavaScript is running (the phone was
   * restarted, say): the same words as before, if they were about this app.
   */
  fun showAgain(context: Context, packageName: String, until: Long) {
    val app = context.applicationContext
    val last = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_LAST, null) ?: return
    try {
      val saved = JSONObject(last)
      if (saved.optString("package") != packageName) return
      val words = saved.keys().asSequence().associateWith { saved.optString(it) }
      main.post { begin(app, Turn(packageName, until, words)) }
    } catch (t: Throwable) {
      Log.w(ForegroundBus.TAG, "Could not read the last turn: ${t.message}")
    }
  }

  /** The service came or went halfway a turn: the time goes on in the other way. */
  fun serviceChanged(context: Context) {
    val app = context.applicationContext
    main.post { shown?.let { begin(app, it) } }
  }

  /** The green bar finds no place on this screen, so the minutes go on as a notification; or it found one after all. */
  fun pillPlaced(context: Context, found: Boolean) {
    val app = context.applicationContext
    main.post {
      val turn = shown ?: return@post
      next?.let { main.removeCallbacks(it) }
      next = null
      if (found) clean(app) else draw(app, turn, first = true)
    }
  }

  /** Our process starts: what an earlier one left in the status bar no longer counts down. */
  fun clean(context: Context) {
    try {
      context.getSystemService(NotificationManager::class.java)?.cancel(NOTIFICATION_ID)
    } catch (t: Throwable) {
      Log.w(ForegroundBus.TAG, "Could not clear the minutes: ${t.message}")
    }
  }

  private fun begin(app: Context, turn: Turn) {
    next?.let { main.removeCallbacks(it) }
    next = null
    val pill = PauseLoopAccessibilityService.pill
    // The same turn again (in and out of the app): not swiped away, only taken away by us.
    shown = turn
    if (pill == null) return draw(app, turn, first = true)
    clean(app)
    pill.show(turn.until)
  }

  private fun end(app: Context) {
    next?.let { main.removeCallbacks(it) }
    next = null
    if (shown == null) return
    shown = null
    PauseLoopAccessibilityService.pill?.hide()
    clean(app)
  }

  private fun draw(app: Context, turn: Turn, first: Boolean) {
    val left = turn.until - System.currentTimeMillis()
    if (left <= 0) return end(app)
    try {
      val manager = app.getSystemService(NotificationManager::class.java) ?: return
      // Swiped away: then they do not want to see it this time.
      if (!first && manager.activeNotifications.none { it.id == NOTIFICATION_ID }) return end(app)
      manager.createNotificationChannel(
        NotificationChannel(CHANNEL_ID, turn.words["channel"] ?: "Turtle Mode", NotificationManager.IMPORTANCE_DEFAULT).apply {
          // Not "silent" for Android: some phones leave the icons of those out of the status bar.
          setSound(null, null)
          enableVibration(false)
          setShowBadge(false)
        },
      )
      manager.notify(NOTIFICATION_ID, build(app, turn, left))
    } catch (t: Throwable) {
      Log.w(ForegroundBus.TAG, "Could not show the minutes: ${t.message}")
      return
    }
    // Again when the number changes: at every whole minute before the end.
    val minute = Runnable { shown?.let { draw(app, it, first = false) } }
    next = minute
    main.postDelayed(minute, (left - 1) % MINUTE_MS + 1)
  }

  private fun build(app: Context, turn: Turn, left: Long): Notification {
    val minutes = ((left + MINUTE_MS - 1) / MINUTE_MS).toInt()
    val builder = Notification.Builder(app, CHANNEL_ID)
      .setSmallIcon(number(app, minutes))
      .setContentTitle(turn.words["title"])
      .setContentText(turn.words["text"])
      .setColor(0xFF7C6CFF.toInt())
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setLocalOnly(true)
      // On its own: Android bundles what an app shows, and the icon of a bundle is the
      // first one it had. The number stood still at 5 that way (Android 14, 2026-12-27).
      .setGroup(CHANNEL_ID)
      // In the drawer it counts the seconds too, drawn by Android itself.
      .setWhen(turn.until)
      .setShowWhen(true)
      .setUsesChronometer(true)
      .setChronometerCountDown(true)
      // Android takes it away at the end, also when our process is gone by then.
      .setTimeoutAfter(left + 1_500L)
      .addExtras(
        Bundle().apply {
          // Notification.EXTRA_REQUEST_PROMOTED_ONGOING: a chip next to the clock, from Android 16.
          putBoolean("android.requestPromotedOngoing", true)
          // Samsung shows that chip for its own list of apps, or for one that asks like this (One UI 8.5).
          putBoolean("android.ongoingActivityNoti.automation", true)
        },
      )
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.BAKLAVA) builder.setShortCriticalText(turn.words["unit"])
    app.packageManager.getLaunchIntentForPackage(app.packageName)?.let { open ->
      open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      builder.setContentIntent(
        PendingIntent.getActivity(app, NOTIFICATION_ID, open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT),
      )
    }
    return builder.build()
  }

  /** White digits on nothing: of an icon in the status bar only the shape counts. As large as fits. */
  private fun number(app: Context, minutes: Int): Icon {
    val size = (24 * app.resources.displayMetrics.density).toInt().coerceAtLeast(48)
    val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
    val text = minutes.toString()
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.WHITE
      typeface = Typeface.create("sans-serif-condensed", Typeface.BOLD)
      textSize = size.toFloat()
    }
    val box = Rect()
    paint.getTextBounds(text, 0, text.length, box)
    paint.textSize *= minOf(size * 0.96f / box.width(), size * 0.84f / box.height())
    paint.getTextBounds(text, 0, text.length, box)
    Canvas(bitmap).drawText(text, size / 2f - box.exactCenterX(), size / 2f - box.exactCenterY(), paint)
    return Icon.createWithBitmap(bitmap)
  }
}
