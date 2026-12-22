package app.pauseloop8.nativemodule

import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.drawable.Icon
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import android.text.format.DateFormat
import android.util.Log
import java.util.Date

/**
 * The Focus tile in Android's quick settings, next to the wifi button
 * (docs/PROEF.md §5). It works while the app is closed: what a tap means is
 * kept on disk here, holds at once for the detectors (ForegroundBus.mayWake),
 * and JavaScript puts it in its own books the moment it runs.
 */
object FocusTile {

  private const val PREFS = "screenlimit_focus_tile"

  /** What JavaScript last said about Focus, changed by a tap in between. */
  data class State(
    /** There are apps to close; without them a tap opens the app. */
    val ready: Boolean,
    val endsAt: Long,
    val strict: Boolean,
    /** How long the next Focus from the tile takes. */
    val minutes: Int,
    val packages: Set<String>,
    /** "until {time}" in the app's language. */
    val untilText: String,
  ) {
    fun running(now: Long) = endsAt > now
  }

  @Volatile
  private var cached: State? = null

  private fun prefs(context: Context) =
    context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun read(context: Context): State = cached ?: prefs(context).let { p ->
    State(
      ready = p.getBoolean("ready", false),
      endsAt = p.getLong("endsAt", 0L),
      strict = p.getBoolean("strict", false),
      minutes = p.getInt("minutes", 30),
      packages = p.getStringSet("packages", null)?.toSet() ?: emptySet(),
      untilText = p.getString("untilText", null) ?: "{time}",
    ).also { cached = it }
  }

  private fun write(context: Context, state: State, command: String?) {
    cached = state
    prefs(context).edit()
      .putBoolean("ready", state.ready)
      .putLong("endsAt", state.endsAt)
      .putBoolean("strict", state.strict)
      .putInt("minutes", state.minutes)
      .putStringSet("packages", HashSet(state.packages))
      .putString("untilText", state.untilText)
      .apply { if (command != null) putString("command", command) }
      // commit: the process can be gone a moment after the tap.
      .commit()
  }

  /** From JavaScript. A tap it has not heard of yet goes first. */
  fun update(context: Context, state: State) {
    if (prefs(context).getString("command", null) != null) return
    if (state == read(context)) return
    write(context, state, null)
    refresh(context)
  }

  /** The tap JavaScript has not handled yet: "start|endsAt", "stop", or null. Asking clears it. */
  fun take(context: Context): String? {
    val command = prefs(context).getString("command", null) ?: return null
    prefs(context).edit().remove("command").commit()
    return command
  }

  /** One tap: start, or stop unless strict. False when there is nothing to start or stop here. */
  fun toggle(context: Context, now: Long = System.currentTimeMillis()): Boolean {
    val state = read(context)
    if (state.running(now)) {
      if (state.strict) return true
      write(context, state.copy(endsAt = 0L), "stop")
      ForegroundBus.publishTile()
      return true
    }
    if (!state.ready || state.packages.isEmpty()) return false
    val endsAt = now + state.minutes * 60_000L
    write(context, state.copy(endsAt = endsAt, strict = false), "start|$endsAt")
    ForegroundBus.attach(context)
    ForegroundBus.tileStarted(context, state.packages, now)
    return true
  }

  /** True while a Focus started here covers this app, also before JavaScript knows. */
  fun covers(context: Context, packageName: String, now: Long): Boolean {
    val state = read(context)
    return state.running(now) && state.packages.contains(packageName)
  }

  fun component(context: Context) = ComponentName(context, FocusTileService::class.java)

  private fun refresh(context: Context) {
    try {
      TileService.requestListeningState(context, component(context))
    } catch (t: Throwable) {
      // The tile is not in the quick settings.
      Log.d(ForegroundBus.TAG, "No Focus tile to refresh: ${t.message}")
    }
  }
}

class FocusTileService : TileService() {

  override fun onStartListening() {
    super.onStartListening()
    draw()
  }

  override fun onClick() {
    super.onClick()
    try {
      if (!FocusTile.toggle(this)) openApp()
    } catch (t: Throwable) {
      Log.w(ForegroundBus.TAG, "Focus tile failed: ${t.message}")
    }
    draw()
  }

  private fun draw() {
    val tile = qsTile ?: return
    val now = System.currentTimeMillis()
    val state = FocusTile.read(this)
    val until = if (state.running(now)) {
      state.untilText.replace("{time}", DateFormat.getTimeFormat(this).format(Date(state.endsAt)))
    } else {
      null
    }
    tile.icon = Icon.createWithResource(this, R.drawable.screenlimit_focus_tile)
    tile.state = if (until != null) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      tile.label = getString(R.string.screenlimit_focus_tile)
      tile.subtitle = until ?: "${state.minutes} min"
    } else {
      tile.label = listOfNotNull(getString(R.string.screenlimit_focus_tile), until).joinToString(" ")
    }
    tile.updateTile()
  }

  /** No apps chosen yet: the app is where that happens. */
  private fun openApp() {
    val launch = packageManager.getLaunchIntentForPackage(packageName) ?: return
    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startActivityAndCollapse(PendingIntent.getActivity(this, 0, launch, PendingIntent.FLAG_IMMUTABLE))
    } else {
      @Suppress("DEPRECATION", "StartActivityAndCollapseDeprecated")
      startActivityAndCollapse(launch)
    }
  }
}
