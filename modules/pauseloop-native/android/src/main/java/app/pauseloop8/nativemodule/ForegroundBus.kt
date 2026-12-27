package app.pauseloop8.nativemodule

import android.content.Context
import android.util.Log

/**
 * The single place foreground information flows through.
 *
 * Both detectors — the accessibility service and the polling fallback — publish
 * here, and the Expo module subscribes. That keeps "which app is in front"
 * answered in exactly one way, whichever path produced it, and lets the module
 * debounce once instead of twice.
 */
object ForegroundBus {

  const val TAG = "PauseLoop8"

  /** Not an app: the package name JavaScript gets when the screen goes off. */
  const val SCREEN_OFF = "screen.off"

  /** Not an app: the package name JavaScript gets when the home screen comes up. */
  const val HOME_SCREEN = "home.screen"

  /** Ignore a repeat of the same package inside this window. */
  private const val DEBOUNCE_MS = 700L

  private const val PREFS = "pauseloop_native"
  private const val KEY_WATCHED = "watched_packages"
  private const val KEY_WAKE = "wake_rules"
  private const val KEY_QUIET = "quiet_until"
  private const val KEY_GUARD = "guard_rules"

  /** Without JavaScript, bring the app up at most this often for one package. */
  private const val FALLBACK_REPEAT_MS = 10_000L

  /**
   * How long an app opened without JavaScript is remembered. Right after a phone
   * has started, bringing ScreenLimit up can take a while; with one minute it
   * came forward there with Today instead of the shield.
   */
  private const val PENDING_TTL_MS = 3 * 60_000L

  data class Foreground(
    val packageName: String,
    val source: String,
    val timestamp: Long,
    /** True when the user selected this app; false for any other app switch. */
    val watched: Boolean,
  )
  data class BrowserUrl(val packageName: String, val host: String, val timestamp: Long)

  private var listener: ((Foreground) -> Unit)? = null
  private var urlListener: ((BrowserUrl) -> Unit)? = null

  private var lastPackage: String? = null
  private var lastAt = 0L

  @Volatile
  private var appContext: Context? = null

  @Volatile
  private var pendingPackage: String? = null
  private var pendingAt = 0L
  private var lastFallbackPackage: String? = null
  private var lastFallbackAt = 0L

  /**
   * Packages the user selected. Anything else is dropped here, so a package the
   * user never chose is not even reported to JavaScript.
   */
  @Volatile
  var watchedPackages: Set<String> = emptySet()

  /**
   * The ONLY packages whose window content may be inspected, and only while the
   * Browser AI or website blocking is on (CLAUDE.md rule 2). Empty by default.
   */
  @Volatile
  var contentReadingPackages: Set<String> = emptySet()

  /**
   * The watched packages that may bring the app up while its JavaScript is not
   * running: only those a pause or block is switched on for. Null until
   * JavaScript has set it (an older build), then the watched packages count.
   * Without this, a chosen app with pauses switched off still brought
   * ScreenLimit to the front, which looked like a block (Geoff, 2026-10-04).
   */
  @Volatile
  var wakeRules: List<WakeRule>? = null

  /**
   * One rule from JavaScript (src/lib/wakeRules.ts, `encodeWakeRule`):
   * "pkg" always; "pkg|u|from|until" between two moments (ms);
   * "pkg|w|days|fromMin|toMin" a weekly window in local time, days 0 = Sunday
   * counted from the day the window starts.
   */
  data class WakeRule(
    val pkg: String,
    val from: Long? = null,
    val until: Long? = null,
    val days: Set<Int>? = null,
    val fromMin: Int = 0,
    val toMin: Int = 0,
  ) {
    fun activeAt(now: Long): Boolean {
      if (until != null) return now >= (from ?: 0L) && now < until
      val d = days ?: return true
      val cal = java.util.Calendar.getInstance().apply { timeInMillis = now }
      val minutes = cal.get(java.util.Calendar.HOUR_OF_DAY) * 60 + cal.get(java.util.Calendar.MINUTE)
      val today = cal.get(java.util.Calendar.DAY_OF_WEEK) - 1
      val wraps = fromMin > toMin
      val startedYesterday = wraps && minutes < toMin
      val day = if (startedYesterday) (today + 6) % 7 else today
      if (!d.contains(day)) return false
      return if (fromMin <= toMin) minutes in fromMin until toMin else minutes >= fromMin || minutes < toMin
    }

    companion object {
      fun parse(raw: String): WakeRule? {
        val parts = raw.split('|')
        val pkg = parts.firstOrNull()?.takeIf { it.isNotEmpty() } ?: return null
        return when (parts.getOrNull(1)) {
          null -> WakeRule(pkg)
          "u" -> {
            val from = parts.getOrNull(2)?.toLongOrNull() ?: return null
            val until = parts.getOrNull(3)?.toLongOrNull() ?: return null
            WakeRule(pkg, from = from, until = until)
          }
          "w" -> {
            val days = parts.getOrNull(2).orEmpty().split(',').mapNotNull { it.toIntOrNull() }.toSet()
            val fromMin = parts.getOrNull(3)?.toIntOrNull() ?: return null
            val toMin = parts.getOrNull(4)?.toIntOrNull() ?: return null
            WakeRule(pkg, days = days, fromMin = fromMin, toMin = toMin)
          }
          else -> null
        }
      }
    }
  }

