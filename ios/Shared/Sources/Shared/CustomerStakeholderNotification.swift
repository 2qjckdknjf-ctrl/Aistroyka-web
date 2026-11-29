import Foundation

/// Customer-safe stakeholder notification under `convertFromSnakeCase`.
/// GET `/api/v1/projects/:id/stakeholder-notifications` → `{ data, unread }`.
public struct CustomerStakeholderNotification: Codable, Identifiable, Hashable, Sendable {
    public let id: String
    public let kind: String
    public let title: String
    public let body: String?
    public let readAt: String?
    public let createdAt: String
    public let clientRequestId: String?
    public let stakeholderInviteId: String?
    public let emailDeliveredAt: String?

    public var isUnread: Bool { readAt == nil }

    public init(
        id: String,
        kind: String,
        title: String,
        body: String?,
        readAt: String?,
        createdAt: String,
        clientRequestId: String?,
        stakeholderInviteId: String?,
        emailDeliveredAt: String?
    ) {
        self.id = id
        self.kind = kind
        self.title = title
        self.body = body
        self.readAt = readAt
        self.createdAt = createdAt
        self.clientRequestId = clientRequestId
        self.stakeholderInviteId = stakeholderInviteId
        self.emailDeliveredAt = emailDeliveredAt
    }
}

public struct CustomerStakeholderNotificationsPage: Codable, Hashable, Sendable {
    public let data: [CustomerStakeholderNotification]
    public let unread: Int
}
