import Foundation

// Decides, for one app at one moment, what lies over it: nothing, the pause, a
// block, a strict block or the Scroll limit. Pure: no Apple frameworks and no
// clock of its own, so it is tested on any computer (tests/run.sh).
//
// The order is the same as on Android (src/lib/pauseDecision.ts):
//   opened after the wait → strict block → block → Scroll limit → visit → pause
//
// iOS is not a reliable witness: on iOS 26 it sometimes says at once that ten
// minutes were used, and sometimes it says nothing. So what cannot be true is
// never believed, it is asked again a little later, and when no sign can be
// trusted an app that was opened gets its pause back after a quarter of an hour.

/// What the extensions remember for each other between two calls.
struct EngineState: Codable, Equatable {
  /// "Open anyway": the app is open, and stays so until the user has left it.
  var visits: [String: Visit] = [:]
  /// Ten minutes inside a block, given by the shield itself (see `Engine.lift`).
  var lifted: [String: Double] = [:]
  /// Limit id → when it was reached; only today's count.
  var reached: [String: Double] = [:]
  /// When a notification went out, today.
  var warnedAt: [Double] = []
  /// The apps without a pause that the Scroll limit has to notice (see `Engine.noticed`).
  var watch: Watch?
  /// iOS called a limit too early: set those alarms again from then, and how often we did.
  var askAgainAt: Double?
  var askedAgain = 0
  /// What iOS has been asked for: the name of each set of alarms and its stamp.
  var alarms: [String: String] = [:]
  /// The app or an extension is telling iOS about the alarms, since then (see `alarmWork`).
  var settingSince: Double?
  /// The moment the alarm clock is set for.
  var alarmAt: Double?
  /// The shield whose button asked for ScreenLimit, until ScreenLimit has seen it.
  var asked: Asked?
}

struct Watch: Codable, Equatable {
  var since: Double
  var apps: [String]
}

struct Asked: Codable, Equatable {
  var id: String
  var cover: String
  var at: Double
  /// For the Scroll limit: the minutes without a break.
  var minutes: Int?
}

/// One visit to one app, from "Open anyway" until the user has left it.
///
/// iOS reports minutes of use, not opening and leaving. A visit is measured in
/// legs of at most ten minutes, each a set of alarms at 1, 2, 3 … minutes of use.
struct Visit: Codable, Equatable {
  var startedAt: Double
  /// The last sign of use that we could trust.
  var seenAt: Double
  /// When this leg's alarms were set, and the minutes of use since then.
  var legAt: Double
  var legMin: Int
  /// iOS called this leg's alarms too early. They are used up, so silence no
  /// longer means that the user has left: the next leg has to tell.
  var broken = false
  /// Unbroken minutes before this leg, and at how many the Scroll limit comes.
  var scrollMin: Int
  var scrollAt: Int?
  /// The Scroll limit is over the app now.
  var scrollDue = false
  /// One of the places iOS has for our alarms.
  var slot: Int
}

enum Cover: Equatable {
  case pause(PlannedApp.Pause, overLimit: Bool)
  case block(PlannedBlock, until: Double?)
  case strict(PlannedBlock, until: Double?)
  case scroll(minutes: Int)

  var name: String {
    switch self {
    case .pause(let kind, let overLimit): return kind == .ai ? "think" : overLimit ? "limit" : "pause"
    case .block: return "block"
    case .strict: return "strict"
    case .scroll: return "scroll"
    }
  }

  var isStrict: Bool {
    if case .strict = self { return true }
    return false
  }
}

enum Answer { case close, stay, openScreenLimit }

/// Something that happened, kept for ScreenLimit's own history on the phone.
struct Happened: Codable, Equatable {
  var at: Double
  var id: String
  var what: String
  var minutes: Int?
}

struct Engine {
  /// iOS allows twenty sets of alarms in all; five of them are for visits.
  static let maxVisits = 5
  /// Stands for every app in `EngineState.lifted`.
  static let everything = "*"
  static let legMinutes = 10
  /// Inside a block, the shield's own way out lasts as long as "Open anyway" does there.
  static let liftMs = 10 * 60_000.0
  /// Asking iOS again right away only gives the same wrong answer.
  static let askAgainMs = 5 * 60_000.0
  private static let minute = 60_000.0

