import DeviceActivity
import FamilyControls
import Foundation
import ManagedSettings
// Without it `activitySegments` does not exist: Apple keeps it in the overlay of the two.
import SwiftUI

/// Screen time in numbers. Apple only gives it in the EU, to one app per phone,
/// after the user said yes. It goes to our own screens and stays on the phone.
enum UsageData {
  static func hours(from: Double, to: Double) async throws -> [[String: Any]] {
    let period = DateInterval(start: Date(timeIntervalSince1970: from / 1000), end: Date(timeIntervalSince1970: to / 1000))
    let filter = DeviceActivityFilter(segment: .hourly(during: period), devices: DeviceActivityFilter.Devices([.iPhone]))
    let ids = Dictionary(ScreenTime.apps.compactMap { app in app.bundleId.map { ($0, app.id) } }, uniquingKeysWith: { a, _ in a })
    var lines: [[String: Any]] = []
    for try await data in DeviceActivityData.activityData(filteredBy: filter, using: .live) {
      for await segment in data.activitySegments {
        let start: Double = segment.dateInterval.start.timeIntervalSince1970 * 1000
        let end: Double = segment.dateInterval.end.timeIntervalSince1970 * 1000
        for await category in segment.categories {
          for await app in category.applications {
            guard let bundleId = app.application.bundleIdentifier else { continue }
            var line: [String: Any] = ["id": ids[bundleId] ?? bundleId, "start": start, "end": end]
            line["name"] = app.application.localizedDisplayName
            line["ms"] = app.totalActivityDuration * 1000
            line["pickups"] = app.numberOfPickups
            lines.append(line)
          }
        }
      }
    }
    return lines
  }
}
