import Combine
import ExpoModulesCore
import FamilyControls
import ManagedSettings
import UIKit

/// The app's side of Screen Time. TypeScript makes the plan (src/lib/iphonePlan.ts)
/// and shows the pause; this passes things on.
public class ScreenTimeNativeModule: Module {
  private var watching: Set<AnyCancellable> = []

  public func definition() -> ModuleDefinition {
    Name("ScreenTimeNative")
    Events("onPermission")

    OnCreate {
      stayOutOfBackups([self.appContext?.config.documentDirectory?.appendingPathComponent("SQLite"), SharedStore.shared.folder])
      AuthorizationCenter.shared.$authorizationStatus.removeDuplicates().dropFirst().sink { [weak self] status in
        self?.sendEvent("onPermission", ["status": statusName(status)])
      }.store(in: &watching)
    }

    // MARK: Permission

    Function("getPermission") { () -> String in
      statusName(AuthorizationCenter.shared.authorizationStatus)
    }

    /// Resolves with the new status and, when there is no permission, why.
    AsyncFunction("askPermission") { () async -> [String: String] in
      do {
        try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
        return ["status": statusName(AuthorizationCenter.shared.authorizationStatus)]
      } catch {
        return ["status": statusName(AuthorizationCenter.shared.authorizationStatus), "error": String(describing: error)]
      }
    }

    // MARK: The plan

    AsyncFunction("setPlan") { (json: String) in
      let plan = try JSONDecoder().decode(Plan.self, from: Data(json.utf8))
      busy {
        ScreenTime.run { engine, now in
          SharedStore.shared.write(plan, to: "plan.json")
          engine.plan = plan
          engine.tidy(at: now)
        }
      }
    }

    /// "Open anyway": the shield goes, until the user has left the app.
    AsyncFunction("openApp") { (id: String) in
      busy { ScreenTime.run { engine, now in engine.open(id, at: now) } }
    }

    /// "5 more minutes" on the Scroll limit.
    AsyncFunction("moreTime") { (id: String) in
      busy { ScreenTime.run { engine, now in engine.more(id, at: now) } }
    }

    AsyncFunction("stopScrolling") { (id: String) in
      busy { ScreenTime.run { engine, now in engine.stop(id, at: now) } }
    }

    /// Which shield just opened ScreenLimit, if one did. Only answers once.
    AsyncFunction("takeAsked") { () -> [String: Any]? in
      busy { ScreenTime.run { engine, now in engine.takeAsked(at: now) } }
        .map { asked in
          var line: [String: Any] = ["id": asked.id, "cover": asked.cover, "at": asked.at]
          if let minutes = asked.minutes { line["minutes"] = minutes }
          return line
        }
    }

    /// What happened on the shields since the last time, for the history on this phone.
    AsyncFunction("takeLog") { () -> [[String: Any]] in
      busy { SharedStore.shared.takeLog() }.map { item in
        var line: [String: Any] = ["at": item.at, "id": item.id, "what": item.what]
        if let minutes = item.minutes { line["minutes"] = minutes }
        return line
      }
    }

    /// The engine's own notes as text, to see on a real iPhone what it thinks.
    AsyncFunction("getState") { () -> String in
      let data = try JSONEncoder().encode(ScreenTime.load().state)
      return String(decoding: data, as: UTF8.self)
    }

    // MARK: Apps

    AsyncFunction("getApps") { () -> [[String: String]] in
      ScreenTime.apps.map(appLine)
    }

    /// Apple's own picker. Resolves with the chosen ids, or nil when it was canceled.
    AsyncFunction("pickApps") { (chosen: [String], words: PickerWords) async -> [String]? in
      await AppPicker.choose(chosen, words, over: self.appContext)
    }

    /// Every app on this phone, with its name: only in the EU, with permission.
    AsyncFunction("getInstalledApps") { () async throws -> [[String: String]] in
      let found = try await FamilyActivityData.shared.installedApplications
      return busy { ScreenTime.remember(found) }.map(appLine)
    }

    /// Minutes of use per app and hour: only in the EU, with permission.
    AsyncFunction("getUsage") { (from: Double, to: Double) async throws -> [[String: Any]] in
      try await UsageData.hours(from: from, to: to)
    }

    AsyncFunction("refreshApps") { () in
      busy { ScreenTime.refreshApps() }
    }

    View(AppLabelView.self) {
      Prop("appId") { (view: AppLabelView, id: String) in view.appId = id }
      Prop("part") { (view: AppLabelView, part: String) in view.part = part }
      Prop("size") { (view: AppLabelView, size: Double) in view.size = size }
      Prop("color") { (view: AppLabelView, color: UIColor?) in view.color = color }
      OnViewDidUpdateProps { (view: AppLabelView) in view.draw() }
    }
  }
}

/// iOS ends an app that is put to sleep while it holds a shared file, so it has
/// to stay awake until we are done.
private func busy<T>(_ work: () throws -> T) rethrows -> T {
  let done = DispatchSemaphore(value: 0)
  ProcessInfo.processInfo.performExpiringActivity(withReason: "Screen Time") { ending in
    if !ending { done.wait() }
  }
  defer { done.signal() }
  return try work()
}

/// "It stays on this phone": so not in the iCloud backup either, as on Android.
private func stayOutOfBackups(_ folders: [URL?]) {
  for case var folder? in folders {
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    var values = URLResourceValues()
    values.isExcludedFromBackup = true
    try? folder.setResourceValues(values)
  }
}

private func statusName(_ status: AuthorizationStatus) -> String {
  switch status {
  case .approvedWithDataAccess: return "data"
  case .approved: return "approved"
  case .denied: return "denied"
  default: return "notDetermined"
  }
}

private func appLine(_ app: ChosenApp) -> [String: String] {
  var line = ["id": app.id]
  line["name"] = app.name
  line["bundleId"] = app.bundleId
  return line
}