  var plan: Plan
  var state: EngineState
  var calendar = Calendar.current
  private(set) var log: [Happened] = []

  init(plan: Plan, state: EngineState, calendar: Calendar = .current) {
    self.plan = plan
    self.state = state
    self.calendar = calendar
  }

  // MARK: - What lies over an app

  func cover(for id: String, at now: Double) -> Cover? {
    let app = plan.apps.first { $0.id == id }
    let opened = (app?.openUntil ?? 0) > now
    if opened && app?.openStrict == true { return nil }

    let running = plan.blocks.filter { $0.apps.contains(id) && isActive($0, at: now) }
    if let block = lastToEnd(running.filter { $0.strict }, now) { return .strict(block, until: ends(block, now)) }
    if let block = lastToEnd(running, now) {
      return opened || isLifted(id, now) ? nil : .block(block, until: ends(block, now))
    }

    // Opened during a block that has ended since: that visit simply goes on.
    guard let app, !opened, (state.lifted[Engine.everything] ?? 0) <= now else { return nil }
    if let visit = state.visits[id] {
      return visit.scrollDue ? .scroll(minutes: visit.scrollMin + visit.legMin) : nil
    }
    guard let kind = app.pause else { return nil }
    return .pause(kind, overLimit: plan.limits.contains { $0.kind == .used && $0.apps.contains(id) && wasReached($0.id, now) })
  }

  /// A block lies over it now: not one that was opened for ten minutes.
  private func isBlocked(_ id: String, _ now: Double) -> Bool {
    switch cover(for: id, at: now) {
    case .block, .strict: return true
    default: return false
    }
  }

  private func isLifted(_ id: String, _ now: Double) -> Bool {
    max(state.lifted[id] ?? 0, state.lifted[Engine.everything] ?? 0) > now
  }

  /// Every app with something over it, the strict ones first: iOS shields 50 at most.
  func covered(at now: Double) -> [String] {
    let covers = plan.apps.compactMap { app in cover(for: app.id, at: now).map { (app.id, $0) } }
    func rank(_ c: Cover) -> Int { c.isStrict ? 0 : c.name == "block" ? 1 : 2 }
    return (0...2).flatMap { r in covers.filter { rank($0.1) == r }.map(\.0) }
  }

  func isActive(_ block: PlannedBlock, at now: Double) -> Bool {
    if let before = block.before, now >= before { return false }
    let w = block.when
    switch w.kind {
    case .always: return true
    case .between: return now >= (w.from ?? 0) && now < (w.until ?? 0)
    case .limit: return wasReached(w.limit ?? "", now)
    case .window:
      guard let from = w.fromMin, let to = w.toMin, let days = w.days else { return false }
      let t = calendar.dateComponents([.hour, .minute, .weekday], from: date(now))
      let minutes = (t.hour ?? 0) * 60 + (t.minute ?? 0)
      let weekday = (t.weekday ?? 1) - 1
      // A window through midnight belongs to the day it started on.
      let startedYesterday = from > to && minutes < to
      guard days.contains(startedYesterday ? (weekday + 6) % 7 : weekday) else { return false }
      return from <= to ? minutes >= from && minutes < to : minutes >= from || minutes < to
    }
  }

  /// When a running block lets go; nil when it has no end of its own.
  func ends(_ block: PlannedBlock, _ now: Double) -> Double? {
    var end: Double?
    switch block.when.kind {
    case .always: end = nil
    case .between: end = block.when.until
    case .limit: end = midnight(after: now)
    case .window: end = block.when.toMin.flatMap { next(minutes: $0, after: now) }
    }
    guard let before = block.before else { return end }
    return min(end ?? before, before)
  }

  private func lastToEnd(_ blocks: [PlannedBlock], _ now: Double) -> PlannedBlock? {
    blocks.max { (ends($0, now) ?? .infinity) < (ends($1, now) ?? .infinity) }
  }

  // MARK: - What the user does

  /// "Open anyway": from here the app is open until the user has left it.
  mutating func open(_ id: String, at now: Double) {
    guard plan.apps.contains(where: { $0.id == id }) else { return }
    begin(id, at: now, used: 0)
  }

