import XCTest
@testable import Shared

final class ProductLegalLinksTests: XCTestCase {
    func testPrivacyAndTermsUseTheAppLocale() {
        XCTAssertEqual(
            ProductLegalLinks.pageURL(.privacy, languageCode: "ru").absoluteString,
            "https://aistroyka.ai/ru/privacy"
        )
        XCTAssertEqual(
            ProductLegalLinks.pageURL(.terms, languageCode: "es").absoluteString,
            "https://aistroyka.ai/es/terms"
        )
        XCTAssertEqual(
            ProductLegalLinks.pageURL(.privacy, languageCode: "it").absoluteString,
            "https://aistroyka.ai/it/privacy"
        )
        XCTAssertEqual(
            ProductLegalLinks.pageURL(.terms, languageCode: "en").absoluteString,
            "https://aistroyka.ai/en/terms"
        )
        XCTAssertEqual(
            ProductLegalLinks.pageURL(.privacy, languageCode: "de").absoluteString,
            "https://aistroyka.ai/en/privacy"
        )
        XCTAssertEqual(
            ProductLegalLinks.pageURL(.terms, languageCode: nil).absoluteString,
            "https://aistroyka.ai/en/terms"
        )
    }
}
