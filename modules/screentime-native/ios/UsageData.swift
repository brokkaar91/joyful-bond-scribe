import DeviceActivity
import FamilyControls
import Foundation
import ManagedSettings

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
        for await category in segment.categories {
          for await app in category.applications {
            guard let bundleId = app.application.bundleIdentifier else { continue }
            lines.append([
              "id": ids[bundleId] ?? bundleId,
              "name": app.application.localizedDisplayName ?? "",
              "start": segment.dateInterval.start.timeIntervalSince1970 * 1000,
              "end": segment.dateInterval.end.timeIntervalSince1970 * 1000,
              "ms": app.totalActivityDuration * 1000,
              "pickups": app.numberOfPickups,
            ])
          }
        }
      }
    }
    return lines
  }
}