  private mutating func begin(_ id: String, at now: Double, used: Int) {
    let taken = Set(state.visits.filter { $0.key != id }.map(\.value.slot))
    var slot = (0..<Engine.maxVisits).first { !taken.contains($0) }
    if slot == nil, let oldest = state.visits.min(by: { $0.value.seenAt < $1.value.seenAt }) {
      slot = oldest.value.slot
      state.visits[oldest.key] = nil
    }
    let counts = plan.apps.first { $0.id == id }?.scroll == true
    state.visits[id] = Visit(
      startedAt: now, seenAt: now, legAt: now, legMin: 0,
      scrollMin: used, scrollAt: counts ? scrollLimit(at: now) : nil, slot: slot ?? 0)
  }

  /// "5 more minutes" on the Scroll limit.
  mutating func more(_ id: String, at now: Double) {
    // Thought about it for so long that the visit was over: it opens all the same.
    if state.visits[id] == nil { open(id, at: now) }
    guard var visit = state.visits[id] else { return }
    newLeg(&visit, at: now)
    visit.scrollAt = plan.scroll.map { visit.scrollMin + max(1, $0.repeatMin) }
    visit.scrollDue = false
    visit.seenAt = now
    state.visits[id] = visit
    note(now, id, "scroll-more")
  }

  /// "Stop scrolling": the app is left, so the pause is back.
  mutating func stop(_ id: String, at now: Double) {
    let visit = state.visits.removeValue(forKey: id)
    note(now, id, "scroll-stop", visit.map { $0.scrollMin + $0.legMin })
  }

  /// "Do something else".
  private mutating func close(_ id: String, _ now: Double) -> Answer {
    state.visits[id] = nil
    note(now, id, "closed")
    return .close
  }

  /// The way out on the shield itself, for when ScreenLimit does not come up.
  /// Never out of a strict block. Returns whether the app is open now. Only this
  /// way of opening is noted: ScreenLimit writes down its own.
  @discardableResult
  mutating func lift(_ id: String, at now: Double) -> Bool {
    switch cover(for: id, at: now) {
    case .strict: return false
    case .block:
      state.lifted[id] = now + Engine.liftMs
      note(now, id, "opened")
      return true
    case .scroll:
      more(id, at: now)
      return true
    case .pause:
      open(id, at: now)
      note(now, id, "opened")
      return true
    case nil: return true
    }
  }

  /// What a button on the shield does. The way on goes through ScreenLimit,
  /// where the breathing is. When it is tapped again within a minute and
  /// ScreenLimit never came up, the shield opens the app itself: no pause may
  /// ever be a dead end (CLAUDE.md rule 5).
  mutating func tapped(first: Bool, _ id: String, at now: Double) -> Answer {
    let waited = state.asked.map { $0.id == id && now - $0.at < Engine.minute && now >= $0.at } ?? false
    // A shield we have no plan for: a token iOS changed. ScreenLimit repairs that when it opens.
    guard plan.apps.contains(where: { $0.id == id }) else {
      guard first else { return .close }
      if waited {
        state.asked = nil
        state.lifted[Engine.everything] = now + Engine.liftMs
        return .stay
      }
      return ask(id, "unknown", now)
    }
    guard let cover = cover(for: id, at: now) else { return .stay }
    var minutes: Int?
    switch cover {
    case .strict:
      return first ? .close : ask(id, cover.name, now)
    case .scroll(let used):
      if first { stop(id, at: now); return .close }
      minutes = used
    case .pause, .block:
      if !first { return close(id, now) }
    }
    if waited {
      state.asked = nil
      lift(id, at: now)
      return .stay
    }
    return ask(id, cover.name, now, minutes)
  }

  private mutating func ask(_ id: String, _ cover: String, _ now: Double, _ minutes: Int? = nil) -> Answer {
    state.asked = Asked(id: id, cover: cover, at: now, minutes: minutes)
    return .openScreenLimit
  }

  /// ScreenLimit came up. Which shield asked for it, if one just did.
  mutating func takeAsked(at now: Double) -> Asked? {
    defer { state.asked = nil }
    return state.asked.flatMap { now - $0.at < 2 * Engine.minute ? $0 : nil }
  }

  // MARK: - What iOS reports

