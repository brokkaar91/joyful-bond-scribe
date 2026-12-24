import Foundation

/// The files the app and its three extensions share, in the App Group folder.
/// Small JSON files, on this phone only.
struct SharedStore {
  static let group = "group.com.getscreenlimit.app"
  let folder: URL

  init(folder: URL) {
    self.folder = folder
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
  }

  /// Without the App Group (a build signed without it) the app keeps to itself.
  static let shared: SharedStore = {
    let files = FileManager.default
    #if canImport(Darwin)
    if let folder = files.containerURL(forSecurityApplicationGroupIdentifier: group) {
      return SharedStore(folder: folder.appendingPathComponent("ScreenTime"))
    }
    #endif
    return SharedStore(folder: files.temporaryDirectory.appendingPathComponent("ScreenTime"))
  }()

  func read<T: Decodable>(_ type: T.Type, from name: String) -> T? {
    guard let data = try? Data(contentsOf: folder.appendingPathComponent(name)) else { return nil }
    return try? JSONDecoder().decode(type, from: data)
  }

  /// Atomic: another process reads the old file or the new one, never half of one.
  func write<T: Encodable>(_ value: T, to name: String) {
    guard let data = try? JSONEncoder().encode(value) else { return }
    try? data.write(to: folder.appendingPathComponent(name), options: .atomic)
  }

  /// One process at a time. Waits a second at most: a lost update is better
  /// than an extension that hangs. So nothing in `work` may wait for another
  /// process of ours, and setting an alarm does (see `ScreenTime.setAlarms`).
  func locked<T>(_ work: () -> T) -> T {
    let file = open(folder.appendingPathComponent("lock").path, O_CREAT | O_RDWR, 0o600)
    defer { if file >= 0 { close(file) } }
    var tries = 0
    while file >= 0 && flock(file, LOCK_EX | LOCK_NB) != 0 && tries < 100 {
      usleep(10_000)
      tries += 1
    }
    defer { if file >= 0 { flock(file, LOCK_UN) } }
    return work()
  }

  // MARK: - History, until ScreenLimit takes it over into its own database

  /// So a phone where ScreenLimit is never opened does not fill up.
  private static let longestLog = 2000

  func add(_ happened: [Happened]) {
    guard !happened.isEmpty else { return }
    write(Array(((read([Happened].self, from: "log.json") ?? []) + happened).suffix(SharedStore.longestLog)), to: "log.json")
  }

  func takeLog() -> [Happened] {
    locked {
      let log = read([Happened].self, from: "log.json") ?? []
      if !log.isEmpty { write([Happened](), to: "log.json") }
      return log
    }
  }
}
