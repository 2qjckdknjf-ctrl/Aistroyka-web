//
//  WorkerV43UITests.swift
//  AiStroykaWorkerUITests
//

import XCTest

final class WorkerV43UITests: XCTestCase {
    private var expectedCaptureNames = Set<String>()
    private var captures: [[String: Any]] = []

    override func setUp() {
        super.setUp()
        continueAfterFailure = false
        expectedCaptureNames.removeAll()
        captures.removeAll()
    }

    override func tearDown() {
        if !expectedCaptureNames.isEmpty {
            let actual = Set(captures.compactMap { $0["name"] as? String })
            XCTAssertEqual(actual, expectedCaptureNames, "Worker capture inventory must be complete")
            XCTAssertEqual(captures.count, expectedCaptureNames.count, "Each Worker frame must occur once")
            let manifest: [String: Any] = [
                "role": "worker", "locale": "en", "synthetic": true, "test": name,
                "expected": expectedCaptureNames.sorted(), "expected_count": expectedCaptureNames.count,
                "captured_count": captures.count, "captures": captures
            ]
            if let data = try? JSONSerialization.data(withJSONObject: manifest, options: [.prettyPrinted, .sortedKeys]),
               let json = String(data: data, encoding: .utf8) {
                let attachment = XCTAttachment(string: json)
                attachment.name = "worker-capture-manifest-\(name)"
                attachment.lifetime = .keepAlways
                add(attachment)
            } else {
                XCTFail("Worker capture manifest must serialize")
            }
        }
        super.tearDown()
    }

