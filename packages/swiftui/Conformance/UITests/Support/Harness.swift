// SwiftUI conformance test harness (hand-written part of the generator, changed together with tools/generate/swiftui.mjs).
// The host starts once for the whole run, each scenario writes a new scenario.json (new run). It performs steps through
// XCUITest and reads events and inspector reports from MF_IPC/state.json (only with the same run).
import XCTest

enum Target {
    case root
    case part(String)
    case fixture(String)
}

final class Harness {
    // The simulator shares the file system with the host: the app and the runner see the same directory in /tmp.
    private static let dir = URL(fileURLWithPath: "/tmp/morphical-conformance/\(UUID().uuidString)")
    private static let shared = XCUIApplication()

    var app: XCUIApplication { Self.shared }
    var dir: URL { Self.dir }
    let name: String
    private let component: String
    private let run = UUID().uuidString
    private var rev = 0
    private var props: [String: Any]
    private let timeout: TimeInterval = 2

    init(component: String, name: String, given: String) throws {
        self.name = name
        self.component = component
        try FileManager.default.createDirectory(at: Self.dir, withIntermediateDirectories: true)
        props = (try JSONSerialization.jsonObject(with: Data(given.utf8))) as? [String: Any] ?? [:]
        try writeScenario()
        if Self.shared.state != .runningForeground {
            Self.shared.launchEnvironment = ["MF_IPC": Self.dir.path]
            Self.shared.launch()
        }
        // The host has taken over the scenario (state.json with this run); the component may start hidden (present: false).
        if !waitFor({ !self.state().isEmpty }, timeout: 10) {
            XCTFail("The host did not take over scenario \(name).")
        }
        wait(100)
    }

    // MARK: steps

    func press(_ t: Target) {
        element(t).tap()
    }

    func setProps(_ json: String) {
        let patch = (try? JSONSerialization.jsonObject(with: Data(json.utf8))) as? [String: Any] ?? [:]
        props.merge(patch) { $1 }
        rev += 1
        try? writeScenario()
        // The host has taken over and rendered the props revision (state.json with rev).
        let r = rev
        if !waitFor({ self.state()["rev"] as? Int == r }) { XCTFail("The host did not take over setProps.") }
    }

    func wait(_ ms: Int) {
        RunLoop.current.run(until: Date().addingTimeInterval(Double(ms) / 1000))
    }

    // MARK: expectations

    func expectEvent(_ event: String, times: Int?, with payload: String? = nil, file: StaticString = #filePath, line: UInt = #line) {
        let calls = { (self.state()["events"] as? [[String: Any]] ?? []).filter { $0["name"] as? String == event } }
        if times == 0 {
            wait(300)
            XCTAssertEqual(calls().count, 0, "\(event) must not fire", file: file, line: line)
            return
        }
        let ok = waitFor { times == nil ? !calls().isEmpty : calls().count == times }
        XCTAssertTrue(ok, "\(event): expected \(times.map(String.init) ?? "≥1"), fired \(calls().count)", file: file, line: line)
        if let payload, let last = calls().last?["payload"] as? [String: Any] {
            let expected = (try? JSONSerialization.jsonObject(with: Data(payload.utf8))) as? [String: Any] ?? [:]
            for (k, v) in expected {
                XCTAssertEqual("\(last[k] ?? "nil")", "\(v)", "\(event).\(k)", file: file, line: line)
            }
        }
    }

    func expectRole(_ t: Target, _ types: [XCUIElement.ElementType], file: StaticString = #filePath, line: UInt = #line) {
        let e = element(t)
        XCTAssertTrue(e.waitForExistence(timeout: timeout), "\(t) is not in the accessibility tree", file: file, line: line)
        XCTAssertTrue(types.contains(e.elementType), "\(t): type \(e.elementType.rawValue), expected \(types.map(\.rawValue))", file: file, line: line)
    }