  /**
   * Per package, until when it may open without ScreenLimit coming forward:
   * "Open anyway", an early open. JavaScript knows these windows, but it is
   * not running when this is needed.
   */
  @Volatile
  private var quietUntil: Map<String, Long> = emptyMap()

  /**
   * Gambling and adult sites (src/lib/siteCategories.ts): the rules for the
   * categories the user switched on, kept on disk. While there are any, the
   * browsers' address bar may be read even before JavaScript has started, so
   * these sites stay blocked when Android has closed ScreenLimit.
   */
  @Volatile
  var guardRules: List<GuardRule> = emptyList()

  /** One category line from JavaScript: "category|domains|tlds|contains|tokens|exceptions". */
  data class GuardRule(
    val category: String,
    val domains: List<String>,
    val tlds: List<String>,
    val contains: List<String>,
    val tokens: List<String>,
    val exceptions: List<String>,
  ) {
    /** The same steps as `matchesRules` in src/lib/siteCategories.ts. */
    fun matches(rawHost: String): Boolean {
      val h = rawHost.trim().lowercase().removePrefix("www.").removeSuffix(".")
      if (!h.contains('.')) return false
      val labels = h.split('.')
      fun covers(domain: String) = h == domain || h.endsWith(".$domain")
      if (exceptions.any { covers(it) || labels.contains(it) }) return false
      if (domains.any { covers(it) }) return true
      if (tlds.contains(labels.last())) return true
      val names = labels.dropLast(1)
      if (names.any { label -> contains.any { label.contains(it) } }) return true
      return names.any { label -> label.split('-').any { tokens.contains(it) } }
    }

    companion object {
      fun parse(raw: String): GuardRule? {
        val parts = raw.split('|')
        if (parts.size != 6 || parts[0].isEmpty()) return null
        fun list(i: Int) = parts[i].split(',').filter { it.isNotEmpty() }
        return GuardRule(parts[0], list(1), list(2), list(3), list(4), list(5))
      }
    }
  }

  /** The category of a guarded site, or null. */
  fun guardCategory(host: String): String? = guardRules.firstOrNull { it.matches(host) }?.category

  /** Set, and keep on disk, the gambling and adult site rules. */
  fun saveGuardRules(context: Context, rules: List<String>) {
    guardRules = rules.mapNotNull { GuardRule.parse(it) }
    context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .edit()
      .putStringSet(KEY_GUARD, HashSet(rules))
      .apply()
  }

  /** Never reported as an app: our own UI, system UI, permission dialogs, keyboards (and the home screen, below). */
  @Volatile
  var ignoredPackages: Set<String> = emptySet()

  /**
   * The phone's home screens. Never an app the user opened, but coming back to
   * one is leaving the app that was open, so it is reported as HOME_SCREEN.
   */
  @Volatile
  var homePackages: Set<String> = emptySet()

  /**
   * Called by everything that can run without the app's JavaScript: the
   * accessibility service, the poll service, the receivers and the module. It
   * gives the bus a context for the no-JavaScript path below, and restores the
   * watched packages, which would otherwise be empty after a reboot.
   */
  fun attach(context: Context) {
    if (appContext != null) return
    val app = context.applicationContext
    appContext = app
    val prefs = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    if (watchedPackages.isEmpty()) {
      watchedPackages = prefs.getStringSet(KEY_WATCHED, null)?.toSet() ?: emptySet()
    }
    if (wakeRules == null) {
      wakeRules = prefs.getStringSet(KEY_WAKE, null)?.mapNotNull { WakeRule.parse(it) }
    }
    if (quietUntil.isEmpty()) {
      quietUntil = decodeQuiet(prefs.getStringSet(KEY_QUIET, null))
    }
    if (guardRules.isEmpty()) {
      guardRules = prefs.getStringSet(KEY_GUARD, null)?.mapNotNull { GuardRule.parse(it) } ?: emptyList()
    }
    WidgetClock.restore(app)
    TurnClock.clean(app)
  }

