//
//  ManagerV43UITests.swift
//  AiStroykaManagerUITests
//

import XCTest

final class ManagerV43UITests: XCTestCase {
    private var readyCaptureNames = Set<String>()

    override func setUp() {
        super.setUp()
        readyCaptureNames.removeAll()
        addUIInterruptionMonitor(withDescription: "System permission dialogs") { alert in
            for title in ["Don’t Allow", "Don't Allow", "Запретить", "Allow Once", "Allow", "Разрешить", "OK", "ОК"] {
                let button = alert.buttons[title]
                if button.exists {
                    button.tap()
                    return true
                }
            }
            return false
        }
    }

    func testLoginScreen_v43ContinueAndAppleAreReachable() {
        let app = XCUIApplication()
        app.launchEnvironment["AISTROYKA_UI_TEST"] = "1"
        app.launch()

        XCTAssertTrue(app.textFields["pilot_manager_email"].waitForExistence(timeout: 25))
        XCTAssertTrue(app.buttons["pilot_manager_sign_in"].exists)
        XCTAssertTrue(app.textFields["pilot_manager_password"].exists)
        XCTAssertTrue(app.buttons["pilot_manager_google_sign_in"].waitForExistence(timeout: 5))
        saveShot("01-login")
    }

    func testPreviewCatalog_showsFiveTabs() {
        let app = launchPreviewCatalog()
        XCTAssertTrue(waitForCustomTabs(app), "Preview catalog should open the 5-tab shell")
        XCTAssertTrue(app.buttons["pilot_manager_tab_home"].exists)
        XCTAssertTrue(app.buttons["pilot_manager_tab_projects"].exists)
        XCTAssertTrue(app.buttons["pilot_manager_tab_tasks"].exists)
        XCTAssertTrue(app.buttons["pilot_manager_tab_ai"].exists)
        XCTAssertTrue(app.buttons["pilot_manager_tab_more"].exists)
    }

    func testPreviewCatalog_homeButtonsOpenTasksAndAI() {
        continueAfterFailure = false
        let app = launchPreviewCatalog()
        XCTAssertTrue(waitForCustomTabs(app), "Preview catalog should open the 5-tab shell")
        let allTasks = app.descendants(matching: .any)["pilot_manager_home_all_tasks"].firstMatch
        XCTAssertTrue(allTasks.waitForExistence(timeout: 12), "Home All tasks must be reachable")
        waitUntilHittable(allTasks, timeout: 8)
        if !allTasks.isHittable {
            for _ in 0..<6 {
                app.swipeUp()
                waitUntilHittable(allTasks, timeout: 1)
                if allTasks.isHittable { break }
            }
        }
        XCTAssertTrue(allTasks.isHittable, "Home All tasks must be hittable")
        allTasks.tap()
        XCTAssertTrue(
            app.descendants(matching: .any)["pilot_manager_tasks_ready"].waitForExistence(timeout: 10),
            "Home All tasks must open the tasks tab"
        )

        tapTab(app, "pilot_manager_tab_home")
        XCTAssertTrue(app.buttons["pilot_manager_tab_home"].waitForExistence(timeout: 8))
        let openAI = app.buttons["pilot_manager_home_open_ai"].firstMatch
        // Accessibility can expose an offscreen ScrollView child. Existence alone
        // is not enough: scroll until the actual button is tappable.
        for _ in 0..<8 {
            if openAI.exists && openAI.isHittable { break }
            app.swipeUp()
            waitUntilHittable(openAI, timeout: 1)
        }
        XCTAssertTrue(openAI.exists, "Home AI CTA must be reachable")
        XCTAssertTrue(openAI.isHittable, "Home AI CTA must be visible and hittable")
        openAI.tap()
        XCTAssertTrue(
            app.descendants(matching: .any)["pilot_manager_ai_center"].waitForExistence(timeout: 10),
            "Home AI CTA must open the AI tab"
        )

        tapTab(app, "pilot_manager_tab_home")
        for _ in 0..<4 { app.swipeDown() }
        let bell = app.descendants(matching: .any)["pilot_manager_home_notifications"].firstMatch
        XCTAssertTrue(bell.waitForExistence(timeout: 8), "Home bell must be reachable")
        waitUntilHittable(bell, timeout: 6)
        if bell.isHittable {
            bell.tap()
        } else {
            bell.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        }
        XCTAssertTrue(
            app.descendants(matching: .any)["pilot_manager_notifications"].waitForExistence(timeout: 10),
            "Home bell must open the notifications inbox"
        )
        dismissPresentedInbox(app)

        let profile = app.descendants(matching: .any)["pilot_manager_home_profile"].firstMatch
        XCTAssertTrue(profile.waitForExistence(timeout: 6), "Home profile avatar must be reachable")
        waitUntilHittable(profile, timeout: 4)
        if profile.isHittable {
            profile.tap()
        } else {
            profile.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        }
        XCTAssertTrue(
            app.descendants(matching: .any)["pilot_manager_more_root"].waitForExistence(timeout: 10),
            "Home profile must open the More tab"
        )
    }

