import DeviceActivity
import Foundation
import UserNotifications

/// iOS wakes this when one of our alarms goes off, also while ScreenLimit is closed.
class DeviceActivityMonitorExtension: DeviceActivityMonitor {
  // A start or an end only means: look again. iOS also calls the end when we
  // set an alarm anew ourselves, so neither says that something is over.
  override func intervalDidStart(for activity: DeviceActivityName) {
    super.intervalDidStart(for: activity)
    if activity.rawValue == Engine.today { ScreenTime.refreshApps() }
    ScreenTime.run { _, _ in }
  }

  override func intervalDidEnd(for activity: DeviceActivityName) {
    super.intervalDidEnd(for: activity)
    ScreenTime.run { _, _ in }
  }

  override func eventDidReachThreshold(_ event: DeviceActivityEvent.Name, activity: DeviceActivityName) {
    super.eventDidReachThreshold(event, activity: activity)
    guard let call = Alarm.Call(event.rawValue) else { return }
    let limit = ScreenTime.run { engine, now in engine.handle(call, at: now) }
    if let limit, let title = limit.title { notify(limit.id, title, limit.body ?? "") }
  }

  private func notify(_ id: String, _ title: String, _ body: String) {
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = body
    UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: id, content: content, trigger: nil))
  }
}
