@_exported import Foundation

public class UNNotificationContent {}
public class UNMutableNotificationContent: UNNotificationContent {
  public var title = ""
  public var body = ""
  public override init() {}
}
public class UNNotificationTrigger {}
public class UNNotificationRequest { public init(identifier: String, content: UNNotificationContent, trigger: UNNotificationTrigger?) {} }
public class UNUserNotificationCenter {
  public class func current() -> UNUserNotificationCenter { UNUserNotificationCenter() }
  public func add(_ request: UNNotificationRequest, withCompletionHandler: ((Error?) -> Void)? = nil) {}
}