    func testPreviewCatalog_moreReportsTeamAndNotifications() {
        let app = launchPreviewCatalog()
        XCTAssertTrue(waitForCustomTabs(app))
        tapTab(app, "pilot_manager_tab_more")

        let reports = app.descendants(matching: .any)["pilot_manager_tab_reports"]
        XCTAssertTrue(reports.waitForExistence(timeout: 10))
        reports.firstMatch.tap()
        XCTAssertTrue(app.navigationBars.firstMatch.waitForExistence(timeout: 10))
        if app.navigationBars.buttons.count > 0 {
            app.navigationBars.buttons.firstMatch.tap()
        }

        let team = app.descendants(matching: .any)["pilot_manager_more_team"].firstMatch
        XCTAssertTrue(team.waitForExistence(timeout: 8), "More → Team must be reachable")
        waitUntilHittable(team, timeout: 4)
        if !team.isHittable { app.swipeUp() }
        tapIfHittable(team)
        XCTAssertTrue(
            app.descendants(matching: .any)["pilot_manager_team"].waitForExistence(timeout: 10),
            "More → Team must open the team overview"
        )
        XCTAssertTrue(
            app.buttons["pilot_manager_worker_contact"].waitForExistence(timeout: 8),
            "Team contact action must be reachable"
        )
        let workerRow = app.descendants(matching: .any)["pilot_manager_worker_demo-ivan"].firstMatch
        waitUntilHittable(workerRow, timeout: 6)
        tapIfHittable(workerRow)
        XCTAssertTrue(
            app.buttons["pilot_manager_worker_assign"].waitForExistence(timeout: 8),
            "Worker profile must expose assign"
        )
        if app.navigationBars.buttons.count > 0 {
            app.navigationBars.buttons.firstMatch.tap()
        }
        if app.navigationBars.buttons.count > 0 {
            app.navigationBars.buttons.firstMatch.tap()
        }

        let notes = app.descendants(matching: .any)["pilot_manager_more_notifications"].firstMatch
        XCTAssertTrue(notes.waitForExistence(timeout: 8), "More → Notifications must be reachable")
        waitUntilHittable(notes, timeout: 4)
        tapIfHittable(notes)
        XCTAssertTrue(
            app.descendants(matching: .any)["pilot_manager_notifications"].waitForExistence(timeout: 10),
            "More → Notifications must open the inbox"
        )
    }

    func testPreviewCatalog_teamAssignOpensCreateTask() {
        continueAfterFailure = false
        let app = launchPreviewCatalog()
        XCTAssertTrue(waitForCustomTabs(app), "Preview catalog should open the 5-tab shell")
        tapTab(app, "pilot_manager_tab_more")
        let team = app.descendants(matching: .any)["pilot_manager_more_team"].firstMatch
        XCTAssertTrue(team.waitForExistence(timeout: 8), "More → Team must be reachable")
        waitUntilHittable(team, timeout: 4)
        if !team.isHittable { app.swipeUp() }
        tapIfHittable(team)
        let workerRow = app.descendants(matching: .any)["pilot_manager_worker_demo-ivan"].firstMatch
        XCTAssertTrue(workerRow.waitForExistence(timeout: 8), "Preview team must list demo-ivan")
        waitUntilHittable(workerRow, timeout: 4)
        tapIfHittable(workerRow)
        let assign = app.buttons["pilot_manager_worker_assign"]
        XCTAssertTrue(assign.waitForExistence(timeout: 8), "Worker profile must expose assign")
        waitUntilHittable(assign, timeout: 4)
        tapIfHittable(assign)
        XCTAssertTrue(
            app.textFields["pilot_manager_create_task_title"].waitForExistence(timeout: 8),
            "Assign must open create-task"
        )
    }

