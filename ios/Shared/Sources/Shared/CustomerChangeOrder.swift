import Foundation

/// Customer-safe change-order list/detail under `convertFromSnakeCase`.
/// GET `/api/v1/portal/projects/:id/change-orders` and `.../:changeOrderId`.
public struct CustomerChangeOrderListItem: Codable, Identifiable, Hashable, Sendable {
    public let id: String
    public let kind: String
    public let status: String
    public let title: String
    public let updatedAt: String
    public let customerAmountDelta: Double?
    public let currency: String?

    public var needsCustomerDecision: Bool {
        status == "proposed" || status == "under_review"
    }

    public var commercialLine: String? {
        guard let delta = customerAmountDelta, delta > 0 else { return nil }
        let currencyCode = (currency?.isEmpty == false) ? (currency ?? "RUB") : "RUB"
        let amount = CustomerPortalProjectView.formatCustomerAmount(amount: delta, currency: currencyCode)
        return amount
    }
}

public struct CustomerChangeOrderDetail: Codable, Identifiable, Hashable, Sendable {
    public struct Event: Codable, Identifiable, Hashable, Sendable {
        public let id: String
        public let fromStatus: String?
        public let toStatus: String
        public let note: String?
        public let createdAt: String
    }

    public let id: String
    public let kind: String
    public let status: String
    public let title: String
    public let description: String?
    public let scheduleImpactLevel: String
    public let scheduleImpactSummary: String?
    public let scheduleDeltaDays: Int?
    public let customerAmountDelta: Double?
    public let currency: String
    public let hasLinkedDiscussion: Bool
    public let hasLinkedDocument: Bool
    public let hasLinkedRequest: Bool
    public let hasLinkedMilestone: Bool
    public let implementedAt: String?
    public let createdAt: String
    public let updatedAt: String
    public let events: [Event]

    public var needsCustomerDecision: Bool {
        status == "proposed" || status == "under_review"
    }

    public var commercialLine: String? {
        guard let delta = customerAmountDelta, delta > 0 else { return nil }
        return CustomerPortalProjectView.formatCustomerAmount(amount: delta, currency: currency)
    }

    public var hasLinkedRecords: Bool {
        hasLinkedDiscussion || hasLinkedDocument || hasLinkedRequest || hasLinkedMilestone
    }
}
