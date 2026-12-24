import Foundation

// Tests of ios/Shared/Engine.swift. They need no iPhone and no Xcode:
//   modules/screentime-native/tests/run.sh

var failures = 0
var checks = 0
func check(_ ok: Bool, _ what: String, line: Int = #line) {
  checks += 1
  if !ok { failures += 1; print("FAILED line \(line): \(what)") }
}
func equal<T: Equatable>(_ a: T, _ b: T, _ what: String, line: Int = #line) {
  check(a == b, "\(what): got \(a), expected \(b)", line: line)
}

var calendar = Calendar(identifier: .gregorian)
calendar.timeZone = TimeZone(identifier: "Europe/Amsterdam")!
/// Tuesday 22 December 2026, Dutch time.
func at(_ hour: Int, _ minute: Int = 0, _ second: Int = 0, day: Int = 22, month: Int = 12) -> Double {
  calendar.date(from: DateComponents(year: 2026, month: month, day: day, hour: hour, minute: minute, second: second))!.timeIntervalSince1970 * 1000
}
let min1 = 60_000.0
let scroll10 = ScrollPlan(afterMin: 10, nightAfterMin: 5, nightFrom: 23, nightTo: 6, repeatMin: 5)
func app(_ id: String, pause: PlannedApp.Pause? = .scroll, scroll: Bool = true) -> PlannedApp { PlannedApp(id: id, pause: pause, scroll: scroll) }
func window(_ days: [Int], _ from: Int, _ to: Int) -> When { When(kind: .window, days: days, fromMin: from, toMin: to) }
func engine(_ plan: Plan, _ state: EngineState = EngineState()) -> Engine { Engine(plan: plan, state: state, calendar: calendar) }
let every = [0, 1, 2, 3, 4, 5, 6]

/// iOS calls once a minute while someone stays in the app.
func use(_ e: inout Engine, _ id: String, minutes: Int, from start: Double) -> Double {
  var t = start
  for _ in 0..<minutes {
    t += min1
    guard let v = e.state.visits[id] else { continue }
    e.used(id, leg: v.legAt, minutes: v.legMin + 1, at: t)
    e.tidy(at: t)
  }
  return t
}

// A chosen app has a pause; another app has nothing.
do {
  let e = engine(Plan(apps: [app("a")], scroll: scroll10))
  equal(e.cover(for: "a", at: at(12)), .pause(.scroll, overLimit: false), "a chosen app is paused")
  equal(e.cover(for: "b", at: at(12)), nil, "an app that is not chosen is left alone")
  equal(engine(Plan(apps: [app("a", pause: .ai)])).cover(for: "a", at: at(12)), .pause(.ai, overLimit: false), "an AI app gets Think first")
  equal(engine(Plan(apps: [app("a", pause: nil)])).cover(for: "a", at: at(12)), nil, "pause switched off")
}

// Open anyway: open while in use, however long; paused again after leaving.
do {
  var e = engine(Plan(apps: [app("a", scroll: false)]))
  e.open("a", at: at(12))
  equal(e.cover(for: "a", at: at(12)), nil, "open after Open anyway")
  let t = use(&e, "a", minutes: 47, from: at(12))
  equal(e.cover(for: "a", at: t), nil, "still open after 47 minutes of use: the pause has no time")
  equal(e.nextChange(after: t), t + 3 * min1, "looks again three minutes after the last sign of use")
  e.tidy(at: t + 2 * min1)
  equal(e.cover(for: "a", at: t + 2 * min1), nil, "two minutes away is the same visit")
  e.tidy(at: t + 3 * min1)
  equal(e.cover(for: "a", at: t + 3 * min1), .pause(.scroll, overLimit: false), "away: the next opening gets a pause")
}

// Leaving for another app: the phone is used, this app is not.
do {
  var e = engine(Plan(apps: [app("a", scroll: false)]))
  e.open("a", at: at(12))
  let leg = e.state.visits["a"]!.legAt
  _ = use(&e, "a", minutes: 2, from: at(12))
  e.phoneUsed("a", leg: leg, minutes: 4, at: at(12, 4))
  check(e.state.visits["a"] != nil, "two minutes elsewhere is still the same visit")
  e.phoneUsed("a", leg: leg, minutes: 5, at: at(12, 5))
  check(e.state.visits["a"] == nil, "three minutes elsewhere ends it")
}

// Scroll limit: ten minutes without a break, then five more, then again.
do {
  var e = engine(Plan(apps: [app("a")], scroll: scroll10))
  e.open("a", at: at(12))
  equal(e.legLength(e.state.visits["a"]!), 10, "one leg to the limit")
  var t = use(&e, "a", minutes: 9, from: at(12))
  equal(e.cover(for: "a", at: t), nil, "nine minutes: nothing yet")
  t = use(&e, "a", minutes: 1, from: t)
  equal(e.cover(for: "a", at: t), .scroll(minutes: 10), "ten minutes: the Scroll limit")
  e.more("a", at: t)
  equal(e.cover(for: "a", at: t), nil, "five more minutes")
  equal(e.legLength(e.state.visits["a"]!), 5, "a leg of five")
  t = use(&e, "a", minutes: 5, from: t)
  equal(e.cover(for: "a", at: t), .scroll(minutes: 15), "and then again, at fifteen in all")
  e.stop("a", at: t)
  equal(e.cover(for: "a", at: t), .pause(.scroll, overLimit: false), "stopped: the next opening gets a pause")
  equal(e.log.map(\.what), ["scroll", "scroll-more", "scroll", "scroll-stop"], "the history of it")
  equal(e.log.last?.minutes, 15, "with the minutes")
}

