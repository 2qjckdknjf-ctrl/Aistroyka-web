import Foundation
import Shared

@MainActor
final class CustomerSessionState: ObservableObject {
    @Published var isLoggedIn = false
    @Published var isAuthorizedRole = false
    @Published var isCheckingSession = false
    @Published var authErrorMessage: String?
    @Published var roleFailureMessage: String?
    @Published var sessionCheckFailed = false
    @Published var signedInEmail: String?
    /// Server-controlled organization entitlement; Customer remains invite-only.
    @Published var hasSubscriptionAccess = true

    private var unauthorizedObserver: NSObjectProtocol?

    init() {
        unauthorizedObserver = NotificationCenter.default.addObserver(
            forName: .apiClientDidReceiveUnauthorized,
            object: nil,
            queue: .main
        ) { [weak self] notification in
            guard let self else { return }
            let profile = notification.userInfo?["clientProfile"] as? String
            guard profile == MobileClientProfile.customer.rawValue else { return }
            Task { await self.handleUnauthorizedFromAPI() }
        }
    }

    deinit {
        if let unauthorizedObserver {
            NotificationCenter.default.removeObserver(unauthorizedObserver)
        }
    }

    func clearAuthError() {
        authErrorMessage = nil
    }

    func checkSession() {
        Task { await runSessionCheck() }
    }

    func signOut() async {
        await AuthService.shared.signOut()
        isLoggedIn = false
        isAuthorizedRole = false
        signedInEmail = nil
        roleFailureMessage = nil
        sessionCheckFailed = false
        authErrorMessage = nil
        hasSubscriptionAccess = true
    }

    private func handleUnauthorizedFromAPI() async {
        await signOut()
        authErrorMessage = NSLocalizedString("cust_err_session_expired", comment: "")
    }

    private func runSessionCheck() async {
        isCheckingSession = true
        defer { isCheckingSession = false }
        roleFailureMessage = nil
        sessionCheckFailed = false
        guard await AuthService.shared.getAccessToken() != nil else {
            isLoggedIn = false
            isAuthorizedRole = false
            hasSubscriptionAccess = true
            return
        }
        isLoggedIn = true

        // Billing / org plan first — unpaid / no-org cold installs go to the website.
        await refreshSubscriptionAccess()
        if !hasSubscriptionAccess {
            isAuthorizedRole = false
            return
        }

        await completeCustomerRoleCheck()
    }

    /// Recheck when access changes through the organization administrator.
    func recheckSubscriptionAccess() {
        guard isLoggedIn, !hasSubscriptionAccess, !isCheckingSession else { return }
        Task {
            isCheckingSession = true
            defer { isCheckingSession = false }
            await refreshSubscriptionAccess()
            // Organization access restored: finish the /me role path that
            // was skipped while the subscription gate was up.
            if hasSubscriptionAccess {
                await completeCustomerRoleCheck()
            }
        }
    }

    private func completeCustomerRoleCheck() async {
        do {
            let me = try await CustomerAPI.me()
            signedInEmail = me.data?.email
            let role = me.data?.role
            if CustomerAuthGate.allowsCustomerSession(role: role) {
                isAuthorizedRole = true
                authErrorMessage = nil
                return
            }
            isAuthorizedRole = false
            if CustomerAuthGate.contractorRoleUsingWrongApp(role) {
                roleFailureMessage = NSLocalizedString("cust_err_use_manager", comment: "")
            } else {
                roleFailureMessage = NSLocalizedString("cust_err_not_customer", comment: "")
            }
        } catch {
            // Transient /me failure: keep retry, do not force website paywall over a paid session.
            isAuthorizedRole = false
            sessionCheckFailed = true
            authErrorMessage = NSLocalizedString("cust_err_session_retry", comment: "")
        }
    }

    private func refreshSubscriptionAccess() async {
        do {
            let status = try await BillingAccessService.fetchStatus()
            hasSubscriptionAccess = status.allowed
        } catch {
            // Offline, 5xx, and auth transport failures are not an unpaid plan.
            // Leave access unchanged so /me still runs and a blip can offer Retry.
        }
    }
}
