package app.pauseloop8.nativemodule

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.util.Log

/**
 * The pause launcher.
 *
 * The pause UI itself is React Native, inside the app's own main activity, so
 * this activity exists only to bring that UI to the front over whatever app the
 * user just opened, and to hand back control afterwards. It is a separate task
 * excluded from recents, so it never leaves a card the user has to dismiss.
 *
 * "Let it go" sends the user HOME. It never force-stops the other app: we show a
 * screen and get out of the way (CLAUDE.md rule 5).
 */
class PauseActivity : Activity() {

  companion object {
    const val EXTRA_PACKAGE = "package"
    const val EXTRA_ROUTE = "route"

    /** Set while a pause is on screen, so we never stack two. */
    @Volatile
    var isShowing: Boolean = false
      private set

    /**
     * Bring the app's pause UI to the front. Returns false when the main
     * activity cannot be found, which means the app was killed and there is
     * nothing to show.
     */
    fun show(context: Context, packageName: String, route: String): Boolean {
      val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
      if (launch == null) {
        Log.w(ForegroundBus.TAG, "No launch intent for our own package")
        return false
      }
      launch.addFlags(
        Intent.FLAG_ACTIVITY_NEW_TASK or
          Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or
          Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS,
      )
      launch.putExtra(EXTRA_PACKAGE, packageName)
      launch.putExtra(EXTRA_ROUTE, route)
      isShowing = true
      context.startActivity(launch)
      return true
    }

    fun goHome(context: Context) {
      isShowing = false
      val home = Intent(Intent.ACTION_MAIN).apply {
        addCategory(Intent.CATEGORY_HOME)
        flags = Intent.FLAG_ACTIVITY_NEW_TASK
      }
      context.startActivity(home)
    }

    /**
     * Close the pause and leave the user where they were — which, since we
     * never closed the other app, means simply stepping out of the way.
     */
    fun dismiss(activity: Activity?) {
      isShowing = false
      activity?.moveTaskToBack(true)
    }

    fun markClosed() {
      isShowing = false
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    // Nothing is drawn here; the React Native UI owns the pause. If this
    // activity is ever reached directly, hand straight over to it.
    val target = intent.getStringExtra(EXTRA_PACKAGE).orEmpty()
    val route = intent.getStringExtra(EXTRA_ROUTE) ?: "pause"
    show(this, target, route)
    finish()
  }

  override fun onDestroy() {
    markClosed()
    super.onDestroy()
  }
}
