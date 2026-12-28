import XCTest

@MainActor
final class PresentationTests: XCTestCase {
    private func capture(_ name: String) {
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    func testReadingAndWriting() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments = ["-ephemeral", "-AppleLanguages", "(zh-Hans)"]
        app.launch()
        app.addQuestion("What do you build?")
        capture("Library")
        app.staticTexts["What do you build?"].tap()
        XCTAssertTrue(app.buttons["练习这道题"].waitForExistence(timeout: 4))
        capture("Detail")
        app.buttons["练习这道题"].tap()
        let field = app.descendants(matching: .any)["candidate-answer"].firstMatch
        XCTAssertTrue(field.waitForExistence(timeout: 4))
        capture("Writing")
        field.tap()
        field.typeText("I build tools for designers and developers.")
        capture("Input")
        XCTAssertTrue(app.buttons["保存练习"].isHittable)
        app.buttons["保存练习"].tap()
        XCTAssertTrue(app.buttons["完成"].waitForExistence(timeout: 4))
        capture("Review")
        app.buttons["完成"].tap()
        for (tab, name) in [("练习", "Practice"), ("记录", "History"), ("设置", "Settings")] {
            app.tabBars.buttons[tab].tap()
            capture(name)
        }
    }

    func testFilterAndSearch() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments = ["-ephemeral", "-AppleLanguages", "(zh-Hans)"]
        app.launch()
        app.addQuestion("What is Swift?")
        app.buttons["管理分类"].tap()
        let name = app.textFields["分类名称"]
        name.tap()
        name.typeText("React")
        app.buttons["添加"].tap()
        app.buttons["完成"].tap()
        let picker = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", "全部分类")).firstMatch
        XCTAssertTrue(picker.waitForExistence(timeout: 5))
        picker.tap()
        app.buttons["React"].tap()
        app.addQuestion("What is useEffect?", using: "新增题目")
        app.addQuestion("What is useState?", using: "新增题目")
        XCTAssertTrue(app.staticTexts["共 2 题"].waitForExistence(timeout: 3))
        let search = app.searchFields.firstMatch
        search.tap()
        search.typeText("useEffect")
        XCTAssertTrue(app.staticTexts["共 1 题"].waitForExistence(timeout: 3))
        search.typeText("none")
        XCTAssertTrue(app.buttons["显示全部题目"].waitForExistence(timeout: 3))
        app.buttons["显示全部题目"].tap()
        XCTAssertTrue(app.staticTexts["共 3 题"].waitForExistence(timeout: 3))
    }
}
