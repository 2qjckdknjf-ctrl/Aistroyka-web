import XCTest
@testable import Shared

final class CustomerActionsLoadStateTests: XCTestCase {
    func testSuccessfulFetchReplacesListAndClearsError() {
        let result = CustomerActionsLoad.afterFetch(
            previousItems: ["old"],
            succeeded: true,
            items: ["new"],
            failureMessage: "Could not load actions."
        )
        XCTAssertEqual(result.items, ["new"])
        XCTAssertNil(result.error)
    }

    func testFailedFetchKeepsPreviousListAndShowsError() {
        let result = CustomerActionsLoad.afterFetch(
            previousItems: ["old"],
            succeeded: false,
            items: [String](),
            failureMessage: "Could not load actions."
        )
        XCTAssertEqual(result.items, ["old"])
        XCTAssertEqual(result.error, "Could not load actions.")
    }

    func testFailedFirstFetchDoesNotLookLikeAnEmptySuccess() {
        let result = CustomerActionsLoad.afterFetch(
            previousItems: [String](),
            succeeded: false,
            items: [String](),
            failureMessage: "Could not load actions."
        )
        XCTAssertEqual(result.items, [])
        XCTAssertEqual(result.error, "Could not load actions.")
    }
}
