import AlarmKit
import AVFoundation
import Capacitor
import SwiftUI
import UIKit
import WebKit
import UserNotifications

// Dźwięk, głos, wibracje, budziki, wybór godziny oraz „Mój dzień” i „Posiłki” w SwiftUI. Ekran dostaje z aplikacji gotowy opis (JSON)
// i odsyła tylko numer akcji, więc zasady, dane i synchronizacja zostają w jednym miejscu.
@objc(VitaUpNative)
public final class VitaUpNative: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "VitaUpNative"
    public let jsName = "VitaUpNative"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "buzz", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "sound", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "speak", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "hush", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pickTime", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openDay", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "updateDay", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "closeDay", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "theme", returnType: CAPPluginReturnPromise)
    ]

    private var model: DayModel?
    private weak var host: UIViewController?
    private let banners = BannerHandler()

    override public func load() {
        // Bez tego iOS nie pokazuje przypomnień, gdy aplikacja jest otwarta.
        bridge?.notificationRouter.localNotificationHandler = banners
    }

    @objc public func sound(_ call: CAPPluginCall) {
        let kind = call.getString("kind") ?? "dzwonek"
        let strong = call.getBool("strong") ?? false
        let count = min(5, max(1, call.getInt("n") ?? 1))
        let loud = call.getBool("loud") ?? true
        DispatchQueue.main.async {
            Speaker.shared.play(kind: kind, count: count, strong: strong, loud: loud)
            call.resolve()
        }
    }

    @objc public func speak(_ call: CAPPluginCall) {
        let text = call.getString("text") ?? ""
        let en = call.getBool("en") ?? false
        DispatchQueue.main.async {
            Lang.en = en
            Speaker.shared.say(text)
            call.resolve()
        }
    }

    @objc public func hush(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            Speaker.shared.hush()
            call.resolve()
        }
    }

    /// Aplikacja ma własny motyw, więc zegar i bateria muszą pasować do niego, a nie do ustawień telefonu.
    @objc public func theme(_ call: CAPPluginCall) {
        let dark = call.getBool("dark") ?? false
        DispatchQueue.main.async { [weak self] in
            let root = self?.bridge?.viewController
            root?.view.window?.overrideUserInterfaceStyle = dark ? .dark : .light
            root?.view.backgroundColor = dark ? UIColor(red: 0.063, green: 0.09, blue: 0.11, alpha: 1) : UIColor(red: 0.92, green: 0.94, blue: 0.95, alpha: 1)
            call.resolve()
        }
    }

    @objc public func pickTime(_ call: CAPPluginCall) {
        let parts = (call.getString("time") ?? "").split(separator: ":").compactMap { Int($0) }
        let hour = parts.count == 2 ? min(23, max(0, parts[0])) : 6
        let minute = parts.count == 2 ? min(59, max(0, parts[1])) : 0
        let alarm = call.getBool("alarm") ?? false
        let dark = call.getBool("dark") ?? false
        let en = call.getBool("en") ?? false
        DispatchQueue.main.async { [weak self] in
            Lang.en = en
            guard let root = self?.bridge?.viewController, root.presentedViewController == nil else {
                call.reject("Clock unavailable")
                return
            }
            var answered = false
            let finish: (String?) -> Void = { [weak root] value in
                guard !answered else { return }
                answered = true
                call.resolve(value.map { ["time": $0] } ?? [:])
                root?.dismiss(animated: true)
            }
            let sheet = ClockController(rootView: ClockSheet(hour: hour, minute: minute, alarm: alarm, done: finish))
            sheet.closed = { finish(nil) }
            sheet.overrideUserInterfaceStyle = dark ? .dark : .light
            sheet.modalPresentationStyle = .overFullScreen
            root.present(sheet, animated: true)
        }
    }

    @objc public func buzz(_ call: CAPPluginCall) {
        let kind = call.getString("kind") ?? "tap"
        DispatchQueue.main.async {
            Buzz.play(kind)
            call.resolve()
        }
    }

    private func decode(_ call: CAPPluginCall) -> DayState? {
        guard let json = call.getString("json"), let data = json.data(using: .utf8) else { return nil }
        return try? JSONDecoder().decode(DayState.self, from: data)
    }

    @objc public func openDay(_ call: CAPPluginCall) {
        guard let state = decode(call) else {
            call.reject("Invalid day")
            return
        }
        DispatchQueue.main.async { [weak self] in
            Lang.en = state.en
            self?.present(state, call, tries: 4)
        }
    }

    private func present(_ state: DayState, _ call: CAPPluginCall, tries: Int) {
        guard let root = bridge?.viewController else {
            call.reject("Day screen unavailable")
            return
        }
        // Poprzedni ekran może się jeszcze zamykać.
        guard root.presentedViewController == nil else {
            guard tries > 0 else {
                call.reject("Day screen busy")
                return
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) { [weak self] in self?.present(state, call, tries: tries - 1) }
            return
        }
        let model = DayModel(state: state)
        model.send = { [weak self] id in self?.script("vuNatAct(\(id))") }
        let controller = UIHostingController(rootView: DayScreen(model: model))
        // Widok aplikacji zostaje pod spodem i dalej wykonuje swój kod.
        controller.modalPresentationStyle = .overFullScreen
        controller.modalTransitionStyle = .crossDissolve
        controller.overrideUserInterfaceStyle = state.dark ? .dark : .light
        self.model = model
        host = controller
        root.present(controller, animated: true) { call.resolve() }
    }

    @objc public func updateDay(_ call: CAPPluginCall) {
        guard let state = decode(call) else {
            call.reject("Invalid day")
            return
        }
        DispatchQueue.main.async { [weak self] in
            Lang.en = state.en
            self?.model?.apply(state)
            call.resolve()
        }
    }

    @objc public func closeDay(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            self?.dismiss()
            call.resolve()
        }
    }

    private func dismiss() {
        host?.dismiss(animated: true)
        host = nil
        model = nil
    }

    private func script(_ code: String) {
        DispatchQueue.main.async { [weak self] in
            self?.bridge?.webView?.evaluateJavaScript(code, completionHandler: nil)
        }
    }
}

enum Buzz {
    private static let light = UIImpactFeedbackGenerator(style: .light)
    private static let notice = UINotificationFeedbackGenerator()

    static func play(_ kind: String) {
        switch kind {
        case "ok": notice.notificationOccurred(.success)
        case "alert": notice.notificationOccurred(.warning)
        default: light.impactOccurred()
        }
        light.prepare()
    }
}

// MARK: - Dźwięk i głos

// Dźwięki budujemy sami i gramy przez AVAudioPlayer. Kategoria playback gra także przy włączonym
// trybie cichym; muzyka z innych aplikacji tylko na chwilę cichnie.
final class Speaker: NSObject, AVAudioPlayerDelegate, AVSpeechSynthesizerDelegate {
    static let shared = Speaker()
    private var player: AVAudioPlayer?
    private let voice = AVSpeechSynthesizer()

    override init() {
        super.init()
        voice.delegate = self
    }

    private func session(loud: Bool) {
        let session = AVAudioSession.sharedInstance()
        if loud {
            try? session.setCategory(.playback, mode: .default, options: [.mixWithOthers, .duckOthers])
        } else {
            try? session.setCategory(.ambient)
        }
        try? session.setActive(true)
    }

    private func release() {
        guard player?.isPlaying != true, !voice.isSpeaking else { return }
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    func play(kind: String, count: Int, strong: Bool, loud: Bool) {
        session(loud: loud)
        player = try? AVAudioPlayer(data: Tone.wav(kind: kind, count: strong ? max(3, count) : count, strong: strong))
        player?.delegate = self
        player?.volume = 1
        player?.play()
    }

    func say(_ text: String) {
        guard !text.isEmpty else { return }
        session(loud: true)
        voice.stopSpeaking(at: .immediate)
        let speech = AVSpeechUtterance(string: text)
        speech.voice = AVSpeechSynthesisVoice(language: Lang.en ? "en-GB" : "pl-PL")
        speech.rate = AVSpeechUtteranceDefaultSpeechRate * 0.98
        voice.speak(speech)
    }

    func hush() { voice.stopSpeaking(at: .immediate) }

    func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        DispatchQueue.main.async { self.release() }
    }

    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        DispatchQueue.main.async { self.release() }
    }
}

enum Tone {
    // [częstotliwość, czas, głośność] dla jednego uderzenia.
    private static func parts(_ kind: String, _ strong: Bool) -> [(Double, Double, Double)] {
        switch kind {
        case "gong": return [(196, strong ? 1.8 : 1.0, 0.6), (392, strong ? 1.2 : 0.6, 0.25)]
        case "pik": return [(1046, 0.14, 0.6), (3138, 0.12, 0.15)]
        default: return [(880, strong ? 0.95 : 0.5, 0.55), (1320, strong ? 0.7 : 0.35, 0.25)]
        }
    }

