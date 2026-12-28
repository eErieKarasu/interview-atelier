import XCTest

extension XCUIApplication {
    @MainActor func addQuestion(_ text: String, using button: String = "添加题目") {
        XCTAssertTrue(buttons[button].waitForExistence(timeout: 8))
        buttons[button].tap()
        let title = descendants(matching: .any)["question-title"].firstMatch
        XCTAssertTrue(title.waitForExistence(timeout: 4))
        title.tap()
        title.typeText(text)
        buttons["保存"].tap()
        XCTAssertTrue(staticTexts[text].waitForExistence(timeout: 4))
    }
}

final class WorkflowTests: XCTestCase {
    @MainActor func testLibraryAndDetail() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments = ["-ephemeral", "-AppleLanguages", "(zh-Hans)"]
        app.launch()
        app.addQuestion("What is Swift?")
        app.staticTexts["What is Swift?"].tap()
        XCTAssertTrue(app.buttons["编辑"].waitForExistence(timeout: 4))
        app.buttons["练习这道题"].tap()
        XCTAssertTrue(app.buttons["关闭"].waitForExistence(timeout: 4))
        app.buttons["关闭"].tap()
        app.buttons["编辑"].tap()
        XCTAssertTrue(app.buttons["管理分类"].waitForExistence(timeout: 4))
        app.buttons["取消"].tap()
        app.buttons["删除"].tap()
        app.buttons["删除题目"].tap()
        XCTAssertTrue(app.buttons["添加题目"].waitForExistence(timeout: 4))
        app.tabBars.buttons["设置"].tap()
        app.buttons["模型设置"].tap()
        XCTAssertTrue(app.buttons["测试连接"].waitForExistence(timeout: 4))
    }

    @MainActor func testOfflinePractice() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments = ["-ephemeral", "-AppleLanguages", "(zh-Hans)"]
        app.launch()
        app.addQuestion("What is Swift?")
        app.tabBars.buttons["练习"].tap()
        app.buttons["随机抽一题"].tap()
        let answer = app.descendants(matching: .any)["candidate-answer"].firstMatch
        XCTAssertTrue(answer.waitForExistence(timeout: 4))
        answer.tap()
        answer.typeText("A programming language.")
        if app.buttons["收起键盘"].exists { app.buttons["收起键盘"].tap() }
        app.buttons["保存练习"].tap()
        XCTAssertTrue(app.staticTexts["我的回答"].waitForExistence(timeout: 5))
        app.buttons["完成"].tap()
        app.tabBars.buttons["记录"].tap()
        XCTAssertTrue(app.staticTexts["未评分"].waitForExistence(timeout: 4))
        app.staticTexts["未评分"].tap()
        XCTAssertTrue(app.staticTexts["A programming language."].waitForExistence(timeout: 4))
    }
}
