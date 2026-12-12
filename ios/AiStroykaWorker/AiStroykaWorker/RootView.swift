//
//  RootView.swift
//  AiStroykaWorker
//

import SwiftUI
import Shared

struct RootView: View {
    @EnvironmentObject var appState: AppState
    @ObservedObject private var store = AppStateStoreManager.shared

    var body: some View {
        Group {
            if UITestLaunchHooks.isE2EEnabled, appState.isE2EBootstrapping {
                ProgressView(NSLocalizedString("worker_signing_in", comment: ""))
                    .accessibilityIdentifier("pilot_worker_e2e_bootstrapping")
            } else if WorkerV43Preview.showsCatalogWithoutAuth {
                WorkerTabShell(
                    project: ProjectDTO(id: "preview-project", name: WorkerV43PreviewCatalog.projectName),
                    onLogout: {},
                    onLeaveProject: {}
                )
                .environmentObject(appState)
            } else if appState.isLoggedIn, appState.isCheckingAccess {
                ProgressView(NSLocalizedString("worker_checking_session", comment: ""))
                    .accessibilityIdentifier("pilot_worker_checking_session")
            } else if appState.isLoggedIn, !appState.hasSubscriptionAccess {
                SubscriptionRequiredGateView(
                    title: NSLocalizedString("worker_subscription_required_title", comment: ""),
                    bodyText: NSLocalizedString("worker_subscription_required_body", comment: ""),
                    choosePlanTitle: NSLocalizedString(
                        appState.subscriptionGateUsesRegisterCTA
                            ? "worker_subscription_register_and_pay"
                            : "worker_subscription_choose_plan",
                        comment: ""
                    ),
                    signOutTitle: NSLocalizedString("worker_sign_out", comment: ""),
                    choosePlanURL: appState.choosePlanURL
                        ?? BillingWebsiteURLs.registerAndSubscribe(),
                    accessibilityId: "worker_subscription_required",
                    onSignOut: { appState.logout() },
                    onRecheckAccess: { appState.recheckSubscriptionAccess() }
                )
            } else if appState.isLoggedIn {
                if UITestLaunchHooks.isE2EEnabled,
                   UITestLaunchHooks.e2eOpenReportDraft,
                   let projectId = UITestLaunchHooks.e2eProjectId {
                    ReportCreateView(
                        projectId: projectId,
                        dayId: store.state.shift.dayId,
                        draftReportId: nil,
                        taskId: nil,
                        taskTitle: nil
                    )
                    .accessibilityElement(children: .contain)
                    .accessibilityIdentifier("pilot_worker_e2e_report_draft_shell")
                } else {
                    HomeContainerView()
                }
            } else if !store.state.hasCompletedWorkerIntro {
                WorkerOnboardingView()
            } else {
                LoginView()
            }
        }
        .onAppear {
            Task { @MainActor in
                if UITestLaunchHooks.isE2EEnabled {
                    appState.isE2EBootstrapping = true
                }
                await UITestLaunchHooks.prepareWorkerSurfaceIfNeeded(store: store, appState: appState)
                await AppRuntime.configureSharedNetworkingForWorker()
                await APIClient.shared.setTokenProvider { await AuthService.shared.getAccessToken() }
                if UITestLaunchHooks.isE2EEnabled {
                    await performWorkerE2EAutoSignInIfNeeded(appState: appState)
                    appState.isE2EBootstrapping = false
                } else {
                    appState.checkSession()
                }
                if appState.isLoggedIn, appState.hasSubscriptionAccess { PushRegistrationService.registerIfNeeded() }
            }
        }
        .overlay(alignment: .topLeading) {
            Color.clear
                .frame(width: 8, height: 8)
                .accessibilityIdentifier(WorkerV43Preview.isEnabled ? "pilot_worker_v43_preview_on" : "pilot_worker_v43_preview_off")
                .accessibilityLabel(WorkerV43Preview.isEnabled ? "preview-on" : "preview-off")
        }
        .onReceive(NotificationCenter.default.publisher(for: .apiClientDidReceiveUnauthorized)) { output in
            guard !UITestLaunchHooks.isE2EEnabled else { return }
            let profile = output.userInfo?["clientProfile"] as? String
            guard profile == MobileClientProfile.worker.rawValue else { return }
            appState.logout()
        }
        .onChange(of: appState.isLoggedIn) { loggedIn in
            if loggedIn, appState.hasSubscriptionAccess { PushRegistrationService.registerIfNeeded() }
        }
        .onChange(of: appState.hasSubscriptionAccess) { allowed in
            if appState.isLoggedIn, allowed { PushRegistrationService.registerIfNeeded() }
        }
    }

    private func performWorkerE2EAutoSignInIfNeeded(appState: AppState) async {
        guard E2EAutoSignIn.canAutoSignIn else { return }
        appState.bootstrapAuthError = nil
        var lastError: String?

        if E2EAutoSignIn.hasPrefetchedSession,
           let token = E2EAutoSignIn.prefetchedAccessToken,
           let userId = E2EAutoSignIn.prefetchedUserId {
            await AuthService.shared.seedE2ESession(
                accessToken: token,
                userId: userId,
                email: E2EAutoSignIn.email
            )
            await waitForE2EAccessTokenIfNeeded()
            await appState.checkSessionAndWait()
            if appState.isLoggedIn { return }
            lastError = NSLocalizedString("worker_error_generic", comment: "")
            await AuthService.shared.signOut()
            appState.bootstrapAuthError = nil
        }

        guard let email = E2EAutoSignIn.email, let password = E2EAutoSignIn.password else {
            if let lastError { appState.bootstrapAuthError = lastError }
            return
        }

        for attempt in 0..<4 {
            if attempt > 0 {
                try? await Task.sleep(nanoseconds: 1_000_000_000)
            }
            do {
                try await AuthService.shared.signIn(email: email, password: password)
                await waitForE2EAccessTokenIfNeeded()
                await appState.checkSessionAndWait()
                if appState.isLoggedIn { return }
                lastError = NSLocalizedString("worker_error_generic", comment: "")
            } catch let apiError as APIError {
                lastError = apiError.message
            } catch {
                lastError = error.localizedDescription
            }
        }
        if let lastError {
            appState.bootstrapAuthError = lastError
        }
    }

    private func waitForE2EAccessTokenIfNeeded() async {
        guard UITestLaunchHooks.isE2EEnabled else { return }
        for _ in 0..<40 where await AuthService.shared.getAccessToken() == nil {
            try? await Task.sleep(nanoseconds: 250_000_000)
        }
    }
}
