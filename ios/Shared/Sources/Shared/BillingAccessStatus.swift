import Foundation

/// Companion apps consume only entitlement data. Unknown fields (including server
/// commerce URLs and redirect targets) are deliberately not decoded or stored.
public struct BillingAccessStatus: Decodable, Sendable {
    public let allowed: Bool
    public let reason: String?

    public init(allowed: Bool, reason: String? = nil) {
        self.allowed = allowed
        self.reason = reason
    }
}