  /// `minutes` of use in this app since the leg began. `leg` tells an alarm of
  /// an earlier leg, arriving late, from one of this leg.
  mutating func used(_ id: String, leg: Double, minutes: Int, at now: Double) {
    guard var visit = state.visits[id], visit.legAt == leg, !visit.scrollDue else { return }
    guard possible(minutes, since: leg, now) else {
      if !visit.broken { note(now, id, "early", minutes) }
      visit.broken = true
      state.visits[id] = visit
      return
    }
    visit.legMin = max(visit.legMin, minutes)
    visit.seenAt = now
    if let limit = visit.scrollAt, visit.scrollMin + visit.legMin >= limit {
      visit.scrollDue = true
      note(now, id, "scroll", visit.scrollMin + visit.legMin)
    } else if visit.legMin >= legLength(visit) {
      newLeg(&visit, at: now)
    }
    state.visits[id] = visit
  }

  private func newLeg(_ visit: inout Visit, at now: Double) {
    visit.scrollMin += visit.legMin
    visit.legMin = 0
    visit.legAt = now
    visit.broken = false
  }

  /// More minutes of use than have passed cannot be.
  private func possible(_ minutes: Int, since start: Double, _ now: Double) -> Bool {
    now - start >= Double(minutes) * Engine.minute - 30_000
  }

  /// `minutes` of use of the whole phone since the leg began.
  mutating func phoneUsed(_ id: String, leg: Double, minutes: Int, at now: Double) {
    guard let visit = state.visits[id], visit.legAt == leg, !visit.broken, possible(minutes, since: leg, now) else { return }
    if minutes - visit.legMin >= plan.visit.elsewhereMin { state.visits[id] = nil }
  }

  /// An app without a pause was used for a minute since we began to look: from here the Scroll limit counts.
  mutating func noticed(_ id: String, since start: Double, at now: Double) {
    guard let watch = state.watch, watch.since == start, watch.apps.contains(id), state.visits[id] == nil else { return }
    guard possible(1, since: start, now) else { return tooEarly(id, 1, now) }
    begin(id, at: now, used: 1)
  }

  private mutating func tooEarly(_ id: String, _ minutes: Int, _ now: Double) {
    if state.askAgainAt == nil { state.askAgainAt = now + Engine.askAgainMs }
    note(now, id, "early", minutes)
  }

  /// A limit is reached. Returns it the first time today, so a warning goes out once.
  mutating func reached(_ id: String, at now: Double) -> PlannedLimit? {
    guard let limit = plan.limits.first(where: { $0.id == id }), !wasReached(id, now) else { return nil }
    // It takes time to use minutes: since midnight, and since the limit below this one.
    var ok = possible(limit.minutes, since: startOfDay(now), now)
    if let lower = plan.limits.first(where: { $0.id == limit.after }) {
      ok = ok && wasReached(lower.id, now) && possible(limit.minutes - lower.minutes, since: state.reached[lower.id] ?? now, now)
    }
    guard ok else { tooEarly(id, limit.minutes, now); return nil }
    state.reached[id] = now
    if limit.kind == .used {
      // A limit goes before a visit: the longer pause comes now, not at the next opening.
      for app in limit.apps { state.visits[app] = nil }
      note(now, id, "limit", limit.minutes)
    }
    guard limit.title != nil else { return limit }
    guard !isQuiet(now) else { return limit.silent }
    note(now, id, "warned", limit.minutes)
    state.warnedAt.append(now)
    return limit
  }

  /// Quiet hours, or enough notifications for now: the user's own rules.
  private func isQuiet(_ now: Double) -> Bool {
    guard let rules = plan.quiet else { return false }
    let hour = calendar.component(.hour, from: date(now))
    let night = rules.from <= rules.to ? hour >= rules.from && hour < rules.to : hour >= rules.from || hour < rules.to
    let today = state.warnedAt.filter { day($0) == day(now) }
    return night || today.count >= rules.maxPerDay || (state.warnedAt.last.map { now - $0 < Double(rules.gapMin) * Engine.minute } ?? false)
  }

