package app.pauseloop8.nativemodule

import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Log

/**
 * The minute hand of a running Focus on the home-screen widget.
 *
 * A widget is a still picture, so someone has to draw the green bar again.
 * Android tells everyone who listens that a minute passed, only while the phone
 * is awake. We listen only while a Focus runs, and draw only with the home
 * screen in front: the one place the widget is seen. No alarms, and nothing
 * that wakes the phone.
 */
object WidgetClock {

  private const val PREFS = "pauseloop_native"
  private const val KEY_UNTIL = "widget_clock_until"

  /** The widget's name in app.config.ts; react-native-android-widget makes the receiver from it. */
  private const val WIDGET = "Turtle"

  private val main = Handler(Looper.getMainLooper())
  private var receiver: BroadcastReceiver? = null
  private var until = 0L
  /** The Focus ended while an app was in front: the bar still has to go. */
  private var drawOnHome = false
  private var over: Runnable? = null

  /** Tick until `untilMs`; 0 stops. Kept on disk, for when Android restarts our process. */
  fun set(context: Context, untilMs: Long) {
    val app = context.applicationContext
    main.post {
      if (untilMs == until && (receiver != null || untilMs == 0L)) return@post
      app.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putLong(KEY_UNTIL, untilMs).apply()
      run(app, untilMs)
    }
  }

  fun restore(context: Context) {
    val app = context.applicationContext
    val stored = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getLong(KEY_UNTIL, 0L)
    if (stored > System.currentTimeMillis()) main.post { run(app, stored) }
  }

  /** The home screen came up while no JavaScript was running to draw the widget. */
  fun homeShown(context: Context) {
    val app = context.applicationContext
    main.post {
      if (until == 0L && !drawOnHome) return@post
      drawOnHome = false
      draw(app)
    }
  }

  private fun run(app: Context, untilMs: Long) {
    stop(app)
    val left = untilMs - System.currentTimeMillis()
    if (left <= 0) return
    until = untilMs
    val listener = object : BroadcastReceiver() {
      override fun onReceive(context: Context?, intent: Intent?) = minute(app)
    }
    try {
      val filter = IntentFilter(Intent.ACTION_TIME_TICK)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        app.registerReceiver(listener, filter, Context.RECEIVER_NOT_EXPORTED)
      } else {
        app.registerReceiver(listener, filter)
      }
      receiver = listener
    } catch (t: Throwable) {
      Log.w(ForegroundBus.TAG, "The widget cannot count minutes: ${t.message}")
    }
    // The moment it is over, not up to a minute later.
    val end = Runnable { minute(app) }
    over = end
    main.postDelayed(end, left + 200L)
  }

  private fun minute(app: Context) {
    val done = System.currentTimeMillis() >= until
    val front = ForegroundBus.lastForeground
    if (front == null || front == ForegroundBus.HOME_SCREEN) draw(app) else if (done) drawOnHome = true
    if (done) stop(app)
  }

  private fun stop(app: Context) {
    over?.let { main.removeCallbacks(it) }
    over = null
    until = 0L
    val listener = receiver ?: return
    receiver = null
    try {
      app.unregisterReceiver(listener)
    } catch (t: Throwable) {
      Log.w(ForegroundBus.TAG, "The widget clock was already off: ${t.message}")
    }
  }

  /**
   * JavaScript draws the widget. When it is not running, Android's own update
   * is sent to the widget, which starts our drawing task (src/widgets).
   */
  private fun draw(app: Context) {
    if (ForegroundBus.publishWidgetTick()) return
    try {
      val provider = ComponentName(app.packageName, "${app.packageName}.widget.$WIDGET")
      val ids = AppWidgetManager.getInstance(app).getAppWidgetIds(provider)
      if (ids.isEmpty()) return
      val update = Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
        .setComponent(provider)
        .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
      app.sendBroadcast(update)
    } catch (t: Throwable) {
      Log.w(ForegroundBus.TAG, "Could not ask for the widget: ${t.message}")
    }
  }
}
