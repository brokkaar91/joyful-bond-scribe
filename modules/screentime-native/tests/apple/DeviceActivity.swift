@_exported import Foundation
import ManagedSettings

public struct DeviceActivityName: RawRepresentable, Hashable, Sendable {
  public var rawValue: String
  public init(rawValue: String) { self.rawValue = rawValue }
  public init(_ name: String) { rawValue = name }
}
public struct DeviceActivityEvent {
  public struct Name: RawRepresentable, Hashable, Sendable {
    public var rawValue: String
    public init(rawValue: String) { self.rawValue = rawValue }
    public init(_ name: String) { rawValue = name }
  }
  public init(applications: Set<ApplicationToken> = [], categories: Set<ActivityCategoryToken> = [], webDomains: Set<WebDomainToken> = [], threshold: DateComponents, includesPastActivity: Bool) {}
}
public struct DeviceActivitySchedule {
  let begun: Bool
  public init(intervalStart: DateComponents, intervalEnd: DateComponents, repeats: Bool, warningTime: DateComponents? = nil) {
    begun = Calendar.current.date(from: intervalStart).map { $0 <= Date() } ?? true
  }
}
open class DeviceActivityMonitor {
  public init() {}
  open func intervalDidStart(for activity: DeviceActivityName) {}
  open func intervalDidEnd(for activity: DeviceActivityName) {}
  open func eventDidReachThreshold(_ event: DeviceActivityEvent.Name, activity: DeviceActivityName) {}
}

/// iOS itself, as the simulator showed it (iOS 26.5, 2026-12-24): when an alarm has
/// already begun, our extension is called before `startMonitoring` returns.
public enum Phone {
  /// Our monitor extension. It takes one call at a time: the worst case, not known for sure.
  public nonisolated(unsafe) static var monitor: DeviceActivityMonitor?
  private static let calls = DispatchQueue(label: "calls to the extension")
  private static let lock = NSLock()
  private nonisolated(unsafe) static var set: [DeviceActivityName: Int] = [:]

  /// Every alarm that is set now, and how often it has been.
  public static var alarms: [String: Int] { lock.withLock { Dictionary(uniqueKeysWithValues: set.map { ($0.rawValue, $1) }) } }

  public static func call(_ work: @escaping @Sendable (DeviceActivityMonitor) -> Void) {
    let done = DispatchSemaphore(value: 0)
    calls.async {
      if let monitor { work(monitor) }
      done.signal()
    }
    _ = done.wait(timeout: .now() + 10)
  }

  static func start(_ name: DeviceActivityName, _ schedule: DeviceActivitySchedule) {
    lock.withLock { set[name, default: 0] += 1 }
    if schedule.begun { call { $0.intervalDidStart(for: name) } }
  }
  static func stop(_ names: [DeviceActivityName]) { lock.withLock { names.forEach { set[$0] = nil } } }
  static var names: [DeviceActivityName] { lock.withLock { Array(set.keys) } }
}

public class DeviceActivityCenter {
  public init() {}
  public var activities: [DeviceActivityName] { Phone.names }
  public func startMonitoring(_ name: DeviceActivityName, during schedule: DeviceActivitySchedule, events: [DeviceActivityEvent.Name: DeviceActivityEvent] = [:]) throws {
    Phone.start(name, schedule)
  }
  public func stopMonitoring(_ names: [DeviceActivityName] = []) { Phone.stop(names) }
}

// Minutes of use.
public struct DeviceActivityFilter: Sendable {
  public enum SegmentInterval: Sendable { case hourly(during: DateInterval) }
  public struct Devices: Sendable {
    public enum Model: Sendable { case iPhone }
    public init(_ models: Set<Model>) {}
  }
  public init(segment: SegmentInterval, devices: Devices) {}
}
public typealias Results<T> = AsyncStream<T>
public struct DeviceActivityData: Sendable {
  public enum Policy: Sendable { case cached, live }
  public struct ApplicationActivity: Sendable {
    public var application: Application
    public var totalActivityDuration: TimeInterval
    public init(_ id: String, _ seconds: TimeInterval) {
      application = Application(bundleIdentifier: id)
      totalActivityDuration = seconds
    }
  }
  public struct CategoryActivity: Sendable {
    let apps: [ApplicationActivity]
    public var applications: Results<ApplicationActivity> { list(apps) }
  }
  public struct ActivitySegment: Sendable {
    public var dateInterval: DateInterval
    let apps: [ApplicationActivity]
    public var categories: Results<CategoryActivity> { list([CategoryActivity(apps: apps)]) }
  }
  let hour: DateInterval
  let apps: [ApplicationActivity]
  public init(_ hour: DateInterval, _ apps: [ApplicationActivity]) {
    self.hour = hour
    self.apps = apps
  }
  public var activitySegments: Results<ActivitySegment> { list([ActivitySegment(dateInterval: hour, apps: apps)]) }

  /// What Apple answers: set by the test.
  public nonisolated(unsafe) static var answer: @Sendable (AsyncThrowingStream<DeviceActivityData, any Error>.Continuation) -> Void = { $0.finish() }
  public static func activityData(filteredBy: DeviceActivityFilter, using: Policy = .cached) -> AsyncThrowingStream<DeviceActivityData, any Error> {
    AsyncThrowingStream { answer($0) }
  }
}
private func list<T: Sendable>(_ items: [T]) -> Results<T> {
  AsyncStream { more in
    items.forEach { more.yield($0) }
    more.finish()
  }
}
