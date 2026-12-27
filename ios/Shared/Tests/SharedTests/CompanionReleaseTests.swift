import XCTest
@testable import Shared

final class CompanionReleaseTests: XCTestCase {
    // UC-C01: No org, unpaid org and active org: only the server allowed bit grants access.
    func testEntitlementsIgnoreEveryServerCommerceDestination() throws {
        let destinations = [
            "/subscribe", "/en/billing", "https://aistroyka.ai/en/register?next=/subscribe",
            "https://aistroyka.ai/en/login?next=%2Fen%2Fsubscribe",
            "https://aistroyka.ai/en/dashboard", "https://aistroyka.ai/en/help/subscription",
            "https://elsewhere.invalid/redirect?url=https%3A%2F%2Fcheckout.invalid",
            "aistroyka://subscribe", "javascript:location='/subscribe'"
        ]
        for allowed in [false, true] {
            for reason in ["plan_required", "subscription_required", "past_due", "active"] {
                for destination in destinations {
                    let data = try JSONSerialization.data(withJSONObject: [
                        "allowed": allowed, "reason": reason,
                        "choosePlanUrl": destination, "registerUrl": destination
                    ])
                    let status = try JSONDecoder().decode(BillingAccessStatus.self, from: data)
                    XCTAssertEqual(status.allowed, allowed)
                    XCTAssertEqual(status.reason, reason)
                    XCTAssertEqual(Set(Mirror(reflecting: status).children.compactMap(\.label)), ["allowed", "reason"])
                }
            }
        }
    }