// The Scroll limit left without a choice becomes the ordinary pause again.
do {
  var e = engine(Plan(apps: [app("a")], scroll: scroll10))
  e.open("a", at: at(12))
  let t = use(&e, "a", minutes: 10, from: at(12))
  e.tidy(at: t + 3 * min1)
  equal(e.cover(for: "a", at: t + 3 * min1), .pause(.scroll, overLimit: false), "walked away from the Scroll limit")
}

// Twenty minutes (Premium) takes two legs; late in the evening the limit is its own.
do {
  var long = scroll10
  long.afterMin = 20
  var e = engine(Plan(apps: [app("a")], scroll: long))
  e.open("a", at: at(12))
  var t = use(&e, "a", minutes: 10, from: at(12))
  equal(e.cover(for: "a", at: t), nil, "ten of twenty")
  equal(e.state.visits["a"]!.legAt, t, "a new leg began")
  equal(e.state.visits["a"]!.scrollMin, 10, "that remembers the first ten")
  t = use(&e, "a", minutes: 10, from: t)
  equal(e.cover(for: "a", at: t), .scroll(minutes: 20), "twenty")
  var night = engine(Plan(apps: [app("a")], scroll: scroll10))
  night.open("a", at: at(23, 30))
  t = use(&night, "a", minutes: 5, from: at(23, 30))
  equal(night.cover(for: "a", at: t), .scroll(minutes: 5), "the evening limit")
}

// iOS calling too early, or late from an earlier leg, changes nothing.
do {
  var e = engine(Plan(apps: [app("a")], scroll: scroll10))
  e.open("a", at: at(12))
  let leg = e.state.visits["a"]!.legAt
  e.used("a", leg: leg - 1, minutes: 10, at: at(12, 11))
  equal(e.state.visits["a"]!.legMin, 0, "an alarm of an earlier leg is ignored")
  for m in 1...10 { e.used("a", leg: leg, minutes: m, at: at(12, 0, 5)) }
  equal(e.cover(for: "a", at: at(12, 0, 5)), nil, "ten minutes of use in five seconds cannot be")
  equal(e.log.filter { $0.what == "early" }.count, 1, "noted once, to see how often it happens")
  e.phoneUsed("a", leg: leg, minutes: 9, at: at(12, 9))
  check(e.state.visits["a"] != nil, "without alarms of our own, elsewhere cannot be measured")
  // Those alarms are used up: silence now means nothing, so a new leg has to tell.
  e.tidy(at: at(12, 3))
  equal(e.state.visits["a"]?.legAt, at(12, 3), "a new leg after three minutes, not a pause in the middle of the app")
  var t = use(&e, "a", minutes: 9, from: at(12, 3))
  equal(e.cover(for: "a", at: t), nil, "nine good minutes")
  t = use(&e, "a", minutes: 1, from: t)
  equal(e.cover(for: "a", at: t), .scroll(minutes: 10), "and then the Scroll limit after all")
}

// Every alarm wrong, again and again: the pause comes back after a quarter of an hour.
do {
  var e = engine(Plan(apps: [app("a")], scroll: scroll10))
  e.open("a", at: at(12))
  var t = at(12)
  while let v = e.state.visits["a"], t < at(13) {
    e.used("a", leg: v.legAt, minutes: 10, at: t + 1000)
    t = e.nextChange(after: t + 1000)!
    e.tidy(at: t)
  }
  equal(t, at(12, 15), "fifteen minutes")
  equal(e.cover(for: "a", at: t), .pause(.scroll, overLimit: false), "then the pause")
}

// The pause is off, the Scroll limit is on: a minute of use starts the count.
do {
  var e = engine(Plan(apps: [app("a", pause: nil)], scroll: scroll10))
  e.keepWatch(at: at(12))
  e.noticed("a", since: at(12), at: at(12, 0, 2))
  check(e.state.visits.isEmpty, "a minute of use within two seconds cannot be")
  e.tidy(at: at(12, 5, 2))
  e.keepWatch(at: at(12, 5, 2))
  equal(e.state.watch, Watch(since: at(12, 5, 2), apps: ["a"]), "so iOS is asked again after five minutes")
  e.noticed("a", since: at(12), at: at(12, 6, 2))
  check(e.state.visits.isEmpty, "an alarm of the watch before that is ignored")
  e.noticed("a", since: at(12, 5, 2), at: at(12, 6, 2))
  e.keepWatch(at: at(12, 6, 2))
  equal(e.state.watch, nil, "no need to watch an app that is in use")
  let t = use(&e, "a", minutes: 9, from: at(12, 6, 2))
  equal(e.cover(for: "a", at: t), .scroll(minutes: 10), "ten minutes without a pause first")
  e.stop("a", at: t)
  e.keepWatch(at: t)
  equal(e.state.watch, Watch(since: t, apps: ["a"]), "watched again afterwards")
  equal(e.cover(for: "a", at: t), nil, "and no pause, because that is off")
  var other = engine(Plan(apps: [app("a")], scroll: scroll10))
  other.keepWatch(at: at(12))
  equal(other.state.watch, nil, "an app with a pause needs no watching")
}

