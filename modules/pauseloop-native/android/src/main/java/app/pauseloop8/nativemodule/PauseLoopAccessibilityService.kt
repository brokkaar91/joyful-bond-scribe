package app.pauseloop8.nativemodule

import android.accessibilityservice.AccessibilityService
import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.util.Log
import android.view.accessibility.AccessibilityEvent

/**
 * The fast detector.
 *
 * TYPE_WINDOW_STATE_CHANGED tells us which package came to the front, which is
 * all Turtle Mode needs for the shield. Window CONTENT is only looked at for the
 * handful of packages in ForegroundBus.contentReadingPackages, which is empty
 * unless the user blocks a website or switched on Browser AI (CLAUDE.md rule 2).
 *
 * What this service never does: read text the user types, read messages, look at
 * how someone scrolls, tap, scroll or type in another app, or send anything anywhere.
 */
class PauseLoopAccessibilityService : AccessibilityService() {

  companion object {
    /** Set while the system has this service connected and running. */
    @Volatile
    var isRunning: Boolean = false
      private set

    /** The time next to the phone's clock: only a connected service can draw it. For the main thread. */
    internal var pill: ClockPill? = null
      private set

    /**
     * Content changes arrive many times a second while a feed scrolls; the
     * screen is looked at no more often than this.
     */
    private const val INSPECT_INTERVAL_MS = 500L

    /** After unlocking, the app in front gets this long to report itself. */
    private const val UNLOCK_LOOK_MS = 1_200L

    /** After connecting: the same patience, and how far back the open app may have come forward. */
    private const val CONNECT_LOOK_MS = 1_500L
    private const val CONNECT_LOOK_BACK_MS = 60 * 60_000L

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
   * "1 more minute" never reaches a phone in a pocket.
   * After unlocking, the app that is in front again is reported again: from
   * there its minutes count. Woken before the phone was locked there is no
   * unlocking, so the screen coming on is looked at too.
   */
  private val screenOffReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
      when (intent?.action) {
        Intent.ACTION_SCREEN_OFF -> ForegroundBus.publishScreenOff()
        Intent.ACTION_SCREEN_ON, Intent.ACTION_USER_PRESENT -> handler.postDelayed({ lookAfterWaking() }, UNLOCK_LOOK_MS)
      }
    }
  }

  private fun lookAfterWaking() {
    try {
      // Behind the lock screen nothing is open yet; ACTION_USER_PRESENT follows.
      val keyguard = getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager
      if (keyguard?.isKeyguardLocked == true) return
      ForegroundBus.publishAfterUnlock(UsageReader(this).currentForegroundPackage())
    } catch (t: Throwable) {
      Log.w(ForegroundBus.TAG, "Could not look after waking: ${t.message}")
    }
  }

  private fun screenIsOn(): Boolean = (getSystemService(Context.POWER_SERVICE) as? PowerManager)?.isInteractive != false

  private var screenOffRegistered = false

  override fun onServiceConnected() {
    super.onServiceConnected()
    isRunning = true
    ForegroundBus.attach(this)
    pill = ClockPill(this) { found -> TurnClock.pillPlaced(this, found) }
    TurnClock.serviceChanged(this)
    ForegroundBus.reset()
    registerScreenOff()
    StoppedNotice.clear(this)
    if (SettingsLauncher.shouldComeBack()) comeBack()
    ForegroundBus.publishServiceChange()
    lookAtWhatIsOpen()
    Log.i(ForegroundBus.TAG, "Accessibility service connected")
  }

  /**
   * The switch was just turned on after "Open settings" in Turtle Mode: bring
   * Turtle Mode back, instead of leaving someone three screens deep in Android's
   * settings. Android lets a connected accessibility service open its own app.
   */
  private fun comeBack() = SettingsLauncher.bringBack(this)

  /** Once, for the app that was open before Android connected us (see ForegroundBus.publishAlreadyOpen). */
  private fun lookAtWhatIsOpen() {
    handler.postDelayed({
      try {
        ForegroundBus.publishAlreadyOpen(UsageReader(this).openApp(CONNECT_LOOK_BACK_MS))
      } catch (t: Throwable) {
        Log.w(ForegroundBus.TAG, "Could not look at what is open: ${t.message}")
      }
    }, CONNECT_LOOK_MS)
  }

  private fun registerScreenOff() {
    if (screenOffRegistered) return
    try {
      val filter = IntentFilter(Intent.ACTION_SCREEN_OFF).apply {
        addAction(Intent.ACTION_SCREEN_ON)
        addAction(Intent.ACTION_USER_PRESENT)
      }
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
    // Only asked for while the time stands next to the clock (ClockPill.listen).
    if (e.eventType == AccessibilityEvent.TYPE_WINDOWS_CHANGED) {
      pill?.look()
      return
    }
    val packageName = e.packageName?.toString() ?: return

    when (e.eventType) {
      AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED -> {
        // A picture-in-picture window or a toast is not the user opening an app.
        if (!isRealWindow(e)) return
        // The home screen also reports its folders and menus, sometimes just
        // after another app opened from it. Only the screen itself counts.
        if (ForegroundBus.homePackages.contains(packageName) && !isActivityWindow(packageName, e.className?.toString())) return
        // An app that stirs with the screen off is not open: its minutes would count all night.
        if (!screenIsOn()) return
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
    dropPill()
    unregisterScreenOff()
    ForegroundBus.publishServiceChange()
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

  /** Halfway a visit the minutes go on as a notification, if those are allowed. */
  private fun dropPill() {
    val old = pill ?: return
    pill = null
    old.close()
    TurnClock.serviceChanged(this)
  }

  override fun onDestroy() {
    dropPill()
    handler.removeCallbacksAndMessages(null)
    unregisterScreenOff()
    isRunning = false
    super.onDestroy()
  }
}
