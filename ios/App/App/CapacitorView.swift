import SwiftUI
import Capacitor
import Security
import UIKit
import UserNotifications

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        VitaUpViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

final class VitaUpViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(VitaUpKeychain())
        bridge?.registerPluginInstance(VitaUpScanner())
        bridge?.registerPluginInstance(VitaUpBackup())
        bridge?.registerPluginInstance(VitaUpPrint())
        bridge?.registerPluginInstance(VitaUpAlarm())
        bridge?.registerPluginInstance(VitaUpNative())
    }
}

@objc(VitaUpKeychain)
public final class VitaUpKeychain: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "VitaUpKeychain"
    public let jsName = "VitaUpKeychain"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise)
    ]

    private func query(_ call: CAPPluginCall) -> [String: Any]? {
        guard let key = call.getString("key"), key == "vitaup.auth" || key.hasPrefix("vitaup.auth-") || key == "vitaup.child-device" else {
            call.reject("Invalid session key")
            return nil
        }
        let service = (Bundle.main.bundleIdentifier ?? "pl.knoflow.vitaup") + ".supabase"
        return [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: key
        ]
    }

    @objc public func get(_ call: CAPPluginCall) {
        guard var query = query(call) else { return }
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var item: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &item)
        if status == errSecItemNotFound {
            call.resolve(["value": NSNull()])
        } else if status == errSecSuccess, let data = item as? Data, let value = String(data: data, encoding: .utf8) {
            call.resolve(["value": value])
        } else {
            call.reject("Keychain read failed", String(status))
        }
    }

    @objc public func set(_ call: CAPPluginCall) {
        guard let query = query(call) else { return }
        guard let value = call.getString("value") else {
            call.reject("Missing session value")
            return
        }
        let data = Data(value.utf8)
        let updated = SecItemUpdate(query as CFDictionary, [kSecValueData as String: data] as CFDictionary)
        let status: OSStatus
        if updated == errSecItemNotFound {
            var item = query
            item[kSecValueData as String] = data
            item[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
            status = SecItemAdd(item as CFDictionary, nil)
        } else {
            status = updated
        }
        if status == errSecSuccess { call.resolve() }
        else { call.reject("Keychain write failed", String(status)) }
    }

    @objc public func remove(_ call: CAPPluginCall) {
        guard let query = query(call) else { return }
        let status = SecItemDelete(query as CFDictionary)
        if status == errSecSuccess || status == errSecItemNotFound { call.resolve() }
        else { call.reject("Keychain removal failed", String(status)) }
    }
}


@objc(VitaUpPrint)
public final class VitaUpPrint: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "VitaUpPrint"
    public let jsName = "VitaUpPrint"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "present", returnType: CAPPluginReturnPromise)
    ]

    @objc public func present(_ call: CAPPluginCall) {
        guard let html = call.getString("html") else { call.reject("Missing report"); return }
        DispatchQueue.main.async {
            guard UIPrintInteractionController.isPrintingAvailable, let view = self.bridge?.viewController?.view else {
                call.reject("Printing unavailable"); return
            }
            let printer = UIPrintInteractionController.shared
            let info = UIPrintInfo(dictionary: nil)
            info.jobName = "VitaUp"
            info.outputType = .general
            printer.printInfo = info
            printer.printFormatter = UIMarkupTextPrintFormatter(markupText: html)
            let anchor = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
            if !printer.present(from: anchor, in: view, animated: true, completionHandler: { _, _, error in
                printer.printFormatter = nil
                if let error = error { call.reject(error.localizedDescription) } else { call.resolve() }
            }) { call.reject("Printing unavailable") }
        }
    }
}

