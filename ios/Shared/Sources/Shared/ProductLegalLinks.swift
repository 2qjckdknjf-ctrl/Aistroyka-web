import Foundation

public enum ProductLegalPage: String, Sendable {
    case privacy
    case terms
}

public enum ProductLegalLinks {
    public static func pageURL(_ page: ProductLegalPage, languageCode: String?) -> URL {
        let locale = localePrefix(languageCode)
        let slug: String
        switch page {
        case .privacy:
            slug = "privacy"
        case .terms:
            slug = "terms"
        }
        guard let url = URL(string: "https://aistroyka.ai/\(locale)/\(slug)") else {
            preconditionFailure("legal URL is static")
        }
        return url
    }

    public static func currentLanguageCode() -> String? {
        Locale.current.language.languageCode?.identifier
    }

    private static func localePrefix(_ languageCode: String?) -> String {
        switch languageCode?.lowercased() {
        case "ru":
            return "ru"
        case "es":
            return "es"
        case "it":
            return "it"
        default:
            return "en"
        }
    }
}