  /// Clears away what is over. Called at the start of every call from iOS.
  mutating func tidy(at now: Double) {
    state.reached = state.reached.filter { day($0.value) == day(now) }
    state.warnedAt = state.warnedAt.filter { day($0) == day(now) }
    if let again = state.askAgainAt, now >= again {
      state.askAgainAt = nil
      state.askedAgain += 1
      state.watch = nil
    }
    state.lifted = state.lifted.filter { $0.value > now }
    let known = Dictionary(plan.apps.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
    for (id, var visit) in state.visits {
      guard let app = known[id], app.pause != nil || app.scroll else { state.visits[id] = nil; continue }
      let blind = now - visit.seenAt >= Double(plan.visit.blindMin) * Engine.minute
      let quiet = now >= lookAt(visit)
      // The clock set back counts as over, too.
      if isBlocked(id, now) || blind || (quiet && !visit.broken) || now < visit.startedAt - Engine.minute {
        state.visits[id] = nil
      } else if quiet {
        newLeg(&visit, at: now)
        state.visits[id] = visit
      }
    }
  }

  /// Which apps to watch, from now on when that has changed. Called at the end of every call.
  mutating func keepWatch(at now: Double) {
    let apps = plan.scroll == nil ? [] : plan.apps.filter { $0.pause == nil && $0.scroll && state.visits[$0.id] == nil }.map(\.id)
    if apps.isEmpty { state.watch = nil } else if state.watch?.apps != apps { state.watch = Watch(since: now, apps: apps) }
  }

  /// When silence begins to mean something for this visit.
  private func lookAt(_ visit: Visit) -> Double {
    max(visit.seenAt, visit.legAt) + Double(plan.visit.awayMin) * Engine.minute
  }

  // MARK: - When to look again

  /// The next moment something changes by itself, or nil.
  func nextChange(after now: Double) -> Double? {
    var times: [Double] = []
    for visit in state.visits.values {
      times += [lookAt(visit), visit.seenAt + Double(plan.visit.blindMin) * Engine.minute]
    }
    if let again = state.askAgainAt { times.append(again) }
    times += state.lifted.values
    times += plan.apps.compactMap(\.openUntil)
    for block in plan.blocks {
      if let before = block.before { times.append(before) }
      switch block.when.kind {
      case .between: times += [block.when.from, block.when.until].compactMap { $0 }
      case .window: times += [block.when.fromMin, block.when.toMin].compactMap { $0 }.compactMap { next(minutes: $0, after: now) }
      case .limit: if wasReached(block.when.limit ?? "", now) { times.append(midnight(after: now)) }
      case .always: break
      }
    }
    if !state.reached.isEmpty { times.append(midnight(after: now)) }
    return times.filter { $0 > now }.min()
  }

  /// The minutes of use at which this visit's leg asks for a call.
  func legLength(_ visit: Visit) -> Int {
    guard let limit = visit.scrollAt else { return Engine.legMinutes }
    return min(Engine.legMinutes, max(1, limit - visit.scrollMin))
  }

  // MARK: - Clock

  private func scrollLimit(at now: Double) -> Int? {
    guard let s = plan.scroll else { return nil }
    let hour = calendar.component(.hour, from: date(now))
    let late = s.nightFrom <= s.nightTo ? hour >= s.nightFrom && hour < s.nightTo : hour >= s.nightFrom || hour < s.nightTo
    return max(1, late ? s.nightAfterMin : s.afterMin)
  }

  private func wasReached(_ limit: String, _ now: Double) -> Bool { state.reached[limit].map { day($0) == day(now) } ?? false }

  func day(_ now: Double) -> String {
    let c = calendar.dateComponents([.year, .month, .day], from: date(now))
    return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
  }

  private func date(_ ms: Double) -> Date { Date(timeIntervalSince1970: ms / 1000) }

  private func startOfDay(_ now: Double) -> Double { calendar.startOfDay(for: date(now)).timeIntervalSince1970 * 1000 }

  private func midnight(after now: Double) -> Double {
    let start = calendar.startOfDay(for: date(now))
    return (calendar.date(byAdding: .day, value: 1, to: start) ?? start.addingTimeInterval(86_400)).timeIntervalSince1970 * 1000
  }

  /// The next time the clock shows this many minutes past midnight.
  private func next(minutes: Int, after now: Double) -> Double? {
    let at = DateComponents(hour: (minutes / 60) % 24, minute: minutes % 60, second: 0)
    return calendar.nextDate(after: date(now), matching: at, matchingPolicy: .nextTime).map { $0.timeIntervalSince1970 * 1000 }
  }

  private mutating func note(_ now: Double, _ id: String, _ what: String, _ minutes: Int? = nil) {
    log.append(Happened(at: now, id: id, what: what, minutes: minutes))
  }
}
