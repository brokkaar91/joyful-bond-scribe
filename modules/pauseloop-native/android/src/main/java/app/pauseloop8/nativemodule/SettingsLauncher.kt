package app.pauseloop8.nativemodule

import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings

/**
 * Deep links into the Android settings screens the user needs.
 *
 * Every one of these is "open the setting and let the user decide". PauseLoop8
 * never grants itself anything, and it never asks to be exempt from battery
 * optimisation (CLAUDE.md rule 4).
 */
class SettingsLauncher(private val context: Context) {

  fun openAccessibility() = open(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))

  fun openUsageAccess() = open(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))

  fun openOverlay() = open(
    Intent(
      Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
      Uri.parse("package:${context.packageName}"),
    ),
  )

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