    func testPreviewCatalog_captureCanonScreenshots() throws {
        continueAfterFailure = false
        let app = launchPreviewCatalog()
        XCTAssertTrue(waitForCustomTabs(app))
        dismissNotificationPermissionIfPresent(timeout: 6)
        saveReadyShot("02-home-today", in: app, ready: "pilot_manager_home_open_project")

        tapTab(app, "pilot_manager_tab_projects")
        saveReadyShot("03-project-portfolio", in: app, ready: "pilot_manager_projects_list")
        let firstProject = app.otherElements["pilot_manager_projects_list"]
            .descendants(matching: .any)
            .matching(NSPredicate(format: "identifier BEGINSWITH 'pilot_manager_project_'"))
            .firstMatch
        if firstProject.waitForExistence(timeout: 4), firstProject.isHittable {
            firstProject.tap()
            saveReadyShot("04-project-command-center", in: app, ready: "pilot_manager_project_detail_e2e", loading: "pilot_manager_project_detail_loading")
            if app.navigationBars.buttons.count > 0 { app.navigationBars.buttons.firstMatch.tap() }
        }

        tapTab(app, "pilot_manager_tab_tasks")
        saveReadyShot("05-tasks-list", in: app, ready: "pilot_manager_tasks_search")
        waitUntilHittable(app.buttons["pilot_manager_create_task"], timeout: 12)
        tapIfHittable(app.buttons["pilot_manager_create_task"]) {
            _ = app.textFields["pilot_manager_create_task_title"].waitForExistence(timeout: 8)
                || app.buttons["pilot_manager_create_task_cancel"].waitForExistence(timeout: 4)
            saveReadyShot("06-create-task", in: app, ready: "pilot_manager_create_task_title")
            tapIfHittable(app.buttons["pilot_manager_create_task_cancel"], timeout: 3)
            if app.buttons["pilot_manager_create_task_cancel"].exists {
                app.swipeDown()
            }
        }

        tapTab(app, "pilot_manager_tab_ai")
        saveReadyShot("09-ai-center-risks", in: app, ready: "pilot_manager_ai_risk_demo-rebar")
        tapIfHittable(app.descendants(matching: .any).matching(NSPredicate(format: "identifier BEGINSWITH 'pilot_manager_ai_risk_'")).firstMatch) {
            saveReadyShot("10-ai-risk-detail", in: app, ready: "pilot_manager_record_decision")
            if app.navigationBars.buttons.count > 0 { app.navigationBars.buttons.firstMatch.tap() }
        }

        tapTab(app, "pilot_manager_tab_more")
        saveReadyShot("15-more-menu", in: app, ready: "pilot_manager_more_root")

        tapIfHittable(app.descendants(matching: .any)["pilot_manager_tab_reports"].firstMatch) {
            assertPreviewReviewQueue(app)
            saveReadyShot("07-reports-review-queue", in: app, ready: "pilot_manager_report_demo-report-1")
            tapIfHittable(app.descendants(matching: .any).matching(NSPredicate(format: "identifier BEGINSWITH 'pilot_manager_report_'")).firstMatch) {
                saveReadyShot("08-report-review", in: app, ready: "pilot_manager_review_approve")
                if app.navigationBars.buttons.count > 0 { app.navigationBars.buttons.firstMatch.tap() }
            }
            if app.navigationBars.buttons.count > 0 { app.navigationBars.buttons.firstMatch.tap() }
        }

        openMoreIdentifier(app, "pilot_manager_more_documents")
        saveReadyShot("11-documents-hub", in: app, ready: "pilot_manager_documents_hub", loading: "pilot_manager_documents_loading")
        if app.navigationBars.buttons.count > 0 { app.navigationBars.buttons.firstMatch.tap() }

        openMoreIdentifier(app, "pilot_manager_more_team")
        saveReadyShot("12-team", in: app, ready: "pilot_manager_worker_demo-ivan")
        if app.navigationBars.buttons.count > 0 { app.navigationBars.buttons.firstMatch.tap() }

        openMoreIdentifier(app, "pilot_manager_more_analytics")
        saveReadyShot("13-analytics", in: app, ready: "pilot_manager_analytics", loading: "pilot_manager_analytics_loading")
        if app.navigationBars.buttons.count > 0 { app.navigationBars.buttons.firstMatch.tap() }

        openMoreIdentifier(app, "pilot_manager_more_notifications")
        saveReadyShot("14-notifications", in: app, ready: "pilot_manager_notification_demo-n1")

        let expected = Set([
            "02-home-today", "03-project-portfolio", "05-tasks-list", "06-create-task",
            "07-reports-review-queue", "08-report-review", "09-ai-center-risks", "10-ai-risk-detail",
            "11-documents-hub", "12-team", "13-analytics", "14-notifications", "15-more-menu"
        ])
        XCTAssertTrue(expected.isSubset(of: readyCaptureNames), "Missing ready screenshots: \(expected.subtracting(readyCaptureNames).sorted())")
    }