// A block: until its end, with ten minutes for who opens it anyway.
do {
  let block = PlannedBlock(id: "s1", strict: false, apps: ["a", "game"], when: window(every, 23 * 60, 7 * 60))
  var plan = Plan(apps: [app("a"), app("game", pause: nil, scroll: false)], blocks: [block])
  var e = engine(plan)
  equal(e.cover(for: "game", at: at(22, 59)), nil, "before the block")
  equal(e.cover(for: "game", at: at(23)), .block(block, until: at(7, day: 23)), "the block, until seven")
  equal(e.cover(for: "a", at: at(2, day: 23)), .block(block, until: at(7, day: 23)), "in the night")
  equal(e.cover(for: "a", at: at(7, day: 23)), .pause(.scroll, overLimit: false), "after it, the pause is back")
  equal(e.nextChange(after: at(20)), at(23), "wakes up when it begins")
  equal(e.nextChange(after: at(23, 30)), at(7, day: 23), "and when it ends")
  // Opened just before the block began: it closes all the same.
  e.open("a", at: at(22, 58))
  e.tidy(at: at(23))
  equal(e.cover(for: "a", at: at(23)), .block(block, until: at(7, day: 23)), "a visit does not go on inside a block")
  plan.apps[0].openUntil = at(23, 20)
  e = engine(plan)
  equal(e.cover(for: "a", at: at(23, 15)), nil, "Open anyway, ten minutes")
  equal(e.cover(for: "a", at: at(23, 20)), .block(block, until: at(7, day: 23)), "and closed again")
  equal(e.nextChange(after: at(23, 15)), at(23, 20), "wakes up for that, too")
}

// Days: a window through midnight belongs to the day it starts on (2 = Tuesday).
do {
  let e = engine(Plan(blocks: [PlannedBlock(id: "s", strict: false, apps: ["a"], when: window([2], 23 * 60, 7 * 60))]))
  check(e.cover(for: "a", at: at(23, 30)) != nil, "Tuesday evening")
  check(e.cover(for: "a", at: at(3, day: 23)) != nil, "the night after it")
  check(e.cover(for: "a", at: at(23, 30, day: 23)) == nil, "not on Wednesday")
  check(e.cover(for: "a", at: at(3, day: 22)) == nil, "nor in the night before")
}

// Strict: no way out on the shield; only a wait or an emergency in ScreenLimit opens it.
do {
  let strict = PlannedBlock(id: "f", strict: true, apps: ["a"], when: When(kind: .between, from: at(9), until: at(10)))
  let loose = PlannedBlock(id: "s", strict: false, apps: ["a"], when: window(every, 8 * 60, 17 * 60))
  var plan = Plan(apps: [app("a")], blocks: [loose, strict])
  var e = engine(plan)
  equal(e.cover(for: "a", at: at(9, 30)), .strict(strict, until: at(10)), "strict goes before the block")
  equal(e.lift("a", at: at(9, 30)), false, "the shield never opens a strict block")
  equal(e.cover(for: "a", at: at(10)), .block(loose, until: at(17)), "then the block")
  equal(e.lift("a", at: at(10)), true, "a block has a way out")
  equal(e.cover(for: "a", at: at(10, 9)), nil, "for ten minutes")
  e.tidy(at: at(10, 10))
  equal(e.cover(for: "a", at: at(10, 10)), .block(loose, until: at(17)), "and no longer")
  plan.apps[0].openUntil = at(9, 40)
  check(engine(plan).cover(for: "a", at: at(9, 35))?.isStrict == true, "ten minutes in a block do not open a strict one")
  plan.apps[0].openStrict = true
  equal(engine(plan).cover(for: "a", at: at(9, 35)), nil, "an early open does")
  equal(engine(plan).cover(for: "a", at: at(9, 40)), .strict(strict, until: at(10)), "until it is over")
}

// A strict rule made lighter today holds until midnight; one without an end has none.
do {
  let kept = PlannedBlock(id: "r", strict: true, apps: ["a"], when: When(kind: .always), before: at(0, day: 23))
  let e = engine(Plan(blocks: [kept]))
  equal(e.cover(for: "a", at: at(20)), .strict(kept, until: at(0, day: 23)), "until midnight")
  equal(e.cover(for: "a", at: at(0, day: 23)), nil, "and then it is gone")
  equal(e.nextChange(after: at(20)), at(0, day: 23), "it wakes up for it")
  let always = PlannedBlock(id: "r", strict: true, apps: ["a"], when: When(kind: .always))
  equal(engine(Plan(blocks: [always])).cover(for: "a", at: at(20)), .strict(always, until: nil), "always has no end")
}

