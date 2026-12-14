// SwiftUI conformance test host (hand-written part of the generator, changed together with tools/generate/swiftui.mjs).
// It starts once for the whole test run. It reads the scenario from the file MF_IPC/scenario.json ({ run, component, props }):
// a new run = a new scenario (clean view and record), the same run with changed props = setProps.
// It writes events and inspector reports to MF_IPC/state.json (with run), where the XCUITest harness reads them.
import SwiftUI
import Morphical

@main
struct HostApp: App {
    var body: some Scene {
        WindowGroup { HostView() }
    }
}

struct Scenario: Equatable {
    let run: String
    let component: String
    let props: Data
}

struct HostView: View {
    @State private var scenario: Scenario?
    @State private var raw: Data?
    private let session = HostSession.shared

    var body: some View {
        Group {
            if let s = scenario {
                content(s)
                    // The inspector and the recorder belong to one run: reports from the old view (onDisappear) are discarded.
                    .environment(\.morphicalInspector, HostInspector(session: session, run: s.run))
                    .id(s.run)
            } else {
                Text("No scenario (MF_IPC/scenario.json).")
            }
        }
        .task { await watch() }
    }

    @ViewBuilder
    private func content(_ s: Scenario) -> some View {
        if let view = try? makeComponent(s.component, json: s.props, recorder: Recorder(session: session, run: s.run)) {
            view
        } else {
            Text("Cannot load props: \(String(data: s.props, encoding: .utf8) ?? "")").accessibilityIdentifier("mf.host.error")
        }
    }

    /// Watches scenario.json: a new run renders a new scenario, a props change is setProps.
    private func watch() async {
        guard let url = session.scenarioURL else { return }
        while !Task.isCancelled {
            if let data = try? Data(contentsOf: url), data != raw,
               let obj = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
               let run = obj["run"] as? String, let component = obj["component"] as? String,
               let props = try? JSONSerialization.data(withJSONObject: obj["props"] ?? [String: Any](), options: [.sortedKeys]) {
                raw = data
                if run != scenario?.run { session.reset(run) }
                scenario = Scenario(run: run, component: component, props: props)
                // Acknowledges the props revision only after rendering (the next frame).
                let rev = obj["rev"] as? Int ?? 0
                DispatchQueue.main.async { session.ack(run, rev) }
            }
            try? await Task.sleep(nanoseconds: 20_000_000)
        }
    }
}

/// State of one run: IPC path, event record and inspector reports.
final class HostSession: @unchecked Sendable {
    static let shared = HostSession()
    let dir = ProcessInfo.processInfo.environment["MF_IPC"].map { URL(fileURLWithPath: $0) }
    var scenarioURL: URL? { dir?.appendingPathComponent("scenario.json") }

    private let lock = NSLock()
    private var run = ""
    private var rev = 0
    private var events: [[String: Any]] = []
    private var parts: [String: [String: Any]] = [:]

    /// New scenario: empty event record and reports.
    func reset(_ run: String) {
        lock.lock(); self.run = run; rev = 0; events = []; parts = [:]; lock.unlock()
        flush()
    }

    func ack(_ run: String, _ rev: Int) {
        lock.lock(); defer { lock.unlock() }
        guard run == self.run else { return }
        self.rev = rev
        flushLocked()
    }

    func addEvent(_ run: String, _ e: [String: Any]) {
        lock.lock(); defer { lock.unlock() }
        guard run == self.run else { return }
        events.append(e)
        flushLocked()
    }

    func setPart(_ run: String, _ key: String, _ value: [String: Any]) {
        lock.lock(); defer { lock.unlock() }
        guard run == self.run else { return }
        parts[key] = value
        flushLocked()
    }

    private func flush() {
        lock.lock(); defer { lock.unlock() }
        flushLocked()
    }

    private func flushLocked() {
        guard let dir else { return }
        let obj: [String: Any] = ["run": run, "rev": rev, "events": events, "parts": parts]
        guard let data = try? JSONSerialization.data(withJSONObject: obj, options: [.sortedKeys]) else { return }
        try? data.write(to: dir.appendingPathComponent("state.json"), options: .atomic)
    }
}

/// Records component events (name and payload).
final class Recorder: @unchecked Sendable {
    let session: HostSession
    let run: String
    init(session: HostSession, run: String) { (self.session, self.run) = (session, run) }

    func record(_ name: String) {
        session.addEvent(run, ["name": name, "payload": [String: Any]()])
    }

    func record<P: Encodable>(_ name: String, _ payload: P) {
        let data = (try? JSONEncoder().encode(payload)) ?? Data("{}".utf8)
        let obj = (try? JSONSerialization.jsonObject(with: data)) ?? [String: Any]()
        session.addEvent(run, ["name": name, "payload": obj])
    }
}

/// Inspector: the last report of each part (component.part).
final class HostInspector: MorphicalInspector, @unchecked Sendable {
    let session: HostSession
    let run: String
    init(session: HostSession, run: String) { (self.session, self.run) = (session, run) }

    override func report(component: String, part: String, present: Bool, states: [String], tokens: [String: String]) {
        session.setPart(run, "\(component).\(part)", ["present": present, "states": states, "tokens": tokens])
    }
}

enum HostError: Error { case unknownComponent(String) }

extension View {
    /// Fixture part: identifier fixture.<name> and a report that the inspector is attached (present = in the view tree,
    /// even when it is currently transparent and XCUITest does not see it).
    func fixturePart(_ name: String) -> some View {
        modifier(MorphicalInspect(component: "fixture", part: name, states: [], tokens: [:], identify: false))
            .accessibilityIdentifier("fixture.\(name)")
    }
}

/// Component fixture (Fixtures/<Name>Fixture.swift, LLM): parts for given and the scene around the component.
/// A scene part carries the identifier fixture.<name>.
@MainActor protocol MorphicalFixture {
    static func part(_ name: String) -> AnyView?
    static func scene(_ content: AnyView) -> AnyView
}

extension MorphicalFixture {
    static func part(_ name: String) -> AnyView? { nil }
    static func scene(_ content: AnyView) -> AnyView { content }
}

enum NoFixture: MorphicalFixture {}

/// Slot value from given: fixture part name → its view, otherwise text.
@MainActor func slot<F: MorphicalFixture>(_ value: Any?, _ fixture: F.Type) -> AnyView? {
    guard let s = value as? String else { return nil }
    return fixture.part(s) ?? AnyView(Text(s))
}