    func expectName(_ t: Target, _ name: String, file: StaticString = #filePath, line: UInt = #line) {
        let e = element(t)
        XCTAssertTrue(e.waitForExistence(timeout: timeout), "\(t) is not in the accessibility tree", file: file, line: line)
        // SwiftUI joins a name composed of several texts with ", " (platform convention, a pause in VoiceOver).
        let norm = { (s: String) in name.contains(",") ? s : s.replacingOccurrences(of: ", ", with: " ") }
        XCTAssertTrue(waitFor { norm(e.label) == name }, "\(t): name \"\(e.label)\", expected \"\(name)\"", file: file, line: line)
    }

    /// Abstract states (a11yState) to XCUITest counterparts per the profile core/platforms/swiftui.yaml: disabled → isEnabled, selected → isSelected, checked → switch
    /// value (Toggle: true "1", false "0", mixed "partially" per the SEL-01 platform hint), valueNow → progress value.
    func expectAttribute(_ t: Target, _ attr: String, _ value: String?, file: StaticString = #filePath, line: UInt = #line) {
        let e = element(t)
        let on = value == "true"
        switch attr {
        case "disabled":
            XCTAssertTrue(e.waitForExistence(timeout: timeout), "\(t) is not in the accessibility tree", file: file, line: line)
            XCTAssertTrue(waitFor { e.isEnabled == !on }, "\(t): isEnabled \(e.isEnabled)", file: file, line: line)
        case "checked":
            let expected = ["true": "1", "false": "0", "mixed": "partially"][value ?? "false"] ?? "0"
            let current = { "\(e.value ?? "")" }
            XCTAssertTrue(e.waitForExistence(timeout: timeout), "\(t) is not in the accessibility tree", file: file, line: line)
            XCTAssertTrue(waitFor { current() == expected }, "\(t): value \(current()), expected \(expected)", file: file, line: line)
        case "valueNow":
            // Progress is an accessibility value in percent (determinate ProgressView "50 %"); indeterminate (null) has no percent
            // (UIActivityIndicatorView reports "1" = running).
            let current = { "\(e.value ?? "")" }
            let ok = { value == nil ? !current().contains("%") : current().contains("%") && current().filter(\.isNumber) == value!.filter(\.isNumber) }
            XCTAssertTrue(e.waitForExistence(timeout: timeout), "\(t) is not in the accessibility tree", file: file, line: line)
            XCTAssertTrue(waitFor(ok), "\(t): value \"\(current())\", expected \(value.map { "\($0) %" } ?? "no percent (indeterminate)")", file: file, line: line)
        case "selected":
            XCTAssertTrue(waitFor { e.isSelected == on }, "\(t): isSelected \(e.isSelected)", file: file, line: line)
        default:
            XCTFail("Attribute \(attr) has no translation.", file: file, line: line)
        }
    }

    func expectPresent(_ t: Target, _ present: Bool, file: StaticString = #filePath, line: UInt = #line) {
        switch t {
        case .fixture(let n):
            // A fixture with fixturePart reports the inspector attachment, the others are looked up in the accessibility tree.
            let mounted = { (self.parts()["fixture.\(n)"] as? [String: Any])?["present"] as? Bool ?? self.element(t).exists }
            XCTAssertTrue(waitFor { mounted() == present }, "\(t) \(present ? "missing" : "must not be present")", file: file, line: line)
        case .root, .part:
            XCTAssertTrue(waitFor { (self.part(self.key(t))?["present"] as? Bool ?? false) == present }, "\(t) \(present ? "missing" : "must not be present")", file: file, line: line)
        }
    }

    /// Visible = the element is in the accessibility tree, its frame intersected with the window is larger than 1 × 1 point (as in React)
    /// and something is rendered in the frame (the snapshot is not a single color). XCUITest reports the frame without ancestor clipping (a container has
    /// the union of its children's frames), so only the snapshot detects visually hidden content (VisuallyHidden: 1 × 1 with clipping).
    /// XCUITest does not have a transparent element in the tree, so existence covers opacity.
    func expectVisible(_ t: Target, _ visible: Bool, file: StaticString = #filePath, line: UInt = #line) {
        let e = element(t)
        var why = ""
        let shown = { () -> Bool in
            guard e.exists else { why = "not in the tree"; return false }
            let f = e.frame.intersection(self.app.windows.firstMatch.frame)
            guard f.width > 1, f.height > 1 else { why = "frame \(f)"; return false }
            guard self.inked(f) else { why = "frame \(f) without rendered content"; return false }
            why = "frame \(f) with content"
            return true
        }
        XCTAssertTrue(waitFor { shown() == visible }, "\(t): \(why), should be \(visible ? "visible" : "hidden")", file: file, line: line)
    }

