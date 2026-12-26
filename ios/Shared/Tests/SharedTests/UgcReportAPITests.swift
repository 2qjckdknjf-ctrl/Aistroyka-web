import XCTest
@testable import Shared

final class UgcReportAPITests: XCTestCase {
    func testEncodesUserAndContentPayloads() throws {
        let encoder = JSONEncoder()
        let user = try encoder.encode(
            UgcReportRequest(kind: "user", targetUserId: "user-2", reason: "spam", details: "spam account")
        )
        let userJson = try XCTUnwrap(JSONSerialization.jsonObject(with: user) as? [String: Any])
        XCTAssertEqual(userJson["kind"] as? String, "user")
        XCTAssertEqual(userJson["targetUserId"] as? String, "user-2")

        let content = try encoder.encode(
            UgcReportRequest(kind: "content", contentType: "photo", targetId: "media-1", reason: "privacy", details: "private photo")
        )
        let contentJson = try XCTUnwrap(JSONSerialization.jsonObject(with: content) as? [String: Any])
        XCTAssertEqual(contentJson["contentType"] as? String, "photo")
        XCTAssertEqual(contentJson["targetId"] as? String, "media-1")
    }
}