    static func wav(kind: String, count: Int, strong: Bool) -> Data {
        let rate = 44100.0
        let gap = strong ? 0.55 : 0.3
        let parts = parts(kind, strong)
        let length = Double(count - 1) * gap + (parts.map { $0.1 }.max() ?? 1) + 0.05
        var wave = [Double](repeating: 0, count: Int(length * rate))
        for hit in 0..<count {
            let start = Int(Double(hit) * gap * rate)
            for (frequency, time, gain) in parts {
                for i in 0..<Int(time * rate) where start + i < wave.count {
                    let t = Double(i) / rate
                    let envelope = min(1, t / 0.008) * exp(-5 * t / time)
                    wave[start + i] += sin(2 * .pi * frequency * t) * gain * envelope
                }
            }
        }
        var data = Data()
        func add<T: FixedWidthInteger>(_ value: T) { withUnsafeBytes(of: value.littleEndian) { data.append(contentsOf: $0) } }
        let bytes = UInt32(wave.count * 2)
        data.append(contentsOf: Array("RIFF".utf8)); add(36 + bytes)
        data.append(contentsOf: Array("WAVEfmt ".utf8)); add(UInt32(16)); add(UInt16(1)); add(UInt16(1))
        add(UInt32(44100)); add(UInt32(88200)); add(UInt16(2)); add(UInt16(16))
        data.append(contentsOf: Array("data".utf8)); add(bytes)
        for sample in wave { add(Int16(max(-1, min(1, sample)) * 32000)) }
        return data
    }
}

final class BannerHandler: NSObject, NotificationHandlerProtocol {
    func willPresent(notification: UNNotification) -> UNNotificationPresentationOptions {
        // Porę posiłku przy otwartej aplikacji ogłasza już sama aplikacja.
        notification.request.identifier.hasPrefix("vitaup.meal.") ? [] : [.banner, .list, .sound]
    }

    func didReceive(response: UNNotificationResponse) {}
}

// MARK: - Budziki

// Od iOS 26 to prawdziwe alarmy: dzwonią także w trybie cichym i przy skupieniu.
// Na starszym systemie albo bez zgody zostaje zwykłe powiadomienie z dźwiękiem.
enum WakeUp {
    struct Item {
        let title: String
        let date: Date
    }

    private static let morning = UUID(uuidString: "7E0C2F1A-6B1D-4C5E-9A51-56495441A001") ?? UUID()

    static func allowed(ask: Bool, _ done: @escaping (Bool) -> Void) {
        guard #available(iOS 26.0, *) else { return done(false) }
        Task { @MainActor in
            var state = AlarmManager.shared.authorizationState
            if state == .notDetermined && ask {
                state = (try? await AlarmManager.shared.requestAuthorization()) ?? .denied
            }
            done(state == .authorized)
        }
    }

    /// Zastępuje budziki treningów; dzwoniącego teraz i porannego nie rusza.
    static func replace(_ items: [Item], _ done: @escaping () -> Void) {
        guard #available(iOS 26.0, *) else { return done() }
        Task { @MainActor in
            for alarm in (try? AlarmManager.shared.alarms) ?? [] where alarm.id != morning && alarm.state != .alerting {
                try? AlarmManager.shared.cancel(id: alarm.id)
            }
            for item in items {
                _ = try? await AlarmManager.shared.schedule(id: UUID(), configuration: configuration(item.title, .fixed(item.date)))
            }
            done()
        }
    }

    static func setMorning(hour: Int, minute: Int, title: String, _ done: @escaping (Bool) -> Void) {
        guard #available(iOS 26.0, *) else { return done(false) }
        Task { @MainActor in
            try? AlarmManager.shared.cancel(id: morning)
            let days: [Locale.Weekday] = [.monday, .tuesday, .wednesday, .thursday, .friday, .saturday, .sunday]
            let schedule = Alarm.Schedule.relative(.init(time: .init(hour: hour, minute: minute), repeats: .weekly(days)))
            let alarm = try? await AlarmManager.shared.schedule(id: morning, configuration: configuration(title, schedule))
            done(alarm != nil)
        }
    }

    static func cancelMorning() {
        guard #available(iOS 26.0, *) else { return }
        try? AlarmManager.shared.cancel(id: morning)
    }

    static func hasMorning() -> Bool {
        guard #available(iOS 26.0, *) else { return false }
        return ((try? AlarmManager.shared.alarms) ?? []).contains { $0.id == morning }
    }

    @available(iOS 26.0, *)
    private static func configuration(_ title: String, _ schedule: Alarm.Schedule) -> AlarmManager.AlarmConfiguration<WakeMeta> {
        let stop = AlarmButton(text: Lang.en ? "Turn off" : "Wyłącz", textColor: .white, systemImageName: "checkmark")
        let alert = AlarmPresentation.Alert(title: LocalizedStringResource(stringLiteral: title), stopButton: stop)
        let attributes = AlarmAttributes<WakeMeta>(presentation: AlarmPresentation(alert: alert), tintColor: Color(css: "", 0xFF9A5A))
        return .alarm(schedule: schedule, attributes: attributes)
    }
}

@available(iOS 26.0, *)
struct WakeMeta: AlarmMetadata {}

// MARK: - Wybór godziny

final class ClockController: UIHostingController<ClockSheet> {
    var closed: () -> Void = {}

    override func viewDidDisappear(_ animated: Bool) {
        super.viewDidDisappear(animated)
        closed()
    }
}

struct ClockSheet: View {
    @State private var hour: Int
    @State private var minute: Int
    let alarm: Bool
    let done: (String?) -> Void
    @Environment(\.colorScheme) private var scheme
    @State private var held: Hand?

    private enum Hand { case hour, minute }

    // Palec chwyta bliższą wskazówkę. Minuty przeskakują co 5, a przejście przez 12 zmienia godzinę.
    private func turn(_ value: DragGesture.Value, center: CGPoint) {
        func angle(_ point: CGPoint) -> Double {
            let a = atan2(Double(point.x - center.x), Double(center.y - point.y)) * 180 / .pi
            return a < 0 ? a + 360 : a
        }
        func gap(_ a: Double, _ b: Double) -> Double { let d = abs(a - b).truncatingRemainder(dividingBy: 360); return min(d, 360 - d) }
        if held == nil {
            let start = angle(value.startLocation)
            let toHour = gap(start, Double(hour % 12) * 30 + Double(minute) / 2)
            let toMinute = gap(start, Double(minute) * 6)
            held = toHour + 4 < toMinute ? .hour : .minute
        }
        let now = angle(value.location)
        if held == .minute {
            let next = Int((now / 30).rounded()) * 5 % 60
            guard next != minute else { return }
            if minute >= 45 && next <= 15 { hour = (hour + 1) % 24 }
            if minute <= 15 && next >= 45 { hour = (hour + 23) % 24 }
            minute = next
        } else {
            let slot = Int((now - Double(minute) / 2 + 360).truncatingRemainder(dividingBy: 360) / 30 + 0.5) % 12
            let old = hour % 12
            guard slot != old else { return }
            var half = hour / 12
            if old >= 9 && slot <= 2 || old <= 2 && slot >= 9 { half = 1 - half }
            hour = half * 12 + slot
        }
        Buzz.play("tap")
    }

    init(hour: Int, minute: Int, alarm: Bool, done: @escaping (String?) -> Void) {
        _hour = State(initialValue: hour)
        _minute = State(initialValue: minute)
        self.alarm = alarm
        self.done = done
    }

    private func text(_ total: Int) -> String {
        let t = (total + 1440) % 1440
        return "\(t / 60):" + String(format: "%02d", t % 60)
    }