@objc(VitaUpBackup)
public final class VitaUpBackup: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "VitaUpBackup"
    public let jsName = "VitaUpBackup"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "export", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveLocal", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "readLocal", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "removeLocal", returnType: CAPPluginReturnPromise)
    ]

    private func localFile() throws -> URL {
        let folder = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("VitaUp", isDirectory: true)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        var excludedFolder = folder
        try excludedFolder.setResourceValues(values)
        return folder.appendingPathComponent("local-journal.json")
    }

    @objc public func saveLocal(_ call: CAPPluginCall) {
        guard let json = call.getString("json"), let data = json.data(using: .utf8),
              data.count <= 20 * 1024 * 1024,
              let value = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              value["format"] as? Int == 1, value["state"] is [String: Any] else {
            call.reject("Nieprawidłowy lokalny dziennik JSON.")
            return
        }
        DispatchQueue.global(qos: .utility).async {
            do {
                let file = try self.localFile()
                try data.write(to: file, options: [.atomic, .completeFileProtection])
                call.resolve()
            } catch { call.reject("Nie udało się zapisać lokalnego pliku.") }
        }
    }

    @objc public func readLocal(_ call: CAPPluginCall) {
        DispatchQueue.global(qos: .utility).async {
            do {
                let file = try self.localFile()
                guard FileManager.default.fileExists(atPath: file.path) else {
                    call.resolve(["json": NSNull()]); return
                }
                let data = try Data(contentsOf: file)
                guard data.count <= 20 * 1024 * 1024, let json = String(data: data, encoding: .utf8) else {
                    call.reject("Lokalny plik jest nieprawidłowy."); return
                }
                call.resolve(["json": json])
            } catch { call.reject("Nie można odczytać lokalnego pliku.") }
        }
    }

    @objc public func removeLocal(_ call: CAPPluginCall) {
        DispatchQueue.global(qos: .utility).async {
            do {
                let file = try self.localFile()
                if FileManager.default.fileExists(atPath: file.path) { try FileManager.default.removeItem(at: file) }
                call.resolve()
            } catch { call.reject("Nie udało się usunąć lokalnego pliku.") }
        }
    }

    @objc public func export(_ call: CAPPluginCall) {
        guard let json = call.getString("json"), let data = json.data(using: .utf8),
              data.count <= 20 * 1024 * 1024,
              (try? JSONSerialization.jsonObject(with: data)) != nil else {
            call.reject("Nieprawidłowa kopia JSON lub rozmiar powyżej 20 MB.")
            return
        }
        DispatchQueue.main.async {
            guard let presenter = self.bridge?.viewController, presenter.presentedViewController == nil else {
                call.reject("Zamknij otwarte okno i spróbuj ponownie.")
                return
            }
            let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
            do {
                try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
                let file = directory.appendingPathComponent("VitaUp-backup.json")
                try data.write(to: file, options: [.atomic, .completeFileProtection])
                let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
                sheet.popoverPresentationController?.sourceView = presenter.view
                sheet.popoverPresentationController?.sourceRect = CGRect(x: presenter.view.bounds.midX, y: presenter.view.bounds.midY, width: 1, height: 1)
                sheet.completionWithItemsHandler = { _, completed, _, error in
                    try? FileManager.default.removeItem(at: directory)
                    if let error = error { call.reject(error.localizedDescription) }
                    else { call.resolve(["completed": completed]) }
                }
                presenter.present(sheet, animated: true)
            } catch {
                try? FileManager.default.removeItem(at: directory)
                call.reject("Nie udało się przygotować pliku kopii.")
            }
        }
    }
}

