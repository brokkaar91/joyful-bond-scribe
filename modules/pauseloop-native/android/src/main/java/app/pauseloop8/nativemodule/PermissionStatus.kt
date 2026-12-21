package app.pauseloop8.nativemodule

import android.app.AppOpsManager
import android.content.Context
import android.os.Build
import android.os.Process
import android.provider.Settings
import android.text.TextUtils

/**
 * What PauseLoop8 is allowed to do right now, and whether it is actually working.
 *
 * `serviceHealthy` is the HealthCheck from SPEC.md: an OS update or an
 * aggressive OEM can switch the accessibility service off without telling the
 * user. "Enabled in settings" and "actually running" are different facts, so we
 * report both and the app can prompt when they disagree.
 */
class PermissionStatus(private val context: Context) {

  data class Status(
    val accessibility: Boolean,
    val usageStats: Boolean,
    val overlay: Boolean,
    val notifications: Boolean,
    val serviceHealthy: Boolean,
  )

  fun read(): Status {
    val enabled = isAccessibilityEnabled()
    return Status(
      accessibility = enabled,
      usageStats = hasUsageAccess(),
      overlay = Settings.canDrawOverlays(context),
      notifications = hasNotificationPermission(),
      // Enabled in settings AND connected: that is the only combination that
      // means a pause will actually appear.
      serviceHealthy = enabled && PauseLoopAccessibilityService.isRunning,
    )
  }

  /**
   * Whether our service is in the system's enabled-accessibility-services list.
   * Reading the setting is the only way to know this before the service starts.
   */
  private fun isAccessibilityEnabled(): Boolean {
    val expected = "${context.packageName}/${PauseLoopAccessibilityService::class.java.name}"
    val enabledServices = Settings.Secure.getString(
      context.contentResolver,
      Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES,
    ) ?: return false

    val splitter = TextUtils.SimpleStringSplitter(':')
    splitter.setString(enabledServices)
    for (service in splitter) {
      if (service.equals(expected, ignoreCase = true)) return true
    }
    return false
  }

  /**
   * AppOpsManager is the reliable check for usage access: unlike querying
   * events, it does not confuse "not granted" with "nothing happened yet".
   */
  private fun hasUsageAccess(): Boolean {
    val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as? AppOpsManager ?: return false
    val op = AppOpsManager.OPSTR_GET_USAGE_STATS
    val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      appOps.unsafeCheckOpNoThrow(op, Process.myUid(), context.packageName)
    } else {
      // Android 9 only has the older name for the same question.
      @Suppress("DEPRECATION")
      appOps.checkOpNoThrow(op, Process.myUid(), context.packageName)
    }
    // Some phones report MODE_DEFAULT after the switch is turned on in Settings;
    // then the permission itself says whether access was given.
    if (mode == AppOpsManager.MODE_DEFAULT) {
      return context.checkCallingOrSelfPermission(android.Manifest.permission.PACKAGE_USAGE_STATS) ==
        android.content.pm.PackageManager.PERMISSION_GRANTED
    }
    return mode == AppOpsManager.MODE_ALLOWED
  }

  private fun hasNotificationPermission(): Boolean {
    val manager = context.getSystemService(android.app.NotificationManager::class.java)
    return manager?.areNotificationsEnabled() ?: false
  }
}
