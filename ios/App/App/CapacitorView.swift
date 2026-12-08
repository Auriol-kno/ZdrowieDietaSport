import SwiftUI
import Capacitor
import Security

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
            call.resolve()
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