    func testPreviewCatalog_reviewQueueExcludesReturnedReports() {
        continueAfterFailure = false
        let app = launchPreviewCatalog()
        XCTAssertTrue(waitForCustomTabs(app))
        dismissNotificationPermissionIfPresent(timeout: 6)
        openMoreIdentifier(app, "pilot_manager_tab_reports")
        assertPreviewReviewQueue(app)

        let all = app.descendants(matching: .any)["pilot_manager_reports_queue_all"].firstMatch
        XCTAssertTrue(all.waitForExistence(timeout: 8))
        all.tap()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_manager_report_demo-report-3"].firstMatch.waitForExistence(timeout: 8), "Returned reports must remain available in All")
        XCTAssertTrue(app.descendants(matching: .any)["pilot_manager_report_demo-report-4"].firstMatch.exists, "Approved reports must remain available in All")
    }

    func testLiveAccount_signInAndWalkSurfaces() throws {
        continueAfterFailure = false
        guard let creds = Self.liveCredentials() else {
            throw XCTSkip("Live credentials not provided")
        }
        let app = XCUIApplication()
        app.launchEnvironment["AISTROYKA_UI_TEST"] = "1"
        app.launch()

        let email = app.textFields["pilot_manager_email"]
        XCTAssertTrue(email.waitForExistence(timeout: 25), "Expected login email field")
        email.tap()
        email.typeText(creds.0)
        let password = app.textFields["pilot_manager_password"]
        XCTAssertTrue(password.waitForExistence(timeout: 8), "Expected password field in UI test mode")
        password.tap()
        password.typeText(creds.1)
        saveShot("01-login", live: true)
        app.buttons["pilot_manager_sign_in"].tap()

        let homeTab = app.buttons["pilot_manager_tab_home"]
        XCTAssertTrue(
            homeTab.waitForExistence(timeout: 50)
                || app.staticTexts["pilot_manager_login_error"].exists
                || app.otherElements["pilot_manager_unauthorized"].exists,
            "Expected 5-tab shell after live sign-in"
        )
        if app.staticTexts["pilot_manager_login_error"].exists {
            saveShot("login-error", live: true)
            XCTFail("Live login rejected: \(app.staticTexts["pilot_manager_login_error"].label)")
        }
        if app.otherElements["pilot_manager_unauthorized"].exists {
            saveShot("unauthorized", live: true)
            XCTFail("Live account is not an authorized manager role")
        }
        XCTAssertTrue(homeTab.exists, "Expected 5-tab shell after live sign-in")
        RunLoop.current.run(until: Date().addingTimeInterval(2))
        saveShot("02-home-today", live: true)

        tapIfHittable(app.buttons["pilot_manager_home_open_project"], timeout: 6) {
            _ = app.descendants(matching: .any)["pilot_manager_project_detail_e2e"].waitForExistence(timeout: 12)
                || app.descendants(matching: .any)["pilot_manager_project_detail_loading"].waitForExistence(timeout: 4)
            saveShot("04-project-command-center", live: true)
            if app.navigationBars.buttons.count > 0 { app.navigationBars.buttons.firstMatch.tap() }
        }

        tapTab(app, "pilot_manager_tab_projects")
        _ = app.otherElements["pilot_manager_projects_list"].waitForExistence(timeout: 10)
        saveShot("03-project-portfolio", live: true)
        tapIfHittable(
            app.descendants(matching: .any).matching(NSPredicate(format: "identifier BEGINSWITH 'pilot_manager_project_'")).firstMatch,
            timeout: 6
        ) {
            _ = app.descendants(matching: .any)["pilot_manager_project_detail_e2e"].waitForExistence(timeout: 12)
            saveShot("04-project-command-center", live: true)
            if app.navigationBars.buttons.count > 0 { app.navigationBars.buttons.firstMatch.tap() }
        }

        tapTab(app, "pilot_manager_tab_tasks")
        _ = app.descendants(matching: .any)["pilot_manager_tasks_ready"].waitForExistence(timeout: 16)
        waitUntilHittable(app.descendants(matching: .any)["pilot_manager_create_task"].firstMatch, timeout: 16)
        saveShot("05-tasks-list", live: true)
        tapIfHittable(app.descendants(matching: .any)["pilot_manager_create_task"].firstMatch, timeout: 8) {
            XCTAssertTrue(
                app.textFields["pilot_manager_create_task_title"].waitForExistence(timeout: 10)
                    || app.buttons["pilot_manager_create_task_cancel"].waitForExistence(timeout: 4),
                "Live create-task sheet must not trap the user"
            )
            saveShot("06-create-task", live: true)
            tapIfHittable(app.buttons["pilot_manager_create_task_cancel"], timeout: 4)
            if app.sheets.firstMatch.exists { app.swipeDown() }
            _ = app.descendants(matching: .any)["pilot_manager_tasks_ready"].waitForExistence(timeout: 6)
        }

        tapTab(app, "pilot_manager_tab_ai")
        _ = app.descendants(matching: .any)["pilot_manager_ai_center"].waitForExistence(timeout: 16)
        saveShot("09-ai-center-risks", live: true)
        tapIfHittable(app.descendants(matching: .any).matching(NSPredicate(format: "identifier BEGINSWITH 'pilot_manager_ai_risk_'")).firstMatch) {
            saveShot("10-ai-risk-detail", live: true)
            if app.navigationBars.buttons.count > 0 { app.navigationBars.buttons.firstMatch.tap() }
        }

        tapTab(app, "pilot_manager_tab_more")
        var moreRoot = app.descendants(matching: .any)["pilot_manager_more_root"]
        if !moreRoot.waitForExistence(timeout: 4) {
            tapTab(app, "pilot_manager_tab_more")
            moreRoot = app.descendants(matching: .any)["pilot_manager_more_root"]
        }
        XCTAssertTrue(
            moreRoot.waitForExistence(timeout: 12),
            "More tab must show the profile root after live sign-in"
        )
        saveShot("15-more-menu", live: true)
        tapIfHittable(app.descendants(matching: .any)["pilot_manager_tab_reports"].firstMatch) {
            saveShot("07-reports-review-queue", live: true)
            tapIfHittable(app.descendants(matching: .any).matching(NSPredicate(format: "identifier BEGINSWITH 'pilot_manager_report_'")).firstMatch) {
                saveShot("08-report-review", live: true)
                if app.navigationBars.buttons.count > 0 { app.navigationBars.buttons.firstMatch.tap() }
            }
            if app.navigationBars.buttons.count > 0 { app.navigationBars.buttons.firstMatch.tap() }
        }
        openMoreIdentifier(app, "pilot_manager_more_documents")
        _ = app.descendants(matching: .any)["pilot_manager_documents_hub"].waitForExistence(timeout: 16)
            || app.descendants(matching: .any)["pilot_manager_documents_loading"].waitForExistence(timeout: 4)
        saveShot("11-documents-hub", live: true)
        if app.navigationBars.buttons.count > 0 { app.navigationBars.buttons.firstMatch.tap() }
        openMoreIdentifier(app, "pilot_manager_more_team")
        saveShot("12-team", live: true)
        if app.navigationBars.buttons.count > 0 { app.navigationBars.buttons.firstMatch.tap() }
        openMoreIdentifier(app, "pilot_manager_more_analytics")
        _ = app.descendants(matching: .any)["pilot_manager_analytics"].waitForExistence(timeout: 16)
            || app.descendants(matching: .any)["pilot_manager_analytics_loading"].waitForExistence(timeout: 4)
        saveShot("13-analytics", live: true)
        if app.navigationBars.buttons.count > 0 { app.navigationBars.buttons.firstMatch.tap() }
        openMoreIdentifier(app, "pilot_manager_more_notifications")
        saveShot("14-notifications", live: true)
    }

