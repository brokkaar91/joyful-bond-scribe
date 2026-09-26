package app.pauseloop8.nativemodule

import android.view.accessibility.AccessibilityNodeInfo

/**
 * F1 — recognising the endless surfaces of an app the user chose to filter.
 *
 * The matchers are deliberately crude string checks against view ids and
 * content descriptions: we are not parsing the app, only noticing that Reels or
 * Shorts is on screen. The rules ship in the app and are updated through app
 * updates, because there is no server to push them from.
 */
object FeedFilterReader {

  /**
   * How deep the node tree is walked. Bounded, so a huge tree cannot hang us;
   * the feeds sit well below the top of these apps' trees, so 6 levels (the
   * old limit) never reached them.
   */
  private const val MAX_DEPTH = 24
  private const val MAX_NODES = 600

  // Only views that exist while the surface itself is open. Bottom-bar tabs
  // ("tab_reels", "tab_search", "tab_feed") are on screen on nearly every page,
  // so matching them flagged messages and profiles as Reels; and the search tab
  // is something we promise never to filter.
  private val MATCHERS: Map<String, List<Pair<String, List<String>>>> = mapOf(
    "com.instagram.android" to listOf(
      "reels" to listOf("clips_viewer", "reel_viewer"),
      "explore" to listOf("explore_grid"),
      "home-feed" to listOf("feed_recycler_view"),
    ),
    "com.google.android.youtube" to listOf(
      "shorts" to listOf("reel_recycler", "shorts_container", "reel_player"),
      "home-feed" to listOf("browse_items_fragment"),
    ),
    "com.zhiliaoapp.musically" to listOf(
      "for-you" to listOf("feed_container", "vertical_view_pager"),
    ),
    "com.ss.android.ugc.trill" to listOf(
      "for-you" to listOf("feed_container", "vertical_view_pager"),
    ),
  )

  fun isFilterable(packageName: String): Boolean = MATCHERS.containsKey(packageName)

  /**
   * Returns the key of the surface on screen, or null when this is a part of the
   * app we do not touch (messages, search, a profile).
   */
  fun detect(root: AccessibilityNodeInfo, packageName: String): String? {
    val rules = MATCHERS[packageName] ?: return null
    var visited = 0

    fun walk(node: AccessibilityNodeInfo, depth: Int): String? {
      if (depth > MAX_DEPTH || visited > MAX_NODES) return null
      visited++

      val id = node.viewIdResourceName ?: ""
      val description = node.contentDescription?.toString() ?: ""

      for ((surface, needles) in rules) {
        if (needles.any { id.contains(it, ignoreCase = true) || description.contains(it, ignoreCase = true) }) {
          return surface
        }
      }

      for (i in 0 until node.childCount) {
        val child = node.getChild(i) ?: continue
        try {
          walk(child, depth + 1)?.let { return it }
        } finally {
          @Suppress("DEPRECATION")
          child.recycle()
        }
      }
      return null
    }

    return walk(root, 0)
  }
}