    func testPreviewCatalogOpensTodayWithoutAuth() {
        expectedCaptureNames = ["worker-02-today-en", "worker-03-tasks-en", "worker-04-messages-en", "worker-05-more-en"]
        let app = XCUIApplication()
        app.launchArguments += ["-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
        app.launchEnvironment["AISTROYKA_WORKER_V43_PREVIEW"] = "1"
        app.launch()

        let today = app.descendants(matching: .any)["pilot_worker_home_scroll"]
        XCTAssertTrue(today.waitForExistence(timeout: 20), "Preview catalog must open Today without auth")
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_tab_today"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_tab_tasks"].exists)
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_v43_catalog"].exists)
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_v43_main_task"].exists)
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_home_shift_card"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_end_shift"].waitForExistence(timeout: 5), "Preview shift is active — End shift must be on Today")
        XCTAssertFalse(app.descendants(matching: .any)["pilot_worker_start_shift"].exists)
        XCTAssertTrue(app.staticTexts["Shift in progress"].exists, "Preview shift must keep its active status")
        XCTAssertFalse(app.staticTexts["Start your shift here before work begins."].exists, "An active shift must not ask the worker to start it again")
        let brand = app.staticTexts["AISTROYKA"].firstMatch
        let notifications = app.buttons["pilot_worker_home_notifications"].firstMatch
        XCTAssertTrue(brand.exists)
        XCTAssertTrue(notifications.isHittable)
        XCTAssertGreaterThanOrEqual(brand.frame.minX, app.frame.minX + 12, "Today brand must keep a horizontal inset")
        XCTAssertLessThanOrEqual(notifications.frame.maxX, app.frame.maxX - 8, "Today bell and its badge must fit inside the screen")
        XCTAssertFalse(app.staticTexts["Authentication required"].exists)
        captureReady("worker-02-today-en", in: app, ready: ["pilot_worker_home_scroll", "pilot_worker_v43_main_task", "pilot_worker_end_shift"])

        app.descendants(matching: .any)["pilot_worker_tab_tasks"].firstMatch.tap()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_task_preview-task-1"].waitForExistence(timeout: 5))
        captureReady("worker-03-tasks-en", in: app, ready: ["pilot_worker_task_preview-task-1"], requiredText: "My tasks")

        app.descendants(matching: .any)["pilot_worker_tab_messages"].firstMatch.tap()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_chat_preview-task-1"].waitForExistence(timeout: 5))
        captureReady("worker-04-messages-en", in: app, ready: ["pilot_worker_chat_preview-task-1"])
        app.descendants(matching: .any)["pilot_worker_chat_preview-task-1"].firstMatch.tap()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_task_chat"].waitForExistence(timeout: 8))
        XCTAssertFalse(app.staticTexts["Authentication required"].exists)

        app.descendants(matching: .any)["pilot_worker_tab_more"].firstMatch.tap()
        XCTAssertFalse(app.descendants(matching: .any)["pilot_worker_more_open_today_shift"].exists, "Shift controls removed from More")
        XCTAssertTrue(app.buttons["pilot_worker_more_issues"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["pilot_worker_more_documents"].exists)
        XCTAssertTrue(app.buttons["pilot_worker_more_reports"].exists)
        XCTAssertTrue(app.buttons["pilot_worker_more_scan_qr"].exists)
        captureReady("worker-05-more-en", in: app, ready: ["pilot_worker_more_issues", "pilot_worker_more_documents", "pilot_worker_more_reports"])
    }

    func testPreviewCatalog_tapsCameraQuickActionsAndMore() {
        let app = XCUIApplication()
        app.launchEnvironment["AISTROYKA_WORKER_V43_PREVIEW"] = "1"
        app.launch()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_home_scroll"].waitForExistence(timeout: 20))

        let bell = app.descendants(matching: .any)["pilot_worker_home_notifications"].firstMatch
        XCTAssertTrue(bell.waitForExistence(timeout: 8), "Today bell must stay pinned and reachable")
        if bell.isHittable {
            bell.tap()
        } else {
            bell.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        }
        XCTAssertTrue(
            app.descendants(matching: .any)["pilot_worker_messages"].waitForExistence(timeout: 10)
                || app.descendants(matching: .any)["pilot_worker_chat_preview-task-1"].waitForExistence(timeout: 4),
            "Today bell must open Messages"
        )
        app.descendants(matching: .any)["pilot_worker_tab_today"].firstMatch.tap()

        app.descendants(matching: .any)["pilot_worker_tab_camera"].firstMatch.tap()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_camera_context"].waitForExistence(timeout: 8), "Camera tab must open the in-app context sheet")
        XCTAssertTrue(app.buttons["pilot_worker_camera_context_task"].exists)
        XCTAssertTrue(app.buttons["pilot_worker_camera_context_report"].exists)
        XCTAssertTrue(app.buttons["pilot_worker_camera_context_issue"].exists)

        app.buttons["pilot_worker_camera_context_task"].firstMatch.tap()
        XCTAssertTrue(
            app.descendants(matching: .any)["pilot_worker_camera_before"].waitForExistence(timeout: 10)
                || app.descendants(matching: .any)["pilot_worker_photo_before_pick"].waitForExistence(timeout: 2),
            "Camera → task must open BEFORE capture, not a dead sheet"
        )
        if app.navigationBars.buttons.count > 0 {
            app.navigationBars.buttons.firstMatch.tap()
        }
        let cancel = app.buttons["pilot_worker_camera_context_cancel"]
        if cancel.waitForExistence(timeout: 3) {
            cancel.tap()
        }

        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_home_scroll"].waitForExistence(timeout: 8))
        app.descendants(matching: .any)["pilot_worker_quick_issue"].firstMatch.tap()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_issues_list"].waitForExistence(timeout: 10), "Quick issue must open the issues list")
        if app.navigationBars.buttons.count > 0 {
            app.navigationBars.buttons.firstMatch.tap()
        }

        app.descendants(matching: .any)["pilot_worker_tab_today"].firstMatch.tap()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_quick_drawing"].waitForExistence(timeout: 8))
        app.descendants(matching: .any)["pilot_worker_quick_drawing"].firstMatch.tap()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_documents"].waitForExistence(timeout: 10), "Quick drawing must open the drawings hub")
        if app.navigationBars.buttons.count > 0 {
            app.navigationBars.buttons.firstMatch.tap()
        }

        app.descendants(matching: .any)["pilot_worker_tab_more"].firstMatch.tap()
        XCTAssertTrue(app.buttons["pilot_worker_more_documents"].waitForExistence(timeout: 8))
        app.buttons["pilot_worker_more_documents"].firstMatch.tap()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_documents"].waitForExistence(timeout: 10), "More → documents must open the drawings hub")
        if app.navigationBars.buttons.count > 0 {
            app.navigationBars.buttons.firstMatch.tap()
        }

        XCTAssertTrue(app.buttons["pilot_worker_more_reports"].waitForExistence(timeout: 8))
        app.buttons["pilot_worker_more_reports"].firstMatch.tap()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_daily_report"].waitForExistence(timeout: 10), "More → reports must open the daily report form")
    }

    func testPreviewOpensTaskDetailAndWIP() {
        expectedCaptureNames = ["worker-06-task-detail-en", "worker-07-work-in-progress-en"]
        let app = XCUIApplication()
        app.launchArguments += ["-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
        app.launchEnvironment["AISTROYKA_WORKER_V43_PREVIEW"] = "1"
        app.launch()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_home_scroll"].waitForExistence(timeout: 20))
        app.descendants(matching: .any)["pilot_worker_task_preview-task-1"].firstMatch.tap()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_v43_task_detail"].waitForExistence(timeout: 8))
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_start_report"].exists)
        captureReady("worker-06-task-detail-en", in: app, ready: ["pilot_worker_v43_task_detail", "pilot_worker_start_report"])
        app.descendants(matching: .any)["pilot_worker_start_report"].firstMatch.tap()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_v43_wip"].waitForExistence(timeout: 8))
        captureReady("worker-07-work-in-progress-en", in: app, ready: ["pilot_worker_v43_wip"])
    }

    func testPreviewOpensIssuesDocumentsAndShift() {
        expectedCaptureNames = ["worker-08-issues-en", "worker-09-documents-en"]
        let app = XCUIApplication()
        app.launchArguments += ["-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
        app.launchEnvironment["AISTROYKA_WORKER_V43_PREVIEW"] = "1"
        app.launchEnvironment["AISTROYKA_WORKER_V43_SCREEN"] = "issues"
        app.launch()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_issues_list"].waitForExistence(timeout: 20))
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_issue_create"].waitForExistence(timeout: 5))
        captureReady("worker-08-issues-en", in: app, ready: ["pilot_worker_issues_list", "pilot_worker_issue_preview-issue-1"])
        app.descendants(matching: .any)["pilot_worker_issue_create"].firstMatch.tap()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_issue_create_photo"].waitForExistence(timeout: 5))

        app.terminate()
        app.launchEnvironment["AISTROYKA_WORKER_V43_SCREEN"] = "documents"
        app.launch()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_documents"].waitForExistence(timeout: 20))
        XCTAssertTrue(app.textFields.firstMatch.waitForExistence(timeout: 8), "Documents search belongs to loaded content")
        captureReady("worker-09-documents-en", in: app, ready: ["pilot_worker_documents"])

        app.terminate()
        app.launchEnvironment["AISTROYKA_WORKER_V43_SCREEN"] = "shift"
        app.launch()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_shift_start"].waitForExistence(timeout: 20))
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_safety_helmet"].exists)
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_safety_confirm"].exists)
    }

    func testPreviewOpensCameraReportFeedbackAndIssueResolution() {
        expectedCaptureNames = ["worker-10-report-draft-en", "worker-11-report-review-en"]
        let app = XCUIApplication()
        app.launchArguments += ["-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
        app.launchEnvironment["AISTROYKA_WORKER_V43_PREVIEW"] = "1"
        app.launchEnvironment["AISTROYKA_WORKER_V43_SCREEN"] = "before"
        app.launch()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_preview_before"].waitForExistence(timeout: 20))
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_camera_before"].waitForExistence(timeout: 8))

        app.terminate()
        app.launchEnvironment["AISTROYKA_WORKER_V43_SCREEN"] = "after"
        app.launch()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_preview_after"].waitForExistence(timeout: 20))
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_camera_after"].waitForExistence(timeout: 8))
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_camera_ghost"].waitForExistence(timeout: 5))

        app.terminate()
        app.launchEnvironment["AISTROYKA_WORKER_V43_SCREEN"] = "report"
        app.launch()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_preview_report"].waitForExistence(timeout: 20))
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_daily_report"].waitForExistence(timeout: 8))
        captureReady("worker-10-report-draft-en", in: app, ready: ["pilot_worker_daily_report", "pilot_worker_report_note"])

        app.terminate()
        app.launchEnvironment["AISTROYKA_WORKER_V43_SCREEN"] = "review"
        app.launch()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_preview_review"].waitForExistence(timeout: 20))
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_report_review"].waitForExistence(timeout: 8))
        captureReady("worker-11-report-review-en", in: app, ready: ["pilot_worker_report_review", "pilot_worker_submit_report"])
        XCTAssertFalse(app.staticTexts["Authentication required"].exists)

        app.terminate()
        app.launchEnvironment["AISTROYKA_WORKER_V43_SCREEN"] = "feedback"
        app.launch()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_preview_feedback"].waitForExistence(timeout: 20))
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_feedback_resubmit"].waitForExistence(timeout: 8))
        XCTAssertFalse(app.staticTexts["Authentication required"].exists)
        XCTAssertTrue(app.buttons["pilot_worker_submit_again"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["pilot_worker_resubmit_camera"].waitForExistence(timeout: 5))

        app.terminate()
        app.launchEnvironment["AISTROYKA_WORKER_V43_SCREEN"] = "issue"
        app.launch()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_preview_issue"].waitForExistence(timeout: 20))
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_issue_send_review"].waitForExistence(timeout: 8))
    }

    private func captureReady(_ captureName: String, in app: XCUIApplication, ready identifiers: [String], requiredText: String? = nil) {
        guard expectedCaptureNames.contains(captureName), !captures.contains(where: { $0["name"] as? String == captureName }) else {
            XCTFail("Unexpected or duplicate Worker capture name")
            return
        }
        let systemAlert = XCUIApplication(bundleIdentifier: "com.apple.springboard").alerts.firstMatch
        let appeared = captures.isEmpty ? systemAlert.waitForExistence(timeout: 4) : systemAlert.exists
        if appeared {
            let text = systemAlert.staticTexts.allElementsBoundByIndex.map(\.label).joined(separator: " ").lowercased()
            guard text.contains("notification"),
                  let refusal = ["Don’t Allow", "Don't Allow"].map({ systemAlert.buttons[$0] }).first(where: { $0.exists }) else {
                XCTFail("Unexpected system alert blocks Worker capture")
                return
            }
            refusal.tap()
            let gone = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: systemAlert)
            guard XCTWaiter.wait(for: [gone], timeout: 5) == .completed else {
                XCTFail("Notification prompt did not close")
                return
            }
        }
        for identifier in identifiers {
            guard app.descendants(matching: .any)[identifier].firstMatch.waitForExistence(timeout: 15) else {
                XCTFail("Worker capture \(captureName) is missing ready content \(identifier)")
                return
            }
        }
        if let requiredText, !app.staticTexts[requiredText].waitForExistence(timeout: 8) {
            XCTFail("Worker capture \(captureName) is on the wrong screen")
            return
        }
        guard !systemAlert.exists, !app.alerts.firstMatch.exists,
              !app.keyboards.firstMatch.exists, !app.activityIndicators.firstMatch.exists else {
            XCTFail("Worker capture \(captureName) must show ready unobscured content")
            return
        }
        let screenshot = XCUIScreen.main.screenshot()
        let data = screenshot.pngRepresentation
        guard data.count >= 24, Array(data.prefix(8)) == [137, 80, 78, 71, 13, 10, 26, 10] else {
            XCTFail("Worker screenshot must be a valid PNG")
            return
        }
        let width = data[16..<20].reduce(0) { ($0 << 8) | Int($1) }
        let height = data[20..<24].reduce(0) { ($0 << 8) | Int($1) }
        let attachment = XCTAttachment(screenshot: screenshot)
        attachment.name = captureName
        attachment.lifetime = .keepAlways
        add(attachment)
        captures.append(["name": captureName, "width": width, "height": height])
    }

    func testLoginSurfaceExposesCanonAndLegacyAuth() {
        let app = XCUIApplication()
        app.launchEnvironment["AISTROYKA_UI_TEST"] = "1"
        app.launch()

        XCTAssertTrue(app.textFields["pilot_worker_email"].waitForExistence(timeout: 20))
        XCTAssertTrue(app.buttons["pilot_worker_sign_in"].exists)
        XCTAssertTrue(app.buttons["pilot_worker_scan_qr"].exists)
        XCTAssertTrue(app.buttons["pilot_worker_google_sign_in"].exists)
        XCTAssertTrue(app.buttons["pilot_worker_apple_sign_in"].exists)
        XCTAssertFalse(app.textFields["pilot_worker_phone"].exists)
        XCTAssertFalse(app.buttons["pilot_worker_phone_submit"].exists)
    }

    func testInviteTokenParsingRejectsProjectIds() {
        XCTAssertNil(Self.inviteToken("proj-123"))
        XCTAssertNil(Self.inviteToken("https://aistroyka.ai/projects/abc"))
        XCTAssertNotNil(Self.inviteToken("https://aistroyka.ai/invite/accept?token=abcdefghijklmnopqrst"))
        XCTAssertNotNil(Self.inviteToken("aistroyka://join?token=abcdefghijklmnopqrst"))
    }

    func testReportGateRequiresPhotosAndSteps() {
        XCTAssertFalse(Self.canFinish(required: false, before: true, after: true))
        XCTAssertFalse(Self.canFinish(required: true, before: false, after: true))
        XCTAssertFalse(Self.canFinish(required: true, before: true, after: false))
        XCTAssertTrue(Self.canFinish(required: true, before: true, after: true))
    }

    func testLaunchFlagsReadEnvAndArguments() {
        XCTAssertTrue(Self.flagOn("AISTROYKA_WORKER_V43_PREVIEW", args: ["-AISTROYKA_WORKER_V43_PREVIEW"], env: [:]))
        XCTAssertTrue(Self.flagOn("AISTROYKA_WORKER_V43_PREVIEW", args: [], env: ["AISTROYKA_WORKER_V43_PREVIEW": "1"]))
        XCTAssertTrue(Self.flagOn("AISTROYKA_UI_TEST", args: [], env: ["AISTROYKA_UI_TEST": "preview"]))
        XCTAssertFalse(Self.flagOn("AISTROYKA_WORKER_V43_PREVIEW", args: ["-AISTROYKA_UI_TEST"], env: ["AISTROYKA_UI_TEST": "1"]))
    }

    func testPhotoEvidenceRules() {
        XCTAssertFalse(Self.isSharp(pixelCount: 10_000, variance: 80))
        XCTAssertTrue(Self.isSharp(pixelCount: 200_000, variance: 80))
        XCTAssertFalse(Self.isSharp(pixelCount: 200_000, variance: 5))
        XCTAssertTrue(Self.isSharp(pixelCount: 400_000, variance: 5))
        XCTAssertTrue(Self.isLowStorage(availableBytes: 1_000_000))
        XCTAssertFalse(Self.isLowStorage(availableBytes: 80_000_000))
        XCTAssertNil(Self.angleMatch(hasCurrent: false, hasReference: true))
        XCTAssertNil(Self.angleMatch(hasCurrent: true, hasReference: false))
        XCTAssertEqual(Self.comparisonMode(kindAfter: true, captured: false, before: true), "ghostBefore")
        XCTAssertEqual(Self.comparisonMode(kindAfter: true, captured: true, before: true), "split")
        XCTAssertEqual(Self.comparisonMode(kindAfter: true, captured: true, before: false), "capturedOnly")
        XCTAssertEqual(Self.comparisonMode(kindAfter: false, captured: false, before: true), "placeholder")
        XCTAssertEqual(Self.comparisonMode(kindAfter: false, captured: true, before: false), "capturedOnly")
        XCTAssertTrue(Self.dayMatch(due: "2026-08-29", selected: "2026-08-29", filter: "today", now: "2026-08-29"))
        XCTAssertFalse(Self.dayMatch(due: "2026-08-28", selected: "2026-08-29", filter: "today", now: "2026-08-29"))
        XCTAssertTrue(Self.dayMatch(due: nil, selected: "2026-08-29", filter: "today", now: "2026-08-29"))
        XCTAssertTrue(Self.dayMatch(due: "09:00", selected: "2026-08-29", filter: "week", now: "2026-08-29"))
        XCTAssertFalse(Self.dayMatch(due: "09:00", selected: "2026-08-28", filter: "week", now: "2026-08-29"))
        XCTAssertTrue(Self.dayMatch(due: "2026-08-28", selected: "2026-08-28", filter: "week", now: "2026-08-29"))
    }

    func testPhoneNormalization() {
        XCTAssertEqual(Self.phone("89151234567"), "+79151234567")
        XCTAssertEqual(Self.phone("+7 915 123-45-67"), "+79151234567")
        XCTAssertNil(Self.phone("123"))
    }

    private static func inviteToken(_ raw: String) -> String? {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if let url = URL(string: trimmed) {
            if let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems,
               let token = items.first(where: { $0.name == "token" || $0.name == "invite" })?.value {
                return sanitize(token)
            }
            if url.scheme?.lowercased() == "aistroyka" {
                return sanitize(url.query?.split(separator: "=").last.map(String.init) ?? url.lastPathComponent)
            }
        }
        return sanitize(trimmed)
    }

    private static func sanitize(_ raw: String?) -> String? {
        guard let raw else { return nil }
        let token = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard token.count >= 16, token.count <= 128 else { return nil }
        let allowed = CharacterSet.alphanumerics.union(CharacterSet(charactersIn: "-_"))
        guard token.unicodeScalars.allSatisfy({ allowed.contains($0) }) else { return nil }
        return token
    }

    private static func canFinish(required: Bool, before: Bool, after: Bool) -> Bool {
        required && before && after
    }

    private static func flagOn(_ name: String, args: [String], env: [String: String]) -> Bool {
        func truthy(_ raw: String?) -> Bool {
            guard let raw else { return false }
            let value = raw.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
            return value == "1" || value == "true" || value == "yes" || value == "preview"
        }
        if truthy(env[name]) { return true }
        let dashed = "-\(name)"
        if args.contains(dashed) || args.contains(name) { return true }
        return args.contains { arg in
            arg == "\(dashed)=1" || arg.hasPrefix("\(dashed)=") && arg.split(separator: "=").last == "1"
        }
    }

    private static func isSharp(pixelCount: CGFloat, variance: Double) -> Bool {
        if pixelCount < 180_000 { return false }
        return variance >= 40 || pixelCount >= 400_000
    }

    private static func isLowStorage(availableBytes: Int64) -> Bool {
        availableBytes < 50 * 1024 * 1024
    }

    private static func angleMatch(hasCurrent: Bool, hasReference: Bool) -> Bool? {
        guard hasCurrent, hasReference else { return nil }
        return true
    }

    private static func comparisonMode(kindAfter: Bool, captured: Bool, before: Bool) -> String {
        if captured { return kindAfter && before ? "split" : "capturedOnly" }
        if kindAfter && before { return "ghostBefore" }
        return "placeholder"
    }

    private static func dayMatch(due: String?, selected: String, filter: String, now: String) -> Bool {
        func day(_ raw: String) -> Date? {
            let formatter = DateFormatter()
            formatter.calendar = Calendar(identifier: .gregorian)
            formatter.locale = Locale(identifier: "en_US_POSIX")
            formatter.timeZone = TimeZone(secondsFromGMT: 0)
            formatter.dateFormat = "yyyy-MM-dd"
            return formatter.date(from: String(raw.prefix(10)))
        }
        let calendar = Calendar(identifier: .gregorian)
        let selectedDay = day(selected) ?? Date()
        let nowDay = day(now) ?? Date()
        switch filter {
        case "today":
            if let due, let parsed = day(due) { return calendar.isDate(parsed, inSameDayAs: nowDay) }
            return due == nil || day(due ?? "") == nil
        case "week":
            if let due, let parsed = day(due) { return calendar.isDate(parsed, inSameDayAs: selectedDay) }
            return calendar.isDate(selectedDay, inSameDayAs: nowDay)
        default:
            return true
        }
    }

    private static func phone(_ raw: String) -> String? {
        let digits = raw.filter(\.isNumber)
        guard digits.count >= 10, digits.count <= 15 else { return nil }
        if digits.hasPrefix("8"), digits.count == 11 { return "+7\(digits.dropFirst())" }
        if digits.hasPrefix("7"), digits.count == 11 { return "+\(digits)" }
        return "+\(digits)"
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
        app.launchEnvironment["AISTROYKA_WORKER_V43_PREVIEW"] = "1"
        app.launchEnvironment["AISTROYKA_WORKER_V43_TAB"] = "today"
        app.launchArguments += ["-AppleLanguages", appleLanguages, "-AppleLocale", appleLocale]
        app.launch()
        dismissNotificationPrompt()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_home_scroll"].waitForExistence(timeout: 20))
        let ready = URL(fileURLWithPath: "/tmp/aistroyka-store-dec19/video/worker-video-ready")
        let started = URL(fileURLWithPath: "/tmp/aistroyka-store-dec19/video/worker-video-started")
        let finished = URL(fileURLWithPath: "/tmp/aistroyka-store-dec19/video/worker-video-finished")
        try? FileManager.default.removeItem(at: started)
        try? FileManager.default.removeItem(at: finished)
        FileManager.default.createFile(atPath: ready.path, contents: Data())
        let deadline = Date().addingTimeInterval(20)
        while !FileManager.default.fileExists(atPath: started.path), Date() < deadline {
            Thread.sleep(forTimeInterval: 0.2)
        }
        XCTAssertTrue(FileManager.default.fileExists(atPath: started.path))
        sleep(4)
        app.descendants(matching: .any)["pilot_worker_tab_tasks"].firstMatch.tap()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_task_preview-task-1"].waitForExistence(timeout: 8))
        sleep(3)
        app.descendants(matching: .any)["pilot_worker_tab_messages"].firstMatch.tap()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_chat_preview-task-1"].waitForExistence(timeout: 8))
        sleep(3)
        app.descendants(matching: .any)["pilot_worker_tab_more"].firstMatch.tap()
        XCTAssertTrue(app.buttons["pilot_worker_more_issues"].waitForExistence(timeout: 8))
        sleep(3)
        app.descendants(matching: .any)["pilot_worker_tab_today"].firstMatch.tap()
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
        app.launchEnvironment["AISTROYKA_WORKER_V43_PREVIEW"] = "1"
        app.launchEnvironment["AISTROYKA_WORKER_V43_TAB"] = "today"
        app.launchArguments += ["-AppleLanguages", appleLanguages, "-AppleLocale", appleLocale]
        app.launch()
        dismissNotificationPrompt()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_home_scroll"].waitForExistence(timeout: 20))
        storeShot("worker-01-today", folder: folder)
        app.descendants(matching: .any)["pilot_worker_tab_tasks"].firstMatch.tap()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_task_preview-task-1"].waitForExistence(timeout: 8))
        storeShot("worker-02-tasks", folder: folder)
        app.descendants(matching: .any)["pilot_worker_task_preview-task-1"].firstMatch.tap()
        sleep(1)
        storeShot("worker-03-task", folder: folder)
        if app.navigationBars.buttons.firstMatch.exists { app.navigationBars.buttons.firstMatch.tap() }
        app.descendants(matching: .any)["pilot_worker_tab_messages"].firstMatch.tap()
        XCTAssertTrue(app.descendants(matching: .any)["pilot_worker_chat_preview-task-1"].waitForExistence(timeout: 8))
        storeShot("worker-04-messages", folder: folder)
        app.descendants(matching: .any)["pilot_worker_tab_more"].firstMatch.tap()
        XCTAssertTrue(app.buttons["pilot_worker_more_issues"].waitForExistence(timeout: 8))
        storeShot("worker-05-more", folder: folder)
    }

    private func dismissNotificationPrompt() {
        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        for title in ["Не разрешать", "Don’t Allow", "Don't Allow", "No permitir", "Non consentire"] {
            let button = springboard.buttons[title]
            if button.waitForExistence(timeout: 2) {
                button.tap()
                return
            }
        }
    }

    private func storeShot(_ name: String, folder: String = "ru") {
        let shot = XCUIScreen.main.screenshot()
        let data = shot.pngRepresentation
        let width = data.count >= 20 ? data[16..<20].reduce(0) { ($0 << 8) | Int($1) } : 0
        let device = width >= 2000 ? "ipad" : "iphone"
        let dir = URL(fileURLWithPath: "/tmp/aistroyka-store-dec19/sim/\(device)/\(folder)", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        try? data.write(to: dir.appendingPathComponent("\(name).png"))
    }
}
