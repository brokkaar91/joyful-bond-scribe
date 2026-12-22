import Foundation

// What should be closed, and when. TypeScript decides (src/lib/iphonePlan.ts)
// and writes it down as JSON; the app and its three extensions only read it.
// The extensions run while ScreenLimit itself is closed, so everything they
// need is in here, the words on the shield included.
//
// All times are milliseconds since 1970, as in JavaScript.

struct Plan: Codable, Equatable {
  /// Every app something is planned for, the most important first: iOS shields 50 at most.
  var apps: [PlannedApp] = []
  var blocks: [PlannedBlock] = []
  var limits: [PlannedLimit] = []
  /// Nil while the Scroll limit is off.
  var scroll: ScrollPlan?
  /// Site block: at most 50 domains, and Apple's own filter for adult sites.
  var sites: [String] = []
  var adultSites = false
  var visit = VisitRules()
  /// Nil: every notification may go out.
  var quiet: QuietRules?
  var words = Words()
}

struct PlannedApp: Codable, Equatable {
  enum Pause: String, Codable { case scroll, ai }
  var id: String
  /// The pause on opening; nil when it is switched off for this app.
  var pause: Pause?
  /// Whether the Scroll limit counts here.
  var scroll = false
  /// Opened from ScreenLimit during a block, or after the wait of a strict one: until then.
  var openUntil: Double?
  /// True when `openUntil` also opens a strict block (after its wait, or in an emergency).
  var openStrict = false
}

struct PlannedBlock: Codable, Equatable {
  var id: String
  var strict: Bool
  /// The line under the title: which block this is, with {time} for its end.
  var text = ""
  var apps: [String]
  var when: When
  /// Only holds before this moment: a strict rule that was made lighter today.
  var before: Double?
}

/// The same three as WakeRule in src/lib/wakeRules.ts, plus "once this limit is used up".
struct When: Codable, Equatable {
  enum Kind: String, Codable { case always, between, window, limit }
  var kind: Kind
  var from: Double?
  var until: Double?
  /// 0 = Sunday, the day the window starts on; minutes since midnight.
  var days: [Int]?
  var fromMin: Int?
  var toMin: Int?
  var limit: String?
}

struct PlannedLimit: Codable, Equatable {
  enum Kind: String, Codable {
    /// Used up: from now on the pause is longer.
    case used
    /// 80 %: a notification, when it has a title.
    case warn
    /// Only noted, for the limit that comes `after` it.
    case mark
    /// An hour over: only for the strict rule that asks for it.
    case over
  }
  var id: String
  var kind: Kind
  var apps: [String]
  /// Minutes of use a day, of these apps together.
  var minutes: Int
  /// The lower limit on the way to this one, over the same apps: it has to come first (`Engine.reached`).
  var after: String?
  var title: String?
  var body: String?

  /// The same limit without its notification.
  var silent: PlannedLimit {
    var copy = self
    copy.title = nil
    copy.body = nil
    return copy
  }
}

struct ScrollPlan: Codable, Equatable {
  var afterMin: Int
  var nightAfterMin: Int
  var nightFrom: Int
  var nightTo: Int
  var repeatMin: Int
}

/// When a visit is over, so that the next opening gets a pause again. iOS does
/// not say when someone opens or leaves an app; these are our best signs of it.
struct VisitRules: Codable, Equatable {
  /// No sign of use for this long.
  var awayMin = 3
  /// This many minutes of the phone were spent elsewhere.
  var elsewhereMin = 3
  /// As long as we go on without any sign we can trust (see `Visit.broken`).
  var blindMin = 15
}

/// The user's own rules for notifications (src/lib/nudges.ts).
struct QuietRules: Codable, Equatable {
  /// Hours; the same twice is no quiet hours.
  var from: Int
  var to: Int
  var maxPerDay: Int
  var gapMin: Int
}

struct Words: Codable, Equatable {
  var thisApp = "this app"
  var pauseTitle = "A pause before {app}"
  var pauseText = "Breathe along for a moment. Then you choose."
  var pauseLimitText = "Your limit for today is used up, so this pause is longer. Then you choose."
  var pauseButton = "Take the pause"
  var thinkTitle = "Think first?"
  var thinkText = "Give your own head a try before {app} does it for you."
  var thinkButton = "Think first"
  var closeButton = "Do something else"
  var blockTitle = "{app} is paused"
  var strictTitle = "{app} is closed until {time}."
  var strictTitleNoEnd = "{app} is closed for now."
  var strictButton = "Still need it?"
  var scrollTitle = "{minutes} minutes without a break in {app}"
  var scrollText = "The longer you keep going, the longer this pause gets."
  var scrollStop = "Stop scrolling"
  var scrollMore = "5 more minutes"
}

// TypeScript leaves out what is empty, so every field with a default may be missing.
extension Plan {
  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    apps = try c.decodeIfPresent([PlannedApp].self, forKey: .apps) ?? []
    blocks = try c.decodeIfPresent([PlannedBlock].self, forKey: .blocks) ?? []
    limits = try c.decodeIfPresent([PlannedLimit].self, forKey: .limits) ?? []
    scroll = try c.decodeIfPresent(ScrollPlan.self, forKey: .scroll)
    sites = try c.decodeIfPresent([String].self, forKey: .sites) ?? []
    adultSites = try c.decodeIfPresent(Bool.self, forKey: .adultSites) ?? false
    visit = try c.decodeIfPresent(VisitRules.self, forKey: .visit) ?? VisitRules()
    quiet = try c.decodeIfPresent(QuietRules.self, forKey: .quiet)
    words = try c.decodeIfPresent(Words.self, forKey: .words) ?? Words()
  }
}

extension PlannedApp {
  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    id = try c.decode(String.self, forKey: .id)
    pause = try c.decodeIfPresent(Pause.self, forKey: .pause)
    scroll = try c.decodeIfPresent(Bool.self, forKey: .scroll) ?? false
    openUntil = try c.decodeIfPresent(Double.self, forKey: .openUntil)
    openStrict = try c.decodeIfPresent(Bool.self, forKey: .openStrict) ?? false
  }
}

extension PlannedBlock {
  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    id = try c.decode(String.self, forKey: .id)
    strict = try c.decodeIfPresent(Bool.self, forKey: .strict) ?? false
    text = try c.decodeIfPresent(String.self, forKey: .text) ?? ""
    apps = try c.decodeIfPresent([String].self, forKey: .apps) ?? []
    when = try c.decode(When.self, forKey: .when)
    before = try c.decodeIfPresent(Double.self, forKey: .before)
  }
}