    var body: some View {
        let dark = scheme == .dark
        let ink = dark ? Color(css: "", 0xEEF3F5) : .night
        let accent = Color(css: "", 0xFF9A5A)
        VStack(spacing: 18) {
            HStack {
                Button { done(nil) } label: { Text(L("Anuluj")).font(.system(size: 17, weight: .bold)).frame(minHeight: 44) }
                    .buttonStyle(Press())
                Spacer()
            }
            Text(L("O której trening?")).font(.system(size: 24, weight: .heavy))
            face(ink, accent, dark)
                .frame(maxWidth: 270, maxHeight: 270)
            Text(text(hour * 60 + minute)).font(.system(size: 58, weight: .heavy, design: .rounded)).monospacedDigit()
            HStack(spacing: 0) {
                Picker("Godzina", selection: $hour) {
                    ForEach(0..<24, id: \.self) { Text("\($0)").font(.system(size: 24, weight: .bold)).tag($0) }
                }
                Text(":").font(.system(size: 26, weight: .heavy))
                Picker("Minuty", selection: $minute) {
                    ForEach(0..<60, id: \.self) { Text(String(format: "%02d", $0)).font(.system(size: 24, weight: .bold)).tag($0) }
                }
            }
            .pickerStyle(.wheel)
            .frame(maxHeight: 150)
            if alarm {
                Label("\(L("Budzik zadzwoni o")) \(text(hour * 60 + minute - 15))", systemImage: "alarm.fill")
                    .font(.system(size: 16, weight: .bold))
                    .foregroundColor(dark ? accent : Color(css: "", 0x16697A))
            }
            Spacer(minLength: 0)
            Button {
                Buzz.play("ok")
                done(String(format: "%02d:%02d", hour, minute))
            } label: {
                Text(L("Ustaw godzinę"))
                    .font(.system(size: 18, weight: .heavy))
                    .foregroundColor(.night)
                    .frame(maxWidth: .infinity, minHeight: 56)
                    .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(accent))
            }
            .buttonStyle(Press())
            .padding(.bottom, 12)
        }
        .foregroundColor(ink)
        .padding(.horizontal, 22)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background((dark ? Color(css: "", 0x10171C) : Color(css: "", 0xEBF0F2)).ignoresSafeArea())
    }

    private func face(_ ink: Color, _ accent: Color, _ dark: Bool) -> some View {
        GeometryReader { geo in
            let size = min(geo.size.width, geo.size.height)
            let c = CGPoint(x: geo.size.width / 2, y: geo.size.height / 2)
            ZStack {
                Circle().fill(dark ? Color(css: "", 0x1C262C) : .white).frame(width: size, height: size).position(c)
                ForEach(0..<60, id: \.self) { i in
                    Capsule()
                        .fill(ink.opacity(i % 5 == 0 ? 0.9 : 0.22))
                        .frame(width: i % 5 == 0 ? 4 : 2, height: i % 5 == 0 ? 14 : 7)
                        .offset(y: -size / 2 + 16)
                        .rotationEffect(.degrees(Double(i) * 6))
                        .position(c)
                }
                hand(ink, width: 9, length: size * 0.25, turn: Double(hour) * 30 + Double(minute) / 2).position(c)
                hand(accent, width: 6, length: size * 0.36, turn: Double(hour) * 360 + Double(minute) * 6).position(c)
                Circle().fill(accent).frame(width: 18, height: 18).position(c)
            }
            .animation(.spring(response: 0.3, dampingFraction: 0.8), value: hour * 60 + minute)
            .contentShape(Circle())
            .gesture(DragGesture(minimumDistance: 0).onChanged { turn($0, center: c) }.onEnded { _ in held = nil })
        }
        .accessibilityHidden(true)
    }

    private func hand(_ color: Color, width: CGFloat, length: CGFloat, turn: Double) -> some View {
        Capsule().fill(color).frame(width: width, height: length).offset(y: -length / 2).rotationEffect(.degrees(turn))
    }
}

// MARK: - Dane ekranu

// Napisy samej części natywnej. Reszta tekstów przychodzi już przetłumaczona z aplikacji.
enum Lang {
    static var en = false
    static let words: [String: String] = [
        "Wyłącz": "Turn off",
        "Anuluj": "Cancel",
        "O której trening?": "What time is your workout?",
        "Ustaw godzinę": "Set the time",
        "Zamknij": "Close",
        "Dodaj": "Add",
        "teraz": "now",
        "Edytuj": "Edit",
        "Dodaj danie": "Add a dish",
        "Zjedzone, cofnij": "Eaten, undo",
        "Potwierdź zjedzenie": "Mark as eaten",
        "Więcej czynności": "More actions",
        "Zapisz posiłek": "Log a meal",
        "Dania dla mnie": "Dishes for me",
        "Poziom": "Level",
        "Ustawienia": "Settings",
        "Posiłki": "Meals",
        "Hej": "Hi",
        "Poprzedni tydzień": "Previous week",
        "Następny tydzień": "Next week",
        "Otwórz": "Open",
        "Twój dzień": "Your day",
        "Nie chce mi się": "I don’t feel like it",
        "Woda": "Water",
        "z": "of",
        "Dodaj szklankę wody": "Add a glass of water",
        "Budzik zadzwoni o": "The alarm will ring at"
    ]
}

func L(_ text: String) -> String { Lang.en ? Lang.words[text] ?? text : text }

struct DayState: Decodable, Equatable {
    let en: Bool
    struct Colors: Decodable, Equatable {
        let bg, card, ink, mu, line, accent, deep, head, head2, grow: String
    }
    struct WeekDay: Decodable, Equatable {
        let wd, num: String
        let on, off, ok: Bool
        /// Dzień do zaplanowania i czy ma już coś w planie.
        let next, plan: Bool?
        let act: Int
    }
    struct Ring: Decodable, Equatable {
        let key, label, value, more: String
        let f: Double
        let color: String
        let act: Int
    }
    struct Plus: Decodable, Equatable {
        let label, key: String
        let act: Int
    }
    struct Link: Decodable, Equatable {
        let label: String
        let act: Int
    }
    struct Card: Decodable, Equatable {
        let key, small, title, text: String
        let buttons, links: [Link]
    }
    struct Meal: Decodable, Equatable {
        let key, name, time, text, photo: String
        let done, now: Bool
        let has: Bool
        let toggle: Int
        let buttons: [Link]
    }
    struct NextMeal: Decodable, Equatable {
        let title, time, state: String
        let f: Double
    }
    struct Tab: Decodable, Equatable {
        let key, label: String
        let act: Int
    }

    let page, name, date, notice: String
    let kid, gear: Link?
    let add, dishes: Int
    let meals: [Meal]
    let dark: Bool
    let score, level, levelAct, lazyAct, water, goal, waterAct: Int
    let colors: Colors
    let prev, next: Int
    let week: [WeekDay]
    /// Podpowiedź pod paskiem dni: plan posiłków na jutro.
    let hint: Link?
    let rings: [Ring]
    let plus: [Plus]
    let meal: NextMeal?
    let cards: [Card]
    let tabs: [Tab]
}

final class DayModel: ObservableObject {
    @Published private(set) var state: DayState
    @Published var plusOpen = false
    /// Tor wybrany w ślimaku, pokazany nad nim z przyciskiem „Otwórz”.
    @Published var ring: String?
    var send: (Int) -> Void = { _ in }

    init(state: DayState) { self.state = state }

    func apply(_ next: DayState) {
        withAnimation(.spring(response: 0.5, dampingFraction: 0.82)) { state = next }
    }

    func act(_ id: Int, _ kind: String = "tap") {
        Buzz.play(kind)
        ring = nil
        send(id)
    }
}

extension Color {
    init(css: String, _ fallback: UInt32) {
        let raw = css.hasPrefix("#") ? String(css.dropFirst()) : css
        let value = raw.count == 6 ? (UInt32(raw, radix: 16) ?? fallback) : fallback
        self.init(
            .sRGB,
            red: Double((value >> 16) & 255) / 255,
            green: Double((value >> 8) & 255) / 255,
            blue: Double(value & 255) / 255,
            opacity: 1
        )
    }
    static let night = Color(css: "", 0x0F1D24)

    /// Ciemny napis na jasnym kolorze, biały na ciemnym.
    static func ink(on css: String) -> Color {
        guard css.hasPrefix("#"), css.count == 7, let value = UInt32(css.dropFirst(), radix: 16) else { return .night }
        func part(_ shift: UInt32) -> Double {
            let c = Double((value >> shift) & 255) / 255
            return c <= 0.03928 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4)
        }
        return 0.2126 * part(16) + 0.7152 * part(8) + 0.0722 * part(0) > 0.2 ? .night : .white
    }
}

struct Palette {
    let bg, card, ink, mu, line, accent, deep, head, grow: Color
    init(_ s: DayState) {
        let c = s.colors
        bg = Color(css: c.bg, s.dark ? 0x10171C : 0xEBF0F2)
        card = Color(css: c.card, s.dark ? 0x1C262C : 0xFFFFFF)
        ink = Color(css: c.ink, s.dark ? 0xEEF3F5 : 0x0F1D24)
        mu = Color(css: c.mu, s.dark ? 0xB4C0C6 : 0x4C5E67)
        line = Color(css: c.line, s.dark ? 0x2F3B42 : 0xDDE5E9)
        accent = Color(css: c.accent, 0xFF9A5A)
        deep = Color(css: c.deep, 0x16697A)
        head = Color(css: s.dark ? c.head2 : c.head, s.dark ? 0x2C3F4A : 0x0F1D24)
        grow = Color(css: c.grow, 0xF2A0BF)
    }
}

// MARK: - Kręgi

private struct RingLayout {
    let radii: [CGFloat]
    let width: CGFloat
    init(_ count: Int) {
        radii = count > 4 ? [162, 135, 108, 81, 54] : [160, 126, 92, 58]
        width = count > 4 ? 23 : 28
    }

