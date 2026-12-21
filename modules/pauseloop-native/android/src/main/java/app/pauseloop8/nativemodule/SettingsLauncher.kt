package app.pauseloop8.nativemodule

import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings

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
  fun openUsageAccess(): Boolean =
    open(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, Uri.parse("package:${context.packageName}"))) ||
      open(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))

  fun openOverlay() = open(
    Intent(
      Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
      Uri.parse("package:${context.packageName}"),
    ),
  )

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

  private fun open(intent: Intent): Boolean {
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return try {
      context.startActivity(intent)
      true
    } catch (_: ActivityNotFoundException) {
      false
    } catch (_: SecurityException) {
      // Some OEM activities exist but refuse third-party callers.
      false
    }
  }
}