    /// Is there more than one color in the screen area (points)? Compares snapshot pixels with the first one (tolerance for antialiasing).
    private func inked(_ rect: CGRect) -> Bool {
        let shot = XCUIScreen.main.screenshot().image
        guard let cg = shot.cgImage else { return true }
        let scale = CGFloat(cg.width) / shot.size.width
        let r = CGRect(x: rect.minX * scale, y: rect.minY * scale, width: rect.width * scale, height: rect.height * scale).integral
        guard let crop = cg.cropping(to: r) else { return false }
        let (w, h) = (crop.width, crop.height)
        var px = [UInt8](repeating: 0, count: w * h * 4)
        guard let ctx = CGContext(data: &px, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                                  space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return true }
        ctx.draw(crop, in: CGRect(x: 0, y: 0, width: w, height: h))
        for i in stride(from: 4, to: px.count, by: 4) where (0..<3).contains(where: { abs(Int(px[i + $0]) - Int(px[$0])) > 16 }) {
            return true
        }
        return false
    }

    func expectState(_ t: Target, _ state: String, _ active: Bool, file: StaticString = #filePath, line: UInt = #line) {
        let states = { self.part(self.key(t))?["states"] as? [String] ?? [] }
        XCTAssertTrue(waitFor { states().contains(state) == active }, "\(t): states \(states()), \(state) should be \(active)", file: file, line: line)
    }

    /// A property the visuals do not set is none (platform default, the color is inherited), as in CSS.
    func expectStyle(_ t: Target, _ property: String, _ token: String, file: StaticString = #filePath, line: UInt = #line) {
        let value = { (self.part(self.key(t))?["tokens"] as? [String: String])?[property] ?? "none" }
        XCTAssertTrue(waitFor { value() == token }, "\(t): \(property) = \(value()), expected \(token)", file: file, line: line)
    }

    // MARK: helpers

    private func key(_ t: Target) -> String {
        switch t {
        case .root: return "root"
        case .part(let p): return p
        case .fixture(let f): return "fixture.\(f)"
        }
    }

    func element(_ t: Target) -> XCUIElement {
        let id: String
        switch t {
        case .root: id = "mf.\(name)"
        case .part(let p): id = "mf.\(name).\(p)"
        case .fixture(let f): id = "fixture.\(f)"
        }
        return app.descendants(matching: .any).matching(identifier: id).firstMatch
    }

    private func parts() -> [String: Any] { state()["parts"] as? [String: Any] ?? [:] }

    private func part(_ p: String) -> [String: Any]? {
        parts()["\(name).\(p)"] as? [String: Any]
    }

    /// Host state for this scenario (the state of another run is empty).
    private func state() -> [String: Any] {
        guard let data = try? Data(contentsOf: dir.appendingPathComponent("state.json")),
              let obj = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              obj["run"] as? String == run else { return [:] }
        return obj
    }

    private func writeScenario() throws {
        let obj: [String: Any] = ["run": run, "rev": rev, "component": component, "props": props]
        let data = try JSONSerialization.data(withJSONObject: obj, options: [.sortedKeys])
        try data.write(to: dir.appendingPathComponent("scenario.json"), options: .atomic)
    }

    /// Repeats the condition until the timeout (transitions and asynchronous state).
    @discardableResult
    func waitFor(_ cond: @escaping () -> Bool, timeout: TimeInterval? = nil) -> Bool {
        let end = Date().addingTimeInterval(timeout ?? self.timeout)
        while Date() < end {
            if cond() { return true }
            RunLoop.current.run(until: Date().addingTimeInterval(0.02))
        }
        return cond()
    }
}
