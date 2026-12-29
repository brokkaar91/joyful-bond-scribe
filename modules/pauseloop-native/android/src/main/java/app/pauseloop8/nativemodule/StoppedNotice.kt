package app.pauseloop8.nativemodule

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.util.Log

/**
 * The one message when neither detector can run any more (SPEC.md HealthCheck).
 *
 * Android switches the accessibility service off now and then, after an update
 * for example, and may refuse to start the fallback from the background. The
 * pauses then simply stopped, and nobody could tell why. This says so once,
 * opens the app on a tap (the app brings the fallback back by itself), and is
 * taken away the moment detection runs again.
 */
object StoppedNotice {

  private const val CHANNEL_ID = "screenlimit-stopped"
  private const val NOTIFICATION_ID = 8802

  fun show(context: Context) {
    try {
      val manager = context.getSystemService(NotificationManager::class.java) ?: return
      manager.createNotificationChannel(
        NotificationChannel(
          CHANNEL_ID,
          context.getString(R.string.screenlimit_stopped_channel),
          NotificationManager.IMPORTANCE_DEFAULT,
        ),
      )
      val text = context.getString(R.string.screenlimit_stopped_text)
      val builder = Notification.Builder(context, CHANNEL_ID)
        .setContentTitle(context.getString(R.string.screenlimit_stopped_title))
        .setContentText(text)
        .setStyle(Notification.BigTextStyle().bigText(text))
        .setSmallIcon(noticeIcon(context))
        .setAutoCancel(true)
      context.packageManager.getLaunchIntentForPackage(context.packageName)?.let { open ->
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        builder.setContentIntent(
          PendingIntent.getActivity(context, NOTIFICATION_ID, open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT),
        )
      }
      manager.notify(NOTIFICATION_ID, builder.build())
    } catch (t: Throwable) {
      Log.w(ForegroundBus.TAG, "Could not say that detection stopped: ${t.message}")
    }
  }

  fun clear(context: Context) {
    try {
      context.getSystemService(NotificationManager::class.java)?.cancel(NOTIFICATION_ID)
    } catch (t: Throwable) {
      Log.w(ForegroundBus.TAG, "Could not clear the message: ${t.message}")
    }
  }
}

/**
 * The turtle in one color, on every message of ours. expo-notifications puts it
 * into the app (app.config.ts); without it, Android's own clock.
 */
internal fun noticeIcon(context: Context): Int =
  context.resources.getIdentifier("notification_icon", "drawable", context.packageName).takeIf { it != 0 }
    ?: android.R.drawable.ic_menu_recent_history