    /// Jak w Docku: tor pod palcem rośnie, sąsiednie trochę, a dalsze się zwężają. Razem zajmują tyle samo miejsca.
    func magnified(_ focus: Double?) -> [(radius: CGFloat, width: CGFloat)] {
        guard let focus = focus else { return radii.map { ($0, width) } }
        let step = radii[0] - radii[1]
        let raw = radii.indices.map { CGFloat(0.78 + 0.82 * exp(-pow(Double($0) - focus, 2) / 0.9)) }
        let unit = step * CGFloat(radii.count) / raw.reduce(0, +)
        var edge = radii[0] + step / 2
        return raw.map { part in
            let slot = part * unit
            edge -= slot
            return (edge + slot / 2, slot * width / step)
        }
    }

    /// Czy punkt leży na torze o podanym promieniu i szerokości.
    func hit(_ point: CGPoint, _ ring: (radius: CGFloat, width: CGFloat)) -> Bool {
        let distance = point.x < 214 && point.y < 186 ? 186 - point.y : hypot(point.x - 214, point.y - 186)
        return abs(distance - ring.radius) <= ring.width / 2 + 2
    }

    /// Numer toru pod palcem; współrzędne w układzie 390 × 372.
    func index(at point: CGPoint) -> Double? {
        let distance = point.x < 214 && point.y < 186 ? 186 - point.y : hypot(point.x - 214, point.y - 186)
        let step = radii[0] - radii[1]
        let value = Double((radii[0] - distance) / step)
        guard value > -0.8, value < Double(radii.count) - 0.4 else { return nil }
        return min(Double(radii.count - 1), max(0, value))
    }
}

// Tor jak w aplikacji: prosty odcinek od lewej, potem trzy czwarte koła zgodnie z ruchem wskazówek.
private struct RingPath: Shape {
    var radius: CGFloat
    var animatableData: CGFloat {
        get { radius }
        set { radius = newValue }
    }

    func path(in rect: CGRect) -> Path {
        let k = rect.width / 390
        let center = CGPoint(x: 214 * k, y: 186 * k)
        var path = Path()
        path.move(to: CGPoint(x: 22 * k, y: center.y - radius * k))
        path.addLine(to: CGPoint(x: center.x, y: center.y - radius * k))
        path.addArc(center: center, radius: radius * k, startAngle: .degrees(-90), endAngle: .degrees(180), clockwise: false)
        return path
    }
}

private struct RingsView: View {
    @ObservedObject var model: DayModel
    let p: Palette
    @State private var shown = false
    @State private var focus: Double?
    @State private var last = -1

    var body: some View {
        let rings = model.state.rings
        let layout = RingLayout(rings.count)
        let picked = rings.firstIndex { $0.key == model.ring }
        let sizes = layout.magnified(focus ?? picked.map(Double.init))
        GeometryReader { geo in
            let k = geo.size.width / 390
            ZStack {
                ForEach(Array(rings.enumerated()), id: \.element.key) { i, ring in
                    let size = sizes[min(i, sizes.count - 1)]
                    ringView(ring, radius: size.radius, width: size.width, grow: size.width / layout.width, k: k, index: i)
                }
                // Dotknięcie wybiera tor, przytrzymanie powiększa kolejne. Zwykłe przesunięcie palca przewija ekran.
                RingTouch(
                    tap: { tap(at: $0, k: k, layout: layout) },
                    hold: { slide(to: $0, k: k, layout: layout) },
                    end: { finish(open: $0) }
                )
                .accessibilityHidden(true)
                PlusWheel(model: model, p: p, k: k)
            }
        }
        .aspectRatio(390.0 / 372.0, contentMode: .fit)
        .onAppear { shown = true }
    }

    private static let bounce = Animation.spring(response: 0.3, dampingFraction: 0.68)

    // Pierwsze dotknięcie powiększa tor, dotknięcie powiększonego otwiera jego dział.
    private func tap(at point: CGPoint, k: CGFloat, layout: RingLayout) {
        let place = CGPoint(x: point.x / k, y: point.y / k)
        let picked = model.state.rings.firstIndex { $0.key == model.ring }
        if let picked = picked, layout.hit(place, layout.magnified(Double(picked))[min(picked, layout.radii.count - 1)]) {
            model.act(model.state.rings[picked].act)
            return
        }
        let index = layout.index(at: place).map { Int($0.rounded()) } ?? -1
        Buzz.play("tap")
        pick(model.state.rings.indices.contains(index) ? model.state.rings[index].key : nil)
    }

    private func slide(to point: CGPoint, k: CGFloat, layout: RingLayout) {
        let value = layout.index(at: CGPoint(x: point.x / k, y: point.y / k))
        let index = value.map { Int($0.rounded()) } ?? -1
        if index != last {
            last = index
            if index >= 0 { Buzz.play("tap") }
        }
        withAnimation(.interactiveSpring(response: 0.22, dampingFraction: 0.78)) { focus = value }
    }

    private func finish(open: Bool) {
        let index = open ? last : -1
        last = -1
        pick(model.state.rings.indices.contains(index) ? model.state.rings[index].key : nil)
    }

    private func pick(_ key: String?) {
        withAnimation(Self.bounce) {
            focus = nil
            model.ring = key
        }
    }

    private func ringView(_ ring: DayState.Ring, radius: CGFloat, width: CGFloat, grow: CGFloat, k: CGFloat, index: Int) -> some View {
        let line = StrokeStyle(lineWidth: width * k, lineCap: .round)
        let part = shown ? ring.f : 0
        // Napis na wypełnionym torze ma kolor czytelny na tle toru, na pustym w kolorze tekstu.
        let length = ring.f * (192 + 1.5 * Double.pi * Double(radius))
        let ink = Color.ink(on: ring.color)
        return ZStack {
            RingPath(radius: radius).stroke(p.line, style: line)
            RingPath(radius: radius)
                .trim(from: 0, to: part)
                .stroke(Color(css: ring.color, 0x45B39D), style: line)
                .opacity(ring.f > 0 ? 1 : 0)
                .animation(.spring(response: 0.8, dampingFraction: 0.85).delay(Double(index) * 0.05), value: part)
            HStack(spacing: 0) {
                Text(ring.label.uppercased()).font(.system(size: 13 * k, weight: .heavy)).foregroundColor(length >= 100 ? ink : p.ink)
                Spacer(minLength: 0)
                Text(ring.value).font(.system(size: 14 * k, weight: .heavy)).monospacedDigit().foregroundColor(length >= 186 ? ink : p.ink)
            }
            .lineLimit(1)
            .minimumScaleFactor(0.6)
            .frame(width: 168 * k)
            .scaleEffect(min(1.25, max(0.82, grow)), anchor: .center)
            .position(x: 120 * k, y: (186 - radius) * k)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(ring.label), \(ring.more)")
        .accessibilityAddTraits(.isButton)
        .accessibilityAction { model.act(ring.act) }
    }
}

// Gesty z UIKit: przytrzymanie przegrywa z przewijaniem, gdy palec rusza się od razu.
// Gest SwiftUI (przytrzymanie z przeciąganiem) zatrzymywał tu przewijanie ekranu.
private struct RingTouch: UIViewRepresentable {
    let tap: (CGPoint) -> Void
    let hold: (CGPoint) -> Void
    let end: (Bool) -> Void

    final class Coordinator: NSObject {
        var parent: RingTouch
        init(_ parent: RingTouch) { self.parent = parent }

        @objc func tapped(_ g: UITapGestureRecognizer) { parent.tap(g.location(in: g.view)) }

