import DeviceActivity
import FamilyControls
import Foundation
import ManagedSettings

/// An app the user chose. iOS gives a token, not a name; the id is ours and stays
/// the same when iOS replaces the token.
struct ChosenApp: Codable {
  var id: String
  var token: ApplicationToken
  /// Only known in the EU, with the user's permission.
  var name: String?
  var bundleId: String?
}

/// Carries out what the engine decides, with Apple's Screen Time API. The app and
/// its extensions all go through `change`, one at a time.
enum ScreenTime {
  private static let store = ManagedSettingsStore(named: .init("screenlimit"))
  /// Apple's limits.
  private static let mostShields = 50
  private static let mostSites = 50

  /// Changes something, then brings the shields up to date. The alarms come after
  /// this: `setAlarms`.
  @discardableResult
  static func change<T>(_ work: (inout Engine, _ now: Double) -> T) -> T {
    let files = SharedStore.shared
    return files.locked {
      var engine = load(files)
      let now = clock(engine.state)
      let before = engine.state
      engine.tidy(at: now)
      let result = work(&engine, now)
      engine.keepWatch(at: now)
      engine.state.alarmAt = engine.nextChange(after: now)
      shield(engine, now)
      if engine.state != before { files.write(engine.state, to: "state.json") }
      files.add(engine.log)
      return result
    }
  }

  /// For the extensions: a change and its alarms. iOS may put an extension to sleep
  /// once it has answered, so it waits for the alarms; but not for long, because iOS
  /// may be waiting for that same extension before it sets one.
  @discardableResult
  static func run<T>(_ work: (inout Engine, _ now: Double) -> T) -> T {
    let result = change(work)
    let done = DispatchSemaphore(value: 0)
    DispatchQueue.global(qos: .userInitiated).async {
      awake { setAlarms() }
      done.signal()
    }
    _ = done.wait(timeout: .now() + 2)
    return result
  }

  /// iOS ends a process that is put to sleep while it holds a shared file, so it has
  /// to stay awake until we are done.
  static func awake<T>(_ work: () throws -> T) rethrows -> T {
    let done = DispatchSemaphore(value: 0)
    ProcessInfo.processInfo.performExpiringActivity(withReason: "Screen Time") { ending in
      if !ending { done.wait() }
    }
    defer { done.signal() }
    return try work()
  }

  static func load(_ files: SharedStore = .shared) -> Engine {
    Engine(
      plan: files.read(Plan.self, from: "plan.json") ?? Plan(),
      state: files.read(EngineState.self, from: "state.json") ?? EngineState())
  }

  /// Now, in whole milliseconds.
  private static var clock: Double { (Date().timeIntervalSince1970 * 1000).rounded(.down) }

  /// An alarm that comes a moment early counts as on time.
  private static func clock(_ state: EngineState) -> Double {
    let now = clock
    guard let alarm = state.alarmAt, alarm > now, alarm - now < 5000 else { return now }
    return alarm
  }

  // MARK: - Apps

  static var apps: [ChosenApp] {
    get { SharedStore.shared.read([ChosenApp].self, from: "apps.json") ?? [] }
    set { SharedStore.shared.write(newValue, to: "apps.json") }
  }

  /// Our id for the app iOS asks about; "?" for one we do not know.
  static func id(of token: ApplicationToken?) -> String {
    apps.first { $0.token == token }?.id ?? "?"
  }

  /// iOS lets its tokens expire now and then, and then a shield stops working.
  /// This gets new ones; our ids stay the same.
  static func refreshApps() {
    let changed = SharedStore.shared.locked { () -> Bool in
      var known = apps
      var tokens = known.map(\.token)
      guard !tokens.isEmpty, (try? ManagedSettingsStore.refresh(&tokens)) != nil, tokens.count == known.count else { return false }
      guard tokens != known.map(\.token) else { return false }
      for index in known.indices { known[index].token = tokens[index] }
      apps = known
      return true
    }
    if changed { renewed() }
  }