  /** Set, and keep on disk, when a watched app may bring the app up without JavaScript. */
  fun saveWakeRules(context: Context, rules: List<String>) {
    wakeRules = rules.mapNotNull { WakeRule.parse(it) }
    context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .edit()
      .putStringSet(KEY_WAKE, HashSet(rules))
      .apply()
  }

  /** Whether something is switched on for this app right now (no rules yet: every watched app). */
  private fun mayWake(packageName: String, now: Long): Boolean {
    val rules = wakeRules ?: return watchedPackages.contains(packageName)
    return rules.any { it.pkg == packageName && it.activeAt(now) }
  }

  /** `packageName` may open without ScreenLimit coming forward until `untilMs`. */
  fun setQuietUntil(context: Context, packageName: String, untilMs: Long, now: Long = System.currentTimeMillis()) {
    val next = quietUntil.filterValues { it > now }.toMutableMap()
    if (untilMs > now) next[packageName] = untilMs else next.remove(packageName)
    quietUntil = next
    context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .edit()
      .putStringSet(KEY_QUIET, HashSet(next.map { (pkg, until) -> "$pkg|$until" }))
      .apply()
  }

  private fun decodeQuiet(stored: Set<String>?): Map<String, Long> =
    stored.orEmpty().mapNotNull { entry ->
      val cut = entry.lastIndexOf('|')
      if (cut <= 0) null else entry.substring(cut + 1).toLongOrNull()?.let { entry.substring(0, cut) to it }
    }.toMap()

  /** Set, and keep on disk, the packages the user selected. */
  fun saveWatchedPackages(context: Context, packages: Set<String>) {
    watchedPackages = packages
    context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .edit()
      .putStringSet(KEY_WATCHED, HashSet(packages))
      .apply()
  }

  /**
   * The watched package that was opened while nothing was listening, if it is
   * recent. JavaScript asks for it once it has started, and decides what the
   * user gets; asking clears it.
   */
  fun consumePendingPause(now: Long = System.currentTimeMillis()): String? {
    val pkg = pendingPackage ?: return null
    pendingPackage = null
    return if (now - pendingAt <= PENDING_TTL_MS) pkg else null
  }

  /**
   * JavaScript is on its way for the app that was opened: from here it is kept
   * until it is asked for. Right after a restart that took a very slow Android
   * more than three minutes, and the shield was forgotten.
   */
  fun holdPendingPause(now: Long = System.currentTimeMillis()) {
    if (pendingPackage != null && now - pendingAt <= PENDING_TTL_MS) pendingAt = Long.MAX_VALUE
  }

  /** Whether an app is waiting for its shield. Asking changes nothing. */
  fun hasPendingPause(now: Long = System.currentTimeMillis()): Boolean =
    pendingPackage != null && now - pendingAt <= PENDING_TTL_MS

  fun setListener(block: ((Foreground) -> Unit)?) {
    listener = block
  }

  fun setUrlListener(block: ((BrowserUrl) -> Unit)?) {
    urlListener = block
  }

  /** Told when the accessibility service connects or stops, so the light on Today is right at once. */
  @Volatile
  private var serviceListener: (() -> Unit)? = null

  fun setServiceListener(block: (() -> Unit)?) {
    serviceListener = block
  }

  /**
   * After a start, an update or a restart of the phone, Android connects the
   * service a moment later than the app opens. The app then looked too early,
   * and went on saying "Switched off" while everything worked.
   */
  fun publishServiceChange() {
    val tell = serviceListener ?: return
    deliver("onPermissionChange", tell) { serviceListener = null }
  }

  /** Drop every listener: the module that set them is gone. */
  fun clearListeners() {
    listener = null
    urlListener = null
    serviceListener = null
  }

