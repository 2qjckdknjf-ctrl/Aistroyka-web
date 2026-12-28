import XCTest
@testable import Shared

final class CustomerNotificationErrorStateTests: XCTestCase {
    func testSuccessfulMarkReadClearsPreviousError() {
        XCTAssertNil(
            CustomerNotificationErrorState.afterMarkReadAttempt(
                previous: "Could not mark as read.",
                succeeded: true,
                failureMessage: nil
            )
        )
    }

    func testFailedMarkReadKeepsFailureMessage() {
        XCTAssertEqual(
            CustomerNotificationErrorState.afterMarkReadAttempt(
                previous: "Could not load updates.",
                succeeded: false,
                failureMessage: "Could not mark as read."
            ),
            "Could not mark as read."
        )
    }

    func testFailedMarkReadWithoutMessageKeepsPreviousError() {
        XCTAssertEqual(
            CustomerNotificationErrorState.afterMarkReadAttempt(
                previous: "Could not load updates.",
                succeeded: false,
                failureMessage: "  "
            ),
            "Could not load updates."
        )
    }
}
