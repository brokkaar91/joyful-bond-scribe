package app.pauseloop8.nativemodule

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log

/**
 * Restarts the fallback detector after a reboot or an app update.
 *
 * The accessibility service is restarted by the system on its own; the polling
 * service is ours to bring back. An app update is the case SPEC.md's HealthCheck
 * is about: Android sometimes switches an accessibility service off on update,
 * and the user has to be told rather than left with an app that quietly stopped.
 */
class BootReceiver : BroadcastReceiver() {

  override fun onReceive(context: Context?, intent: Intent?) {
    val ctx = context ?: return
    val action = intent?.action ?: return
    if (action != Intent.ACTION_BOOT_COMPLETED && action != Intent.ACTION_MY_PACKAGE_REPLACED) {
      return
    }

    Log.i(ForegroundBus.TAG, "Restarting detection after $action")
    try {
      // Only start the fallback when it is actually needed; if the accessibility
      // service comes back we do not want a second detector polling forever.
      if (!PauseLoopAccessibilityService.isRunning) {
        ForegroundPollService.start(ctx)
      }
    } catch (t: Throwable) {
      // Starting a foreground service from boot can be refused; the app will
      // start it again on next launch.
      Log.w(ForegroundBus.TAG, "Could not restart poll service: ${t.message}")
    }
  }
}