/// Budzik z panelu snu: jedno powtarzalne powiadomienie dziennie.
/// Nie korzysta z zewnętrznych pakietów, więc nie zmienia zależności projektu.
@objc(VitaUpAlarm)
public final class VitaUpAlarm: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "VitaUpAlarm"
    public let jsName = "VitaUpAlarm"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancel", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setMeals", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancelMeals", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setPlan", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancelPlan", returnType: CAPPluginReturnPromise)
    ]

    private let requestId = "vitaup.wake"
    private let mealPrefix = "vitaup.meal." 
    private let planPrefix = "vitaup.plan."

    @objc public func set(_ call: CAPPluginCall) {
        guard let hour = call.getInt("hour"), let minute = call.getInt("minute"),
              (0...23).contains(hour), (0...59).contains(minute) else {
            call.reject("Invalid time")
            return
        }
        let title = call.getString("title") ?? "VitaUp"
        let body = call.getString("body") ?? "Pora wstawać"
        let center = UNUserNotificationCenter.current()
        center.requestAuthorization(options: [.alert, .sound]) { granted, error in
            if let error = error {
                call.reject("Notification permission failed", nil, error)
                return
            }
            guard granted else {
                call.resolve(["granted": false])
                return
            }
            let content = UNMutableNotificationContent()
            content.title = title
            content.body = body
            content.sound = .default
            var components = DateComponents()
            components.hour = hour
            components.minute = minute
            let trigger = UNCalendarNotificationTrigger(dateMatching: components, repeats: true)
            center.removePendingNotificationRequests(withIdentifiers: [self.requestId])
            let notify = {
                center.add(UNNotificationRequest(identifier: self.requestId, content: content, trigger: trigger)) { addError in
                    if let addError = addError { call.reject("Alarm failed", nil, addError) }
                    else { call.resolve(["granted": true]) }
                }
            }
            WakeUp.allowed(ask: true) { ok in
                guard ok else { return notify() }
                WakeUp.setMorning(hour: hour, minute: minute, title: title) { done in
                    if done { call.resolve(["granted": true, "alarm": true]) } else { notify() }
                }
            }
        }
    }

    /// Przypomnienia o porach posiłków: codziennie o tej samej godzinie, jedno na posiłek.
    @objc public func setMeals(_ call: CAPPluginCall) {
        let meals = call.getArray("meals", JSObject.self) ?? []
        let silent = call.getBool("silent") ?? false
        let center = UNUserNotificationCenter.current()
        center.requestAuthorization(options: [.alert, .sound]) { granted, error in
            if let error = error {
                call.reject("Notification permission failed", nil, error)
                return
            }
            guard granted else {
                call.resolve(["granted": false])
                return
            }
            self.removeMealRequests(center) {
                var added = 0
                for meal in meals {
                    guard let key = meal["key"] as? String,
                          let hour = meal["hour"] as? Int, let minute = meal["minute"] as? Int,
                          (0...23).contains(hour), (0...59).contains(minute) else { continue }
                    let content = UNMutableNotificationContent()
                    content.title = (meal["title"] as? String) ?? "VitaUp"
                    content.body = (meal["body"] as? String) ?? "Pora na posiłek"
                    content.sound = silent ? nil : .default
                    var components = DateComponents()
                    components.hour = hour
                    components.minute = minute
                    let trigger = UNCalendarNotificationTrigger(dateMatching: components, repeats: true)
                    let id = self.mealPrefix + key
                    center.add(UNNotificationRequest(identifier: id, content: content, trigger: trigger))
                    added += 1
                }
                call.resolve(["granted": true, "count": added])
            }
        }
    }

    @objc public func cancelMeals(_ call: CAPPluginCall) {
        removeMealRequests(UNUserNotificationCenter.current()) { call.resolve(["ok": true]) }
    }

    /// Przypomnienia osobistego profilu (trening, woda, MOTIVA): jednorazowe, na konkretną datę.
    /// O zgodę pytamy tylko przy ask = true, czyli po włączeniu przypomnienia przez użytkownika.
    @objc public func setPlan(_ call: CAPPluginCall) {
        let items = call.getArray("items", JSObject.self) ?? []
        let ask = call.getBool("ask") ?? false
        let center = UNUserNotificationCenter.current()
        let alarms = items.filter { ($0["alarm"] as? Bool) == true }
        let schedule: (Bool) -> Void = { granted in
            WakeUp.allowed(ask: ask && !alarms.isEmpty) { ring in
            let wake: [WakeUp.Item] = ring ? alarms.compactMap { item in
                var c = DateComponents()
                c.year = item["year"] as? Int
                c.month = item["month"] as? Int
                c.day = item["day"] as? Int
                c.hour = item["hour"] as? Int
                c.minute = item["minute"] as? Int
                guard let date = Calendar.current.date(from: c), date > Date() else { return nil }
                return WakeUp.Item(title: (item["title"] as? String) ?? "VitaUp", date: date)
            } : []
            WakeUp.replace(wake) {
            let items = ring ? items.filter { ($0["alarm"] as? Bool) != true } : items
            self.removePlanRequests(center) {
                guard granted else {
                    call.resolve(["granted": false])
                    return
                }
                var added = 0
                for item in items.prefix(50) {
                    guard let id = item["id"] as? String,
                          let year = item["year"] as? Int, let month = item["month"] as? Int, let day = item["day"] as? Int,
                          let hour = item["hour"] as? Int, let minute = item["minute"] as? Int,
                          (0...23).contains(hour), (0...59).contains(minute) else { continue }
                    let content = UNMutableNotificationContent()
                    content.title = (item["title"] as? String) ?? "VitaUp"
                    content.body = (item["body"] as? String) ?? ""
                    content.sound = .default
                    var components = DateComponents()
                    components.year = year
                    components.month = month
                    components.day = day
                    components.hour = hour
                    components.minute = minute
                    components.second = (item["second"] as? Int) ?? 0
                    let trigger = UNCalendarNotificationTrigger(dateMatching: components, repeats: false)
                    center.add(UNNotificationRequest(identifier: self.planPrefix + id, content: content, trigger: trigger))
                    added += 1
                }
                call.resolve(["granted": true, "count": added, "alarms": wake.count])
            }
            }
            }
        }
        if ask && !items.isEmpty {
            center.requestAuthorization(options: [.alert, .sound]) { granted, error in
                if let error = error {
                    call.reject("Notification permission failed", nil, error)
                    return
                }
                schedule(granted)
            }
        } else {
            center.getNotificationSettings { settings in
                schedule(settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional)
            }
        }
    }

    @objc public func cancelPlan(_ call: CAPPluginCall) {
        WakeUp.replace([]) {
            self.removePlanRequests(UNUserNotificationCenter.current()) { call.resolve(["ok": true]) }
        }
    }

    private func removePlanRequests(_ center: UNUserNotificationCenter, done: @escaping () -> Void) {
        center.getPendingNotificationRequests { requests in
            let ids = requests.map { $0.identifier }.filter { $0.hasPrefix(self.planPrefix) }
            if !ids.isEmpty { center.removePendingNotificationRequests(withIdentifiers: ids) }
            done()
        }
    }

    private func removeMealRequests(_ center: UNUserNotificationCenter, done: @escaping () -> Void) {
        center.getPendingNotificationRequests { requests in
            let ids = requests.map { $0.identifier }.filter { $0.hasPrefix(self.mealPrefix) }
            if !ids.isEmpty { center.removePendingNotificationRequests(withIdentifiers: ids) }
            done()
        }
    }

    @objc public func cancel(_ call: CAPPluginCall) {
        WakeUp.cancelMorning()
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [requestId])
        call.resolve()
    }

    @objc public func status(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().getPendingNotificationRequests { requests in
            call.resolve(["set": WakeUp.hasMorning() || requests.contains { $0.identifier == self.requestId }])
        }
    }
}

