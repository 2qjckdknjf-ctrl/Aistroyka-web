//
//  BillingAccess.swift
//  Shared
//
//  Paid-plan gate for native apps. Apps are free to install; product access
//  requires an active organization subscription chosen on the website.
//

import Foundation

public struct BillingAccessStatus: Decodable, Sendable {
    public let allowed: Bool
    public let reason: String?
    public let choosePlanUrl: String?
    public let registerUrl: String?

    public init(allowed: Bool, reason: String? = nil, choosePlanUrl: String? = nil, registerUrl: String? = nil) {
        self.allowed = allowed
        self.reason = reason
        self.choosePlanUrl = choosePlanUrl
        self.registerUrl = registerUrl
    }
}

public enum BillingWebsiteURLs {
    public static let productionOrigin = "https://aistroyka.ai"

    public static func preferredLocale(_ preferred: String? = nil) -> String {
        let raw = (preferred ?? Locale.current.languageCode ?? "en").lowercased()
        switch raw.prefix(2) {
        case "ru": return "ru"
        case "es": return "es"
        case "it": return "it"
        default: return "en"
        }
    }

    public static func origin() -> String {
        let base = Config.baseURL.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        if base.hasPrefix("http://") || base.hasPrefix("https://"),
           !base.contains("localhost"),
           !base.contains("127.0.0.1") {
            return base
        }
        return productionOrigin
    }

    /// Store install without invite: register then pay (Manager/Worker contractor path only).
    public static func registerAndSubscribe(locale: String? = nil) -> URL {
        let loc = preferredLocale(locale)
        return URL(string: "\(origin())/\(loc)/register?next=/subscribe")!
    }

    /// Native session ≠ Safari cookies: send unpaid users through web login → subscribe.
    public static func loginThenSubscribe(locale: String? = nil) -> URL {
        let loc = preferredLocale(locale)
        let next = "%2F\(loc)%2Fsubscribe"
        return URL(string: "\(origin())/\(loc)/login?next=\(next)")!
    }

    /// Customer is invite-only — never create a contractor owner via register→subscribe.
    public static func customerLogin(locale: String? = nil) -> URL {
        let loc = preferredLocale(locale)
        return URL(string: "\(origin())/\(loc)/login")!
    }

    /// Logged-in unpaid user (has org): plan picker after web auth.
    public static func subscribe(locale: String? = nil) -> URL {
        loginThenSubscribe(locale: locale)
    }

    public static func resolveChoosePlan(from status: BillingAccessStatus, locale: String? = nil) -> URL {
        // No org yet → registration + pay path for cold store installs.
        if status.reason == "plan_required" {
            if let raw = status.registerUrl, let url = URL(string: raw) {
                return url
            }
            return registerAndSubscribe(locale: locale)
        }
        // Has org but unpaid: prefer server choosePlanUrl only if it already routes via login.
        if let raw = status.choosePlanUrl, let url = URL(string: raw) {
            // Server returns bare /subscribe which Safari cannot use without cookies —
            // wrap through web login so cabinet/site stay reachable after native sign-in.
            if raw.contains("/subscribe"), !raw.contains("/login") {
                return loginThenSubscribe(locale: locale)
            }
            return url
        }
        return loginThenSubscribe(locale: locale)
    }

    /// Customer app: invitees sign in on the website; unpaid orgs wait for contractor billing.
    public static func resolveCustomerChoosePlan(from status: BillingAccessStatus, locale: String? = nil) -> URL {
        if status.reason == "plan_required" {
            return customerLogin(locale: locale)
        }
        return loginThenSubscribe(locale: locale)
    }
}

public enum BillingAccessService {
    public static func fetchStatus(locale: String? = nil) async throws -> BillingAccessStatus {
        let loc = BillingWebsiteURLs.preferredLocale(locale)
        return try await APIClient.shared.request(
            path: "billing/access-status?locale=\(loc)",
            method: "GET"
        )
    }
}