  /// Apps got new tokens. The alarms still hold the old ones: forget their stamps, so
  /// all are set anew.
  static func renewed() {
    change { engine, _ in engine.state.alarms = [:] }
  }

  // MARK: - Shields

  private static func shield(_ engine: Engine, _ now: Double) {
    let tokens = Dictionary(apps.map { ($0.id, $0.token) }, uniquingKeysWith: { a, _ in a })
    let covered = Set(engine.covered(at: now).compactMap { tokens[$0] }.prefix(mostShields))
    if store.shield.applications ?? [] != covered { store.shield.applications = covered.isEmpty ? nil : covered }

    let sites = Set(engine.plan.sites.prefix(mostSites).map { WebDomain(domain: $0) })
    let filter: WebContentSettings.FilterPolicy? =
      engine.plan.adultSites ? .auto(sites, except: []) : sites.isEmpty ? nil : .specific(sites)
    if store.webContent.blockedByFilter != filter { store.webContent.blockedByFilter = filter }
  }

  // MARK: - Alarms

  /// Sets what is new or changed and stops the rest.
  ///
  /// Never while we hold the files: iOS calls our own monitor before `startMonitoring`
  /// returns, and that needs them too. On the simulator (2026-12-24) it gave up after
  /// a second and a half, went on with what it knew, and put back the shield that
  /// "Open anyway" had just taken away.
  static func setAlarms() {
    let files = SharedStore.shared
    let center = DeviceActivityCenter()
    var round = AlarmRound()
    var refused: [Happened] = []
    while true {
      let running = Set(center.activities.map(\.rawValue))
      let work = files.locked { () -> AlarmWork? in
        var engine = load(files)
        let before = engine.state
        let work = engine.alarmWork(at: clock(engine.state), running: running, &round)
        if engine.state != before { files.write(engine.state, to: "state.json") }
        files.add(refused)
        return work
      }
      guard let work else { return }
      refused = []
      if !work.stop.isEmpty { center.stopMonitoring(work.stop.map { DeviceActivityName($0) }) }
      let tokens = Dictionary(apps.map { ($0.id, $0.token) }, uniquingKeysWith: { a, _ in a })
      for alarm in work.start {
        do {
          try center.startMonitoring(DeviceActivityName(alarm.name), during: schedule(alarm.when), events: events(alarm, tokens))
          round.taken[alarm.name] = alarm.stamp
        } catch {
          refused.append(Happened(at: clock, id: alarm.name, what: "refused: \(error)"))
        }
      }
    }
  }

  private static func schedule(_ when: Alarm.When) -> DeviceActivitySchedule {
    switch when {
    case .daily(let from, let to):
      return DeviceActivitySchedule(
        intervalStart: DateComponents(hour: from / 60, minute: from % 60),
        intervalEnd: DateComponents(hour: to / 60, minute: to % 60), repeats: true)
    case .once(let from, let to):
      return DeviceActivitySchedule(intervalStart: components(from), intervalEnd: components(to), repeats: false)
    }
  }

  private static func components(_ ms: Double) -> DateComponents {
    Calendar.current.dateComponents([.year, .month, .day, .hour, .minute, .second], from: Date(timeIntervalSince1970: ms / 1000))
  }

  private static func events(_ alarm: Alarm, _ tokens: [String: ApplicationToken]) -> [DeviceActivityEvent.Name: DeviceActivityEvent] {
    var events: [DeviceActivityEvent.Name: DeviceActivityEvent] = [:]
    for event in alarm.events {
      let apps = event.apps.map { Set($0.compactMap { tokens[$0] }) }
      // Without any app Apple counts the whole phone, so an app we lost must not end up here.
      if let apps, apps.isEmpty { continue }
      events[DeviceActivityEvent.Name(event.name)] = DeviceActivityEvent(
        applications: apps ?? [], threshold: DateComponents(hour: event.minutes / 60, minute: event.minutes % 60),
        includesPastActivity: event.past)
    }
    return events
  }
}
