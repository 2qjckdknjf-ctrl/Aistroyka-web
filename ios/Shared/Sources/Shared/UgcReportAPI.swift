import Foundation

public struct UgcReportRequest: Encodable, Sendable {
    public let kind: String
    public let contentType: String?
    public let targetId: String?
    public let targetUserId: String?
    public let reason: String
    public let details: String

    public init(
        kind: String,
        contentType: String? = nil,
        targetId: String? = nil,
        targetUserId: String? = nil,
        reason: String,
        details: String
    ) {
        self.kind = kind
        self.contentType = contentType
        self.targetId = targetId
        self.targetUserId = targetUserId
        self.reason = reason
        self.details = details
    }
}

public struct UgcReportResponse: Decodable, Sendable {
    public let data: Ticket

    public struct Ticket: Decodable, Sendable {
        public let id: String
        public let subject: String
        public let status: String
    }
}

public enum UgcReportAPI {
    public static func submit(_ body: UgcReportRequest) async throws -> UgcReportResponse {
        try await APIClient.shared.request(
            path: "api/v1/ugc/reports",
            method: "POST",
            body: body,
            keyDecoding: .useDefaultKeys
        )
    }
}