// Limits: once a day, the longer pause at once, a warning once, a strict rule an hour later.
do {
  let over = PlannedBlock(id: "r", strict: true, apps: ["a"], when: When(kind: .limit, limit: "over"))
  let plan = Plan(
    apps: [app("a"), app("b")], blocks: [over],
    limits: [
      PlannedLimit(id: "warn:a", kind: .warn, apps: ["a"], minutes: 24, title: "24 of your 30 min", body: ""),
      PlannedLimit(id: "used:a", kind: .used, apps: ["a"], minutes: 30, after: "warn:a"),
      PlannedLimit(id: "mark", kind: .mark, apps: ["a", "b"], minutes: 30),
      PlannedLimit(id: "over", kind: .over, apps: ["a", "b"], minutes: 90, after: "mark"),
    ], scroll: scroll10)
  var e = engine(plan)
  e.open("a", at: at(12))
  equal(e.reached("warn:a", at: at(12, 1))?.title, "24 of your 30 min", "the warning")
  check(e.reached("warn:a", at: at(12, 2)) == nil, "goes out once")
  equal(e.cover(for: "a", at: at(12, 2)), nil, "and changes nothing")
  check(e.reached("used:a", at: at(12, 7)) != nil, "the limit")
  equal(e.cover(for: "a", at: at(12, 7)), .pause(.scroll, overLimit: true), "comes in the middle of the visit")
  e.open("a", at: at(12, 8))
  check(e.reached("used:a", at: at(12, 9)) == nil, "iOS reporting it again")
  equal(e.cover(for: "a", at: at(12, 9)), nil, "does not close the app again")
  equal(e.cover(for: "b", at: at(12, 9)), .pause(.scroll, overLimit: false), "another app has its own minutes")
  check(e.reached("mark", at: at(12, 10)) != nil, "the total")
  check(e.reached("over", at: at(12, 11)) == nil, "an hour more, one minute later, cannot be")
  equal(e.cover(for: "a", at: at(12, 11)), nil, "so nothing is closed for the day on one wrong call")
  equal(e.state.askAgainAt, at(12, 16), "iOS is asked again in five minutes")
  check(e.nextChange(after: at(12, 15))! <= at(12, 16), "for which it wakes up")
  e.tidy(at: at(12, 16))
  equal(e.state.askedAgain, 1, "asked again")
  check(e.reached("over", at: at(13, 10)) != nil, "an hour over, an hour later")
  equal(e.cover(for: "a", at: at(13, 10)), .strict(over, until: at(0, day: 23)), "closes for the rest of the day")
  e.tidy(at: at(0, 1, day: 23))
  equal(e.cover(for: "a", at: at(0, 1, day: 23)), .pause(.scroll, overLimit: false), "tomorrow starts fresh")
  var early = engine(plan)
  check(early.reached("warn:a", at: at(0, 5)) == nil, "twenty-four minutes of use at five past midnight cannot be")
  check(early.reached("used:a", at: at(15)) == nil, "a limit before its warning is asked again")
}

// A notification keeps to the user's own rules: quiet hours, a few a day, half an hour apart.
do {
  func warn(_ id: String) -> PlannedLimit { PlannedLimit(id: id, kind: .warn, apps: ["a"], minutes: 5, title: id, body: "") }
  var e = engine(Plan(
    apps: [app("a")], limits: ["night", "one", "soon", "two", "three"].map(warn),
    quiet: QuietRules(from: 23, to: 8, maxPerDay: 2, gapMin: 30)))
  let night = e.reached("night", at: at(7, 59))
  check(night != nil && night?.title == nil, "in quiet hours the limit counts, without a sound")
  check(e.reached("night", at: at(9)) == nil, "and is not made up for later")
  equal(e.reached("one", at: at(12))?.title, "one", "by day it goes out")
  equal(e.reached("soon", at: at(12, 29))?.title, nil, "not a second one within half an hour")
  equal(e.reached("two", at: at(12, 30))?.title, "two", "after half an hour it may")
  equal(e.reached("three", at: at(15))?.title, nil, "two a day is enough")
  equal(e.log.filter { $0.what == "warned" }.map(\.id), ["one", "two"], "ScreenLimit hears which went out")
  e.tidy(at: at(12, day: 23))
  equal(e.reached("three", at: at(12, day: 23))?.title, "three", "tomorrow there is room again")
}

