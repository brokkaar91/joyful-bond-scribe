import DeviceActivity
import FamilyControls
import Foundation
import ManagedSettings
// Without it `activitySegments` does not exist: Apple keeps it in the overlay of the two.
import SwiftUI

/// Screen time in numbers. Apple only gives it in the EU, to one app per phone,
/// after the user said yes. It goes to our own screens and stays on the phone.
enum UsageData {
  /// Apple does not say whether its live data ever ends, so a second of silence after
  /// the first answer counts as the end, too.
  private static let quiet = 1.0
  static var patience = 30.0

  struct NoAnswer: Error {}

  static func hours(from: Double, to: Double) async throws -> [[String: Any]] {
    let period = DateInterval(start: Date(timeIntervalSince1970: from / 1000), end: Date(timeIntervalSince1970: to / 1000))
    let filter = DeviceActivityFilter(segment: .hourly(during: period), devices: DeviceActivityFilter.Devices([.iPhone]))
    let ids = Dictionary(ScreenTime.apps.compactMap { app in app.bundleId.map { ($0, app.id) } }, uniquingKeysWith: { a, _ in a })
    let found = Found()
    let reading = Task {
      do {
        for try await data in DeviceActivityData.activityData(filteredBy: filter, using: .live) {
          for await segment in data.activitySegments {
            let start: Double = segment.dateInterval.start.timeIntervalSince1970 * 1000
            for await category in segment.categories {
              for await app in category.applications {
                guard let bundleId = app.application.bundleIdentifier else { continue }
                await found.add(Line(id: ids[bundleId] ?? bundleId, start: start, ms: app.totalActivityDuration * 1000))
              }
            }
          }
          await found.answered()
        }
        await found.end(nil)
      } catch {
        await found.end(error)
      }
    }
    defer { reading.cancel() }

    let asked = Date()
    while Date().timeIntervalSince(asked) < patience {
      if let lines = try await found.lines(quietFor: quiet) {
        return lines.map { ["id": $0.id, "start": $0.start, "ms": $0.ms] }
      }
      try await Task.sleep(nanoseconds: 50_000_000)
    }
    throw NoAnswer()
  }

  private struct Line: Sendable {
    let id: String
    let start: Double
    let ms: Double
  }

  private actor Found {
    private var lines: [Line] = []
    private var last: Date?
    private var over = false
    private var error: (any Error)?

    func add(_ line: Line) {
      lines.append(line)
      if last != nil { last = Date() }
    }

    func answered() { last = Date() }

    func end(_ error: (any Error)?) {
      over = true
      self.error = error
    }

    /// Nil while there may be more to come.
    func lines(quietFor seconds: Double) throws -> [Line]? {
      if let error { throw error }
      return over || last.map { Date().timeIntervalSince($0) >= seconds } ?? false ? lines : nil
    }
  }
}
