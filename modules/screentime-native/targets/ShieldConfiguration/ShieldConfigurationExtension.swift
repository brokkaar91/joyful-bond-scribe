import Foundation
import ManagedSettings
import ManagedSettingsUI
import UIKit

/// What Apple's screen over an app looks like: Aurora Glass (src/theme/colors.ts)
/// within a fixed layout. It only reads, and has to be quick.
class ShieldConfigurationExtension: ShieldConfigurationDataSource {
  override func configuration(shielding application: Application) -> ShieldConfiguration {
    shield(ScreenTime.id(of: application.token), application.localizedDisplayName)
  }

  override func configuration(shielding application: Application, in category: ActivityCategory) -> ShieldConfiguration {
    configuration(shielding: application)
  }

  override func configuration(shielding webDomain: WebDomain) -> ShieldConfiguration {
    shield("?", webDomain.domain)
  }

  override func configuration(shielding webDomain: WebDomain, in category: ActivityCategory) -> ShieldConfiguration {
    configuration(shielding: webDomain)
  }

  private func shield(_ id: String, _ name: String?) -> ShieldConfiguration {
    let engine = ScreenTime.load()
    let words = engine.shield(for: id, name: name, at: Date().timeIntervalSince1970 * 1000) { ms in
      DateFormatter.localizedString(from: Date(timeIntervalSince1970: ms / 1000), dateStyle: .none, timeStyle: .short)
    }
    return ShieldConfiguration(
      backgroundBlurStyle: .systemUltraThinMaterialDark,
      backgroundColor: UIColor(red: 7 / 255, green: 10 / 255, blue: 18 / 255, alpha: 0.9),
      icon: UIImage(named: "ShieldLogo"),
      title: .init(text: words.title, color: UIColor(red: 243 / 255, green: 246 / 255, blue: 1, alpha: 1)),
      subtitle: .init(text: words.text, color: UIColor(red: 167 / 255, green: 176 / 255, blue: 200 / 255, alpha: 1)),
      primaryButtonLabel: .init(text: words.first, color: UIColor(red: 4 / 255, green: 18 / 255, blue: 26 / 255, alpha: 1)),
      primaryButtonBackgroundColor: UIColor(red: 52 / 255, green: 211 / 255, blue: 153 / 255, alpha: 1),
      secondaryButtonLabel: .init(text: words.second, color: UIColor(red: 125 / 255, green: 211 / 255, blue: 252 / 255, alpha: 1)))
  }
}
