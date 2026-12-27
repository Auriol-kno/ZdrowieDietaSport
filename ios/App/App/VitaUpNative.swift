import Capacitor
import SwiftUI
import UIKit

// Wibracje oraz próbny ekran „Mój dzień” w SwiftUI. Ekran dostaje z aplikacji gotowy opis (JSON)
// i odsyła tylko numer akcji, więc zasady, dane i synchronizacja zostają w jednym miejscu.
@objc(VitaUpNative)
public final class VitaUpNative: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "VitaUpNative"
    public let jsName = "VitaUpNative"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "buzz", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openDay", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "updateDay", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "closeDay", returnType: CAPPluginReturnPromise)
    ]

    private var model: DayModel?
    private weak var host: UIViewController?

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
            guard let self = self, self.host == nil, let root = self.bridge?.viewController else {
                call.reject("Day screen unavailable")
                return
            }
            let model = DayModel(state: state)
            model.send = { [weak self] id in self?.script("vuNatAct(\(id))") }
            model.leave = { [weak self] in
                self?.script("vuNatClosed()")
                self?.dismiss()
            }
            let controller = UIHostingController(rootView: DayScreen(model: model))
            // Widok aplikacji zostaje pod spodem i dalej wykonuje swój kod.
            controller.modalPresentationStyle = .overFullScreen
            controller.modalTransitionStyle = .crossDissolve
            controller.overrideUserInterfaceStyle = state.dark ? .dark : .light
            self.model = model
            self.host = controller
            root.present(controller, animated: true) { call.resolve() }
        }
    }

    @objc public func updateDay(_ call: CAPPluginCall) {
        guard let state = decode(call) else {
            call.reject("Invalid day")
            return
        }
        DispatchQueue.main.async { [weak self] in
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

// MARK: - Dane ekranu

struct DayState: Decodable, Equatable {
    struct Colors: Decodable, Equatable {
        let bg, card, ink, mu, line, accent, deep, head, head2, grow: String
    }
    struct WeekDay: Decodable, Equatable {
        let wd, num: String
        let on, off, ok: Bool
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
    struct Tab: Decodable, Equatable {
        let key, label: String
        let act: Int
    }

    let name, date: String
    let dark: Bool
    let score, level, levelAct, lazyAct, water, goal, waterAct: Int
    let colors: Colors
    let week: [WeekDay]
    let rings: [Ring]
    let plus: [Plus]
    let cards: [Card]
    let tabs: [Tab]
}

final class DayModel: ObservableObject {
    @Published private(set) var state: DayState
    @Published var plusOpen = false
    var send: (Int) -> Void = { _ in }
    var leave: () -> Void = {}

    init(state: DayState) { self.state = state }

    func apply(_ next: DayState) {
        withAnimation(.spring(response: 0.5, dampingFraction: 0.82)) { state = next }
    }

    func act(_ id: Int, _ kind: String = "tap") {
        Buzz.play(kind)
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
}

// Tor jak w aplikacji: prosty odcinek od lewej, potem trzy czwarte koła zgodnie z ruchem wskazówek.
private struct RingPath: Shape {
    let radius: CGFloat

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

private struct RingHit: Shape {
    let radius: CGFloat
    let width: CGFloat

    func path(in rect: CGRect) -> Path {
        RingPath(radius: radius).path(in: rect).strokedPath(StrokeStyle(lineWidth: width * rect.width / 390, lineCap: .round))
    }
}

private struct RingsView: View {
    @ObservedObject var model: DayModel
    let p: Palette
    @State private var shown = false

    var body: some View {
        let rings = model.state.rings
        let layout = RingLayout(rings.count)
        GeometryReader { geo in
            let k = geo.size.width / 390
            ZStack {
                ForEach(Array(rings.enumerated()), id: \.element.key) { i, ring in
                    ringView(ring, radius: layout.radii[min(i, layout.radii.count - 1)], width: layout.width, k: k, index: i)
                }
                PlusWheel(model: model, p: p, k: k)
            }
        }
        .aspectRatio(390.0 / 372.0, contentMode: .fit)
        .onAppear { shown = true }
    }

    private func ringView(_ ring: DayState.Ring, radius: CGFloat, width: CGFloat, k: CGFloat, index: Int) -> some View {
        let line = StrokeStyle(lineWidth: width * k, lineCap: .round)
        let part = shown ? ring.f : 0
        // Napis na wypełnionym torze zawsze jest ciemny, na pustym w kolorze tekstu.
        let covered = ring.f > 0.24
        return ZStack {
            RingPath(radius: radius).stroke(p.line, style: line)
            RingPath(radius: radius)
                .trim(from: 0, to: part)
                .stroke(Color(css: ring.color, 0x45B39D), style: line)
                .opacity(ring.f > 0 ? 1 : 0)
                .animation(.spring(response: 0.8, dampingFraction: 0.85).delay(Double(index) * 0.05), value: part)
            HStack(spacing: 0) {
                Text(ring.label.uppercased()).font(.system(size: 13 * k, weight: .heavy))
                Spacer(minLength: 0)
                Text(ring.value).font(.system(size: 14 * k, weight: .heavy)).monospacedDigit()
            }
            .foregroundColor(covered ? .night : p.ink)
            .frame(width: 168 * k)
            .position(x: 120 * k, y: (186 - radius) * k)
        }
        .contentShape(RingHit(radius: radius, width: width))
        .onTapGesture { model.act(ring.act) }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(ring.label), \(ring.more)")
        .accessibilityAddTraits(.isButton)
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
                .buttonStyle(Press())
                .offset(x: open ? CGFloat(cos(angle)) * 128 * k : 0, y: open ? CGFloat(sin(angle)) * 124 * k + 8 * k : 0)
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
            .buttonStyle(Press())
            .accessibilityLabel(open ? "Zamknij" : "Dodaj")
            .position(x: open ? 195 * k : 214 * k, y: 186 * k)
        }
    }
}

struct Press: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.95 : 1)
            .opacity(configuration.isPressed ? 0.85 : 1)
            .animation(.easeOut(duration: configuration.isPressed ? 0.05 : 0.2), value: configuration.isPressed)
            .contentShape(Rectangle())
    }
}

// MARK: - Ekran

struct DayScreen: View {
    @ObservedObject var model: DayModel
    // Podgląd w przełączniku aplikacji nie pokazuje danych.
    @State private var covered = false

    var body: some View {
        let s = model.state
        let p = Palette(s)
        ZStack(alignment: .bottom) {
            p.bg.ignoresSafeArea()
            ScrollView(showsIndicators: false) {
                VStack(spacing: 14) {
                    header(s, p)
                    week(s, p)
                    rings(s, p)
                    water(s, p)
                    ForEach(s.cards, id: \.key) { card($0, p) }
                }
                .padding(.horizontal, 14)
                .padding(.bottom, 104)
            }
            tabs(s, p)
            if covered {
                p.bg.ignoresSafeArea()
                Text("VitaUp").font(.title2.bold()).foregroundColor(p.ink).frame(maxHeight: .infinity)
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: UIApplication.willResignActiveNotification)) { _ in covered = true }
        .onReceive(NotificationCenter.default.publisher(for: UIApplication.didBecomeActiveNotification)) { _ in covered = false }
    }

    private func header(_ s: DayState, _ p: Palette) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack {
                Button {
                    Buzz.play("tap")
                    model.leave()
                } label: {
                    Label("Zwykła wersja", systemImage: "chevron.left")
                        .font(.system(size: 15, weight: .bold))
                        .frame(minHeight: 44)
                }
                .buttonStyle(Press())
                Spacer()
                Button { model.act(s.levelAct) } label: {
                    HStack(spacing: 8) {
                        Text("\(s.level)")
                            .font(.system(size: 14, weight: .heavy))
                            .foregroundColor(.night)
                            .frame(width: 28, height: 28)
                            .background(Circle().fill(p.accent))
                        Text("Poziom").font(.system(size: 15, weight: .bold))
                    }
                    .frame(minHeight: 44)
                }
                .buttonStyle(Press())
            }
            VStack(alignment: .leading, spacing: 2) {
                Text("Hej, \(s.name)!").font(.system(size: 29, weight: .heavy)).tracking(-0.6)
                Text(s.date).font(.system(size: 15)).foregroundColor(.white.opacity(0.8))
            }
        }
        .foregroundColor(.white)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 18)
        .padding(.top, 8)
        .padding(.bottom, 18)
        .background(RoundedRectangle(cornerRadius: 26, style: .continuous).fill(p.head))
        .padding(.top, 8)
    }

    private func week(_ s: DayState, _ p: Palette) -> some View {
        HStack(spacing: 6) {
            ForEach(Array(s.week.enumerated()), id: \.offset) { _, d in
                Button { model.act(d.act) } label: {
                    VStack(spacing: 3) {
                        Text(d.wd).font(.system(size: 12, weight: .semibold))
                        Text(d.num).font(.system(size: 18, weight: .heavy))
                        Circle().fill(d.ok ? (d.on ? Color.night : p.deep) : .clear).frame(width: 6, height: 6)
                    }
                    .foregroundColor(d.on ? .night : p.ink)
                    .frame(maxWidth: .infinity, minHeight: 62)
                    .background(RoundedRectangle(cornerRadius: 15, style: .continuous).fill(d.on ? p.accent : p.card))
                    .opacity(d.off ? 0.45 : 1)
                }
                .buttonStyle(Press())
                .disabled(d.off)
            }
        }
    }

    private func rings(_ s: DayState, _ p: Palette) -> some View {
        VStack(spacing: 10) {
            HStack(alignment: .firstTextBaseline) {
                Text("Twój dzień").font(.system(size: 18, weight: .heavy))
                Spacer()
                Text("\(s.score)").font(.system(size: 22, weight: .heavy)).monospacedDigit()
                Text("/100").font(.system(size: 14, weight: .semibold)).foregroundColor(p.mu)
            }
            RingsView(model: model, p: p)
            Button { model.act(s.lazyAct) } label: {
                HStack {
                    Text("Nie chce mi się").font(.system(size: 16, weight: .heavy))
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
                Text("Woda: \(s.water) z \(s.goal)").font(.system(size: 18, weight: .heavy)).monospacedDigit()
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
            .accessibilityLabel("Dodaj szklankę wody")
        }
        .foregroundColor(p.ink)
        .padding(16)
        .background(RoundedRectangle(cornerRadius: 26, style: .continuous).fill(p.card))
    }

    private func card(_ c: DayState.Card, _ p: Palette) -> some View {
        let word = c.key == "word"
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
        case "home": return "house.fill"
        case "food": return "fork.knife"
        case "quick": return "plus.circle.fill"
        case "club": return "star"
        default: return "list.bullet"
        }
    }

    private func tabs(_ s: DayState, _ p: Palette) -> some View {
        HStack(spacing: 0) {
            ForEach(s.tabs, id: \.key) { t in
                Button { model.act(t.act) } label: {
                    VStack(spacing: 4) {
                        Image(systemName: tabIcon(t.key)).font(.system(size: 21, weight: .semibold)).frame(height: 26)
                        Text(t.label).font(.system(size: 12, weight: .bold))
                    }
                    .foregroundColor(t.key == "home" ? p.ink : p.mu)
                    .frame(maxWidth: .infinity, minHeight: 58)
                }
                .buttonStyle(Press())
            }
        }
        .padding(.horizontal, 6)
        .background(RoundedRectangle(cornerRadius: 22, style: .continuous).fill(p.card).shadow(color: .black.opacity(0.14), radius: 14, y: 5))
        .padding(.horizontal, 14)
        .padding(.bottom, 6)
    }
}

