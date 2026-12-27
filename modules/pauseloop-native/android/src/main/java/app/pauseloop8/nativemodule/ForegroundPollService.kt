package app.pauseloop8.nativemodule

import android.app.KeyguardManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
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

  /** The app last reported, so one that stays open is reported once. */
  @Volatile
  private var lastSeen: String? = null

  /** As in the accessibility service: the screen going off ends time in an app. */
  private val screenOffReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
      if (intent?.action != Intent.ACTION_SCREEN_OFF) return
      if (PauseLoopAccessibilityService.isRunning) return
      // The app that is in front once the phone is unlocked is opened again.
      lastSeen = null
      ForegroundBus.publishScreenOff()
    }
  }

  /** Nobody is using an app with the screen off or on the lock screen (and then there is nothing to look up). */
  private fun inUse(): Boolean {
    val power = getSystemService(Context.POWER_SERVICE) as? PowerManager
    if (power?.isInteractive == false) return false
    val keyguard = getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager
    return keyguard?.isKeyguardLocked != true
  }
  private var screenOffRegistered = false

  override fun onCreate() {
    super.onCreate()
    reader = UsageReader(this)
    ForegroundBus.attach(this)
    createChannel()
    try {
      val filter = IntentFilter(Intent.ACTION_SCREEN_OFF)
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

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    // Android 12+ can refuse a foreground service, above all when the system
    // restarts this sticky service while the app is in the background. Uncaught,
    // that crashed the app, and START_STICKY made it crash again and again.
    // Then stop quietly: the app starts the fallback again when it is opened.
    try {
      startAsForeground()
    } catch (t: Throwable) {
      Log.w(ForegroundBus.TAG, "Could not run as a foreground service: ${t.message}")
      if (!PauseLoopAccessibilityService.isRunning) StoppedNotice.show(this)
      stopSelf()
      return START_NOT_STICKY
    }
    if (job?.isActive != true) {
      val newScope = CoroutineScope(Dispatchers.Default)
      scope = newScope
      job = newScope.launch { poll() }
      isRunning = true
      StoppedNotice.clear(this)
      Log.i(ForegroundBus.TAG, "Fallback poll service started")
    }
    // The service should come back if the system kills it for memory.
    return START_STICKY
  }

  private suspend fun poll() {
    while (scope?.isActive == true) {
      try {
        // While the fast path is alive there is nothing for us to do, but we
        // stay running (quietly): if that service is switched off, Android may
        // refuse to start us again from the background, and detection would
        // stop until the app is opened (CLAUDE.md rule 3).
        if (!PauseLoopAccessibilityService.isRunning && inUse()) {
          val current = reader.currentForegroundPackage()
          if (current != null && current != lastSeen) {
            lastSeen = current
            ForegroundBus.publishForeground(current, "usage-stats")
          }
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
      // Never bundled with the minutes next to the clock (see TurnClock).
      .setGroup(CHANNEL_ID)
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
    if (screenOffRegistered) {
      screenOffRegistered = false
      try {
        unregisterReceiver(screenOffReceiver)
      } catch (t: Throwable) {
        Log.w(ForegroundBus.TAG, "Could not stop listening for screen off: ${t.message}")
      }
    }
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
