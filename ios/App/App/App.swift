import SwiftUI
import Capacitor

@main
struct CapacitorApp: App {
    @Environment(\.scenePhase) private var scenePhase
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate

    var body: some Scene {
        WindowGroup {
            ZStack {
                CapacitorView()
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
