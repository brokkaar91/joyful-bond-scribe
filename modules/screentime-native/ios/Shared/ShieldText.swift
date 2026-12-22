import Foundation

/// The words on Apple's screen over an app. Its layout is fixed: an icon, a
/// title, a line of text and two buttons.
struct ShieldText: Equatable {
  var title: String
  var text: String
  var first: String
  var second: String
}

extension Engine {
  /// `clock` writes a time the way this phone shows it (22:30 or 10:30 PM).
  func shield(for id: String, name: String?, at now: Double, clock: (Double) -> String) -> ShieldText {
    let w = plan.words
    func fill(_ text: String, block: String = "", until: Double? = nil, minutes: Int = 0) -> String {
      text.replacingOccurrences(of: "{app}", with: name ?? w.thisApp)
        .replacingOccurrences(of: "{block}", with: block)
        .replacingOccurrences(of: "{time}", with: until.map(clock) ?? "")
        .replacingOccurrences(of: "{minutes}", with: String(minutes))
    }
    switch cover(for: id, at: now) {
    case .strict(_, let until):
      return ShieldText(
        title: fill(until == nil ? w.strictTitleNoEnd : w.strictTitle, until: until),
        text: fill(w.strictText), first: w.closeButton, second: w.strictButton)
    case .block(let block, let until):
      return ShieldText(
        title: fill(w.blockTitle),
        text: fill(until == nil ? w.blockTextNoEnd : w.blockText, block: block.label, until: until),
        first: w.pauseButton, second: w.closeButton)
    case .scroll(let minutes):
      return ShieldText(
        title: fill(w.scrollTitle, minutes: minutes), text: fill(w.scrollText),
        first: w.scrollStop, second: fill(w.scrollMore, minutes: plan.scroll?.repeatMin ?? 5))
    case .pause(.ai, _):
      return ShieldText(title: fill(w.thinkTitle), text: fill(w.thinkText), first: w.thinkButton, second: w.closeButton)
    case .pause(.scroll, let overLimit):
      return ShieldText(
        title: fill(w.pauseTitle), text: fill(overLimit ? w.pauseLimitText : w.pauseText),
        first: w.pauseButton, second: w.closeButton)
    case nil:
      return ShieldText(title: fill(w.pauseTitle), text: fill(w.pauseText), first: w.pauseButton, second: w.closeButton)
    }
  }
}