// The way out on the shield, for when ScreenLimit does not come up.
do {
  var e = engine(Plan(apps: [app("a")], scroll: scroll10))
  equal(e.lift("a", at: at(12)), true, "a pause can be passed")
  check(e.state.visits["a"] != nil, "as a visit")
  _ = use(&e, "a", minutes: 10, from: at(12))
  equal(e.lift("a", at: at(12, 10)), true, "so can the Scroll limit")
  equal(e.log.last?.what, "scroll-more", "as five more minutes")
  e.tidy(at: at(12, 20))
  check(e.state.visits["a"] == nil, "thinking it over for so long that the visit ended")
  e.more("a", at: at(12, 20))
  equal(e.cover(for: "a", at: at(12, 20)), nil, "five more minutes still opens it")
}

// The buttons on the shield.
do {
  let strict = PlannedBlock(id: "f", strict: true, apps: ["b"], when: When(kind: .always))
  let block = PlannedBlock(id: "s", strict: false, apps: ["c"], when: When(kind: .always))
  let plan = Plan(apps: [app("a"), app("b"), app("c")], blocks: [strict, block], scroll: scroll10)
  equal(engine(plan).covered(at: at(12)), ["b", "c", "a"], "strict first, then blocks, then pauses")
  var e = engine(plan)
  equal(e.tapped(first: false, "a", at: at(12)), .close, "Do something else")
  equal(e.log.last?.what, "closed", "counts as a pause that was let go")
  equal(e.tapped(first: true, "a", at: at(12)), .openScreenLimit, "Take the pause")
  equal(e.cover(for: "a", at: at(12)), .pause(.scroll, overLimit: false), "does not open the app yet")
  equal(e.takeAsked(at: at(12, 0, 2)), Asked(id: "a", cover: "pause", at: at(12)), "ScreenLimit knows which app it is for")
  equal(e.takeAsked(at: at(12, 0, 3)), nil, "once")
  equal(e.tapped(first: true, "a", at: at(12, 0, 30)), .openScreenLimit, "back at the shield without a choice: the pause again")
  equal(e.tapped(first: true, "a", at: at(12, 0, 40)), .stay, "ScreenLimit never came up: the second tap opens the app")
  equal(e.cover(for: "a", at: at(12, 0, 40)), nil, "really")
  equal(e.tapped(first: true, "b", at: at(12)), .close, "strict: do something else")
  equal(e.tapped(first: false, "b", at: at(12)), .openScreenLimit, "Still need it?")
  equal(e.tapped(first: false, "b", at: at(12, 0, 5)), .openScreenLimit, "never opens by itself")
  equal(e.cover(for: "b", at: at(12, 0, 5))?.isStrict, true, "however often it is tapped")
  _ = e.tapped(first: true, "c", at: at(12))
  equal(e.tapped(first: true, "c", at: at(12, 0, 5)), .stay, "a block, the same way out")
  equal(e.cover(for: "c", at: at(12, 9)), nil, "for ten minutes")
  _ = use(&e, "a", minutes: 10, from: at(12, 0, 40))
  equal(e.tapped(first: false, "a", at: at(12, 11)), .openScreenLimit, "5 more minutes: a breath in ScreenLimit first")
  equal(e.takeAsked(at: at(12, 11)), Asked(id: "a", cover: "scroll", at: at(12, 11), minutes: 10), "that knows how long it was")
  equal(e.cover(for: "a", at: at(12, 11)), .scroll(minutes: 10), "closed until then")
  e.more("a", at: at(12, 11))
  equal(e.cover(for: "a", at: at(12, 11)), nil, "and then open")
  _ = use(&e, "a", minutes: 5, from: at(12, 11))
  equal(e.tapped(first: true, "a", at: at(12, 16)), .close, "Stop scrolling")
  equal(e.takeAsked(at: at(12, 30)), nil, "a question from long ago is not answered")
}

// A shield for a token we do not know: never a dead end, never out of a strict block.
do {
  let strict = PlannedBlock(id: "f", strict: true, apps: ["b"], when: When(kind: .always))
  var e = engine(Plan(apps: [app("a"), app("b")], blocks: [strict]))
  equal(e.tapped(first: true, "ghost", at: at(12)), .openScreenLimit, "ScreenLimit first")
  equal(e.tapped(first: true, "ghost", at: at(12, 0, 9)), .stay, "then everything opens")
  equal(e.covered(at: at(12, 1)), ["b"], "but not what is strict")
  equal(e.covered(at: at(12, 10, 9)), ["b", "a"], "for ten minutes")
}

// No more than five visits; the one left longest ago makes room. Apps no longer chosen go.
do {
  var e = engine(Plan(apps: (0..<7).map { app("\($0)") }, scroll: scroll10))
  for i in 0..<6 { e.open("\(i)", at: at(12, 0, i)) }
  equal(e.state.visits.count, 5, "five at most")
  check(e.state.visits["0"] == nil && e.state.visits["5"] != nil, "the oldest made room")
  equal(Set(e.state.visits.values.map(\.slot)), Set(0..<5), "each in a place of its own")
  e.plan = Plan(apps: [app("5")])
  e.tidy(at: at(12, 1))
  equal(Array(e.state.visits.keys), ["5"], "apps that are no longer chosen")
  e.open("nobody", at: at(12, 1))
  check(e.state.visits["nobody"] == nil, "an app without a plan cannot be opened")
}

