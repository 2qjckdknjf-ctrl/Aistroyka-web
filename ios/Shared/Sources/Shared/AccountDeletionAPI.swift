import Foundation

public struct AccountDeletionConfirmation: Encodable, Sendable {
    public let confirm: String

    public init() {
        confirm = "DELETE"
    }
}

public struct AccountDeletionResponse: Decodable, Sendable {
    public let data: Status

    public struct Status: Decodable, Sendable {
        public let deleted: Bool
    }
}

public enum AccountDeletionAPI {
    public static func deleteOwnAccount() async throws -> AccountDeletionResponse {
        try await APIClient.shared.request(
            path: "api/v1/account",
            method: "DELETE",
            body: AccountDeletionConfirmation(),
            keyDecoding: .useDefaultKeys
        )
    }
}