  /**
   * Hand an event to JavaScript. The detectors run in the accessibility service
   * and the poll service, which outlive the app's JavaScript: when Android
   * closes the app's screen, a listener can be left pointing at a module that
   * no longer exists, and sending to it throws. Uncaught, that crashed the whole
   * app on every app switch ("ScreenLimit keeps stopping"). A listener that
   * fails is dropped, so the no-JavaScript path below takes over.
   */
  private fun deliver(name: String, send: () -> Unit, drop: () -> Unit): Boolean =
    try {
      send()
      true
    } catch (t: Throwable) {
      Log.w(TAG, "Could not deliver $name to JavaScript, dropping the listener: ${t.message}")
      drop()
      false
    }

  fun mayReadContent(packageName: String): Boolean =
    contentReadingPackages.contains(packageName) ||
      // Gambling and adult sites: browsers only, and only while a category is on.
      (guardRules.isNotEmpty() && BrowserUrlReader.isBrowser(packageName))

  /**
   * Report that `packageName` came to the foreground. Returns true when the
   * event was passed on, which the caller uses for logging only.
   *
   * EVERY app switch is reported, not only the watched ones. The TypeScript side
   * needs to know when the user left an app in order to close its usage session
   * and to tell the lab how long they stayed; if we dropped unwatched packages
   * here, a session would never end. `watched` says whether this is an app the
   * user asked us to pause, and the decision itself is made in TypeScript.
   */
  fun publishForeground(packageName: String, source: String, now: Long = System.currentTimeMillis()): Boolean {
    if (packageName.isEmpty()) return false
    if (homePackages.contains(packageName)) {
      publishHome(now)
      return false
    }
    if (ignoredPackages.contains(packageName)) return false
    TurnClock.inFront(appContext, packageName)

    // Both detectors can see the same switch; only the first one counts.
    if (packageName == lastPackage && now - lastAt < DEBOUNCE_MS) return false
    lastPackage = packageName
    lastAt = now

    val target = listener
    if (target == null) {
      if (watchedPackages.contains(packageName)) {
        showWithoutListener(packageName, now)
      } else {
        Log.d(TAG, "foreground $packageName from $source, but nothing is listening yet")
      }
      return false
    }
    val watched = watchedPackages.contains(packageName)
    val sent = deliver("foreground", { target(Foreground(packageName, source, now, watched)) }) {
      if (listener === target) listener = null
    }
    // JavaScript is gone after all: treat it like nobody listening.
    if (!sent && watched) showWithoutListener(packageName, now)
    return sent
  }

  /** The last app reported in front (SCREEN_OFF after the screen went off), or null. */
  val lastForeground: String?
    get() = lastPackage

  /** When that was reported. */
  val lastForegroundAt: Long
    get() = lastAt

  /** Whether `packageName` in front means the app before it was left: not our own pause, a keyboard or a system dialog. */
  fun countsAsSwitch(packageName: String): Boolean =
    homePackages.contains(packageName) || !ignoredPackages.contains(packageName)

  /**
   * The check came due and `packageName` is still in front: tell JavaScript,
   * which decides whether the shield is due. When Android closed ScreenLimit
   * halfway a turn there is no JavaScript, and the end still counts: then the
   * app is brought up to decide.
   */
  fun publishStillInFront(packageName: String, now: Long = System.currentTimeMillis()) {
    val watched = watchedPackages.contains(packageName)
    val target = listener
    val sent = target != null && deliver("timer", { target(Foreground(packageName, "timer", now, watched)) }) {
      if (listener === target) listener = null
    }
    if (!sent && watched) showWithoutListener(packageName, now)
  }

  /**
   * The service just connected and `current` was open already, so it never
   * reports itself: right after a phone has started, or when Android restarted
   * the service while someone was scrolling. Not when an app reported meanwhile.
   */
  fun publishAlreadyOpen(current: String?) {
    if ((lastPackage != null && lastPackage != SCREEN_OFF) || current == null) return
    publishForeground(current, "usage-stats")
  }

  /**
   * The screen went off. Reported to JavaScript as a switch to this made-up
   * package, so whatever app was open is closed in the books (and its nudge
   * cancelled). Without JavaScript there is nothing to tell.
   */
  fun publishScreenOff(now: Long = System.currentTimeMillis()) {
    lastPackage = SCREEN_OFF
    lastAt = now
    TurnClock.inFront(appContext, SCREEN_OFF)
    val target = listener ?: return
    deliver("screen off", { target(Foreground(SCREEN_OFF, "screen", now, false)) }) {
      if (listener === target) listener = null
    }
  }