// The clock goes back an hour on 25 October 2026, and forward on 28 March: windows follow the clock.
do {
  let block = PlannedBlock(id: "s", strict: false, apps: ["a"], when: window(every, 60, 7 * 60))
  let e = engine(Plan(blocks: [block]))
  equal(e.cover(for: "a", at: at(1, 30, day: 25, month: 10)), .block(block, until: at(7, day: 25, month: 10)), "the long night")
  equal(e.nextChange(after: at(23, day: 24, month: 10)), at(1, day: 25, month: 10), "begins at one")
}

// What TypeScript writes can be read, with everything empty left out.
do {
  let json = #"{"apps":[{"id":"ios.1","pause":"scroll","scroll":true},{"id":"ios.2"}],"blocks":[{"id":"s","text":"Bedtime runs until {time}.","apps":["ios.2"],"when":{"kind":"window","days":[1,2],"fromMin":1380,"toMin":420}}],"scroll":{"afterMin":10,"nightAfterMin":10,"nightFrom":23,"nightTo":6,"repeatMin":5}}"#
  let plan = try JSONDecoder().decode(Plan.self, from: Data(json.utf8))
  equal(plan.apps.count, 2, "apps")
  equal(plan.apps[1].pause, nil, "no pause")
  equal(plan.visit.awayMin, 3, "the usual rules")
  equal(plan.words.closeButton, "Do something else", "the English words")
  equal(engine(plan).cover(for: "ios.2", at: at(23, 5))?.name, "block", "and it works")
  let again = try JSONDecoder().decode(Plan.self, from: JSONEncoder().encode(plan))
  equal(again, plan, "the same after writing and reading")
  equal(engine(plan).alarms(at: at(12)).map(\.name), ["alarm", "alarm.end", "today", "day.1380.420"], "with the alarms it needs")
}

// The plan src/lib/iphonePlan.ts makes (its test keeps this file up to date), read and carried out.
do {
  let plan = try JSONDecoder().decode(Plan.self, from: Data(contentsOf: URL(fileURLWithPath: "plan.json")))
  let e = engine(plan)
  func name(_ id: String, _ now: Double) -> String? { e.cover(for: id, at: now)?.name }
  equal(name("com.instagram.android", at(12)), "strict", "a strict Focus until one o'clock")
  equal(name("com.instagram.android", at(13)), "pause", "after it, the pause")
  equal(name("com.google.android.youtube", at(12)), nil, "open for ten minutes, inside Work")
  equal(name("com.google.android.youtube", at(12, 5)), "block", "then Work is back")
  equal(name("com.google.android.youtube", at(18)), "pause", "and after work the pause")
  equal(name("ios.0a1b2c3d4e5f", at(12)), "block", "an app only in a block")
  equal(name("ios.0a1b2c3d4e5f", at(18)), nil, "is left alone outside it")
  equal(name("com.reddit.frontpage", at(23, 59)), "strict", "a rule switched off today holds until midnight")
  equal(name("com.reddit.frontpage", at(0, day: 23)), "pause", "and not after")
  let shield = e.shield(for: "ios.0a1b2c3d4e5f", name: nil, at: at(12)) { _ in "17:00" }
  equal(shield.title, "This app is paused", "its words")
  equal(shield.text, "Work runs until 17:00. Messages and calls still reach you.", "and its end")
  equal(plan.limits.map(\.id), ["warn:com.instagram.android", "used:com.instagram.android", "mark", "over"], "the limits")
  equal(plan.scroll?.afterMin, 10, "the Scroll limit")
  equal(plan.sites.count, 50, "no more sites than iOS takes")
}

