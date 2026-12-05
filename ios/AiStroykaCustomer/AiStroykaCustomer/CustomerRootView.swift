import SwiftUI
import Shared

struct CustomerRootView: View {
    @EnvironmentObject var sessionState: CustomerSessionState
    @State private var didStartSession = false

    var body: some View {
        Group {
            if sessionState.isCheckingSession {
                CustomerStatusView(kind: .loading, message: NSLocalizedString("cust_checking_session", comment: ""))
                    .accessibilityIdentifier("pilot_customer_checking_session")
            } else if !sessionState.isLoggedIn {
                CustomerLoginView()
            } else if !sessionState.hasSubscriptionAccess {
                SubscriptionRequiredGateView(
                    title: NSLocalizedString("cust_subscription_required_title", comment: ""),
                    bodyText: NSLocalizedString("cust_subscription_required_body", comment: ""),
                    choosePlanTitle: NSLocalizedString(
                        sessionState.subscriptionGateUsesRegisterCTA
                            ? "cust_subscription_register_and_pay"
                            : "cust_subscription_choose_plan",
                        comment: ""
                    ),
                    signOutTitle: NSLocalizedString("cust_sign_out", comment: ""),
                    choosePlanURL: sessionState.choosePlanURL
                        ?? BillingWebsiteURLs.registerAndSubscribe(),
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
                await AppRuntime.configureSharedNetworkingForCustomer()
                await APIClient.shared.setTokenProvider { await AuthService.shared.getAccessToken() }
                sessionState.checkSession()
            }
        }
    }
}
