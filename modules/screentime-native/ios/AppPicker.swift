import ExpoModulesCore
import FamilyControls
import ManagedSettings
import SwiftUI

struct PickerWords: Record {
  @Field var title = ""
  @Field var done = ""
  @Field var cancel = ""
  @Field var footer: String?
}

/// Apple's own list of apps: without data access the only way to choose one.
@MainActor
enum AppPicker {
  static func choose(_ chosen: [String], _ words: PickerWords, over context: AppContext?) async -> [String]? {
    guard let screen = context?.utilities?.currentViewController() else { return nil }
    var selection = FamilyActivitySelection(includeEntireCategory: true)
    selection.applicationTokens = Set(ScreenTime.apps.filter { chosen.contains($0.id) }.map(\.token))

    let picked: FamilyActivitySelection? = await withCheckedContinuation { answer in
      let sheet = UIHostingController(rootView: PickerSheet(words: words, selection: selection) { picked in
        screen.dismiss(animated: true) { answer.resume(returning: picked) }
      })
      // Swiping it away would leave us without an answer.
      sheet.isModalInPresentation = true
      sheet.overrideUserInterfaceStyle = .dark
      screen.present(sheet, animated: true)
    }
    guard let picked else { return nil }
    // Without data access an Application has no name or bundle id, only its token.
    let named = Set(picked.applications.compactMap(\.token))
    let rest = picked.applicationTokens.subtracting(named).map { Application(token: $0) }
    return ScreenTime.remember(Array(picked.applications) + rest).map(\.id)
  }
}

private struct PickerSheet: View {
  private let words: PickerWords
  private let done: (FamilyActivitySelection?) -> Void
  @State private var selection: FamilyActivitySelection
  @State private var answered = false

  init(words: PickerWords, selection: FamilyActivitySelection, done: @escaping (FamilyActivitySelection?) -> Void) {
    self.words = words
    self.done = done
    _selection = State(initialValue: selection)
  }

  var body: some View {
    NavigationStack {
      FamilyActivityPicker(headerText: nil, footerText: words.footer, selection: $selection)
        .navigationTitle(words.title)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
          ToolbarItem(placement: .cancellationAction) { Button(words.cancel) { answer(nil) } }
          ToolbarItem(placement: .confirmationAction) { Button(words.done) { answer(selection) } }
        }
    }
    .tint(Color(red: 52 / 255, green: 211 / 255, blue: 153 / 255))
  }

  /// Once: a double tap must not answer twice.
  private func answer(_ selection: FamilyActivitySelection?) {
    guard !answered else { return }
    answered = true
    done(selection)
  }
}
