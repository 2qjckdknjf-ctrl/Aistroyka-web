import Foundation

/// Purpose-scoped navigation, not a global openURL override: auth, invitations,
/// system settings, phone and email continue to use their existing paths.
public enum CompanionContentKind: Sendable, Equatable { case legal, evidence }

public enum CompanionLinkPolicy {
    public static func allows(_ url: URL, kind: CompanionContentKind, initialURL: URL) -> Bool {
        guard let parts = URLComponents(url: url, resolvingAgainstBaseURL: false),
              parts.scheme?.lowercased() == "https", parts.host != nil,
              parts.user == nil, parts.password == nil, parts.port == nil else { return false }
        switch kind {
        case .legal:
            guard parts.host?.lowercased() == "aistroyka.ai", parts.query == nil else { return false }
            // No web login, dashboard, help hub, registration or redirect parameters.
            let path = parts.percentEncodedPath
            return ["en", "ru", "es", "it"].contains { locale in
                ["/\(locale)/privacy", "/\(locale)/terms"].contains { path == $0 || path == $0 + "/" }
            }
        case .evidence:
            // A server evidence reference may display a file, never become a browser
            // destination. No redirect hop (even on the same host) is authorized.
            guard url == initialURL else { return false }
            let commerce = Set(["subscribe", "subscription", "subscriptions", "pricing", "billing",
                                "checkout", "upgrade", "register", "login", "dashboard"])
            guard !parts.path.lowercased().split(separator: "/").contains(where: { commerce.contains(String($0)) }) else { return false }
            let redirects = Set(["next", "redirect", "redirect_to", "redirect_uri", "return", "return_to", "url", "destination"])
            guard !(parts.queryItems ?? []).contains(where: { redirects.contains($0.name.lowercased()) }) else { return false }
            // File endpoints and signed storage URLs need not have an extension.
            // The response MIME/status check, not a filename, authorizes rendering.
            return true
        }
    }

    public static func allowsResponse(_ response: URLResponse, kind: CompanionContentKind, initialURL: URL) -> Bool {
        guard let url = response.url, allows(url, kind: kind, initialURL: initialURL),
              let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else { return false }
        let mime = response.mimeType?.lowercased() ?? ""
        switch kind {
        case .legal: return mime == "text/html"
        case .evidence:
            return ["application/pdf", "image/png", "image/jpeg", "image/heic", "image/webp", "image/gif",
                    "video/mp4", "video/quicktime", "audio/mpeg", "audio/mp4", "audio/wav"].contains(mime)
        }
    }
}
