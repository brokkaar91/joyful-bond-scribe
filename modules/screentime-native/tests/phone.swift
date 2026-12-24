import DeviceActivity
import FamilyControls
import Foundation
import ManagedSettings

// Our real extensions and files on a pretend iPhone (apple/), which calls them the way
// iOS does. What cannot go wrong here can still go wrong on a real one, but a fault
// that shows here is a real fault.

@main struct PhoneTest {
  nonisolated(unsafe) static var failures = 0
  nonisolated(unsafe) static var checks = 0
  static func check(_ ok: Bool, _ what: String, line: Int = #line) {
    checks += 1
    if !ok { failures += 1; print("FAILED phone.swift line \(line): \(what)") }
  }
  static func took(_ work: () -> Void) -> Double {
    let start = Date()
    work()
    return Date().timeIntervalSince(start)
  }

  static let a = ApplicationToken("a")
  static var covered: Set<ApplicationToken> { ManagedSettingsStore(named: .init("screenlimit")).shield.applications ?? [] }
  static var state: EngineState { ScreenTime.load().state }
  /// Everything told to iOS, and nobody still at it.
  static func settled() -> Bool {
    for _ in 0..<60 {
      if state.settingSince == nil && Set(state.alarms.keys) == Set(Phone.alarms.keys) { return true }
      usleep(100_000)
    }
    return false
  }

  static func main() async {
    let min = 60_000.0
    let scroll = ScrollPlan(afterMin: 30, nightAfterMin: 30, nightFrom: 23, nightTo: 6, repeatMin: 5)
    ScreenTime.apps = [ChosenApp(id: "a", token: a)]
    SharedStore.shared.write(Plan(apps: [PlannedApp(id: "a", pause: .scroll, scroll: true)], scroll: scroll), to: "plan.json")
    Phone.monitor = DeviceActivityMonitorExtension()

    // Chosen: covered, and iOS calls our extension while the alarms are set.
    ScreenTime.change { _, _ in }
    ScreenTime.setAlarms()
    check(covered == [a], "a chosen app is covered")

    // "Take the pause", breathe, "Open anyway".
    var answer: ShieldActionResponse?
    let shield = ShieldActionExtension()
    check(took { shield.handle(action: .primaryButtonPressed, for: a) { answer = $0 } } < 1, "a button answers at once")
    check(answer == .openParentalControlsApp, "the way on goes through ScreenLimit")
    check(ScreenTime.change { $0.takeAsked(at: $1) }?.id == "a", "that hears which app it is about")
    check(took { ScreenTime.change { $0.open("a", at: $1) } } < 0.3, "the shield goes at once")
    check(covered.isEmpty, "the app is open")
    check(took { ScreenTime.setAlarms() } < 1, "iOS and our extension do not wait for each other")
    check(covered.isEmpty, "and that extension does not put the shield back")
    check(settled(), "iOS knows everything")
    check(Phone.alarms.keys.sorted() == ["alarm", "alarm.end", "today", "visit.0"], "with these alarms: \(Phone.alarms.keys.sorted())")
    check(Phone.alarms["visit.0"] == 1, "set once, so the count is right")

    // Ten minutes later: the extension sets the next alarms itself, and iOS wants to call it while it does.
    ScreenTime.change { e, now in
      e.open("a", at: now - 10 * min)
      e.used("a", leg: now - 10 * min, minutes: 9, at: now - min)
    }
    ScreenTime.setAlarms()
    let leg = state.visits["a"]!.legAt
    let time = took { Phone.call { $0.eventDidReachThreshold(.init("u.\(Int(leg)).10.a"), activity: .init("visit.0")) } }
    check(time < 3, "the extension answers, also when iOS makes it wait: \(time) s")
    check(settled(), "and still sets every alarm")
    check(state.visits["a"].map { $0.legAt > leg && $0.scrollMin == 10 } ?? false, "ten minutes further")
    check(covered.isEmpty, "the app stays open while it is used")

    // Tapped twice because ScreenLimit never came up: the shield opens the app itself.
    ScreenTime.change { $0.stop("a", at: $1) }
    ScreenTime.setAlarms()
    check(covered == [a], "covered again")
    shield.handle(action: .primaryButtonPressed, for: a) { answer = $0 }
    shield.handle(action: .primaryButtonPressed, for: a) { answer = $0 }
    check(answer == .defer && covered.isEmpty, "no pause is a dead end")
    check(settled() && Phone.alarms["visit.0"] != nil, "and the pause comes back later")

    lostApps()
    await minutes()
    print(failures == 0 ? "Phone: all \(checks) checks passed." : "\(failures) of \(checks) checks failed.")
    exit(failures == 0 ? 0 : 1)
  }

