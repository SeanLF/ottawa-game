import WebKit
/// swift checks/process.swift URL [SECONDS] : does a reload give the city a new process, and does the old one end? Three reloads, no window.
/// It runs the Mac's own WebKit with the process cache of a browser, as Safari has it. Playwright's WebKit has no such cache, so there every hop looks like a success.
let url = URL(string: CommandLine.arguments[1])!, rest = CommandLine.arguments.count > 2 ? Double(CommandLine.arguments[2])! : 8, app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let settings = (NSClassFromString("_WKProcessPoolConfiguration") as! NSObject.Type).init()
settings.setValue(true, forKey: "usesWebProcessCache")
let raw = (NSClassFromString("WKProcessPool") as! NSObject.Type).perform(NSSelectorFromString("alloc"))!.takeUnretainedValue() as! NSObject
let pool = raw.perform(NSSelectorFromString("_initWithConfiguration:"), with: settings)!.takeUnretainedValue()
typealias SetModel = @convention(c) (UnsafeRawPointer, UInt32) -> Void
unsafeBitCast(dlsym(dlopen(nil, RTLD_NOW), "WKContextSetCacheModel"), to: SetModel.self)(Unmanaged.passUnretained(pool).toOpaque(), 2)
let configuration = WKWebViewConfiguration()
configuration.websiteDataStore = .nonPersistent()
configuration.setValue(pool, forKey: "processPool")
let web = WKWebView(frame: NSRect(x: 0, y: 0, width: 960, height: 540), configuration: configuration)
func pid() -> Int32 { (web.value(forKey: "_webProcessIdentifier") as! NSNumber).int32Value }
web.load(URLRequest(url: url))
var before: [Int32] = [], failed = false
Timer.scheduledTimer(withTimeInterval: rest, repeats: true) { _ in
  let now = pid(), alive = before.filter { kill($0, 0) == 0 }
  if let last = before.last {
    let good = now != last && alive.isEmpty
    failed = failed || !good
    print(good ? "ok  " : "BAD ", "process \(last) then \(now), old ones still there: \(alive)")
  }
  if before.count == 3 { exit(failed ? 1 : 0) }
  before.append(now)
  web.reload()
}
app.run()
