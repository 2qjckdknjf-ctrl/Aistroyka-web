import SwiftUI
import WebKit

/// Read-only content without Safari, external navigation, popups or page scripts.
/// Legal documents retain their text and legal links; website sales/navigation
/// chrome is excluded. Evidence accepts file responses, never HTML or redirects.
public struct CompanionContentView: View {
    let url: URL
    let kind: CompanionContentKind
    let title: String
    let unavailableTitle: String
    let retryTitle: String
    @State private var failed = false
    @State private var loaded = false
    @State private var attempt = 0

    public init(url: URL, kind: CompanionContentKind, title: String, unavailableTitle: String, retryTitle: String) {
        self.url = url
        self.kind = kind
        self.title = title
        self.unavailableTitle = unavailableTitle
        self.retryTitle = retryTitle
    }

    public var body: some View {
        ZStack {
            CompanionWebContent(url: url, kind: kind, failed: $failed, loaded: $loaded)
                .id(attempt)
                .opacity(loaded && !failed ? 1 : 0)
                .accessibilityHidden(!loaded || failed)
            if failed {
                VStack(spacing: 16) {
                    Text(unavailableTitle).multilineTextAlignment(.center)
                    Button(retryTitle) { failed = false; loaded = false; attempt += 1 }
                }.padding()
            } else if !loaded {
                ProgressView()
            }
        }
        .navigationTitle(title)
        .navigationBarTitleDisplayMode(.inline)
        .accessibilityIdentifier("companion_content")
    }
}

private struct CompanionWebContent: UIViewRepresentable {
    let url: URL
    let kind: CompanionContentKind
    @Binding var failed: Bool
    @Binding var loaded: Bool

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.defaultWebpagePreferences.allowsContentJavaScript = false
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = context.coordinator
        view.uiDelegate = context.coordinator
        view.allowsLinkPreview = false
        if CompanionLinkPolicy.allows(url, kind: kind, initialURL: url) {
            view.load(URLRequest(url: url))
        } else {
            DispatchQueue.main.async { failed = true }
        }
        return view
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        let parent: CompanionWebContent
        init(_ parent: CompanionWebContent) { self.parent = parent }

        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = action.request.url, action.targetFrame?.isMainFrame == true,
                  CompanionLinkPolicy.allows(url, kind: parent.kind, initialURL: parent.url) else {
                // A blocked link never hands off to the OS or replaces the current document.
                decisionHandler(.cancel)
                if !parent.loaded { parent.failed = true }
                return
            }
            if parent.kind == .legal, url.fragment == nil || url.path != webView.url?.path {
                parent.loaded = false
            }
            decisionHandler(.allow)
        }

        func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
                     decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
            let allowed = response.isForMainFrame && response.canShowMIMEType && CompanionLinkPolicy.allowsResponse(
                response.response, kind: parent.kind, initialURL: parent.url)
            decisionHandler(allowed ? .allow : .cancel)
            if !allowed { parent.failed = true }
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            guard parent.kind == .legal else { parent.loaded = true; return }
            // Show only the legal document. Fail closed if there is no document
            // container; never flash the site's purchase CTAs while loading.
            let script = """
            (() => {
              const main = document.querySelector('main, article, [role="main"]');
              if (!main) return false;
              const copy = main.cloneNode(true);
              copy.querySelectorAll('script, iframe, form, button, nav, header, footer, aside').forEach(e => e.remove());
              copy.querySelectorAll('a').forEach(a => {
                const u = new URL(a.href, location.href);
                const legal = u.protocol === 'https:' && u.hostname === 'aistroyka.ai' && !u.port &&
                  !u.username && !u.password && !u.search && /^\\/(en|ru|es|it)\\/(privacy|terms)\\/?$/.test(u.pathname);
                const commerce = /(?:^|\\/)(subscribe|pricing|billing|checkout|upgrade|register|login|dashboard)(?:\\/|$)/i.test(u.pathname);
                if (!legal && commerce) { a.remove(); }
                else if (!legal) { a.replaceWith(document.createTextNode(a.textContent || '')); }
              });
              document.body.replaceChildren(copy);
              return true;
            })()
            """
            webView.evaluateJavaScript(script) { result, error in
                self.parent.failed = error != nil || (result as? Bool) != true
                self.parent.loaded = !self.parent.failed
            }
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            parent.failed = true
        }
        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            parent.failed = true
        }
        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                     for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? { nil }
    }
}
