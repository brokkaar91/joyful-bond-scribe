package app.pauseloop8.nativemodule

import android.app.StatusBarManager
import android.content.Context
import android.graphics.drawable.Icon
import android.os.Build
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * The Expo module: the only thing JavaScript talks to.
 *
 * It stays deliberately thin (CLAUDE.md rule 10). It reports which app came to
 * the front, reads the user's own usage totals, opens settings screens and puts
 * the pause UI on screen. It decides nothing: whether to pause, how long for,
 * and what the budget means are all answered in TypeScript.
 */
class PauseLoopNativeModule : Module() {

  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "React context is not available" }

  private val permissions by lazy { PermissionStatus(context) }
  private val settings by lazy { SettingsLauncher(context) }
  private val usage by lazy { UsageReader(context) }
  private val apps by lazy { AppList(context) }
  private val scheduler by lazy { Scheduler(context) }

  override fun definition() = ModuleDefinition {
    Name("PauseLoopNative")

    Events("onForeground", "onBrowserUrl", "onPermissionChange", "onFocusTile")

    OnCreate {
      ForegroundBus.attach(context)
      // Never react to ourselves, the launcher, system UI or a keyboard.
      rememberIgnoredPackages()
    }

    // The JavaScript runtime is going away while the detectors keep running:
    // they must stop sending to it (see ForegroundBus.deliver).
    OnDestroy { ForegroundBus.clearListeners() }

    // Per event, not for all events at once: JavaScript subscribes to
    // onPermissionChange on its own schedule, and removing that subscription
    // must not silence the foreground detector (or the other way round).
    OnStartObserving("onForeground") {
      ForegroundBus.setListener { event ->
        sendEvent(
          "onForeground",
          mapOf(
            "packageName" to event.packageName,
            "source" to event.source,
            "timestamp" to event.timestamp,
            "watched" to event.watched,
          ),
        )
      }
    }
    OnStopObserving("onForeground") { ForegroundBus.setListener(null) }

    OnStartObserving("onBrowserUrl") {
      ForegroundBus.setUrlListener { event ->
        sendEvent(
          "onBrowserUrl",
          mapOf(
            "packageName" to event.packageName,
            "host" to event.host,
            "timestamp" to event.timestamp,
          ),
        )
      }
    }

    OnStopObserving("onBrowserUrl") { ForegroundBus.setUrlListener(null) }

    // The Focus tile was tapped; JavaScript asks for the tap with takeFocusTile.
    OnStartObserving("onFocusTile") { ForegroundBus.setTileListener { sendEvent("onFocusTile", emptyMap<String, Any>()) } }
    OnStopObserving("onFocusTile") { ForegroundBus.setTileListener(null) }

    /**
     * Start detecting. The fallback poll service only runs when the fast path is
     * unavailable, so a healthy install carries no extra battery cost.
     */
    AsyncFunction("start") {
      ForegroundBus.reset()
      // A keyboard or home screen app installed since then counts too.
      rememberIgnoredPackages()
      if (!PauseLoopAccessibilityService.isRunning && permissions.read().usageStats) {
        ForegroundPollService.start(context)
      }
      emitPermissions()
    }

    // The listener is not cleared here: it belongs to the onForeground
    // subscription, which JavaScript removes itself. Clearing it here raced a
    // restart and could leave the detector with nobody listening.
    AsyncFunction("stop") {
      ForegroundPollService.stop(context)
    }

    AsyncFunction("getPermissionStatus") {
      val status = permissions.read()
      mapOf(
        "accessibility" to status.accessibility,
        "usageStats" to status.usageStats,
        "overlay" to status.overlay,
        "notifications" to status.notifications,
        "serviceHealthy" to status.serviceHealthy,
      )
    }

    AsyncFunction("openAccessibilitySettings") { settings.openAccessibility() }
    AsyncFunction("openUsageAccessSettings") { settings.openUsageAccess(appContext.currentActivity) }
    AsyncFunction("openOverlaySettings") { settings.openOverlay(appContext.currentActivity) }
    AsyncFunction("openNotificationSettings") { settings.openNotifications() }
    AsyncFunction("openAppInfo") { packageName: String -> settings.openAppInfo(packageName) }
    AsyncFunction("openOemAutostartSettings") { settings.openOemAutostart() }
    AsyncFunction("getOemName") { settings.manufacturer() }
    AsyncFunction("isSystemDark") { settings.systemDark() }

    // When the user's next alarm goes off (epoch ms), for the night pause's
    // "stop now: 7h 09m of sleep". Public without any permission; null when
    // no alarm is set.
    AsyncFunction("getNextAlarm") {
      val alarms = context.getSystemService(Context.ALARM_SERVICE) as android.app.AlarmManager
      alarms.nextAlarmClock?.triggerTime?.toDouble()
    }

    // Asks the launcher to put a ScreenLimit widget on the home screen (Android 8+).
    // Android shows its own dialog; false when the launcher can't pin widgets,
    // so the app explains the long-press way instead. `name` is the widget's
    // name in app.config.ts; react-native-android-widget makes the receiver
    // <package>.widget.<name>.
    AsyncFunction("requestPinWidget") { name: String ->
      if (android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.O) return@AsyncFunction false
      val manager = android.appwidget.AppWidgetManager.getInstance(context)
      if (!manager.isRequestPinAppWidgetSupported) return@AsyncFunction false
      val provider = android.content.ComponentName(context.packageName, "${context.packageName}.widget.$name")
      manager.requestPinAppWidget(provider, null, null)
    }

    /** What the Focus tile shows, and what a tap on it starts (FocusTileService.kt). */
    AsyncFunction("setFocusTile") { ready: Boolean, endsAtMs: Double, strict: Boolean, minutes: Int, packages: List<String>, untilText: String ->
      FocusTile.update(context, FocusTile.State(ready, endsAtMs.toLong(), strict, minutes, packages.toSet(), untilText))
    }

    AsyncFunction("takeFocusTile") { FocusTile.take(context) }

    // Android's own question "add this tile?". "added", "no", or "unsupported"
    // (before Android 13, or a phone that cannot ask): then the app explains it.
    AsyncFunction("requestFocusTile") { promise: Promise -> askForFocusTile(promise) }.runOnQueue(Queues.MAIN)

    AsyncFunction("getInstalledApps") {
      apps.launcherApps().map {
        mapOf(
          "packageName" to it.packageName,
          "label" to it.label,
          "iconBase64" to it.iconBase64,
          "category" to it.category,
        )
      }
    }

    /**
     * The raw events behind screen time. The minutes are worked out in
     * TypeScript (src/lib/usage.ts), where the rules are unit-tested; see
     * UsageReader.events for why the arithmetic no longer lives here.
     * `ignored` lists the launcher, system UI, keyboards and this app, which
     * never count as screen time.
     */
    AsyncFunction("getUsageEvents") { startMs: Double, endMs: Double ->
      val raw = usage.events(startMs.toLong(), endMs.toLong())
      mapOf(
        "names" to raw.names,
        "p" to raw.packageIndex,
        "c" to raw.component,
        "k" to raw.kind,
        "t" to raw.time,
        "ignored" to ForegroundBus.ignoredPackages.toList(),
      )
    }

    /**
     * Bring the pause UI to the front, over the app the user just opened.
     * Without this the TypeScript side would navigate to the pause route while
     * our app is still in the background, and the user would see nothing.
     *
     * Returns false when our own launch intent cannot be resolved, which means
     * the app was killed and there is nothing to bring forward.
     */
    AsyncFunction("showPause") { packageName: String, route: String ->
      PauseActivity.show(context, packageName, route)
    }

    /** "Let it go": send the user home. The other app is never force-stopped. */
    AsyncFunction("goHome") { PauseActivity.goHome(context) }

    /**
     * "Open anyway" and every other way of choosing the app: step our task back
     * so the app the user opened, still running behind us, is in front again.
     * Only marking the pause closed left the user inside PauseLoop8.
     */
    AsyncFunction("closePause") {
      PauseActivity.dismiss(appContext.currentActivity)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("consumePendingPause") { ForegroundBus.consumePendingPause() }

    /**
     * The packages the user selected. Anything else is not reported at all, so
     * an app the user never chose never reaches JavaScript.
     */
    AsyncFunction("setWatchedPackages") { packages: List<String> ->
      // Kept on disk too: after a reboot the accessibility service starts long
      // before any JavaScript does, and must already know what to watch.
      ForegroundBus.saveWatchedPackages(context, packages.toSet())
    }

    /** When a watched app may bring the app up while JavaScript is not running (src/lib/wakeRules.ts). */
    AsyncFunction("setWakeRules") { rules: List<String> ->
      ForegroundBus.saveWakeRules(context, rules)
    }

    /** An app the user was let into ("Open anyway", an early open): no coming forward until then. */
    AsyncFunction("setQuietUntil") { packageName: String, untilMs: Double ->
      ForegroundBus.setQuietUntil(context, packageName, untilMs.toLong())
    }

    /** Gambling and adult site rules (src/lib/siteCategories.ts), kept for when JavaScript is not running. */
    AsyncFunction("setGuardRules") { rules: List<String> ->
      ForegroundBus.saveGuardRules(context, rules)
    }

    /**
     * The ONLY packages whose window content may be inspected, and only while
     * Site block or Browser AI is on (CLAUDE.md rule 2). An empty list means the
     * service reads nothing but the foreground package name.
     */
    AsyncFunction("setContentReadingPackages") { packages: List<String> ->
      ForegroundBus.contentReadingPackages = packages.toSet()
    }

    AsyncFunction("scheduleDeepPause") { id: String, startMs: Double, endMs: Double ->
      scheduler.scheduleDeepPause(id, startMs.toLong(), endMs.toLong())
    }

    AsyncFunction("cancelDeepPause") { id: String -> scheduler.cancelDeepPause(id) }

    // --- Doomscroll limit ---

    /** At `atMs`, report `packageName` again (source "doomscroll") if it is still in front. */
    AsyncFunction("scheduleDoomscrollCheck") { packageName: String, atMs: Double ->
      scheduler.scheduleDoomscrollCheck(packageName, atMs.toLong())
    }

    AsyncFunction("cancelDoomscrollCheck") { scheduler.cancelDoomscrollCheck() }

    /** Meters scrolled per chosen app on `day` ("2026-09-25"). Scroll distance only. */
    AsyncFunction("getScrolledMeters") { day: String -> ScrollMeter.metersFor(context, day) }

    /** Slowly dim `packageName`; false when the accessibility service is not running. */
    AsyncFunction("startDim") { packageName: String, rampMs: Double, maxAlpha: Double ->
      val service = PauseLoopAccessibilityService.instance ?: return@AsyncFunction false
      service.startDim(packageName, rampMs.toLong(), maxAlpha.toFloat())
      true
    }

    AsyncFunction("stopDim") { PauseLoopAccessibilityService.instance?.stopDim() }

    /**
     * HealthCheck: an OS update or an OEM can switch the accessibility service
     * off silently. Re-reading on resume is what lets the app say so rather than
     * appear broken.
     */
    OnActivityEntersForeground {
      // A lifecycle hook that throws takes the app down; nothing here is worth that.
      try {
        emitPermissions()
        val status = permissions.read()
        if (!status.serviceHealthy && status.usageStats && !ForegroundPollService.isRunning) {
          // The fast path died; bring the fallback up so detection keeps working.
          ForegroundPollService.start(context)
        }
      } catch (t: Throwable) {
        android.util.Log.w(ForegroundBus.TAG, "Health check on resume failed: ${t.message}")
      }
    }
  }

  private fun askForFocusTile(promise: Promise) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
      promise.resolve("unsupported")
      return
    }
    try {
      val bar = context.getSystemService(StatusBarManager::class.java)
      val label = context.getString(R.string.screenlimit_focus_tile)
      val icon = Icon.createWithResource(context, R.drawable.screenlimit_focus_tile)
      // Android 13 and up only: checked with Build.VERSION_CODES.TIRAMISU above.
      bar.requestAddTileService(FocusTile.component(context), label, icon, context.mainExecutor) { result ->
        val answer = when (result) {
          StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ADDED -> "added"
          StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ALREADY_ADDED -> "added"
          StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_NOT_ADDED -> "no"
          else -> "unsupported"
        }
        promise.resolve(answer)
      }
    } catch (t: Throwable) {
      promise.resolve("unsupported")
    }
  }

  private fun emitPermissions() {
    val status = permissions.read()
    sendEvent(
      "onPermissionChange",
      mapOf(
        "accessibility" to status.accessibility,
        "usageStats" to status.usageStats,
        "overlay" to status.overlay,
        "notifications" to status.notifications,
        "serviceHealthy" to status.serviceHealthy,
      ),
    )
  }

  /**
   * Packages that are never "the user opened an app": ourselves, the home
   * screen, the system UI and the keyboard.
   */
  private fun rememberIgnoredPackages() {
    try {
      val homes = homePackages()
      ForegroundBus.homePackages = homes
      // The home screen never counts as screen time either.
      ForegroundBus.ignoredPackages = buildIgnoredPackages() + homes
    } catch (t: Throwable) {
      android.util.Log.w(ForegroundBus.TAG, "Could not look up the home screen: ${t.message}")
    }
  }

  /** Every home screen app on the phone (the <queries> block lists the HOME intent for this). */
  private fun homePackages(): Set<String> {
    val home = android.content.Intent(android.content.Intent.ACTION_MAIN)
      .addCategory(android.content.Intent.CATEGORY_HOME)
    val manager = context.packageManager
    val all = manager.queryIntentActivities(home, 0).mapNotNull { it.activityInfo?.packageName }
    val default = manager.resolveActivity(home, android.content.pm.PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo?.packageName
    // Settings answers the HOME intent too, with a stand-in for when there is no
    // home screen; "android" is the chooser between two of them.
    return (all + listOfNotNull(default)).filterNot { it == "com.android.settings" || it == "android" || it == context.packageName }.toSet()
  }

  /**
   * Android's own dialogs over an app: a permission question, the share sheet,
   * signing in with Google. Answering one is not leaving the app.
   */
  private val systemDialogs = setOf(
    "com.android.permissioncontroller",
    "com.google.android.permissioncontroller",
    "com.android.intentresolver",
    "com.google.android.gms",
  )

  private fun buildIgnoredPackages(): Set<String> {
    val ignored = (setOf(context.packageName, "com.android.systemui", "android") + systemDialogs).toMutableSet()

    val inputManager =
      context.getSystemService(Context.INPUT_METHOD_SERVICE) as? android.view.inputmethod.InputMethodManager
    inputManager?.enabledInputMethodList?.forEach { ignored.add(it.packageName) }

    return ignored
  }
}
