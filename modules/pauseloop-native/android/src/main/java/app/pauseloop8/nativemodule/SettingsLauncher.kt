package app.pauseloop8.nativemodule

import android.app.Activity
import android.app.AppOpsManager
import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.content.res.Resources
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Log

/**
 * Deep links into the Android settings screens the user needs.
 *
 * Every one of these is "open the setting and let the user decide". PauseLoop8
 * never grants itself anything, and it never asks to be exempt from battery
 * optimisation (CLAUDE.md rule 4).
 */
class SettingsLauncher(private val context: Context) {

  companion object {
    /** Someone sent to the switch gets this long; then ScreenLimit no longer comes back by itself. */
    private const val COME_BACK_MS = 5 * 60_000L

    @Volatile
    private var sentToSwitchAt = 0L

    /** True once, when the service was switched on right after our own button. */
    fun shouldComeBack(): Boolean {
      val soon = sentToSwitchAt > 0 && System.currentTimeMillis() - sentToSwitchAt < COME_BACK_MS
      sentToSwitchAt = 0L
      return soon
    }

    /** ScreenLimit to the front, instead of leaving someone deep in Android's settings. */
    fun bringBack(context: Context) {
      try {
        context.packageManager.getLaunchIntentForPackage(context.packageName)?.let { open ->
          open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
          context.startActivity(open)
        }
      } catch (t: Throwable) {
        Log.w(ForegroundBus.TAG, "Could not come back to the app: ${t.message}")
      }
    }
  }

  /**
   * Android's list of accessibility services. Phones that understand the extra
   * scroll to ScreenLimit in it and light it up; the others ignore it.
   */
  fun openAccessibility(): Boolean {
    sentToSwitchAt = System.currentTimeMillis()
    val row = ComponentName(context, PauseLoopAccessibilityService::class.java).flattenToString()
    val key = ":settings:fragment_args_key"
    val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
      .putExtra(key, row)
      .putExtra(":settings:show_fragment_args", Bundle().apply { putString(key, row) })
    return open(intent)
  }

  /** ScreenLimit's own page where the phone has one (Android 10 and up), otherwise the whole list. */
  fun openUsageAccess(from: Activity?): Boolean {
    comeBackWhen(AppOpsManager.OPSTR_GET_USAGE_STATS) { PermissionStatus(context).read().usageStats }
    return open(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, Uri.parse("package:${context.packageName}")), from) ||
      open(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS), from)
  }

  fun openOverlay(from: Activity?): Boolean {
    comeBackWhen(AppOpsManager.OPSTR_SYSTEM_ALERT_WINDOW) { Settings.canDrawOverlays(context) }
    return open(
      Intent(
        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
        Uri.parse("package:${context.packageName}"),
      ),
      from,
    )
  }

  private val main = Handler(Looper.getMainLooper())
  private var switchListener: AppOpsManager.OnOpChangedListener? = null

  /**
   * Come back once, when the switch behind [op] goes on within five minutes.
   * Android may refuse or be late; then the user taps back, which the screen
   * says as well. Nothing depends on it.
   */
  private fun comeBackWhen(op: String, granted: () -> Boolean) {
    val ops = context.getSystemService(Context.APP_OPS_SERVICE) as? AppOpsManager ?: return
    val since = System.currentTimeMillis()
    main.post {
      stopWaiting(ops)
      if (granted()) return@post
      val listener = AppOpsManager.OnOpChangedListener { _, changed ->
        if (changed == context.packageName) main.post { switched(ops, since, granted) }
      }
      switchListener = listener
      try {
        ops.startWatchingMode(op, context.packageName, listener)
      } catch (t: Throwable) {
        switchListener = null
        Log.w(ForegroundBus.TAG, "Could not wait for the switch: ${t.message}")
      }
    }
  }

  private fun switched(ops: AppOpsManager, since: Long, granted: () -> Boolean) {
    if (switchListener == null) return
    val late = System.currentTimeMillis() - since > COME_BACK_MS
    if (!late && !granted()) return
    stopWaiting(ops)
    if (!late) bringBack(context)
  }

  private fun stopWaiting(ops: AppOpsManager) {
    val listener = switchListener ?: return
    switchListener = null
    ops.stopWatchingMode(listener)
  }

  /** Another app's page in Android's settings (App info), for the trial app: putting the real one to rest. */
  fun openAppInfo(packageName: String): Boolean =
    open(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))

  fun openNotifications() = open(
    Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
      .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName),
  )

  /**
   * Manufacturer autostart screens. These are undocumented and change between
   * versions, so every one is attempted and a false return tells the UI to show
   * written steps instead.
   */
  fun openOemAutostart(): Boolean {
    val candidates = when (Build.MANUFACTURER.lowercase()) {
      "xiaomi", "redmi", "poco" -> listOf(
        "com.miui.securitycenter" to "com.miui.permcenter.autostart.AutoStartManagementActivity",
      )
      "oppo", "realme" -> listOf(
        "com.coloros.safecenter" to "com.coloros.safecenter.permission.startup.StartupAppListActivity",
        "com.oppo.safe" to "com.oppo.safe.permission.startup.StartupAppListActivity",
      )
      "oneplus" -> listOf(
        "com.oneplus.security" to "com.oneplus.security.chainlaunch.view.ChainLaunchAppListActivity",
      )
      "huawei", "honor" -> listOf(
        "com.huawei.systemmanager" to "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity",
      )
      "vivo" -> listOf(
        "com.vivo.permissionmanager" to "com.vivo.permissionmanager.activity.BgStartUpManagerActivity",
      )
      // Samsung has no autostart list; its battery screen is the right place.
      "samsung" -> emptyList()
      else -> emptyList()
    }

    for ((pkg, cls) in candidates) {
      val intent = Intent().apply {
        component = ComponentName(pkg, cls)
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      if (open(intent)) return true
    }

    // Fall back to this app's own details page, which has the battery setting on
    // every skin.
    return open(
      Intent(
        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
        Uri.parse("package:${context.packageName}"),
      ),
    )
  }

  fun manufacturer(): String = Build.MANUFACTURER

  /** Is the phone itself in dark mode? The app is always dark, so its own setting says nothing. */
  fun isSystemDark(): Boolean =
    (Resources.getSystem().configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES

  /**
   * `from`: open the page on top of this screen, in ScreenLimit's own task, so
   * that back leads straight to ScreenLimit and Android lets it come back.
   */
  private fun open(intent: Intent, from: Activity? = null): Boolean {
    if (from == null) intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return try {
      (from ?: context).startActivity(intent)
      true
    } catch (_: ActivityNotFoundException) {
      false
    } catch (_: SecurityException) {
      // Some OEM activities exist but refuse third-party callers.
      false
    }
  }
}
