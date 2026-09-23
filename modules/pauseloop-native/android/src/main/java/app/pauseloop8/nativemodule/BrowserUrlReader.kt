package app.pauseloop8.nativemodule

import android.view.accessibility.AccessibilityNodeInfo

/**
 * Browser AI (SPEC.md §3, module, default OFF).
 *
 * Reads the HOST out of the browser's URL bar, and nothing else — not the page,
 * not the tab list, not what the user types beyond the address itself. Only the
 * browser packages listed here are ever inspected, and only while the module is
 * on.
 */
object BrowserUrlReader {

  private val URL_BAR_IDS: Map<String, List<String>> = mapOf(
    "com.android.chrome" to listOf("com.android.chrome:id/url_bar"),
    "com.sec.android.app.sbrowser" to listOf(
      "com.sec.android.app.sbrowser:id/location_bar_edit_text",
    ),
    "org.mozilla.firefox" to listOf(
      "org.mozilla.firefox:id/mozac_browser_toolbar_url_view",
    ),
    "com.brave.browser" to listOf("com.brave.browser:id/url_bar"),
    "com.microsoft.emmx" to listOf("com.microsoft.emmx:id/url_bar"),
  )

  fun isBrowser(packageName: String): Boolean = URL_BAR_IDS.containsKey(packageName)

  /** The host shown in the URL bar, or null when it cannot be read. */
  fun readHost(root: AccessibilityNodeInfo, packageName: String): String? {
    val ids = URL_BAR_IDS[packageName] ?: return null
    for (id in ids) {
      val nodes = root.findAccessibilityNodeInfosByViewId(id)
      try {
        for (node in nodes) {
          val text = node.text?.toString()?.trim().orEmpty()
          if (text.isEmpty()) continue
          hostOf(text)?.let { return it }
        }
      } finally {
        @Suppress("DEPRECATION")
        nodes.forEach { it.recycle() }
      }
    }
    return null
  }

  /**
   * Pull a host out of whatever the URL bar shows. Browsers display anything
   * from "chatgpt.com" to the full URL to a search phrase, so a value we cannot
   * read as a host is simply discarded.
   */
  internal fun hostOf(raw: String): String? {
    var value = raw.trim()
    if (value.isEmpty() || value.contains(' ')) return null

    value = value.removePrefix("https://").removePrefix("http://")
    value = value.substringBefore('/').substringBefore('?').substringBefore('#')
    value = value.substringAfter('@', value)
    value = value.substringBefore(':')
    value = value.removePrefix("www.").lowercase()

    // A host has at least one dot and no characters that cannot be in one.
    if (!value.contains('.')) return null
    if (value.any { !(it.isLetterOrDigit() || it == '.' || it == '-') }) return null
    return value
  }
}