        @objc func held(_ g: UILongPressGestureRecognizer) {
            switch g.state {
            case .began, .changed: parent.hold(g.location(in: g.view))
            case .ended: parent.end(true)
            case .cancelled, .failed: parent.end(false)
            default: break
            }
        }
    }

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> UIView {
        let view = UIView()
        view.backgroundColor = .clear
        view.addGestureRecognizer(UITapGestureRecognizer(target: context.coordinator, action: #selector(Coordinator.tapped(_:))))
        let press = UILongPressGestureRecognizer(target: context.coordinator, action: #selector(Coordinator.held(_:)))
        press.minimumPressDuration = 0.35
        press.allowableMovement = 8
        view.addGestureRecognizer(press)
        return view
    }

    func updateUIView(_ view: UIView, context: Context) { context.coordinator.parent = self }
}

// Przesunięcie w bok po pasku dni. Nasłuch wisi na przewijanym ekranie, więc nie blokuje ani dni, ani przewijania.
private struct SideSwipe: UIViewRepresentable {
    let left: () -> Void
    let right: () -> Void

    final class Pad: UIView, UIGestureRecognizerDelegate {
        var left: () -> Void = {}
        var right: () -> Void = {}
        private var added: [UISwipeGestureRecognizer] = []

        override func didMoveToWindow() {
            super.didMoveToWindow()
            added.forEach { $0.view?.removeGestureRecognizer($0) }
            added = []
            guard window != nil else { return }
            var host = superview
            while let view = host, !(view is UIScrollView) { host = view.superview }
            for direction in [UISwipeGestureRecognizer.Direction.left, .right] {
                let swipe = UISwipeGestureRecognizer(target: self, action: #selector(swiped(_:)))
                swipe.direction = direction
                swipe.delegate = self
                host?.addGestureRecognizer(swipe)
                added.append(swipe)
            }
        }

        @objc private func swiped(_ g: UISwipeGestureRecognizer) { g.direction == .left ? left() : right() }

        func gestureRecognizer(_ g: UIGestureRecognizer, shouldReceive touch: UITouch) -> Bool { bounds.contains(touch.location(in: self)) }
        func gestureRecognizer(_ g: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool { true }
    }

    func makeUIView(context: Context) -> Pad { Pad() }

    func updateUIView(_ view: Pad, context: Context) {
        view.left = left
        view.right = right
    }
}

private struct PlusWheel: View {
    @ObservedObject var model: DayModel
    let p: Palette
    let k: CGFloat

    private func icon(_ key: String) -> String {
        switch key {
        case "food": return "fork.knife"
        case "move": return "figure.walk"
        case "water": return "drop.fill"
        case "calm": return "wind"
        case "sleep": return "moon.fill"
        case "train": return "dumbbell.fill"
        default: return "plus"
        }
    }

    private func tone(_ key: String) -> (Color, Color) {
        // Ten sam kolor co tor w ślimaku, także wybrany przez użytkownika.
        if let ring = model.state.rings.first(where: { $0.key == key }) { return (Color(css: ring.color, 0x45B39D), Color.ink(on: ring.color)) }
        switch key {
        case "food": return (Color(css: "", 0x45B39D), .night)
        case "move": return (Color(css: "", 0xFF9A5A), .night)
        case "water": return (Color(css: "", 0x7CC4EC), .night)
        case "calm": return (Color(css: "", 0xBFE3EA), .night)
        case "sleep": return (Color(css: "", 0x5B52C4), .white)
        default: return model.state.dark ? (Color(css: "", 0xEEF3F5), .night) : (.night, .white)
        }
    }

    var body: some View {
        let open = model.plusOpen
        let items = model.state.plus
        ZStack {
            RoundedRectangle(cornerRadius: 22, style: .continuous)
                .fill(p.card)
                .opacity(open ? 1 : 0)
                .allowsHitTesting(open)
            ForEach(Array(items.enumerated()), id: \.offset) { i, item in
                let angle = (Double(i) / Double(max(1, items.count)) * 360 - 90) * .pi / 180
                let tones = tone(item.key)
                Button {
                    withAnimation(.spring(response: 0.35, dampingFraction: 0.8)) { model.plusOpen = false }
                    model.act(item.act, item.key == "water" ? "ok" : "tap")
                } label: {
                    VStack(spacing: 4) {
                        Image(systemName: icon(item.key))
                            .font(.system(size: 24 * k, weight: .bold))
                            .foregroundColor(tones.1)
                            .frame(width: 66 * k, height: 66 * k)
                            .background(Circle().fill(tones.0))
                        Text(item.label).font(.system(size: 13, weight: .bold)).foregroundColor(p.ink)
                    }
                }
                .buttonStyle(Press(grow: 1.14))
                .offset(x: open ? CGFloat(cos(angle)) * 124 * k : 0, y: open ? CGFloat(sin(angle)) * 124 * k + 8 * k : 0)
                .scaleEffect(open ? 1 : 0.3)
                .opacity(open ? 1 : 0)
                .allowsHitTesting(open)
                .accessibilityHidden(!open)
                .animation(.spring(response: 0.42, dampingFraction: 0.72).delay(open ? Double(i) * 0.025 : 0), value: open)
            }
            Button {
                Buzz.play("tap")
                withAnimation(.spring(response: 0.35, dampingFraction: 0.75)) { model.plusOpen.toggle() }
            } label: {
                Image(systemName: "plus")
                    .font(.system(size: 24 * k, weight: .heavy))
                    .foregroundColor(.night)
                    .rotationEffect(.degrees(open ? 45 : 0))
                    .frame(width: 58 * k, height: 58 * k)
                    .background(Circle().fill(p.accent))
            }
            .buttonStyle(Press(grow: 1.14))
            .accessibilityLabel(open ? L("Zamknij") : L("Dodaj"))
            .position(x: open ? 195 * k : 214 * k, y: 186 * k)
        }
    }
}

// Dotknięty element delikatnie rośnie, jak w Docku.
struct Press: ButtonStyle {
    var grow: CGFloat = 1.025

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? grow : 1)
            .animation(.spring(response: 0.28, dampingFraction: 0.6), value: configuration.isPressed)
            .contentShape(Rectangle())
            .zIndex(configuration.isPressed ? 1 : 0)
    }
}

// MARK: - Posiłek

private struct MealRow: View {
    let meal: DayState.Meal
    let p: Palette
    @ObservedObject var model: DayModel
    private static let photos = NSCache<NSString, UIImage>()

    private var photo: UIImage? {
        guard let comma = meal.photo.firstIndex(of: ",") else { return nil }
        let id = "\(meal.photo.count)-\(meal.photo.suffix(48))" as NSString
        if let ready = Self.photos.object(forKey: id) { return ready }
        guard let data = Data(base64Encoded: String(meal.photo[meal.photo.index(after: comma)...]), options: .ignoreUnknownCharacters),
              let image = UIImage(data: data) else { return nil }
        Self.photos.setObject(image, forKey: id)
        return image
    }

    private var tone: String { model.state.rings.first { $0.key == "food" }?.color ?? "" }

    private func edit() { if let first = meal.buttons.first { model.act(first.act) } }

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 14) {
                // Cały wiersz otwiera wpis: plus dodaje danie, widelec i nóż edytują.
                Button { edit() } label: {
                    HStack(spacing: 14) {
                        Group {
                            if let photo = photo {
                                Image(uiImage: photo).resizable().scaledToFill()
                            } else {
                                Image(systemName: meal.has ? "fork.knife" : "plus")
                                    .font(.system(size: 24, weight: .bold))
                                    .foregroundColor(meal.has ? p.ink : Color.ink(on: tone))
                            }
                        }
                        .frame(width: 60, height: 60)
                        .background(Color(css: tone, 0x45B39D).opacity(meal.has ? 0.24 : 1))
                        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                        VStack(alignment: .leading, spacing: 3) {
                            Text(meal.name).font(.system(size: 18, weight: .heavy)).foregroundColor(p.ink)
                            Text(meal.text).font(.system(size: 15)).foregroundColor(p.mu).lineLimit(2).multilineTextAlignment(.leading)
                            Text(meal.now ? "\(meal.time), \(L("teraz"))" : meal.time)
                                .font(.system(size: 13, weight: .bold)).monospacedDigit().foregroundColor(meal.now ? p.deep : p.mu)
                        }
                        Spacer(minLength: 0)
                    }
                }
                .buttonStyle(Press())
                .accessibilityHint(L(meal.has ? "Edytuj" : "Dodaj danie"))
                Button { model.act(meal.toggle, "ok") } label: {
                    Image(systemName: "checkmark")
                        .font(.system(size: 20, weight: .heavy))
                        .foregroundColor(meal.done ? .night : p.line)
                        .frame(width: 50, height: 50)
                        .background(Circle().fill(meal.done ? Color(css: tone, 0x45B39D) : .clear))
                        .overlay(Circle().stroke(meal.done ? Color.clear : p.line, lineWidth: 2.5))
                }
                .buttonStyle(Press())
                .accessibilityLabel(L(meal.done ? "Zjedzone, cofnij" : "Potwierdź zjedzenie"))
            }
            .padding(.horizontal, 14)
            .padding(.top, 14)
            .padding(.bottom, 8)
            Divider().overlay(p.line).padding(.horizontal, 14)
            HStack(spacing: 18) {
                ForEach(Array(meal.buttons.prefix(2).enumerated()), id: \.offset) { _, b in
                    Button { model.act(b.act) } label: {
                        Text(b.label).font(.system(size: 14, weight: .bold)).foregroundColor(p.ink).lineLimit(1).frame(minHeight: 44)
                    }
                    .buttonStyle(Press())
                }
                Spacer(minLength: 0)
                if meal.buttons.count > 2 {
                    Menu {
                        ForEach(Array(meal.buttons.dropFirst(2).enumerated()), id: \.offset) { _, b in
                            Button(b.label, role: .destructive) { model.act(b.act) }
                        }
                    } label: {
                        Image(systemName: "ellipsis").font(.system(size: 18, weight: .bold)).foregroundColor(p.ink).frame(width: 44, height: 44)
                    }
                    .accessibilityLabel(L("Więcej czynności"))
                }
            }
            .padding(.leading, 16)
            .padding(.trailing, 6)
        }
        .background(RoundedRectangle(cornerRadius: 24, style: .continuous).fill(p.card))
        .overlay(RoundedRectangle(cornerRadius: 24, style: .continuous).stroke(meal.now ? p.accent : .clear, lineWidth: 2))
    }
}

// MARK: - Ekran

struct DayScreen: View {
    @ObservedObject var model: DayModel
    // Podgląd w przełączniku aplikacji nie pokazuje danych.
    @State private var covered = false
    @State private var toast = false