    private func launchPreviewCatalog() -> XCUIApplication {
        let app = XCUIApplication()
        app.launchEnvironment["AISTROYKA_UI_TEST"] = "1"
        app.launchEnvironment["AISTROYKA_MANAGER_V43_PREVIEW"] = "1"
        app.launchArguments += ["-AISTROYKA_MANAGER_V43_PREVIEW"]
        app.launch()
        return app
    }

    private func waitForCustomTabs(_ app: XCUIApplication) -> Bool {
        app.buttons["pilot_manager_tab_home"].waitForExistence(timeout: 25)
            || app.otherElements["pilot_manager_tab_shell"].waitForExistence(timeout: 2)
            || app.tabBars.firstMatch.waitForExistence(timeout: 2)
    }

    private func dismissPresentedInbox(_ app: XCUIApplication) {
        let close = app.buttons["pilot_manager_inbox_close"]
        if close.waitForExistence(timeout: 3) {
            if close.isHittable {
                close.tap()
            } else {
                close.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
            }
            return
        }
        if app.navigationBars.buttons.count > 0 {
            app.navigationBars.buttons.firstMatch.tap()
            return
        }
        app.swipeDown()
    }

    private func tapTab(_ app: XCUIApplication, _ identifier: String) {
        let button = app.buttons[identifier]
        guard button.waitForExistence(timeout: 6) else { return }
        if button.isHittable {
            button.tap()
        } else {
            button.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        }
    }