  /**
   * The home screen (or recents, which is part of it) came to the front: the app
   * that was open is left. Without this, an app stayed "open" for JavaScript
   * until another one was: no new pause after coming back to it, and a limit
   * that ran out could come up over the home screen (the audit of 2026-12-21).
   */
  private fun publishHome(now: Long) {
    if (lastPackage == HOME_SCREEN) return
    lastPackage = HOME_SCREEN
    lastAt = now
    TurnClock.inFront(appContext, HOME_SCREEN)
    val target = listener
    if (target == null) {
      appContext?.let { WidgetClock.homeShown(it) }
      return
    }
    deliver("home", { target(Foreground(HOME_SCREEN, "home", now, false)) }) {
      if (listener === target) listener = null
    }
  }

  /**
   * A minute passed on the home screen while a Focus runs: JavaScript draws the
   * widget again. False when nothing is listening.
   */
  fun publishWidgetTick(now: Long = System.currentTimeMillis()): Boolean {
    val target = listener ?: return false
    return deliver("widget tick", { target(Foreground(HOME_SCREEN, "widget", now, false)) }) {
      if (listener === target) listener = null
    }
  }

  /**
   * The phone was unlocked. The app that was left in front usually reports
   * itself again; where Android stays silent, `current` (from the usage log)
   * does it, so an app that is open again counts as opened.
   */
  fun publishAfterUnlock(current: String?) {
    if (lastPackage != SCREEN_OFF || current == null) return
    publishForeground(current, "usage-stats")
  }

  fun publishBrowserUrl(packageName: String, host: String) {
    if (!mayReadContent(packageName)) return
    val target = urlListener
    if (target == null) {
      // Nobody listening: only a gambling or adult site brings the app up.
      guardCategory(host)?.let { showSiteWithoutListener(packageName, it, System.currentTimeMillis()) }
      return
    }
    deliver("browser url", { target(BrowserUrl(packageName, host, System.currentTimeMillis())) }) {
      if (urlListener === target) urlListener = null
    }
  }

  /**
   * A watched app came to the front while the app's JavaScript is not running:
   * after a reboot, or once Android closed the app to free memory. The
   * accessibility service still runs then, but nobody is listening, and without
   * this no pause would appear until the user opened PauseLoop8 themselves.
   * Bring the app up and leave the package for JavaScript to decide on.
   */
  private fun showWithoutListener(packageName: String, now: Long) {
    val ctx = appContext ?: return
    // Nothing is switched on that could pause this app, or the user was just
    // let in: stay out of the way instead of coming forward to decide nothing.
    if (!mayWake(packageName, now)) return
    val until = quietUntil[packageName] ?: 0L
    if (until > now) {
      // A turn that still runs, while the clock for its end may be gone (the phone started again halfway).
      Scheduler(ctx).scheduleCheck(packageName, until + 500L)
      TurnClock.showAgain(ctx, packageName, until)
      return
    }
    if (packageName == lastFallbackPackage && now - lastFallbackAt < FALLBACK_REPEAT_MS) return
    lastFallbackPackage = packageName
    lastFallbackAt = now
    pendingPackage = packageName
    pendingAt = now
    Log.i(TAG, "foreground $packageName with nothing listening; starting the app for it")
    try {
      PauseActivity.show(ctx, packageName, "pending")
    } catch (t: Throwable) {
      Log.w(TAG, "Could not start the app for $packageName: ${t.message}")
    }
  }

  /**
   * A guarded site is open while the app's JavaScript is not running. Bring the
   * app up with "site|category|package" pending; JavaScript shows the block.
   */
  private fun showSiteWithoutListener(packageName: String, category: String, now: Long) {
    val ctx = appContext ?: return
    val pending = "site|$category|$packageName"
    if (pending == lastFallbackPackage && now - lastFallbackAt < FALLBACK_REPEAT_MS) return
    lastFallbackPackage = pending
    lastFallbackAt = now
    pendingPackage = pending
    pendingAt = now
    try {
      PauseActivity.show(ctx, packageName, "pending")
    } catch (t: Throwable) {
      Log.w(TAG, "Could not start the app for a guarded site: ${t.message}")
    }
  }

  /**
   * Clears the debounce, so the next event is always reported. With the screen
   * off there is none to clear, and that it is off must be known on waking.
   */
  fun reset() {
    if (lastPackage != SCREEN_OFF) lastPackage = null
    lastAt = 0L
  }
}