// What iOS is asked for.
do {
  let block = PlannedBlock(id: "s", strict: false, apps: ["b"], when: window(every, 23 * 60, 7 * 60))
  let short = PlannedBlock(id: "t", strict: false, apps: ["b"], when: window([1], 600, 610))
  let limits = [
    PlannedLimit(id: "warn:a", kind: .warn, apps: ["a"], minutes: 24),
    PlannedLimit(id: "used:a", kind: .used, apps: ["a"], minutes: 30, after: "warn:a"),
  ]
  var e = engine(Plan(apps: [app("a"), app("b", pause: nil), app("c")], blocks: [block, block, short], limits: limits, scroll: scroll10))
  e.keepWatch(at: at(12))
  e.open("a", at: at(12))
  let all = e.alarms(at: at(12))
  equal(all.map(\.name), ["alarm", "alarm.end", "today", "visit.0", "watch", "day.1380.420"], "each set once; a window under fifteen minutes cannot be one")
  equal(all[0].when, .once(from: at(12, 3), to: at(12, 23)), "the clock starts when something changes")
  equal(all[1].when, .once(from: at(11, 43), to: at(12, 3)), "and a second one ends then: iOS sometimes forgets one")
  equal(all[2].events, [Alarm.Event("l.warn:a", ["a"], 24, past: true), Alarm.Event("l.used:a", ["a"], 30, past: true)], "limits count from midnight")
  let leg = String(Int(at(12)))
  equal(all[3].events.first, Alarm.Event("u.\(leg).1.a", ["a"], 1), "every minute in the app")
  equal(all[3].events.filter { $0.apps != nil }.count, 10, "up to the Scroll limit")
  equal(all[3].events.filter { $0.apps == nil }.map(\.minutes), Array(3...12), "every minute of the phone, from when it could mean elsewhere")
  equal(all[4].events, [Alarm.Event("w.\(leg).b", ["b"], 1)], "the app without a pause is watched")
  check(all.count <= 20, "never more than iOS allows")
  // The names say everything the extension needs when it is called.
  equal(Alarm.Call("u.\(leg).7.a"), .used(app: "a", leg: at(12), minutes: 7), "use")
  equal(Alarm.Call("p.\(leg).7.a"), .phone(app: "a", leg: at(12), minutes: 7), "the phone")
  equal(Alarm.Call("l.used:ios.ab12"), .limit("used:ios.ab12"), "a limit")
  equal(Alarm.Call("w.\(leg).ios.ab12"), .noticed(app: "ios.ab12", since: at(12)), "an id with a dot in it")
  equal(Alarm.Call("something"), nil, "anything else")
  // Set again only when something changed.
  equal(e.alarms(at: at(12, 1)).map(\.stamp), all.map(\.stamp), "a minute later, all the same")
  e.handle(Alarm.Call("u.\(leg).1.a")!, at: at(12, 1))
  equal(zip(e.alarms(at: at(12, 1)), all).filter { $0.stamp != $1.stamp }.map(\.0.name), ["alarm", "alarm.end"], "after a minute of use, only the clock")
  _ = use(&e, "a", minutes: 9, from: at(12, 1))
  check(!e.alarms(at: at(12, 10)).contains { $0.name == "visit.0" }, "no counting while the Scroll limit is up")
  equal(engine(Plan()).alarms(at: at(12)), [], "nothing planned, nothing asked")
}

// A full plan never asks for more than twenty.
do {
  var e = engine(Plan(
    apps: (0..<9).map { app("\($0)", pause: $0 < 8 ? .scroll : nil) },
    blocks: (0..<15).map { PlannedBlock(id: "\($0)", strict: false, apps: ["8"], when: window(every, $0 * 30, $0 * 30 + 60)) },
    limits: [PlannedLimit(id: "used", kind: .used, apps: ["1"], minutes: 30)], scroll: scroll10))
  for i in 0..<8 { e.open("\(i)", at: at(12, 0, i)) }
  e.keepWatch(at: at(12, 1))
  equal(e.alarms(at: at(12, 1)).count, 20, "twenty, with fifteen windows and eight visits")
}

// The words on the shield.
do {
  let clock: (Double) -> String = { ms in
    let c = calendar.dateComponents([.hour, .minute], from: Date(timeIntervalSince1970: ms / 1000))
    return String(format: "%02d:%02d", c.hour!, c.minute!)
  }
  let strict = PlannedBlock(id: "f", strict: true, apps: ["b"], when: When(kind: .between, from: at(11), until: at(13)))
  let block = PlannedBlock(
    id: "s", strict: false, text: "Bedtime runs until {time}. Messages and calls still reach you.", apps: ["c"],
    when: window(every, 9 * 60, 15 * 60 + 30))
  let forever = PlannedBlock(id: "r", strict: true, apps: ["d"], when: When(kind: .always))
  var e = engine(Plan(apps: [app("a"), app("b"), app("c"), app("d"), app("e", pause: .ai)], blocks: [strict, block, forever], scroll: scroll10))
  func words(_ id: String, _ name: String? = "Instagram", _ now: Double = at(12)) -> ShieldText { e.shield(for: id, name: name, at: now, clock: clock) }
  equal(words("a").title, "A pause before Instagram", "the app by its name")
  equal(words("a", nil).title, "A pause before this app", "or without one")
  equal([words("c", nil).title, words("c", "bol").title], ["This app is paused", "bol is paused"], "a sentence starts with a capital, a name keeps its own")
  equal([words("a").first, words("a").second], ["Take the pause", "Do something else"], "two choices, no minutes")
  equal(words("b").title, "Instagram is closed until 13:00.", "a strict block and its end")
  equal([words("b").first, words("b").second], ["Do something else", "Still need it?"], "strict: leaving comes first")
  equal(words("c").text, "Bedtime runs until 15:30. Messages and calls still reach you.", "a block by its name")
  equal(words("d").title, "Instagram is closed for now.", "no end to name")
  equal(words("e", "ChatGPT").title, "A pause before ChatGPT", "an AI app says the same here; the question comes in ScreenLimit")
  equal(words("ghost").first, "Take the pause", "an app we do not know gets the pause")
  e.open("a", at: at(12))
  _ = use(&e, "a", minutes: 10, from: at(12))
  equal(words("a", "Instagram", at(12, 10)).title, "10 minutes without a break in Instagram", "the Scroll limit")
  equal([words("a", nil, at(12, 10)).first, words("a", nil, at(12, 10)).second], ["Stop scrolling", "5 more minutes"], "does count in minutes")
}

