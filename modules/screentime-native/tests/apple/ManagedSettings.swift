// Stand-ins for Apple's frameworks: just enough to compile our Swift without a Mac,
// and to play an iPhone (../phone.swift). Written from Apple's documentation.
@_exported import Foundation

public struct Token<T>: Codable, Hashable, Sendable {
  let data: Data
  public init(_ text: String) { data = Data(text.utf8) }
}
public typealias ApplicationToken = Token<Application>
public typealias ActivityCategoryToken = Token<ActivityCategory>
public typealias WebDomainToken = Token<WebDomain>

public struct Application: Hashable, Sendable {
  public var token: Token<Application>?
  public var bundleIdentifier: String?
  public var localizedDisplayName: String?
  public init(token: ApplicationToken) { self.token = token }
  public init(bundleIdentifier: String) { self.bundleIdentifier = bundleIdentifier }
}
public struct ActivityCategory: Hashable, Sendable {
  public var token: Token<ActivityCategory>?
  public var localizedDisplayName: String?
}
public struct WebDomain: Hashable, Sendable {
  public var token: Token<WebDomain>?
  public var domain: String?
  public init(domain: String) { self.domain = domain }
}

public struct ShieldSettings: Sendable {
  public var applications: Set<ApplicationToken>?
  public var webDomains: Set<WebDomainToken>?
}
public struct WebContentSettings: Sendable {
  public enum FilterPolicy: Equatable, Sendable {
    case none, specific(Set<WebDomain>), auto(Set<WebDomain> = [], except: Set<WebDomain> = []), all(except: Set<WebDomain> = [])
  }
  public var blockedByFilter: FilterPolicy?
}

/// One phone, whoever asks: the app and its extensions see the same shields.
public class ManagedSettingsStore {
  public struct Name: Hashable, Sendable { public init(_ name: String) {} }
  private nonisolated(unsafe) static var all = (shield: ShieldSettings(), web: WebContentSettings())
  private static let lock = NSLock()
  public init(named: Name) {}
  /// Tokens of another iPhone, or from before the permission was taken away.
  public nonisolated(unsafe) static var unreadable: Set<ApplicationToken> = []
  /// Expired tokens, and what takes their place.
  public nonisolated(unsafe) static var expired: [ApplicationToken: ApplicationToken] = [:]

  /// With one it cannot read iOS changes nothing, and only says so in its log.
  public var shield: ShieldSettings {
    get { ManagedSettingsStore.lock.withLock { ManagedSettingsStore.all.shield } }
    set {
      guard ManagedSettingsStore.unreadable.isDisjoint(with: newValue.applications ?? []) else { return }
      ManagedSettingsStore.lock.withLock { ManagedSettingsStore.all.shield = newValue }
    }
  }
  public var webContent: WebContentSettings {
    get { ManagedSettingsStore.lock.withLock { ManagedSettingsStore.all.web } }
    set { ManagedSettingsStore.lock.withLock { ManagedSettingsStore.all.web = newValue } }
  }
  public static func refresh(_ tokens: inout [ApplicationToken]) throws {
    struct Unreadable: Error {}
    guard unreadable.isDisjoint(with: tokens) else { throw Unreadable() }
    tokens = tokens.map { expired[$0] ?? $0 }
  }
}

public enum ShieldAction: Sendable { case primaryButtonPressed, secondaryButtonPressed, firstSecondarySubmenuItemPressed }
public enum ShieldActionResponse: Sendable { case close, `defer`, none, openParentalControlsApp }
open class ShieldActionDelegate {
  public init() {}
  open func handle(action: ShieldAction, for application: ApplicationToken, completionHandler: @escaping (ShieldActionResponse) -> Void) {}
  open func handle(action: ShieldAction, for category: ActivityCategoryToken, completionHandler: @escaping (ShieldActionResponse) -> Void) {}
  open func handle(action: ShieldAction, for webDomain: WebDomainToken, completionHandler: @escaping (ShieldActionResponse) -> Void) {}
}

#if !canImport(Darwin)
extension ProcessInfo {
  /// iOS keeps the process awake while this runs.
  public func performExpiringActivity(withReason: String, using work: @escaping @Sendable (Bool) -> Void) {
    DispatchQueue.global().async { work(false) }
  }
}
#endif
