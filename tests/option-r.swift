// Optional end-to-end test. Never send a global keystroke. Refuse every
// target except the isolated Chrome for Testing spawned by Playwright.
import AppKit
import CoreGraphics

guard CommandLine.arguments.count == 2,
      let pid = Int32(CommandLine.arguments[1]), pid > 1,
      let app = NSRunningApplication(processIdentifier: pid),
      app.bundleIdentifier == "com.google.chrome.for.testing",
      CGPreflightPostEventAccess() else { exit(1) }

let source = CGEventSource(stateID: .privateState)
for (code, down, flags) in [(58, true, CGEventFlags.maskAlternate),
                            (15, true, .maskAlternate),
                            (15, false, .maskAlternate),
                            (58, false, CGEventFlags())] {
    let event = CGEvent(keyboardEventSource: source, virtualKey: CGKeyCode(code), keyDown: down)!
    event.flags = flags
    event.postToPid(pid)
    Thread.sleep(forTimeInterval: 0.04)
}
