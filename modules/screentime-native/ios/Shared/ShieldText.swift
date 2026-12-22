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
    func fill(_ text: String, until: Double? = nil, minutes: Int = 0) -> String {
      // "This app is paused", but "bol is paused": a name keeps its own capitals.
      let starts = name == nil && text.hasPrefix("{app}")
      let filled = text.replacingOccurrences(of: "{app}", with: name ?? w.thisApp)
        .replacingOccurrences(of: "{time}", with: until.map(clock) ?? "")
        .replacingOccurrences(of: "{minutes}", with: String(minutes))
      return starts ? filled.prefix(1).uppercased() + filled.dropFirst() : filled
    }
    switch cover(for: id, at: now) {
    case .strict(let block, let until):
      return ShieldText(
        title: fill(until == nil ? w.strictTitleNoEnd : w.strictTitle, until: until),
        text: fill(block.text, until: until), first: w.closeButton, second: w.strictButton)
    case .block(let block, let until):
      return ShieldText(
        title: fill(w.blockTitle), text: fill(block.text, until: until),
        first: w.pauseButton, second: w.closeButton)
    case .scroll(let minutes):
      return ShieldText(
        title: fill(w.scrollTitle, minutes: minutes), text: fill(w.scrollText),
        first: w.scrollStop, second: w.scrollMore)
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
