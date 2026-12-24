import CryptoKit
import FamilyControls
import Foundation
import ManagedSettings

extension ScreenTime {
  /// Adds apps to the ones we know, or completes them. Returns those same apps.
  static func remember(_ found: some Sequence<Application>) -> [ChosenApp] {
    var result: [ChosenApp] = []
    var changed = false
    SharedStore.shared.locked {
      var known = apps
      for app in found {
        guard let token = app.token else { continue }
        let index = known.firstIndex { $0.token == token || ($0.bundleId != nil && $0.bundleId == app.bundleIdentifier) }
        var entry = index.map { known[$0] } ?? ChosenApp(id: app.bundleIdentifier ?? id(for: token), token: token)
        changed = changed || entry.token != token || entry.lost != nil
        entry.token = token
        entry.lost = nil
        entry.name = app.localizedDisplayName ?? entry.name
        entry.bundleId = app.bundleIdentifier ?? entry.bundleId
        if let index { known[index] = entry } else { known.append(entry) }
        result.append(entry)
      }
      apps = known
    }
    if changed { renewed() }
    return result
  }

  /// An id of our own for an app iOS does not name.
  private static func id(for token: ApplicationToken) -> String {
    let data = (try? JSONEncoder().encode(token)) ?? Data()
    return "ios." + SHA256.hash(data: data).prefix(6).map { String(format: "%02x", $0) }.joined()
  }
}