#if DEBUG
// Podgląd na fikcyjnych danych, tylko w kompilacji testowej: uruchomienie z -VitaUpDayPreview jasny|ciemny|plus.
enum DayPreview {
    static var screen: DayScreen? {
        guard let kind = UserDefaults.standard.string(forKey: "VitaUpDayPreview"),
              var text = String(data: Data(sample.utf8), encoding: .utf8) else { return nil }
        if kind == "ciemny" {
            text = text.replacingOccurrences(of: "\"dark\": false", with: "\"dark\": true")
            for (a, b) in [("#EBF0F2", "#10171C"), ("#FFFFFF", "#1C262C"), ("\"ink\": \"#0F1D24\"", "\"ink\": \"#EEF3F5\""), ("#4C5E67", "#B4C0C6"), ("#DDE5E9", "#2F3B42")] {
                text = text.replacingOccurrences(of: a, with: b)
            }
        }
        guard let state = try? JSONDecoder().decode(DayState.self, from: Data(text.utf8)) else { return nil }
        let model = DayModel(state: state)
        model.plusOpen = kind == "plus"
        return DayScreen(model: model)
    }

    private static let sample = #"""
{"name": "Tomek", "date": "niedziela, 27 grudnia", "dark": false, "score": 57, "level": 3, "levelAct": 13, "lazyAct": 14, "water": 5, "goal": 8, "waterAct": 15, "colors": {"bg": "#EBF0F2", "card": "#FFFFFF", "ink": "#0F1D24", "mu": "#4C5E67", "line": "#DDE5E9", "accent": "#FF9A5A", "deep": "#16697A", "head": "#0F1D24", "head2": "#22353F", "grow": "#F2A0BF"}, "week": [{"wd": "pon", "num": "21", "on": false, "off": false, "ok": true, "act": 0}, {"wd": "wt", "num": "22", "on": false, "off": false, "ok": false, "act": 1}, {"wd": "śr", "num": "23", "on": false, "off": false, "ok": true, "act": 2}, {"wd": "czw", "num": "24", "on": false, "off": false, "ok": true, "act": 3}, {"wd": "pt", "num": "25", "on": false, "off": false, "ok": false, "act": 4}, {"wd": "sob", "num": "26", "on": false, "off": false, "ok": true, "act": 5}, {"wd": "niedz", "num": "27", "on": true, "off": false, "ok": false, "act": 6}], "rings": [{"key": "food", "label": "Posiłki", "value": "3/5", "more": "0 / 5", "f": 0.6, "color": "#45B5A0", "act": 16}, {"key": "move", "label": "Ruch", "value": "35 min", "more": "0 / 30 min", "f": 1, "color": "#F2702E", "act": 17}, {"key": "water", "label": "Woda", "value": "5/8", "more": "1 / 8 szkl.", "f": 0.62, "color": "#2F9BD6", "act": 18}, {"key": "sleep", "label": "Sen", "value": "7 h 10", "more": "Zapisz sen", "f": 0.92, "color": "#7563E8", "act": 19}, {"key": "grow", "label": "Rozwój", "value": "2/3", "more": "0 / 3", "f": 0.67, "color": "#F2A0BF", "act": 20}], "plus": [{"label": "Posiłek", "key": "food", "act": 7}, {"label": "Ruch", "key": "move", "act": 8}, {"label": "Woda, +1", "key": "water", "act": 9}, {"label": "Oddech", "key": "calm", "act": 10}, {"label": "Sen", "key": "sleep", "act": 11}, {"label": "Trening", "key": "train", "act": 12}], "cards": [{"key": "train", "small": "Trening", "title": "Wybierz dni i godzinę. O resztę zadba przypomnienie.", "text": "", "buttons": [{"label": "Zaplanuj ruch", "act": 21}], "links": []}, {"key": "grow", "small": "Krok na dziś", "title": "Jeśli wrócę z pracy, to od razu zakładam buty.", "text": "Mogę wrócić do celu po przerwie.", "buttons": [{"label": "Jak poszło?", "act": 22}], "links": [{"label": "Konsekwencja: tydzień 5 z 9", "act": 22}]}, {"key": "word", "small": "Dobre słowo", "title": "Pierwszy krok zrobiony. Następny będzie lżejszy.", "text": "Za: 1 szklanka wody", "buttons": [{"label": "Zachowaj", "act": 23}], "links": []}], "tabs": [{"key": "home", "label": "Dziś", "act": 24}, {"key": "food", "label": "Posiłki", "act": 25}, {"key": "quick", "label": "Dodaj", "act": 26}, {"key": "club", "label": "Poziom", "act": 27}, {"key": "more", "label": "Więcej", "act": 28}]}
"""#
}
#endif
