import Foundation

// Which alarms iOS should set for us. Pure, like the engine: ScreenTime.swift
// hands them to Apple's DeviceActivityCenter, which wakes our monitor extension.

/// One set of alarms: Apple calls it an activity, and allows twenty.
struct Alarm: Equatable {
  struct Event: Equatable {
    var name: String
    /// The apps whose minutes count together; nil for the whole phone.
    var apps: [String]?
    var minutes: Int
    /// Also counts what was used today before we asked.
    var past: Bool

    init(_ name: String, _ apps: [String]?, _ minutes: Int, past: Bool = false) {
      self.name = name
      self.apps = apps
      self.minutes = minutes
      self.past = past
    }
  }

  enum When: Equatable {
    /// In minutes since midnight, every day.
    case daily(from: Int, to: Int)
    case once(from: Double, to: Double)
  }

  var name: String
  var when: When
  var events: [Event] = []

  /// Set again only when this changes: setting an alarm starts its count anew.
  var stamp: String { "\(when) \(events.map { "\($0.name)=\($0.apps ?? []):\($0.minutes)" })" }

  /// What an event is about. Everything is in its name, because that is all we get back.
  enum Call: Equatable {
    case used(app: String, leg: Double, minutes: Int)
    case phone(app: String, leg: Double, minutes: Int)
    case noticed(app: String, since: Double)
    case limit(String)

    init?(_ name: String) {
      let parts = name.split(separator: ".", maxSplits: 3).map(String.init)
      switch parts.first {
      case "u", "p":
        guard parts.count == 4, let leg = Double(parts[1]), let minutes = Int(parts[2]) else { return nil }
        self = parts[0] == "u" ? .used(app: parts[3], leg: leg, minutes: minutes) : .phone(app: parts[3], leg: leg, minutes: minutes)
      case "w":
        guard parts.count >= 3, let since = Double(parts[1]) else { return nil }
        self = .noticed(app: parts[2...].joined(separator: "."), since: since)
      case "l": self = .limit(String(name.dropFirst(2)))
      default: return nil
      }
    }
  }
}

extension Engine {
  static let maxAlarms = 20
  static let today = "today"
  /// iOS refuses anything shorter than a quarter of an hour.
  private static let shortest = 15
  private static let minuteMs = 60_000.0

  /// Everything iOS should watch from here on, the most important first.
  func alarms(at now: Double) -> [Alarm] {
    var all: [Alarm] = []
    if let next = nextChange(after: now) {
      // One that starts and one that ends at that moment: iOS sometimes forgets one.
      let around = Double(Engine.shortest + 5) * Engine.minuteMs
      all.append(Alarm(name: "alarm", when: .once(from: next, to: next + around)))
      all.append(Alarm(name: "alarm.end", when: .once(from: next - around, to: next)))
    }
    if !plan.apps.isEmpty {
      // Also without limits: once a day the extension has to look after the app tokens.
      all.append(Alarm(name: Engine.today, when: .daily(from: 0, to: 24 * 60 - 1), events: plan.limits.map {
        Alarm.Event("l.\($0.id)", $0.apps, $0.minutes, past: true)
      }))
    }
    for (id, visit) in state.visits.sorted(by: { $0.value.slot < $1.value.slot }) where !visit.scrollDue {
      let leg = String(Int(visit.legAt))
      let length = legLength(visit)
      let elsewhere = plan.visit.elsewhereMin
      all.append(Alarm(
        name: "visit.\(visit.slot)", when: .once(from: visit.legAt, to: visit.legAt + 60 * Engine.minuteMs),
        events: (1...length).map { Alarm.Event("u.\(leg).\($0).\(id)", [id], $0) }
          + (elsewhere..<length + elsewhere).map { Alarm.Event("p.\(leg).\($0).\(id)", nil, $0) }))
    }
    if let watch = state.watch {
      all.append(Alarm(name: "watch", when: .daily(from: 0, to: 24 * 60 - 1), events: watch.apps.map {
        Alarm.Event("w.\(String(Int(watch.since))).\($0)", [$0], 1)
      }))
    }
    // Every daily window once more by itself: these keep running when an alarm is missed.
    var seen = Set<String>()
    for block in plan.blocks where block.when.kind == .window {
      guard let from = block.when.fromMin, let to = block.when.toMin, (to - from + 1440) % 1440 >= Engine.shortest else { continue }
      let name = "day.\(from).\(to)"
      if seen.insert(name).inserted { all.append(Alarm(name: name, when: .daily(from: from, to: to))) }
    }
    return Array(all.prefix(Engine.maxAlarms))
  }

  /// iOS called one of our events. Returns a limit to notify about, if there is one.
  @discardableResult
  mutating func handle(_ call: Alarm.Call, at now: Double) -> PlannedLimit? {
    switch call {
    case .used(let app, let leg, let minutes): used(app, leg: leg, minutes: minutes, at: now)
    case .phone(let app, let leg, let minutes): phoneUsed(app, leg: leg, minutes: minutes, at: now)
    case .noticed(let app, let since): noticed(app, since: since, at: now)
    case .limit(let id): return reached(id, at: now)
    }
    return nil
  }
}

/// One go at telling iOS about the alarms, by the app or by an extension.
struct AlarmRound {
  /// What iOS took since the last look: name → stamp.
  var taken: [String: String] = [:]
  /// Everything asked in this go. Asking again at once only gives the same answer.
  var asked: Set<String> = []
  /// We are the one that is telling iOS.
  var mine = false
}

struct AlarmWork: Equatable {
  var stop: [String]
  var start: [Alarm]
}

extension Engine {
  /// Whoever is at it for longer than this was stopped by iOS halfway.
  static let settingMs = 15_000.0

  /// What iOS still has to hear, given the alarms it is `running`. Nil when that is
  /// nothing, or when another process is telling it: that one looks once more
  /// before it stops, so it sees our changes too.
  mutating func alarmWork(at now: Double, running: Set<String>, _ round: inout AlarmRound) -> AlarmWork? {
    if !round.mine, let since = state.settingSince, now >= since, now - since < Engine.settingMs { return nil }
    let wanted = alarms(at: now)
    let names = Set(wanted.map(\.name))
    state.alarms = state.alarms.merging(round.taken) { $1 }.filter { names.contains($0.key) && running.contains($0.key) }
    round.taken = [:]
    let work = AlarmWork(
      stop: running.subtracting(names).sorted().filter { round.asked.insert("stop \($0)").inserted },
      start: wanted.filter { state.alarms[$0.name] != $0.stamp && round.asked.insert("\($0.name) \($0.stamp)").inserted })
    round.mine = !work.stop.isEmpty || !work.start.isEmpty
    state.settingSince = round.mine ? now : nil
    return round.mine ? work : nil
  }
}