    func testMalformedCommerceFieldsCannotBreakEntitlementRefresh() throws {
        let data = Data(#"{"allowed":false,"reason":"plan_required","choosePlanUrl":{"next":"/subscribe"},"registerUrl":42}"#.utf8)
        XCTAssertFalse(try JSONDecoder().decode(BillingAccessStatus.self, from: data).allowed)
        XCTAssertThrowsError(try JSONDecoder().decode(BillingAccessStatus.self, from: Data(#"{"reason":"active"}"#.utf8)))
    }

    // UC-C02: Fixed legal destinations in all four locales remain available.
    func testLegalDocumentsAndAnchorsRemainReachableInFourLocales() {
        for locale in ["en", "ru", "es", "it"] {
            for page in [ProductLegalPage.privacy, .terms] {
                let initial = ProductLegalLinks.pageURL(page, languageCode: locale)
                XCTAssertTrue(CompanionLinkPolicy.allows(initial, kind: .legal, initialURL: initial))
                XCTAssertTrue(CompanionLinkPolicy.allows(URL(string: initial.absoluteString + "#rights")!, kind: .legal, initialURL: initial))
                XCTAssertTrue(CompanionLinkPolicy.allowsResponse(response(initial, mime: "text/html"), kind: .legal, initialURL: initial))
            }
        }
    }

    // UC-C03: Website navigation and redirect parameters cannot escape legal content.
    func testLegalNavigationRejectsCommerceHelpLoginAndRedirects() {
        let initial = URL(string: "https://aistroyka.ai/en/privacy")!
        let paths = ["/subscribe", "/en/subscribe", "/en/pricing", "/en/billing", "/en/upgrade",
                     "/en/register", "/en/login", "/en/dashboard", "/en/help/subscription",
                     "/en/privacy?next=/subscribe", "/en/terms?redirect=%252Fsubscribe", "/en/%70rivacy"]
        for path in paths {
            XCTAssertFalse(CompanionLinkPolicy.allows(URL(string: "https://aistroyka.ai" + path)!, kind: .legal, initialURL: initial), path)
        }
        for raw in ["http://aistroyka.ai/en/privacy", "https://aistroyka.ai.evil.invalid/en/privacy",
                    "https://aistroyka.ai@evil.invalid/en/privacy", "https://aistroyka.ai:8443/en/privacy",
                    "aistroyka://subscribe", "javascript:alert(1)", "file:///en/privacy"] {
            XCTAssertFalse(CompanionLinkPolicy.allows(URL(string: raw)!, kind: .legal, initialURL: initial), raw)
        }
        XCTAssertFalse(CompanionLinkPolicy.allowsResponse(response(initial, mime: "text/html", status: 302), kind: .legal, initialURL: initial))
    }

    // UC-C04: A server file stays viewable; arbitrary HTML and redirect hops do not.
    func testEvidenceAllowsFilesAndRejectsRedirectsAndHTML() {
        for (ext, mime) in [("pdf", "application/pdf"), ("jpg", "image/jpeg"), ("png", "image/png"), ("mp4", "video/mp4")] {
            let initial = URL(string: "https://files.invalid/evidence.\(ext)?token=synthetic")!
            XCTAssertTrue(CompanionLinkPolicy.allows(initial, kind: .evidence, initialURL: initial))
            XCTAssertTrue(CompanionLinkPolicy.allowsResponse(response(initial, mime: mime), kind: .evidence, initialURL: initial))
            XCTAssertFalse(CompanionLinkPolicy.allowsResponse(response(initial, mime: "text/html"), kind: .evidence, initialURL: initial))
            XCTAssertFalse(CompanionLinkPolicy.allowsResponse(response(initial, mime: mime, status: 302), kind: .evidence, initialURL: initial))
            for redirect in ["https://aistroyka.ai/en/subscribe", "https://files.invalid/redirect", "https://files.invalid/other.pdf"] {
                let url = URL(string: redirect)!
                XCTAssertFalse(CompanionLinkPolicy.allows(url, kind: .evidence, initialURL: initial))
                XCTAssertFalse(CompanionLinkPolicy.allowsResponse(response(url, mime: mime), kind: .evidence, initialURL: initial))
            }
        }
    }

    func testExtensionlessEvidenceEndpointRequiresFileResponse() {
        let url = URL(string: "https://files.invalid/api/documents/synthetic/content?token=synthetic")!
        XCTAssertTrue(CompanionLinkPolicy.allows(url, kind: .evidence, initialURL: url))
        XCTAssertTrue(CompanionLinkPolicy.allowsResponse(response(url, mime: "application/pdf"), kind: .evidence, initialURL: url))
        XCTAssertFalse(CompanionLinkPolicy.allowsResponse(response(url, mime: "text/html"), kind: .evidence, initialURL: url))
        let disguised = URL(string: "https://files.invalid/link.html")!
        XCTAssertFalse(CompanionLinkPolicy.allowsResponse(response(disguised, mime: "text/html"), kind: .evidence, initialURL: disguised))
    }

    func testServerEvidenceCannotBeACommerceOrCustomSchemeLink() {
        for raw in ["https://aistroyka.ai/en/subscribe", "https://aistroyka.ai/en/login?next=/subscribe",
                    "https://aistroyka.ai/en/help/billing",
                    "https://files.invalid/redirect?next=/en/subscribe", "aistroyka://subscribe",
                    "file:///tmp/file.pdf", "http://files.invalid/file.pdf"] {
            let url = URL(string: raw)!
            XCTAssertFalse(CompanionLinkPolicy.allows(url, kind: .evidence, initialURL: url), raw)
        }
    }

    // UC-C05: OAuth remains independent of content navigation restrictions.
    func testGoogleAndAppleCallbackConstructionForAllApps() throws {
        for app in ["manager", "worker", "customer"] {
            for provider in ["google", "apple"] {
                let callback = "ai.aistroyka.\(app)://auth-callback"
                let url = try AuthPKCE.authorizeURL(supabaseURL: "https://auth.invalid", provider: provider,
                                                  redirectTo: callback, challenge: "synthetic-challenge")
                let query = URLComponents(url: url, resolvingAgainstBaseURL: false)!.queryItems!
                XCTAssertEqual(query.first { $0.name == "redirect_to" }?.value, callback)
                XCTAssertEqual(query.first { $0.name == "provider" }?.value, provider)
                XCTAssertEqual(try AuthPKCE.authCode(fromCallback: URL(string: callback + "?code=synthetic")!), "synthetic")
            }
        }
    }

    private func response(_ url: URL, mime: String, status: Int = 200) -> HTTPURLResponse {
        HTTPURLResponse(url: url, statusCode: status, httpVersion: nil, headerFields: ["Content-Type": mime])!
    }
}
