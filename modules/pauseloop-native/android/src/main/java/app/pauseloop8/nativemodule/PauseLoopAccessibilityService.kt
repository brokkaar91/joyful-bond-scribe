package app.pauseloop8.nativemodule

import android.accessibilityservice.AccessibilityService
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.PixelFormat
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.View
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent

/**
 * The fast detector.
 *
 * TYPE_WINDOW_STATE_CHANGED tells us which package came to the front, which is
 * all PauseLoop8 needs for the pause. Window CONTENT is only looked at for the
 * handful of packages in ForegroundBus.contentReadingPackages, which is empty
 * unless the user blocks a website or switched on Browser AI (CLAUDE.md rule 2).
 *
 * What this service never does: read text the user types, read messages, tap,
 * scroll or type in another app, or send anything anywhere.
 */
class PauseLoopAccessibilityService : AccessibilityService() {

  companion object {
    /** Set while the system has this service connected and running. */
    @Volatile
    var isRunning: Boolean = false
      private set

    /** The running service, for the Doomscroll limit's screen dimming. */
    @Volatile
    var instance: PauseLoopAccessibilityService? = null
      private set

    /** How often the dimming steps darker. */
    private const val DIM_STEP_MS = 3_000L

    /**
     * Content changes arrive many times a second while a feed scrolls; the
     * screen is looked at no more often than this.
     */
    private const val INSPECT_INTERVAL_MS = 500L

    /** After unlocking, the app in front gets this long to report itself. */
    private const val UNLOCK_LOOK_MS = 1_200L

    /** Window classes that are never "the user opened an app". */
    private val NON_WINDOW_CLASSES = listOf(
      "Toast",
      "PopupWindow",
      "InputMethod",
      "android.widget.FrameLayout",
    )
  }

  /** Per package: when its screen was last looked at, and a pending re-look. */
  private val lastInspectAt = HashMap<String, Long>()
  private val pendingInspect = HashSet<String>()
  private val handler = Handler(Looper.getMainLooper())

