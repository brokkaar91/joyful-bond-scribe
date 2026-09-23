package app.pauseloop8.nativemodule

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

/**
 * The fallback detector (CLAUDE.md rule 3).
 *
 * When the accessibility service is off — the user declined it, an OS update
 * switched it off, or Advanced Protection Mode blocks it — PauseLoop8 must still
 * work, just a little slower. This foreground service polls
 * UsageStatsManager.queryEvents about every 700 ms and publishes to the same bus
 * the accessibility service uses.
 *
 * It declares foregroundServiceType="specialUse" with a plain-language subtype
 * in the manifest, because none of the predefined types describes "notice which
 * app came to the front so the user's own pause can be shown".
 */
class ForegroundPollService : Service() {

  companion object {
    private const val CHANNEL_ID = "pauseloop8-watching"
    private const val NOTIFICATION_ID = 8801
    private const val POLL_INTERVAL_MS = 700L

    @Volatile
    var isRunning: Boolean = false
      private set

    fun start(context: Context) {
      val intent = Intent(context, ForegroundPollService::class.java)
      context.startForegroundService(intent)
    }

    fun stop(context: Context) {
      context.stopService(Intent(context, ForegroundPollService::class.java))
    }
  }

  private var scope: CoroutineScope? = null
  private var job: Job? = null
  private lateinit var reader: UsageReader

  override fun onCreate() {
    super.onCreate()
    reader = UsageReader(this)
    ForegroundBus.attach(this)
    createChannel()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    startAsForeground()
    if (job?.isActive != true) {
      val newScope = CoroutineScope(Dispatchers.Default)
      scope = newScope
      job = newScope.launch { poll() }
      isRunning = true
      Log.i(ForegroundBus.TAG, "Fallback poll service started")
    }
    // The service should come back if the system kills it for memory.
    return START_STICKY
  }

  private suspend fun poll() {
    var lastSeen: String? = null
    while (scope?.isActive == true) {
      try {
        // While the fast path is alive there is nothing for us to do, and an
        // idle service would only keep its notification up. The accessibility
        // service starts us again if it is switched off.
        if (PauseLoopAccessibilityService.isRunning) {
          Log.i(ForegroundBus.TAG, "Accessibility service is running; poll service no longer needed")
          stopSelf()
          return
        }
        val current = reader.currentForegroundPackage()
        if (current != null && current != lastSeen) {
          lastSeen = current
          ForegroundBus.publishForeground(current, "usage-stats")
        }
      } catch (t: Throwable) {
        Log.w(ForegroundBus.TAG, "poll failed: ${t.message}")
      }
      delay(POLL_INTERVAL_MS)
    }
  }

  private fun startAsForeground() {
    val notification = buildNotification()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startForeground(
        NOTIFICATION_ID,
        notification,
        ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE,
      )
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
  }

  private fun buildNotification(): Notification =
    Notification.Builder(this, CHANNEL_ID)
      .setContentTitle(getString(R.string.pauseloop_service_channel))
      .setContentText(getString(R.string.pauseloop_service_notification))
      .setSmallIcon(android.R.drawable.ic_menu_recent_history)
      .setOngoing(true)
      // The ongoing notification is required by Android and should be as quiet
      // as possible: it is not a nudge. The IMPORTANCE_MIN channel is what makes
      // it silent (no sound, vibration or status-bar icon on API 26+);
      // setSilent() exists only on androidx NotificationCompat, not on this
      // platform builder.
      .setOnlyAlertOnce(true)
      .build()

  private fun createChannel() {
    val manager = getSystemService(NotificationManager::class.java)
    val channel = NotificationChannel(
      CHANNEL_ID,
      getString(R.string.pauseloop_service_channel),
      NotificationManager.IMPORTANCE_MIN,
    )
    channel.setShowBadge(false)
    manager.createNotificationChannel(channel)
  }

  override fun onDestroy() {
    job?.cancel()
    scope?.cancel()
    job = null
    scope = null
    isRunning = false
    Log.i(ForegroundBus.TAG, "Fallback poll service stopped")
    super.onDestroy()
  }

  override fun onBind(intent: Intent?): IBinder? = null
}
