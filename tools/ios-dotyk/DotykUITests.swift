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

    /// Prawdziwy serwer kont i pęk kluczy: błędne hasło musi dać odpowiedź serwera, a nie „brak połączenia”.
    func testALogowanie() {
        continueAfterFailure = true
        app.launchArguments = ["-AppleLanguages", "(pl)", "-AppleLocale", "pl_PL"]
        app.launch()
        XCTAssertTrue(element("Mam już konto").waitForExistence(timeout: 60), "ekran startowy")
        // Przycisk jest aktywny, gdy aplikacja sprawdzi zapisaną sesję.
        sleep(6)
        shot("0b-start")
        app.buttons["Mam już konto"].firstMatch.tap()
        let form = app.webViews.secureTextFields.firstMatch.waitForExistence(timeout: 25)
        shot("0c-formularz")
        if !form { print("EKRAN: " + app.webViews.staticTexts.allElementsBoundByIndex.prefix(25).map { $0.label }.joined(separator: " | ")) }
        XCTAssertTrue(form, "formularz logowania")
        guard form else { return }
        let mail = app.webViews.textFields.firstMatch
        mail.tap()
        sleep(3)
        mail.typeText("symulator@example.com")
        let password = app.webViews.secureTextFields.firstMatch
        password.tap()
        sleep(2)
        password.typeText("zle-haslo-testowe\n")
        let answer = element("Nieprawidłowy e-mail lub hasło")
        let ok = answer.waitForExistence(timeout: 40)
        shot("0a-logowanie")
        XCTAssertTrue(ok, "serwer odpowiada na logowanie")
        app.terminate()
    }

    func testSlimakIKolor() {
        continueAfterFailure = true
        app.launchArguments = ["-AppleLanguages", "(pl)", "-AppleLocale", "pl_PL", "-VitaUpTestProfile", "Kasia"]
        app.launch()
        XCTAssertTrue(element("Co teraz?").waitForExistence(timeout: 90), "ekran Dziś")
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
        element("Zmień kolor").tap()
        sleep(1)
        shot("6-kolory")
        // Przyciski z zaznaczeniem iOS zgłasza jako przełączniki, dlatego szukamy po samej nazwie.
        XCTAssertTrue(element("Błękit").waitForExistence(timeout: 5), "lista kolorów")
        element("Błękit").tap()
        sleep(1)
        shot("7-blekit")

        // Plan na jutro z paska dni. Zrzut w trakcie przewijania pokazuje, czy tło pod zegarem zostaje u góry.
        app.buttons["Dziś"].firstMatch.tap()
        XCTAssertTrue(element("Co teraz?").waitForExistence(timeout: 8))
        element("zaplanować posiłki").tap()
        XCTAssertTrue(element("Jutro").waitForExistence(timeout: 8), "plan posiłków na jutro")
        sleep(1)
        shot("7a-plan")
        app.buttons["Wybierz danie"].firstMatch.tap()
        sleep(2)
        app.swipeUp(velocity: .slow)
        shot("7b-plan-przewijanie")
        app.swipeUp()
        app.swipeDown(velocity: .fast)
        sleep(1)
        shot("7c-plan-koniec")
    }

    /// Prawdziwy formularz i klawiatura: nowe imię zakłada nowy profil, a poprzedni zostaje na liście.
    func testZNowyProfil() {
        continueAfterFailure = false
        app.launchArguments = ["-AppleLanguages", "(pl)", "-AppleLocale", "pl_PL"]
        app.launch()
        // Po ponownym uruchomieniu profil otwiera się sam. Jeśli system wyczyścił pamięć strony, czeka na liście.
        let start = Date()
        while !element("Co teraz?").exists, !element("Na tym telefonie").exists, Date().timeIntervalSince(start) < 90 { sleep(1) }
        shot("8-restart")
        if !element("Co teraz?").exists { element("Kasia").tap() }
        XCTAssertTrue(element("Co teraz?").waitForExistence(timeout: 10), "profil z poprzedniego testu")
        element("Ustawienia i profile").tap()
        XCTAssertTrue(element("Wyloguj się lub zmień profil").waitForExistence(timeout: 10), "karta konta w ustawieniach")
        shot("8a-ustawienia")
        element("Wyloguj się lub zmień profil").tap()
        XCTAssertTrue(element("Na tym telefonie").waitForExistence(timeout: 10), "lista profili")
        XCTAssertTrue(element("Utwórz konto").exists, "Utwórz konto na starcie")
        shot("9-start")
        app.swipeUp()
        sleep(1)
        element("Chłopiec").tap()
        let field = app.webViews.textFields.firstMatch
        field.tap()
        sleep(3)
        field.typeText("Olek")
        sleep(1)
        shot("9a-imie")
        field.typeText("\n")
        XCTAssertTrue(element("Zaczynam").waitForExistence(timeout: 10), "krok 2")
        element("Zaczynam").tap()
        XCTAssertTrue(element("Co teraz?").waitForExistence(timeout: 15), "ekran Dziś")
        sleep(1)
        shot("9b-olek")
        XCTAssertTrue(element("Olek").exists, "otwiera się nowy profil")
        XCTAssertFalse(element("Kasia").exists, "nie otwiera się stary profil")
    }
}