    var body: some View {
        let s = model.state
        let p = Palette(s)
        ZStack(alignment: .bottom) {
            p.bg.ignoresSafeArea()
            ScrollView(showsIndicators: false) {
                VStack(spacing: 14) {
                    header(s, p)
                    week(s, p)
                    if let hint = s.hint { planHint(hint, p) }
                    if s.page == "food" {
                        food(s, p)
                    } else {
                        if let meal = s.meal { nextMeal(meal, s, p) }
                        ForEach(s.cards.filter { $0.key == "train" }, id: \.key) { card($0, p) }
                        rings(s, p)
                        water(s, p)
                        ForEach(s.cards.filter { $0.key != "train" }, id: \.key) { card($0, p) }
                    }
                }
                .padding(.horizontal, 14)
                .padding(.bottom, 104)
            }
            // Tło pod zegarem telefonu: przewijana treść nie miesza się z godziną.
            VStack(spacing: 0) {
                p.bg.frame(height: 0).background(p.bg.ignoresSafeArea(edges: .top))
                Spacer(minLength: 0)
            }
            .allowsHitTesting(false)
            VStack(spacing: 10) {
                if toast && !s.notice.isEmpty {
                    Text(s.notice)
                        .font(.system(size: 15, weight: .bold))
                        .foregroundColor(.night)
                        .padding(.horizontal, 18)
                        .frame(minHeight: 46)
                        .background(Capsule().fill(p.accent))
                        .transition(.move(edge: .bottom).combined(with: .opacity))
                }
                tabs(s, p)
            }
            if covered {
                p.bg.ignoresSafeArea()
                Text("VitaUp").font(.title2.bold()).foregroundColor(p.ink).frame(maxHeight: .infinity)
            }
        }
        .onAppear { show(s.notice) }
        .onChange(of: s.notice) { show($0) }
        .onReceive(NotificationCenter.default.publisher(for: UIApplication.willResignActiveNotification)) { _ in covered = true }
        .onReceive(NotificationCenter.default.publisher(for: UIApplication.didBecomeActiveNotification)) { _ in covered = false }
    }

    private func show(_ notice: String) {
        withAnimation(.spring(response: 0.4)) { toast = !notice.isEmpty }
        guard !notice.isEmpty else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.8) {
            if model.state.notice == notice { withAnimation { toast = false } }
        }
    }