    private func tapIfHittable(_ element: XCUIElement, timeout: TimeInterval = 4, then body: () -> Void = {}) {
        guard element.waitForExistence(timeout: timeout), element.isHittable else { return }
        element.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        body()
    }

    private func waitUntilHittable(_ element: XCUIElement, timeout: TimeInterval) {
        guard element.waitForExistence(timeout: timeout) else { return }
        let deadline = Date().addingTimeInterval(timeout)
        while Date() < deadline, !element.isHittable {
            RunLoop.current.run(until: Date().addingTimeInterval(0.4))
        }
    }

    private func openMoreIdentifier(_ app: XCUIApplication, _ identifier: String) {
        tapTab(app, "pilot_manager_tab_more")
        _ = app.descendants(matching: .any)["pilot_manager_more_root"].waitForExistence(timeout: 6)
        let target = app.descendants(matching: .any)[identifier].firstMatch
        waitUntilHittable(target, timeout: 4)
        if !target.isHittable {
            app.swipeUp()
            waitUntilHittable(target, timeout: 3)
        }
        tapIfHittable(target)
    }

    private func saveShot(_ name: String, live: Bool = false) {
        let screenshot = XCUIScreen.main.screenshot()
        let data = screenshot.pngRepresentation
        var dir = URL(fileURLWithPath: "/Users/alex/Projects/AISTROYKA-ios-manager-v4-3/docs/mobile-rebuild/evidence/ios-manager-v4-3", isDirectory: true)
        if live { dir.appendPathComponent("live", isDirectory: true) }
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        try? data.write(to: dir.appendingPathComponent("\(name).png"))
        let attachment = XCTAttachment(screenshot: screenshot)
        attachment.name = live ? "live-\(name)" : name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    private func assertPreviewReviewQueue(_ app: XCUIApplication) {
        let count = app.staticTexts["pilot_manager_reports_review_count"]
        XCTAssertTrue(count.waitForExistence(timeout: 10), "Reports must finish loading before checking the queue")
        XCTAssertEqual(count.label, "2", "Only the two submitted fixture reports await review")
        for id in ["demo-report-1", "demo-report-2"] {
            XCTAssertTrue(app.descendants(matching: .any)["pilot_manager_report_\(id)"].firstMatch.exists)
        }
        for id in ["demo-report-3", "demo-report-4"] {
            XCTAssertFalse(app.descendants(matching: .any)["pilot_manager_report_\(id)"].firstMatch.exists, "Returned/approved reports must not inflate the review list")
        }
    }

    /// A permission monitor alone does not run when the next operation is a screenshot.
    /// Handle only the known notification prompt; unexpected dialogs fail the capture.
    private func dismissNotificationPermissionIfPresent(timeout: TimeInterval) {
        let alert = XCUIApplication(bundleIdentifier: "com.apple.springboard").alerts.firstMatch
        let appeared = timeout > 0 ? alert.waitForExistence(timeout: timeout) : alert.exists
        guard appeared else { return }
        let text = alert.staticTexts.allElementsBoundByIndex.map(\.label).joined(separator: " ").lowercased()
        let notificationWords = ["notification", "уведомлен", "notificaci", "notifiche"]
        guard notificationWords.contains(where: { text.contains($0) }) else {
            XCTFail("Unexpected system alert blocks screenshot capture")
            return
        }
        let refusalTitles = ["Don’t Allow", "Don't Allow", "Запретить", "Не разрешать", "No permitir", "Non consentire"]
        guard let refusal = refusalTitles.map({ alert.buttons[$0] }).first(where: { $0.exists }) else {
            XCTFail("Notification permission prompt has no recognized refusal action")
            return
        }
        refusal.tap()
        let gone = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: alert)
        XCTAssertEqual(XCTWaiter.wait(for: [gone], timeout: 5), .completed, "Notification prompt must close before capture")
    }

