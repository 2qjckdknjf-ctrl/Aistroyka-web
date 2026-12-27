import SwiftUI
import Shared

struct CustomerRootView: View {
    @EnvironmentObject var sessionState: CustomerSessionState
    @State private var didStartSession = false

    var body: some View {
        Group {
            if CustomerStorePreview.isEnabled {
                CustomerTabShell()
            } else if sessionState.isCheckingSession {
                CustomerStatusView(kind: .loading, message: NSLocalizedString("cust_checking_session", comment: ""))
                    .accessibilityIdentifier("pilot_customer_checking_session")
            } else if !sessionState.isLoggedIn {
                CustomerLoginView()
            } else if !sessionState.hasSubscriptionAccess {
                SubscriptionRequiredGateView(
                    title: NSLocalizedString("cust_subscription_required_title", comment: ""),
                    bodyText: NSLocalizedString("cust_subscription_required_body", comment: ""),
                    recheckTitle: NSLocalizedString("cust_subscription_recheck", comment: ""),
                    signOutTitle: NSLocalizedString("cust_sign_out", comment: ""),
                    accessibilityId: "customer_subscription_required",
                    onSignOut: {
                        Task { await sessionState.signOut() }
                    },
                    onRecheckAccess: { sessionState.recheckSubscriptionAccess() }
                )
            } else if sessionState.sessionCheckFailed {
                CustomerStatusView(
                    kind: .error,
                    message: sessionState.authErrorMessage ?? NSLocalizedString("cust_err_session_retry", comment: ""),
                    actionTitle: NSLocalizedString("cust_retry", comment: "")
                ) {
                    sessionState.checkSession()
                }
                .accessibilityIdentifier("pilot_customer_session_retry")
            } else if !sessionState.isAuthorizedRole {
                CustomerStatusView(
                    kind: .unauthorized,
                    message: sessionState.roleFailureMessage ?? NSLocalizedString("cust_err_not_customer", comment: ""),
                    actionTitle: NSLocalizedString("cust_sign_out", comment: "")
                ) {
                    Task { await sessionState.signOut() }
                }
                .accessibilityIdentifier("pilot_customer_unauthorized")
            } else {
                CustomerTabShell()
            }
        }
        .onAppear {
            // Group forwards onAppear to its changing children. Bootstrapping
            // each login/loading transition can discard the form's local state.
            guard !didStartSession else { return }
            didStartSession = true
            Task { @MainActor in
                guard !CustomerStorePreview.isEnabled else { return }
                await AppRuntime.configureSharedNetworkingForCustomer()
                await APIClient.shared.setTokenProvider { await AuthService.shared.getAccessToken() }
                sessionState.checkSession()
            }
        }
    }
}

enum CustomerStorePreview {
    /// Sample cabinet for UI tests and store captures. Never shown in a normal launch.
    static var isEnabled: Bool {
        let env = ProcessInfo.processInfo.environment
        let args = ProcessInfo.processInfo.arguments
        let preview = env["AISTROYKA_CUSTOMER_PREVIEW"] == "1" || args.contains("-AISTROYKA_CUSTOMER_PREVIEW")
        let uiTest = env["AISTROYKA_UI_TEST"] == "1" || args.contains("-AISTROYKA_UI_TEST")
        return preview && uiTest
    }

    static var projects: [CustomerAPI.PortalProject] {
        [
            CustomerAPI.PortalProject(id: "preview-riverside", name: NSLocalizedString("cust_preview_project_riverside", comment: "")),
            CustomerAPI.PortalProject(id: "preview-workshop", name: NSLocalizedString("cust_preview_project_workshop", comment: "")),
        ]
    }
}
