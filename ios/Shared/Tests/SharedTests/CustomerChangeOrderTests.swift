import XCTest
@testable import Shared

final class CustomerChangeOrderTests: XCTestCase {
    func testDecodesPublicListItem() throws {
        let data = Data("""
        {
          "id": "co1",
          "kind": "owner_variation",
          "status": "proposed",
          "title": "Extra cladding",
          "updated_at": "2026-11-28T12:00:00Z",
          "customer_amount_delta": 15000.5,
          "currency": "RUB"
        }
        """.utf8)
        let decoder = JSONDecoder()
        decoder.keyDecodingStrategy = .convertFromSnakeCase
        let item = try decoder.decode(CustomerChangeOrderListItem.self, from: data)
        XCTAssertEqual(item.id, "co1")
        XCTAssertTrue(item.needsCustomerDecision)
        XCTAssertEqual(item.customerAmountDelta ?? 0, 15000.5, accuracy: 0.001)
        XCTAssertNotNil(item.commercialLine)
    }

    func testDecodesPublicDetail() throws {
        let data = Data("""
        {
          "id": "co1",
          "kind": "manager_proposed",
          "status": "under_review",
          "title": "Window upgrade",
          "description": "Triple glazing",
          "schedule_impact_level": "moderate",
          "schedule_impact_summary": "+5 days",
          "schedule_delta_days": 5,
          "customer_amount_delta": 4200,
          "currency": "EUR",
          "has_linked_discussion": true,
          "has_linked_document": false,
          "has_linked_request": false,
          "has_linked_milestone": true,
          "implemented_at": null,
          "created_at": "2026-11-20T10:00:00Z",
          "updated_at": "2026-11-28T12:00:00Z",
          "events": [{
            "id": "ev1",
            "from_status": "proposed",
            "to_status": "under_review",
            "note": null,
            "created_at": "2026-11-21T10:00:00Z"
          }]
        }
        """.utf8)
        let decoder = JSONDecoder()
        decoder.keyDecodingStrategy = .convertFromSnakeCase
        let detail = try decoder.decode(CustomerChangeOrderDetail.self, from: data)
        XCTAssertEqual(detail.id, "co1")
        XCTAssertTrue(detail.needsCustomerDecision)
        XCTAssertTrue(detail.hasLinkedRecords)
        XCTAssertEqual(detail.events.count, 1)
        XCTAssertEqual(detail.events[0].toStatus, "under_review")
        XCTAssertNotNil(detail.commercialLine)
    }

    func testApprovedDoesNotNeedDecision() throws {
        let data = Data("""
        {
          "id": "co2",
          "kind": "other",
          "status": "approved",
          "title": "Done",
          "updated_at": "2026-11-28T12:00:00Z",
          "customer_amount_delta": null,
          "currency": "RUB"
        }
        """.utf8)
        let decoder = JSONDecoder()
        decoder.keyDecodingStrategy = .convertFromSnakeCase
        let item = try decoder.decode(CustomerChangeOrderListItem.self, from: data)
        XCTAssertFalse(item.needsCustomerDecision)
        XCTAssertNil(item.commercialLine)
    }
}
