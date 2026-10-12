package app.pauseloop8.nativemodule

import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.content.pm.ResolveInfo
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.Drawable
import android.util.Base64
import java.io.ByteArrayOutputStream

/**
 * Lists the user's launcher apps for O4, with their real icons.
 *
 * This resolves the launcher intent, which the manifest's <queries> block makes
 * visible. It does NOT use QUERY_ALL_PACKAGES (CLAUDE.md rule 4), so the app can
 * see the apps with a home-screen icon and nothing more.
 */
class AppList(private val context: Context) {

  /**
   * `category` is the app's own ApplicationInfo.category (games, video, social,
   * news…, -1 when it declares none), so the lists can be grouped the way the
   * Play Store groups them.
   */
  data class Entry(val packageName: String, val label: String, val iconBase64: String?, val category: Int)

  /** Icons are downscaled to this before they cross the bridge. */
  private val iconSize = 96

  fun launcherApps(includeIcons: Boolean = true): List<Entry> {
    val pm = context.packageManager
    val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)

    // No flags. MATCH_DEFAULT_ONLY would keep only activities that also declare
    // CATEGORY_DEFAULT, which most launcher activities do not: Instagram,
    // TikTok, Snapchat and most other apps from outside Google fell out of the
    // list, so they could never be chosen.
    val resolved: List<ResolveInfo> =
      if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.TIRAMISU) {
        pm.queryIntentActivities(intent, PackageManager.ResolveInfoFlags.of(0L))
      } else {
        @Suppress("DEPRECATION")
        pm.queryIntentActivities(intent, 0)
      }

    return resolved
      .asSequence()
      .mapNotNull { info ->
        val pkg = info.activityInfo?.packageName ?: return@mapNotNull null
        // Our own app is never something to pause.
        if (pkg == context.packageName) return@mapNotNull null
        Entry(
          packageName = pkg,
          label = info.loadLabel(pm)?.toString() ?: pkg,
          iconBase64 = if (includeIcons) encodeIcon(info.loadIcon(pm)) else null,
          category = info.activityInfo?.applicationInfo?.category ?: -1,
        )
      }
      // The same package can resolve more than one launcher activity.
      .distinctBy { it.packageName }
      .sortedBy { it.label.lowercase() }
      .toList()
  }

  /** True for a preinstalled app, used to rank suggestions in O4. */
  fun isSystemApp(packageName: String): Boolean = try {
    val info = context.packageManager.getApplicationInfo(packageName, 0)
    (info.flags and ApplicationInfo.FLAG_SYSTEM) != 0
  } catch (_: PackageManager.NameNotFoundException) {
    false
  }

  private fun encodeIcon(drawable: Drawable?): String? {
    val icon = drawable ?: return null
    return try {
      val bitmap = Bitmap.createBitmap(iconSize, iconSize, Bitmap.Config.ARGB_8888)
      val canvas = Canvas(bitmap)
      icon.setBounds(0, 0, iconSize, iconSize)
      icon.draw(canvas)
      val stream = ByteArrayOutputStream()
      bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream)
      bitmap.recycle()
      Base64.encodeToString(stream.toByteArray(), Base64.NO_WRAP)
    } catch (_: Throwable) {
      // An icon we cannot rasterise is not worth failing the whole list over;
      // the UI falls back to the app's first letter.
      null
    }
  }
}
