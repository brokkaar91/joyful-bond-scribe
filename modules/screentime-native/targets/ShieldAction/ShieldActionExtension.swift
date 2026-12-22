import ManagedSettings

/// Someone tapped a button on the screen over an app.
class ShieldActionExtension: ShieldActionDelegate {
  override func handle(action: ShieldAction, for application: ApplicationToken, completionHandler: @escaping (ShieldActionResponse) -> Void) {
    completionHandler(answer(action, ScreenTime.id(of: application)))
  }

  // Only apps get a shield from us, one by one. These are here in case iOS asks anyway.
  override func handle(action: ShieldAction, for category: ActivityCategoryToken, completionHandler: @escaping (ShieldActionResponse) -> Void) {
    completionHandler(answer(action, "?"))
  }

  override func handle(action: ShieldAction, for webDomain: WebDomainToken, completionHandler: @escaping (ShieldActionResponse) -> Void) {
    completionHandler(answer(action, "?"))
  }

  private func answer(_ action: ShieldAction, _ id: String) -> ShieldActionResponse {
    let first: Bool
    switch action {
    case .primaryButtonPressed: first = true
    case .secondaryButtonPressed: first = false
    default: return .none
    }
    switch ScreenTime.run({ engine, now in engine.tapped(first: first, id, at: now) }) {
    case .close: return .close
    // The shield is gone or shows something else now: iOS draws it again.
    case .stay: return .defer
    case .openScreenLimit: return .openParentalControlsApp
    }
  }
}