    private func food(_ s: DayState, _ p: Palette) -> some View {
        VStack(spacing: 12) {
            Button { model.act(s.add) } label: {
                Label(L("Zapisz posiłek"), systemImage: "plus")
                    .font(.system(size: 18, weight: .heavy))
                    .foregroundColor(.night)
                    .frame(maxWidth: .infinity, minHeight: 56)
                    .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(p.accent))
            }
            .buttonStyle(Press())
            ForEach(s.meals, id: \.key) { MealRow(meal: $0, p: p, model: model) }
            Button { model.act(s.dishes) } label: {
                HStack {
                    Label(L("Dania dla mnie"), systemImage: "book.fill").font(.system(size: 17, weight: .heavy))
                    Spacer()
                    Image(systemName: "chevron.right").font(.system(size: 14, weight: .bold))
                }
                .foregroundColor(p.ink)
                .padding(.horizontal, 18)
                .frame(minHeight: 58)
                .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(p.card))
            }
            .buttonStyle(Press())
        }
    }

    // Logo z plików aplikacji, to samo co na zwykłych ekranach.
    private static let logo: UIImage? = Bundle.main.path(forResource: "icon-512", ofType: "png", inDirectory: "public/icons").flatMap { UIImage(contentsOfFile: $0) }

    private func header(_ s: DayState, _ p: Palette) -> some View {
        VStack(spacing: 12) {
            HStack(spacing: 10) {
                if let logo = Self.logo {
                    Image(uiImage: logo).resizable().scaledToFit().frame(width: 34, height: 34)
                        .clipShape(RoundedRectangle(cornerRadius: 9, style: .continuous))
                }
                (Text("Vita").foregroundColor(p.ink) + Text("Up").foregroundColor(Color(css: "", s.dark ? 0xC8F04F : 0x5E8C00)))
                    .font(.system(size: 22, weight: .heavy)).tracking(-0.5)
                Spacer(minLength: 8)
                Button { model.act(s.levelAct) } label: {
                    HStack(spacing: 7) {
                        Text("\(s.level)")
                            .font(.system(size: 14, weight: .heavy))
                            .foregroundColor(.night)
                            .frame(width: 28, height: 28)
                            .background(Circle().fill(p.accent))
                        Text(L("Poziom")).font(.system(size: 15, weight: .bold))
                    }
                    .frame(minHeight: 44)
                }
                .buttonStyle(Press(grow: 1.08))
                if let gear = s.gear {
                    Button { model.act(gear.act) } label: {
                        Image(systemName: "gearshape.fill").font(.system(size: 20, weight: .semibold)).frame(width: 44, height: 44)
                    }
                    .buttonStyle(Press(grow: 1.14))
                    .accessibilityLabel(L("Ustawienia"))
                }
            }
            .foregroundColor(p.ink)
            .padding(.leading, 4)
            HStack(alignment: .top, spacing: 10) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(s.page == "food" ? L("Posiłki") : "\(L("Hej")), \(s.name)!").font(.system(size: 29, weight: .heavy)).tracking(-0.6)
                        .lineLimit(1).minimumScaleFactor(0.6)
                    Text(s.date).font(.system(size: 15)).foregroundColor(.white.opacity(0.8))
                }
                Spacer(minLength: 0)
                // Wejście do dziennika dziecka: małe, w rogu i w innym kolorze niż własny profil.
                if let kid = s.kid, s.page == "home" {
                    Button { model.act(kid.act) } label: {
                        HStack(spacing: 6) {
                            Image(systemName: "person.fill").font(.system(size: 13, weight: .bold))
                            Text(kid.label.replacingOccurrences(of: "Dziennik: ", with: "").replacingOccurrences(of: "Journal: ", with: "")).font(.system(size: 15, weight: .heavy)).lineLimit(1)
                            Image(systemName: "chevron.right").font(.system(size: 11, weight: .heavy))
                        }
                        .foregroundColor(.night)
                        .padding(.horizontal, 13)
                        .frame(height: 36)
                        .background(Capsule().fill(Color(css: "", 0xC8F04F)))
                        .frame(minHeight: 44)
                    }
                    .buttonStyle(Press(grow: 1.08))
                    .accessibilityLabel(kid.label)
                }
            }
            .foregroundColor(.white)
            .padding(.leading, 18)
            .padding(.trailing, 14)
            .padding(.vertical, 14)
            .background(RoundedRectangle(cornerRadius: 26, style: .continuous).fill(p.head))
        }
        .padding(.top, 4)
    }

    private func week(_ s: DayState, _ p: Palette) -> some View {
        HStack(spacing: 6) {
            turn("chevron.left", s.prev, L("Poprzedni tydzień"), p)
            ForEach(Array(s.week.enumerated()), id: \.offset) { _, d in
                Button { model.act(d.act) } label: {
                    VStack(spacing: 3) {
                        Text(d.wd).font(.system(size: 12, weight: .semibold))
                        Text(d.num).font(.system(size: 18, weight: .heavy))
                        Circle().fill(d.plan == true ? p.accent : d.ok ? (d.on ? Color.night : p.deep) : .clear).frame(width: 6, height: 6)
                    }
                    .foregroundColor(d.on ? .night : p.ink)
                    .frame(maxWidth: .infinity, minHeight: 62)
                    .background(RoundedRectangle(cornerRadius: 15, style: .continuous).fill(d.on ? p.accent : d.next == true ? .clear : p.card))
                    .overlay(
                        RoundedRectangle(cornerRadius: 15, style: .continuous)
                            .strokeBorder(d.next == true ? p.mu.opacity(0.45) : .clear, style: StrokeStyle(lineWidth: 1.5, dash: [4, 3]))
                    )
                    .contentShape(Rectangle())
                    .opacity(d.off ? 0.45 : 1)
                }
                .buttonStyle(Press(grow: 1.12))
                .disabled(d.off)
            }
            turn("chevron.right", s.next, L("Następny tydzień"), p)
        }
        .padding(.horizontal, -13)
        .background(SideSwipe(left: { if s.next >= 0 { model.act(s.next) } }, right: { if s.prev >= 0 { model.act(s.prev) } }))
    }

    // Dotknięcie jutra otwiera plan posiłków na ten dzień. Ta sama treść co vuPlanHint().
    private func planHint(_ h: DayState.Link, _ p: Palette) -> some View {
        Button { model.act(h.act) } label: {
            HStack(spacing: 10) {
                Image(systemName: "calendar").font(.system(size: 16, weight: .semibold))
                Text(h.label).font(.system(size: 14, weight: .semibold)).multilineTextAlignment(.leading)
                Spacer(minLength: 0)
                Image(systemName: "chevron.right").font(.system(size: 12, weight: .bold))
            }
            .foregroundColor(p.mu)
            .padding(.horizontal, 14)
            .frame(minHeight: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(Press())
    }

    // Delikatna strzałka przy krawędzi. Pole dotyku jest większe niż sam znak.
    private func turn(_ icon: String, _ act: Int, _ label: String, _ p: Palette) -> some View {
        Button { model.act(act) } label: {
            Image(systemName: icon)
                .font(.system(size: 13, weight: .bold))
                .foregroundColor(p.mu)
                .frame(width: 18, height: 62)
                .contentShape(Rectangle().inset(by: -4))
        }
        .buttonStyle(Press(grow: 1.2))
        .opacity(act < 0 ? 0 : 1)
        .disabled(act < 0)
        .accessibilityHidden(act < 0)
        .accessibilityLabel(label)
    }

    // Za ile następny posiłek. Dotknięcie otwiera „Posiłki”.
    private func nextMeal(_ m: DayState.NextMeal, _ s: DayState, _ p: Palette) -> some View {
        let due = m.state == "due"
        let color = Color(css: s.rings.first { $0.key == "food" }?.color ?? "", 0x45B39D)
        return Button { model.act(s.rings.first { $0.key == "food" }?.act ?? s.add) } label: {
            HStack(spacing: 12) {
                Image(systemName: "fork.knife").font(.system(size: 17, weight: .bold))
                VStack(alignment: .leading, spacing: 7) {
                    Text(m.title).font(.system(size: 16, weight: .heavy)).multilineTextAlignment(.leading)
                    if !due {
                        GeometryReader { geo in
                            ZStack(alignment: .leading) {
                                Capsule().fill(p.line)
                                Capsule().fill(color).frame(width: max(6, geo.size.width * min(1, max(0, m.f))))
                            }
                        }
                        .frame(height: 6)
                    }
                }
                Spacer(minLength: 0)
                Text(m.time).font(.system(size: 15, weight: .bold)).monospacedDigit().foregroundColor(due ? .night : p.mu)
            }
            .foregroundColor(due ? .night : p.ink)
            .padding(.horizontal, 16)
            .padding(.vertical, 10)
            .frame(minHeight: 58)
            .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(due ? p.accent : p.card))
        }
        .buttonStyle(Press())
        .accessibilityLabel("\(m.title), \(m.time)")
    }

    private func rings(_ s: DayState, _ p: Palette) -> some View {
        VStack(spacing: 10) {
            // Po wybraniu toru nagłówek zamienia się w przycisk, tuż nad ślimakiem i bez przesuwania ekranu.
            Group {
                if let ring = s.rings.first(where: { $0.key == model.ring }), !model.plusOpen {
                    Button { model.act(ring.act) } label: {
                        HStack(spacing: 10) {
                            Circle().fill(Color(css: ring.color, 0x45B39D)).frame(width: 14, height: 14)
                            Text(ring.label).font(.system(size: 16, weight: .heavy))
                            Text(ring.value).font(.system(size: 15, weight: .bold)).monospacedDigit().foregroundColor(p.mu)
                            Spacer()
                            Text(L("Otwórz")).font(.system(size: 15, weight: .heavy))
                            Image(systemName: "chevron.right").font(.system(size: 14, weight: .bold))
                        }
                        .foregroundColor(p.ink)
                        .padding(.horizontal, 16)
                        .frame(minHeight: 48)
                        .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(p.bg))
                    }
                    .buttonStyle(Press())
                    .accessibilityLabel("\(L("Otwórz")): \(ring.label), \(ring.value)")
                } else {
                    HStack(alignment: .firstTextBaseline) {
                        Text(L("Twój dzień")).font(.system(size: 18, weight: .heavy))
                        Spacer()
                        Text("\(s.score)").font(.system(size: 22, weight: .heavy)).monospacedDigit()
                        Text("/100").font(.system(size: 14, weight: .semibold)).foregroundColor(p.mu)
                    }
                }
            }
            .frame(minHeight: 48)
            RingsView(model: model, p: p)
            Button { model.act(s.lazyAct) } label: {
                HStack {
                    Text(L("Nie chce mi się")).font(.system(size: 16, weight: .heavy))
                    Spacer()
                    Image(systemName: "chevron.right").font(.system(size: 14, weight: .bold))
                }
                .foregroundColor(p.ink)
                .padding(.horizontal, 16)
                .frame(minHeight: 50)
                .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(p.bg))
            }
            .buttonStyle(Press())
        }
        .foregroundColor(p.ink)
        .padding(16)
        .background(RoundedRectangle(cornerRadius: 26, style: .continuous).fill(p.card))
    }

    private func water(_ s: DayState, _ p: Palette) -> some View {
        HStack(spacing: 14) {
            VStack(alignment: .leading, spacing: 8) {
                Text("\(L("Woda")): \(s.water) \(L("z")) \(s.goal)").font(.system(size: 18, weight: .heavy)).monospacedDigit()
                HStack(spacing: 5) {
                    ForEach(0..<max(1, s.goal), id: \.self) { i in
                        Capsule().fill(i < s.water ? Color(css: "", 0x4BA9DE) : p.line).frame(height: 10)
                    }
                }
            }
            Button { model.act(s.waterAct, "ok") } label: {
                Image(systemName: "plus")
                    .font(.system(size: 22, weight: .heavy))
                    .foregroundColor(.night)
                    .frame(width: 54, height: 54)
                    .background(Circle().fill(Color(css: "", 0x7CC4EC)))
            }
            .buttonStyle(Press())
            .accessibilityLabel(L("Dodaj szklankę wody"))
        }
        .foregroundColor(p.ink)
        .padding(16)
        .background(RoundedRectangle(cornerRadius: 26, style: .continuous).fill(p.card))
    }

    private func card(_ c: DayState.Card, _ p: Palette) -> some View {
        let word = c.key == "word" || c.key == "rest"
        let main = c.key == "grow" ? p.grow : p.accent
        return VStack(alignment: .leading, spacing: 10) {
            if !c.small.isEmpty {
                Text(c.small).font(.system(size: 15, weight: .bold)).foregroundColor(word ? p.mu : main)
            }
            Text(c.title).font(.system(size: 23, weight: .heavy)).tracking(-0.4).fixedSize(horizontal: false, vertical: true)
            if !c.text.isEmpty {
                Text(c.text).font(.system(size: 15)).opacity(0.85).fixedSize(horizontal: false, vertical: true)
            }
            ForEach(Array(c.buttons.enumerated()), id: \.offset) { i, b in
                Button { model.act(b.act) } label: {
                    Text(b.label)
                        .font(.system(size: 17, weight: .heavy))
                        .foregroundColor(i == 0 ? .night : (word ? p.ink : .white))
                        .frame(maxWidth: .infinity, minHeight: 52)
                        .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(i == 0 ? main : (word ? p.bg : Color.white.opacity(0.14))))
                }
                .buttonStyle(Press())
            }
            ForEach(Array(c.links.enumerated()), id: \.offset) { _, l in
                Button { model.act(l.act) } label: {
                    HStack {
                        Text(l.label).font(.system(size: 15, weight: .bold)).multilineTextAlignment(.leading)
                        Spacer()
                        Image(systemName: "chevron.right").font(.system(size: 13, weight: .bold))
                    }
                    .frame(minHeight: 44)
                }
                .buttonStyle(Press())
            }
        }
        .foregroundColor(word ? p.ink : .white)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(18)
        .background(RoundedRectangle(cornerRadius: 26, style: .continuous).fill(word ? p.card : p.head))
    }

    private func tabIcon(_ key: String) -> String {
        switch key {
        case "home": return "house"
        case "food": return "fork.knife"
        case "quick": return "plus"
        case "club": return "star"
        default: return "list.bullet"
        }
    }

    /// Ten sam pasek co w styles.css („29.12 · cały ekran”): przylega do dolnej krawędzi i wypełnia ją do końca.
    private func tabs(_ s: DayState, _ p: Palette) -> some View {
        HStack(spacing: 0) {
            ForEach(s.tabs, id: \.key) { t in
                let on = t.key == s.page
                let plus = t.key == "quick"
                Button { model.act(t.act) } label: {
                    VStack(spacing: 3) {
                        Image(systemName: tabIcon(t.key))
                            .font(.system(size: 20, weight: plus ? .bold : .medium))
                            .foregroundColor(plus ? .night : on ? p.ink : p.mu)
                            .frame(width: 56, height: 32)
                            .background(Capsule().fill(plus ? p.accent : on ? p.bg : .clear))
                        Text(t.label).font(.system(size: 12, weight: .bold)).lineLimit(1).minimumScaleFactor(0.8)
                    }
                    .foregroundColor(on ? p.ink : p.mu)
                    .frame(maxWidth: .infinity, minHeight: 56)
                    .contentShape(Rectangle())
                }
                .buttonStyle(Press(grow: 1.12))
            }
        }
        .padding(.horizontal, 6)
        .padding(.top, 6)
        .padding(.bottom, 4)
        .background(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .fill(p.card)
                .padding(.bottom, -80)
                .shadow(color: .black.opacity(0.08), radius: 12, y: -4)
        )
    }
}