    private func saveReadyShot(_ name: String, in app: XCUIApplication, ready identifier: String, loading loadingIdentifier: String? = nil) {
        // Closing a system prompt can trigger an app-active reload. Wait for content afterwards.
        dismissNotificationPermissionIfPresent(timeout: 0)
        let ready = app.descendants(matching: .any)[identifier].firstMatch
        guard ready.waitForExistence(timeout: 15) else {
            XCTFail("Cannot capture \(name): expected content \(identifier) did not become ready")
            return
        }
        if let loadingIdentifier {
            let loading = app.descendants(matching: .any)[loadingIdentifier].firstMatch
            let gone = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: loading)
            guard XCTWaiter.wait(for: [gone], timeout: 5) == .completed else {
                XCTFail("Cannot capture \(name): loading state is still visible")
                return
            }
        }
        guard !XCUIApplication(bundleIdentifier: "com.apple.springboard").alerts.firstMatch.exists,
              !app.alerts.firstMatch.exists else {
            XCTFail("Cannot capture \(name): an alert obscures the app")
            return
        }
        saveShot(name)
        readyCaptureNames.insert(name)
    }

    private static func liveCredentials() -> (String, String)? {
        if let email = ProcessInfo.processInfo.environment["AISTROYKA_LIVE_EMAIL"],
           let password = ProcessInfo.processInfo.environment["AISTROYKA_LIVE_PASSWORD"],
           !email.isEmpty, !password.isEmpty {
            return (email, password)
        }
        guard let text = try? String(contentsOfFile: "/tmp/aistroyka-live-login.env", encoding: .utf8) else {
            return nil
        }
        var email = ""
        var password = ""
        for raw in text.split(separator: "\n") {
            let line = raw.trimmingCharacters(in: .whitespacesAndNewlines)
            guard let split = line.firstIndex(of: "=") else { continue }
            let key = String(line[..<split])
            let value = String(line[line.index(after: split)...])
            if key == "EMAIL" { email = value }
            if key == "PASSWORD" { password = value }
        }
        guard !email.isEmpty, !password.isEmpty else { return nil }
        return (email, password)
    }

    func testStoreUsageVideoRussian() {
        recordStoreUsageVideo(appleLanguages: "(ru)", appleLocale: "ru_RU")
    }

    func testStoreUsageVideoEnglish() {
        recordStoreUsageVideo(appleLanguages: "(en)", appleLocale: "en_US")
    }

    func testStoreUsageVideoSpanish() {
        recordStoreUsageVideo(appleLanguages: "(es)", appleLocale: "es_ES")
    }

    func testStoreUsageVideoItalian() {
        recordStoreUsageVideo(appleLanguages: "(it)", appleLocale: "it_IT")
    }

    private func recordStoreUsageVideo(appleLanguages: String, appleLocale: String) {
        let app = XCUIApplication()
        app.launchEnvironment["AISTROYKA_UI_TEST"] = "1"
        app.launchEnvironment["AISTROYKA_MANAGER_V43_PREVIEW"] = "1"
        app.launchArguments += ["-AISTROYKA_MANAGER_V43_PREVIEW", "-AppleLanguages", appleLanguages, "-AppleLocale", appleLocale]
        app.launch()
        dismissStoreNotificationPrompt()
        XCTAssertTrue(app.buttons["pilot_manager_tab_home"].waitForExistence(timeout: 25))
        let ready = URL(fileURLWithPath: "/tmp/aistroyka-store-dec19/video/manager-video-ready")
        let started = URL(fileURLWithPath: "/tmp/aistroyka-store-dec19/video/manager-video-started")
        let finished = URL(fileURLWithPath: "/tmp/aistroyka-store-dec19/video/manager-video-finished")
        try? FileManager.default.removeItem(at: started)
        try? FileManager.default.removeItem(at: finished)
        FileManager.default.createFile(atPath: ready.path, contents: Data())
        let deadline = Date().addingTimeInterval(20)
        while !FileManager.default.fileExists(atPath: started.path), Date() < deadline {
            Thread.sleep(forTimeInterval: 0.2)
        }
        XCTAssertTrue(FileManager.default.fileExists(atPath: started.path))
        sleep(4)
        app.buttons["pilot_manager_tab_projects"].tap()
        sleep(3)
        app.buttons["pilot_manager_tab_tasks"].tap()
        sleep(3)
        app.buttons["pilot_manager_tab_ai"].tap()
        sleep(3)
        app.buttons["pilot_manager_tab_more"].tap()
        sleep(3)
        app.buttons["pilot_manager_tab_home"].tap()
        sleep(3)
        FileManager.default.createFile(atPath: finished.path, contents: Data())
        sleep(2)
    }

    func testStoreCaptureRussian() {
        captureStoreScreens(appleLanguages: "(ru)", appleLocale: "ru_RU", folder: "ru")
    }

    func testStoreCaptureEnglish() {
        captureStoreScreens(appleLanguages: "(en)", appleLocale: "en_US", folder: "en")
    }

    func testStoreCaptureSpanish() {
        captureStoreScreens(appleLanguages: "(es)", appleLocale: "es_ES", folder: "es")
    }

    func testStoreCaptureItalian() {
        captureStoreScreens(appleLanguages: "(it)", appleLocale: "it_IT", folder: "it")
    }

    private func captureStoreScreens(appleLanguages: String, appleLocale: String, folder: String) {
        let app = XCUIApplication()
        app.launchEnvironment["AISTROYKA_UI_TEST"] = "1"
        app.launchEnvironment["AISTROYKA_MANAGER_V43_PREVIEW"] = "1"
        app.launchEnvironment["AISTROYKA_STORE_LOCALE"] = folder
        app.launchArguments += ["-AISTROYKA_MANAGER_V43_PREVIEW", "-AppleLanguages", appleLanguages, "-AppleLocale", appleLocale]
        app.launch()
        dismissStoreNotificationPrompt()
        XCTAssertTrue(app.buttons["pilot_manager_tab_home"].waitForExistence(timeout: 25))
        storeShot("manager-01-home", folder: folder)
        app.buttons["pilot_manager_tab_projects"].tap()
        sleep(1)
        storeShot("manager-02-projects", folder: folder)
        app.buttons["pilot_manager_tab_tasks"].tap()
        sleep(1)
        storeShot("manager-03-tasks", folder: folder)
        app.buttons["pilot_manager_tab_ai"].tap()
        sleep(1)
        storeShot("manager-04-ai", folder: folder)
        app.buttons["pilot_manager_tab_more"].tap()
        sleep(1)
        storeShot("manager-05-more", folder: folder)
    }

    private func dismissStoreNotificationPrompt() {
        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        for title in ["Не разрешать", "Don’t Allow", "Don't Allow", "No permitir", "Non consentire"] {
            let button = springboard.buttons[title]
            if button.waitForExistence(timeout: 2) {
                button.tap()
                return
            }
        }
    }

    private func storeShot(_ name: String, folder: String) {
        let data = XCUIScreen.main.screenshot().pngRepresentation
        let width = data.count >= 20 ? data[16..<20].reduce(0) { ($0 << 8) | Int($1) } : 0
        let device = width >= 2000 ? "ipad" : "iphone"
        let dir = URL(fileURLWithPath: "/tmp/aistroyka-store-dec19/sim/\(device)/\(folder)", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        try? data.write(to: dir.appendingPathComponent("\(name).png"))
    }
}
