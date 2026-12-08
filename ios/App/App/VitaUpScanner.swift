import AVFoundation
import Capacitor
import UIKit
import VisionKit

@objc(VitaUpScanner)
public final class VitaUpScanner: CAPPlugin, CAPBridgedPlugin, DataScannerViewControllerDelegate {
    public let identifier = "VitaUpScanner"
    public let jsName = "VitaUpScanner"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "scan", returnType: CAPPluginReturnPromise)]

    private var pending: CAPPluginCall?
    private var scanner: DataScannerViewController?

    @objc public func scan(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.pending == nil, DataScannerViewController.isSupported else {
                call.reject("QR scanner unavailable")
                return
            }
            self.pending = call
            if AVCaptureDevice.authorizationStatus(for: .video) == .notDetermined {
                AVCaptureDevice.requestAccess(for: .video) { granted in
                    DispatchQueue.main.async { self.showScanner(granted: granted) }
                }
            } else {
                self.showScanner(granted: AVCaptureDevice.authorizationStatus(for: .video) == .authorized)
            }
        }
    }

    @MainActor private func showScanner(granted: Bool) {
        guard let call = pending, granted, DataScannerViewController.isAvailable,
              let presenter = bridge?.viewController, presenter.presentedViewController == nil else {
            finish(error: "QR scanner unavailable")
            return
        }
        let next = DataScannerViewController(recognizedDataTypes: [.barcode(symbologies: [.qr])],
            qualityLevel: .balanced, recognizesMultipleItems: false, isHighFrameRateTrackingEnabled: false,
            isPinchToZoomEnabled: true, isGuidanceEnabled: true, isHighlightingEnabled: true)
        scanner = next
        next.delegate = self
        next.title = call.getString("title") ?? "VitaUp"
        next.navigationItem.leftBarButtonItem = UIBarButtonItem(title: call.getString("cancel") ?? "Anuluj",
            style: .plain, target: self, action: #selector(cancelScan))
        let navigation = UINavigationController(rootViewController: next)
        navigation.modalPresentationStyle = .fullScreen
        presenter.present(navigation, animated: true) { [weak self] in
            do { try next.startScanning() }
            catch { self?.finish(error: "QR scanner unavailable") }
        }
    }

    @MainActor @objc private func cancelScan() { finish() }

    @MainActor private func finish(code: String? = nil, error: String? = nil) {
        guard let call = pending else { return }
        pending = nil
        scanner?.stopScanning()
        let navigation = scanner?.navigationController
        scanner = nil
        let complete = {
            if let error = error { call.reject(error) }
            else if let code = code { call.resolve(["code": code]) }
            else { call.resolve() }
        }
        if let navigation = navigation { navigation.dismiss(animated: true, completion: complete) }
        else { complete() }
    }

    public func dataScanner(_ dataScanner: DataScannerViewController, didAdd addedItems: [RecognizedItem], allItems: [RecognizedItem]) {
        for item in addedItems {
            if case let .barcode(barcode) = item, let payload = barcode.payloadStringValue,
               payload.range(of: "^VITAUP:[0-9a-f]{32}$", options: .regularExpression) != nil {
                DispatchQueue.main.async { self.finish(code: payload) }
                return
            }
        }
    }

    public func dataScanner(_ dataScanner: DataScannerViewController, becameUnavailableWithError error: DataScannerViewController.ScanningUnavailable) {
        DispatchQueue.main.async { self.finish(error: "QR scanner unavailable") }
    }
}
