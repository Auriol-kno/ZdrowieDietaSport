import XCTest

/// Profil bez konta na czystej instalacji: ślimak pod palcem i kolor aplikacji.
final class DotykUITests: XCTestCase {
    private let app = XCUIApplication(bundleIdentifier: "pl.knoflow.vitaup")

    private func shot(_ name: String) {
        let image = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        image.name = name
        image.lifetime = .keepAlways
        add(image)
    }

    private var opened: XCUIElement { app.buttons.matching(NSPredicate(format: "label CONTAINS 'Otwórz'")).firstMatch }
    private func element(_ text: String) -> XCUIElement { app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch }

    /// Punkt ślimaka w układzie 390 × 372 liczony od przycisku „+” w środku (214, 186).
    private func ring(_ x: CGFloat, _ y: CGFloat) -> XCUICoordinate {
        let plus = element("Co teraz?").frame, k = (app.frame.width - 58) / 390
        return app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: plus.midX + (x - 214) * k, dy: plus.midY + (y - 186) * k))
    }

    func testSlimakIKolor() {
        continueAfterFailure = true
        app.launchArguments = ["-AppleLanguages", "(pl)", "-AppleLocale", "pl_PL"]
        app.launch()
        if !element("Co teraz?").waitForExistence(timeout: 40) {
            shot("0-start")
            element("Dziewczyna").tap()
            let field = app.webViews.textFields.firstMatch
            // Wolny symulator potrzebuje czasu na klawiaturę.
            for _ in 0..<4 {
                field.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
                if app.keyboards.firstMatch.waitForExistence(timeout: 12) { break }
            }
            shot("0-imie")
            sleep(2)
            app.typeText("Kasia\n")
            if !element("Zaczynam").waitForExistence(timeout: 6) { element("Dalej").tap() }
            XCTAssertTrue(element("Zaczynam").waitForExistence(timeout: 10), "drugi krok startu")
            element("Zaczynam").tap()
        }
        XCTAssertTrue(element("Co teraz?").waitForExistence(timeout: 20), "ekran Dziś")
        sleep(2)
        shot("1-dzis")

        ring(100, 60).tap()
        XCTAssertTrue(opened.waitForExistence(timeout: 4), "dotknięcie wybiera tor")
        XCTAssertTrue(opened.label.contains("Ruch"), "wybrany jest Ruch, jest: \(opened.exists ? opened.label : "nic")")
        sleep(1)
        shot("2-wybrany")

        ring(100, 60).tap()
        XCTAssertTrue(element("Co teraz?").waitForNonExistence(timeout: 5), "drugie dotknięcie otwiera dział")
        shot("3-dzial")
        app.buttons["Dziś"].firstMatch.tap()
        XCTAssertTrue(element("Co teraz?").waitForExistence(timeout: 8))
        sleep(1)

        let top = element("Co teraz?").frame.midY
        ring(300, 260).press(forDuration: 0.05, thenDragTo: ring(300, 60))
        sleep(1)
        XCTAssertLessThan(element("Co teraz?").frame.midY, top - 60, "palec na ślimaku przewija ekran")
        XCTAssertFalse(opened.exists, "przewijanie niczego nie wybiera")
        shot("4-przewijanie")

        let before = element("Co teraz?").frame.midY
        ring(330, 186).press(forDuration: 0.6, thenDragTo: ring(275, 186))
        sleep(1)
        XCTAssertTrue(opened.exists, "przytrzymanie i puszczenie wybiera tor")
        XCTAssertEqual(element("Co teraz?").frame.midY, before, accuracy: 12, "przytrzymanie nie przewija")
        shot("5-przytrzymanie")

        app.swipeDown(velocity: .fast)
        app.swipeDown(velocity: .fast)
        sleep(1)
        app.buttons.matching(NSPredicate(format: "label CONTAINS 'Zmień kolor'")).firstMatch.tap()
        XCTAssertTrue(app.buttons["Błękit"].waitForExistence(timeout: 5), "lista kolorów")
        app.buttons["Błękit"].firstMatch.tap()
        sleep(1)
        shot("6-blekit")
    }
}