  /// iOS cannot read one of the apps any more: the others have to stay covered.
  static func lostApps() {
    let ids = ["a", "b", "c", "d", "e"]
    let tokens = ids.map { ApplicationToken($0) }
    ScreenTime.apps = zip(ids, tokens).map { ChosenApp(id: $0, token: $1) }
    let plan = Plan(apps: ids.map { PlannedApp(id: $0, pause: .scroll, scroll: false) })
    ScreenTime.change { e, _ in SharedStore.shared.write(plan, to: "plan.json"); e.plan = plan; e.state = EngineState() }
    check(covered == Set(tokens), "five apps are covered")
    _ = SharedStore.shared.takeLog()

    ManagedSettingsStore.unreadable = [tokens[3]]
    ScreenTime.change { $0.open("a", at: $1) }
    check(covered == [tokens[1], tokens[2], tokens[4]], "one lost app does not take the others with it: \(covered.count) covered")
    check(ScreenTime.apps.filter { $0.lost == true }.map(\.id) == ["d"], "and we know which one it is")
    check(SharedStore.shared.takeLog().map { "\($0.id) \($0.what)" } == ["d lost"], "it is written down once")
    ScreenTime.setAlarms()
    let today = Phone.alarms["today"] ?? 0

    ScreenTime.refreshApps()
    check(ScreenTime.apps.filter { $0.lost == true }.map(\.id) == ["d"], "asked again, it still is")
    ManagedSettingsStore.unreadable = []
    ManagedSettingsStore.expired = [tokens[1]: ApplicationToken("b2")]
    ScreenTime.refreshApps()
    check(covered == [ApplicationToken("b2"), tokens[2], tokens[3], tokens[4]], "read again, covered again, and an expired one is replaced")
    ScreenTime.setAlarms()
    check(settled() && Phone.alarms["today"] ?? 0 > today, "the alarms hold the new ones")

    // Everything lost: nothing to cover, and no error.
    ManagedSettingsStore.unreadable = Set(ScreenTime.apps.map(\.token))
    ScreenTime.refreshApps()
    check(ScreenTime.apps.allSatisfy { $0.lost == true } && covered.isEmpty, "all of them lost")
    ManagedSettingsStore.unreadable = []
    ManagedSettingsStore.expired = [:]
  }

  /// Apple may answer, refuse, go on for ever, or say nothing at all.
  static func minutes() async {
    let hour = DateInterval(start: Date(timeIntervalSince1970: 1_000_000), duration: 3600)
    let day: @Sendable (Double) -> DeviceActivityData = { DeviceActivityData(hour, [.init("a", $0), .init("b", 60)]) }
    func ask() async throws -> [Double] {
      try await UsageData.hours(from: 0, to: 1).compactMap { $0["ms"] as? Double }
    }
    DeviceActivityData.answer = { $0.yield(day(120)); $0.finish() }
    var got = try? await ask()
    check(got == [120_000, 60_000], "minutes per app: \(String(describing: got))")

    DeviceActivityData.answer = { $0.yield(day(120)); $0.yield(day(30)) }
    got = try? await ask()
    check(got == [120_000, 60_000, 30_000, 60_000], "live data that never ends")

    struct Refused: Error {}
    DeviceActivityData.answer = { $0.finish(throwing: Refused()) }
    do { _ = try await ask(); check(false, "a refusal is not a day without minutes") } catch { check(error is Refused, "a refusal") }

    UsageData.patience = 0.5
    DeviceActivityData.answer = { _ in }
    do { _ = try await ask(); check(false, "no answer is not a day without minutes") } catch { check(error is UsageData.NoAnswer, "no answer") }
  }
}
