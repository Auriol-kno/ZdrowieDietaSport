import SwiftUI
import Capacitor

@main
struct CapacitorApp: App {
    @Environment(\.scenePhase) private var scenePhase
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate

    @ViewBuilder private var root: some View {
        #if DEBUG
        if DayPreview.clock {
            ClockSheet(hour: 6, minute: 20, alarm: true) { _ in }
        } else if let preview = DayPreview.screen {
            preview
        } else {
            CapacitorView().ignoresSafeArea().onAppear { DayPreview.startLocal() }
        }
        #else
        // Cały ekran: odstępy od zegara i dolnej kreski ustawia CSS (safe-area-inset).
        CapacitorView().ignoresSafeArea()
        #endif
    }

    var body: some Scene {
        WindowGroup {
            ZStack {
                root
                if scenePhase != .active {
                    Color(.systemBackground).ignoresSafeArea()
                    Text("VitaUp").font(.title2.bold())
                }
            }
                .onOpenURL { url in
                    SceneDelegateProxy.shared.handle(openURL: url)
                }
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    SceneDelegateProxy.shared.handle(userActivity: activity)
                }
        }
    }
}