#if DEBUG
// Podgląd na fikcyjnych danych, tylko w kompilacji testowej: uruchomienie z -VitaUpDayPreview jasny|ciemny|plus.
enum DayPreview {
    static var clock: Bool { UserDefaults.standard.string(forKey: "VitaUpDayPreview") == "zegar" }

    /// Test dotyku: -VitaUpTestProfile imię zakłada profil bez konta przez zwykły formularz startowy.
    static func startLocal() {
        guard let name = UserDefaults.standard.string(forKey: "VitaUpTestProfile"), name.allSatisfy({ $0.isLetter }) else { return }
        func web(_ view: UIView) -> WKWebView? {
            (view as? WKWebView) ?? view.subviews.lazy.compactMap { web($0) }.first
        }
        let step = "(()=>{const f=document.querySelector('#vitaup-intro'),b=document.querySelector('[data-action=vitaup-intro-start]');"
            + "if(b)b.click();else if(f&&vitaup.ready){f.querySelector('[value=Dziewczyna]').checked=true;f.elements['name'].value='\(name)';f.requestSubmit();}})()"
        Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { timer in
            let windows = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap { $0.windows }
            guard let view = windows.lazy.compactMap({ web($0) }).first else { return }
            view.evaluateJavaScript(step)
            view.evaluateJavaScript("vitaup.connected===true") { done, _ in
                if done as? Bool == true { timer.invalidate() }
            }
        }
    }

    static var screen: DayScreen? {
        guard let kind = UserDefaults.standard.string(forKey: "VitaUpDayPreview"),
              var text = String(data: Data(sample.utf8), encoding: .utf8) else { return nil }
        // Zrzuty do sklepu: fikcyjny dzień z docs/sklep, podany przy uruchomieniu.
        if let raw = UserDefaults.standard.string(forKey: "VitaUpDayJSON"), let data = Data(base64Encoded: raw), let given = String(data: data, encoding: .utf8) {
            text = given
            Lang.en = text.contains("\"en\":true")
        }
        if kind == "ciemny" {
            text = text.replacingOccurrences(of: "\"dark\": false", with: "\"dark\": true")
            for (a, b) in [("#EBF0F2", "#10171C"), ("#FFFFFF", "#1C262C"), ("\"ink\": \"#0F1D24\"", "\"ink\": \"#EEF3F5\""), ("#4C5E67", "#B4C0C6"), ("#DDE5E9", "#2F3B42")] {
                text = text.replacingOccurrences(of: a, with: b)
            }
        }
        if kind == "angielski" {
            Lang.en = true
            text = text.replacingOccurrences(of: "\"en\": false", with: "\"en\": true")
        }
        if kind == "posilki" { text = text.replacingOccurrences(of: "\"page\": \"home\"", with: "\"page\": \"food\"") }
        guard let state = try? JSONDecoder().decode(DayState.self, from: Data(text.utf8)) else { return nil }
        let model = DayModel(state: state)
        model.plusOpen = kind == "plus"
        if kind == "wybor" { model.ring = "water" }
        return DayScreen(model: model)
    }

    private static let sample = #"""
{"en": false, "page": "home", "notice": "", "kid": {"label": "Dziennik: dziecko", "act": 0}, "gear": {"label": "", "act": 0}, "add": 0, "dishes": 0, "meals": [{"key": "śn", "name": "Śniadanie", "time": "7:00", "text": "Owsianka z borówkami i orzechami", "done": true, "now": false, "photo": "", "has": true, "toggle": 0, "buttons": [{"label": "Edytuj", "act": 0}, {"label": "Zaplanuj na jutro", "act": 0}]}, {"key": "d2", "name": "II śniadanie", "time": "10:00", "text": "Jogurt naturalny", "done": true, "now": false, "photo": "", "has": true, "toggle": 0, "buttons": [{"label": "Edytuj", "act": 0}, {"label": "Zaplanuj na jutro", "act": 0}]}, {"key": "ob", "name": "Obiad", "time": "13:00", "text": "Zupa pomidorowa, makaron pełnoziarnisty", "done": false, "now": true, "photo": "", "has": true, "toggle": 0, "buttons": [{"label": "Edytuj", "act": 0}, {"label": "Zaplanuj na jutro", "act": 0}]}, {"key": "prz", "name": "Przekąska", "time": "16:00", "text": "Brak wpisu", "done": false, "now": false, "photo": "", "has": false, "toggle": 0, "buttons": [{"label": "Edytuj", "act": 0}, {"label": "Zaplanuj na jutro", "act": 0}]}, {"key": "kol", "name": "Kolacja", "time": "19:00", "text": "Brak wpisu", "done": false, "now": false, "photo": "", "has": false, "toggle": 0, "buttons": [{"label": "Edytuj", "act": 0}, {"label": "Zaplanuj na jutro", "act": 0}]}], "name": "Tomek", "date": "niedziela, 27 grudnia", "dark": false, "score": 57, "level": 3, "levelAct": 13, "lazyAct": 14, "water": 5, "goal": 8, "waterAct": 15, "colors": {"bg": "#EBF0F2", "card": "#FFFFFF", "ink": "#0F1D24", "mu": "#4C5E67", "line": "#DDE5E9", "accent": "#FF9A5A", "deep": "#16697A", "head": "#0F1D24", "head2": "#22353F", "grow": "#F2A0BF"}, "prev": 0, "next": -1, "week": [{"wd": "pon", "num": "21", "on": false, "off": false, "ok": true, "act": 0}, {"wd": "wt", "num": "22", "on": false, "off": false, "ok": false, "act": 1}, {"wd": "śr", "num": "23", "on": false, "off": false, "ok": true, "act": 2}, {"wd": "czw", "num": "24", "on": false, "off": false, "ok": true, "act": 3}, {"wd": "pt", "num": "25", "on": false, "off": false, "ok": false, "act": 4}, {"wd": "sob", "num": "26", "on": false, "off": false, "ok": true, "act": 5}, {"wd": "niedz", "num": "27", "on": true, "off": false, "ok": false, "act": 6}], "rings": [{"key": "food", "label": "Posiłki", "value": "3/5", "more": "0 / 5", "f": 0.6, "color": "#45B5A0", "act": 16}, {"key": "move", "label": "Ruch", "value": "35 min", "more": "0 / 30 min", "f": 1, "color": "#F2702E", "act": 17}, {"key": "water", "label": "Woda", "value": "5/8", "more": "1 / 8 szkl.", "f": 0.62, "color": "#2F9BD6", "act": 18}, {"key": "sleep", "label": "Sen", "value": "7 h 10", "more": "Zapisz sen", "f": 0.92, "color": "#7563E8", "act": 19}, {"key": "grow", "label": "Rozwój", "value": "2/3", "more": "0 / 3", "f": 0.67, "color": "#F2A0BF", "act": 20}], "plus": [{"label": "Posiłek", "key": "food", "act": 7}, {"label": "Ruch", "key": "move", "act": 8}, {"label": "Woda, +1", "key": "water", "act": 9}, {"label": "Oddech", "key": "calm", "act": 10}, {"label": "Sen", "key": "sleep", "act": 11}, {"label": "Trening", "key": "train", "act": 12}], "cards": [{"key": "train", "small": "Trening", "title": "Wybierz dni i godzinę. O resztę zadba przypomnienie.", "text": "", "buttons": [{"label": "Zaplanuj ruch", "act": 21}], "links": []}, {"key": "grow", "small": "Krok na dziś", "title": "Jeśli wrócę z pracy, to od razu zakładam buty.", "text": "Mogę wrócić do celu po przerwie.", "buttons": [{"label": "Jak poszło?", "act": 22}], "links": [{"label": "Konsekwencja: tydzień 5 z 9", "act": 22}]}, {"key": "word", "small": "Dobre słowo", "title": "Pierwszy krok zrobiony. Następny będzie lżejszy.", "text": "Za: 1 szklanka wody", "buttons": [{"label": "Zachowaj", "act": 23}], "links": []}], "tabs": [{"key": "home", "label": "Dziś", "act": 24}, {"key": "food", "label": "Posiłki", "act": 25}, {"key": "quick", "label": "Dodaj", "act": 26}, {"key": "club", "label": "Poziom", "act": 27}, {"key": "more", "label": "Więcej", "act": 28}]}
"""#
}
#endif
