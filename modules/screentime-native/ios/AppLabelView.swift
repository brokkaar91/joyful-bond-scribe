import ExpoModulesCore
import FamilyControls
import ManagedSettings
import SwiftUI

/// The icon or the name of a chosen app. iOS draws it: it tells us neither.
final class AppLabelView: ExpoView {
  var appId = ""
  var part = "icon"
  var size = 40.0
  var color: UIColor?
  private let host = UIHostingController(rootView: AnyView(EmptyView()))

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    host.view.backgroundColor = .clear
    host.safeAreaRegions = []
    addSubview(host.view)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    host.view.frame = bounds
  }

  func draw() {
    guard let token = ScreenTime.apps.first(where: { $0.id == appId })?.token else {
      host.rootView = AnyView(EmptyView())
      return
    }
    if part == "icon" {
      // iOS draws the icon at a size of its own (about 28 points); scaled to ours.
      host.rootView = AnyView(Label(token).labelStyle(.iconOnly).scaleEffect(size / 28).frame(width: size, height: size))
    } else {
      host.rootView = AnyView(
        Label(token).labelStyle(.titleOnly)
          .font(.custom("DMSans_500Medium", size: size))
          .foregroundStyle(Color(uiColor: color ?? .white))
          .lineLimit(1)
          .frame(maxWidth: .infinity, alignment: .leading))
    }
  }
}
