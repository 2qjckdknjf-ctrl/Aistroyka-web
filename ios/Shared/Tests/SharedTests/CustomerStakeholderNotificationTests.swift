import XCTest
@testable import Shared

final class CustomerStakeholderNotificationTests: XCTestCase {
    func testDecodesPage() throws {
        let data = Data("""
        {
          "data": [{
            "id": "n1",
            "kind": "client_request_new",
            "title": "Approve finish",
            "body": "Please confirm",
            "read_at": null,
            "created_at": "2026-11-28T10:00:00Z",
            "client_request_id": "r1",
            "stakeholder_invite_id": null,
            "email_delivered_at": null
          }],
          "unread": 1
        }
        """.utf8)
        let decoder = JSONDecoder()
        decoder.keyDecodingStrategy = .convertFromSnakeCase
        let page = try decoder.decode(CustomerStakeholderNotificationsPage.self, from: data)
        XCTAssertEqual(page.unread, 1)
        XCTAssertEqual(page.data.count, 1)
        XCTAssertTrue(page.data[0].isUnread)
        XCTAssertEqual(page.data[0].clientRequestId, "r1")
    }
}