// Opened during a block that ends while the app is in use: the visit goes on, no pause out of nowhere.
do {
  let sleep = PlannedBlock(id: "s", strict: false, apps: ["a"], when: window(every, 23 * 60, 7 * 60))
  var e = engine(Plan(apps: [app("a", scroll: false)], blocks: [sleep]))
  let start = at(6, 55)
  e.plan.apps[0].openUntil = start + 10 * min1
  e.open("a", at: start)
  e.tidy(at: start)
  check(e.state.visits["a"] != nil, "inside the block's ten minutes the visit counts, too")
  let t = use(&e, "a", minutes: 12, from: start)
  equal(e.cover(for: "a", at: t), nil, "07:07, still in the app: open, although the ten minutes are over")
  e.tidy(at: t + 3 * min1)
  equal(e.cover(for: "a", at: t + 3 * min1), .pause(.scroll, overLimit: false), "left: the next opening gets a pause")
}

// The same, but the block is still there after ten minutes: then it comes back.
do {
  let work = PlannedBlock(id: "w", strict: false, apps: ["a"], when: window(every, 9 * 60, 17 * 60))
  var e = engine(Plan(apps: [app("a", scroll: false)], blocks: [work]))
  e.plan.apps[0].openUntil = at(10, 10)
  e.open("a", at: at(10))
  let t = use(&e, "a", minutes: 10, from: at(10))
  equal(e.cover(for: "a", at: t), .block(work, until: at(17)), "ten minutes in a block, and it is back")
  check(e.state.visits["a"] == nil, "and the visit is over")
}

// ScreenLimit hears that the limit was used up, and writes down its own openings itself.
do {
  var e = engine(Plan(apps: [app("a")], limits: [PlannedLimit(id: "l", kind: .used, apps: ["a"], minutes: 30)]))
  _ = e.reached("l", at: at(12))
  equal(e.tapped(first: true, "a", at: at(12, 1)), .openScreenLimit, "the longer pause is in ScreenLimit")
  equal(e.takeAsked(at: at(12, 1))?.cover, "limit", "that knows why it is longer")
  let before = e.log.count
  e.open("a", at: at(12, 2))
  equal(e.log.count, before, "opened from ScreenLimit: not noted twice")
  e.stop("a", at: at(12, 3))
  e.lift("a", at: at(12, 4))
  equal(e.log.last?.what, "opened", "opened on the shield itself: noted here")
}

// Telling iOS about the alarms: the app and an extension may both want to, at the same moment.
do {
  var e = engine(Plan(apps: [app("a")], scroll: scroll10))
  e.open("a", at: at(12))
  var ours = AlarmRound(), theirs = AlarmRound()
  let work = e.alarmWork(at: at(12), running: ["old"], &ours)
  equal(work?.stop, ["old"], "what is no longer needed stops")
  equal(work?.start.map(\.name), ["alarm", "alarm.end", "today", "visit.0"], "the clock first: it brings the rest back when we are cut off")
  check(e.alarmWork(at: at(12), running: ["alarm"], &theirs) == nil, "someone else is at it: leave it to them")
  check(ours.mine && !theirs.mine, "and we know which of the two we are")

  // While iOS is busy with ours, the extension opens another app. We look again, and see that too.
  e.plan.apps.append(app("b"))
  e.open("b", at: at(12, 0, 1))
  for alarm in work!.start where alarm.name != "today" { ours.taken[alarm.name] = alarm.stamp }
  let more = e.alarmWork(at: at(12, 0, 2), running: ["alarm", "alarm.end", "visit.0"], &ours)
  equal(more?.start.map(\.name), ["visit.1"], "only the new one, and not again what iOS just refused")
  ours.taken["visit.1"] = more!.start[0].stamp
  check(e.alarmWork(at: at(12, 0, 3), running: ["alarm", "alarm.end", "visit.0", "visit.1"], &ours) == nil, "all told")
  equal(e.state.settingSince, nil, "and free for the next")

  // The next go asks again for what was refused, and for what iOS has forgotten.
  var next = AlarmRound()
  equal(e.alarmWork(at: at(12, 0, 4), running: ["alarm.end", "visit.0", "visit.1"], &next)?.start.map(\.name), ["alarm", "today"], "nothing is lost")
  // iOS stopped that process halfway: after a while anyone may go on.
  var later = AlarmRound()
  check(e.alarmWork(at: at(12, 0, 10), running: [], &later) == nil, "still theirs")
  check(e.alarmWork(at: at(12, 0, 30), running: [], &later) != nil, "taken over")
}

print(failures == 0 ? "Engine: all \(checks) checks passed." : "\(failures) of \(checks) checks failed.")
exit(failures == 0 ? 0 : 1)