  /**
   * The screen going off ends time in an app just like switching away does, so
   * a nudge about "20 minutes in Instagram" never reaches a phone in a pocket.
   * After unlocking, the app that is in front again is reported again.
   */
  private val screenOffReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
      when (intent?.action) {
        Intent.ACTION_SCREEN_OFF -> {
          stopDim()
          ScrollMeter.flush(this@PauseLoopAccessibilityService)
          ForegroundBus.publishScreenOff()
        }
        Intent.ACTION_USER_PRESENT -> handler.postDelayed({
          try {
            ForegroundBus.publishAfterUnlock(UsageReader(this@PauseLoopAccessibilityService).currentForegroundPackage())
          } catch (t: Throwable) {
            Log.w(ForegroundBus.TAG, "Could not look after unlocking: ${t.message}")
          }
        }, UNLOCK_LOOK_MS)
      }
    }
  }

  // --- Doomscroll limit: the screen slowly dims while the user keeps scrolling ---

  private var dimView: View? = null
  private var dimTarget: String? = null
  private var dimStartedAt = 0L
  private var dimRampMs = 1L
  private var dimMax = 0f

  private val dimStep = object : Runnable {
    override fun run() {
      val view = dimView ?: return
      val progress = ((System.currentTimeMillis() - dimStartedAt).toFloat() / dimRampMs).coerceIn(0f, 1f)
      view.alpha = progress * dimMax
      if (progress < 1f) handler.postDelayed(this, DIM_STEP_MS)
    }
  }

  /**
   * Lay a warm, dark layer over `packageName` that grows to `maxAlpha` over
   * `rampMs`. It never takes a touch (the app works as before) and it is gone
   * the moment another app comes to the front or the screen goes off.
   */
  fun startDim(packageName: String, rampMs: Long, maxAlpha: Float) {
    handler.post {
      stopDimNow()
      val windows = getSystemService(Context.WINDOW_SERVICE) as? WindowManager ?: return@post
      val view = View(this).apply {
        setBackgroundColor(Color.rgb(24, 12, 4))
        alpha = 0f
        importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
      }
      val params = WindowManager.LayoutParams(
        WindowManager.LayoutParams.MATCH_PARENT,
        WindowManager.LayoutParams.MATCH_PARENT,
        WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
        WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
          WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
          WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
          WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
        PixelFormat.TRANSLUCENT,
      )
      try {
        windows.addView(view, params)
      } catch (t: Throwable) {
        Log.w(ForegroundBus.TAG, "Could not dim the screen: ${t.message}")
        return@post
      }
      dimView = view
      dimTarget = packageName
      dimStartedAt = System.currentTimeMillis()
      dimRampMs = rampMs.coerceAtLeast(1L)
      dimMax = maxAlpha.coerceIn(0f, 0.6f)
      handler.post(dimStep)
    }
  }

  fun stopDim() {
    handler.post { stopDimNow() }
  }

  private fun stopDimNow() {
    handler.removeCallbacks(dimStep)
    val view = dimView ?: return
    dimView = null
    dimTarget = null
    try {
      (getSystemService(Context.WINDOW_SERVICE) as? WindowManager)?.removeView(view)
    } catch (t: Throwable) {
      Log.w(ForegroundBus.TAG, "Could not remove the dimming: ${t.message}")
    }
  }
  private var screenOffRegistered = false

  override fun onServiceConnected() {
    super.onServiceConnected()
    isRunning = true
    instance = this
    ForegroundBus.attach(this)
    ForegroundBus.reset()
    registerScreenOff()
    StoppedNotice.clear(this)
    if (SettingsLauncher.shouldComeBack()) comeBack()
    Log.i(ForegroundBus.TAG, "Accessibility service connected")
  }

  /**
   * The switch was just turned on after "Open settings" in ScreenLimit: bring
   * ScreenLimit back, instead of leaving someone three screens deep in Android's
   * settings. Android lets a connected accessibility service open its own app.
   */
  private fun comeBack() {
    try {
      packageManager.getLaunchIntentForPackage(packageName)?.let { open ->
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
        startActivity(open)
      }
    } catch (t: Throwable) {
      Log.w(ForegroundBus.TAG, "Could not come back to the app: ${t.message}")
    }
  }

  private fun registerScreenOff() {
    if (screenOffRegistered) return
    try {
      val filter = IntentFilter(Intent.ACTION_SCREEN_OFF).apply { addAction(Intent.ACTION_USER_PRESENT) }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        registerReceiver(screenOffReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
      } else {
        registerReceiver(screenOffReceiver, filter)
      }
      screenOffRegistered = true
    } catch (t: Throwable) {
      Log.w(ForegroundBus.TAG, "Could not listen for screen off: ${t.message}")
    }
  }

  private fun unregisterScreenOff() {
    if (!screenOffRegistered) return
    screenOffRegistered = false
    try {
      unregisterReceiver(screenOffReceiver)
    } catch (t: Throwable) {
      Log.w(ForegroundBus.TAG, "Could not stop listening for screen off: ${t.message}")
    }
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    // An exception here would crash the whole app on every app switch.
    try {
      handleEvent(event)
    } catch (t: Throwable) {
      Log.w(ForegroundBus.TAG, "Accessibility event failed: ${t.message}")
    }
  }

  private fun handleEvent(event: AccessibilityEvent?) {
    val e = event ?: return
    val packageName = e.packageName?.toString() ?: return

    when (e.eventType) {
      AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED -> {
        // A picture-in-picture window or a toast is not the user opening an app.
        if (!isRealWindow(e)) return
        // The home screen also reports its folders and menus, sometimes just
        // after another app opened from it. Only the screen itself counts.
        if (ForegroundBus.homePackages.contains(packageName) && !isActivityWindow(packageName, e.className?.toString())) return
        // Another app (or ScreenLimit itself) in front: the dimming was for the
        // app the user kept scrolling in, so it goes.
        // ScreenLimit's own screens are handled from JavaScript.
        if (dimTarget != null && packageName != dimTarget && packageName != applicationContext.packageName) stopDimNow()
        ScrollMeter.flush(this)
        ForegroundBus.publishForeground(packageName, "accessibility")
        if (ForegroundBus.mayReadContent(packageName)) {
          inspectContent(packageName)
        }
      }

      AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED -> {
        // Content events are frequent and only ever useful for the two modules
        // that need them, so everything else leaves immediately.
        if (!ForegroundBus.mayReadContent(packageName)) return
        throttledInspect(packageName)
      }

      AccessibilityEvent.TYPE_VIEW_SCROLLED -> {
        // The scroll meter: how far a list moved, never what is in it.
        ScrollMeter.record(this, packageName, e.scrollDeltaY, e.toIndex)
      }

      else -> Unit
    }
  }

  /**
   * At most one look per INSPECT_INTERVAL_MS for each package, and always one
   * more at the end of a burst: the first change of a burst often comes before
   * the Reels view or the new address is on screen, and a screen that then
   * settles sends no further event.
   */
  private fun throttledInspect(packageName: String) {
    val now = System.currentTimeMillis()
    val last = lastInspectAt[packageName] ?: 0L
    if (now - last >= INSPECT_INTERVAL_MS) {
      lastInspectAt[packageName] = now
      inspectContent(packageName)
      return
    }
    if (!pendingInspect.add(packageName)) return
    handler.postDelayed({
      pendingInspect.remove(packageName)
      // Only if that app is still the one in front and may still be read.
      val front = rootInActiveWindow
      val stillFront = try {
        front?.packageName?.toString() == packageName
      } finally {
        @Suppress("DEPRECATION")
        front?.recycle()
      }
      if (stillFront && ForegroundBus.mayReadContent(packageName)) {
        lastInspectAt[packageName] = System.currentTimeMillis()
        inspectContent(packageName)
      }
    }, INSPECT_INTERVAL_MS - (now - last))
  }

  /**
   * Look at the open screen of an app the user asked us to watch closely.
   *
   * One thing is read and nothing else: the host in a browser's URL bar (Site
   * block, Browser AI). The node tree is walked to a bounded depth and every
   * node is recycled.
   */
  private fun inspectContent(packageName: String) {
    val root = rootInActiveWindow ?: return
    try {
      if (BrowserUrlReader.isBrowser(packageName)) {
        BrowserUrlReader.readHost(root, packageName)?.let { host ->
          ForegroundBus.publishBrowserUrl(packageName, host)
        }
      }
    } catch (t: Throwable) {
      // A node tree can disappear mid-walk; that is normal, not an error worth
      // crashing an accessibility service over.
      Log.d(ForegroundBus.TAG, "content inspect failed for $packageName: ${t.message}")
    } finally {
      @Suppress("DEPRECATION")
      root.recycle()
    }
  }

  /**
   * Filter out windows that are not the user switching app.
   *
   * A toast, a popup or an input method can fire TYPE_WINDOW_STATE_CHANGED
   * without anything having actually come to the foreground; pausing on those
   * would mean showing the 8 while the user is still in the app they were in.
   * Picture-in-picture is caught by the same check, since a PiP window is a
   * popup-class window rather than a full activity.
   */
  private fun isRealWindow(event: AccessibilityEvent): Boolean {
    val className = event.className?.toString() ?: return true
    return NON_WINDOW_CLASSES.none { className.contains(it, ignoreCase = true) }
  }

  /** Per class name of the home screen app: whether it is a screen of its own (an activity). */
  private val activityClasses = HashMap<String, Boolean>()

  private fun isActivityWindow(packageName: String, className: String?): Boolean {
    if (className.isNullOrEmpty()) return false
    return activityClasses.getOrPut("$packageName/$className") {
      try {
        packageManager.getActivityInfo(ComponentName(packageName, className), 0)
        true
      } catch (_: PackageManager.NameNotFoundException) {
        false
      }
    }
  }

  override fun onInterrupt() {
    // Nothing to interrupt: this service never speaks or acts.
  }

  override fun onUnbind(intent: android.content.Intent?): Boolean {
    isRunning = false
    instance = null
    stopDimNow()
    ScrollMeter.flush(this)
    unregisterScreenOff()
    Log.i(ForegroundBus.TAG, "Accessibility service unbound")
    // Switched off (by the user, an update or the OEM): hand over to the
    // fallback right away (CLAUDE.md rule 3). Android may refuse to start a
    // foreground service from here; the app then starts it on its next launch.
    val backup = try {
      val status = PermissionStatus(this).read()
      // Without "show on top" the fallback sees the app, but may not show a pause.
      if (status.usageStats) ForegroundPollService.start(this)
      status.usageStats && status.overlay
    } catch (t: Throwable) {
      Log.w(ForegroundBus.TAG, "Could not start poll service: ${t.message}")
      false
    }
    if (!backup) StoppedNotice.show(this)
    return super.onUnbind(intent)
  }

  override fun onDestroy() {
    stopDimNow()
    instance = null
    handler.removeCallbacksAndMessages(null)
    unregisterScreenOff()
    isRunning = false
    super.onDestroy()
  }
}
