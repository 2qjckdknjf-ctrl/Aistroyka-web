import Foundation

/// Read-only server entitlement check. iOS never constructs commerce destinations.
public enum BillingAccessService {
    public static func preferredLocale(_ preferred: String? = nil) -> String {
        let raw = (preferred ?? Locale.current.languageCode ?? "en").lowercased()
        switch raw.prefix(2) {
        case "ru": return "ru"
        case "es": return "es"
        case "it": return "it"
        default: return "en"
        }
    }

    public static func fetchStatus(locale: String? = nil) async throws -> BillingAccessStatus {
        let loc = preferredLocale(locale)
        return try await APIClient.shared.request(
            path: "billing/access-status?locale=\(loc)",
            method: "GET"
        )
    }
}
