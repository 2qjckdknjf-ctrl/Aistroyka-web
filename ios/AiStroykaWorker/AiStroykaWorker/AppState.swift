//
//  AppState.swift
//  AiStroykaWorker
//

import Foundation
import SwiftUI
import Shared

@MainActor
final class AppState: ObservableObject {
    @Published var isLoggedIn: Bool = false
    @Published var currentUser: String?
    /// Shown on LoginView when live E2E bootstrap sign-in fails (UITest reads `pilot_worker_login_error`).
    @Published var bootstrapAuthError: String?
    /// Live E2E: block home until programmatic sign-in finishes.
    @Published var isE2EBootstrapping = false
    @Published var isCheckingAccess = false
    /// Paid org / pilot access. Apps are free; product requires a website plan.
    @Published var hasSubscriptionAccess = true
    @Published var choosePlanURL: URL?
    @Published var subscriptionGateUsesRegisterCTA = false

    private let auth: AuthService
    
    init(auth: AuthService = .shared) {
        self.auth = auth
    }
    
    func checkSession() {
        Task { await refreshSessionState() }
    }

    /// Recheck after returning from website Checkout / login→subscribe.
    func recheckSubscriptionAccess() {
        guard isLoggedIn, !hasSubscriptionAccess, !isCheckingAccess else { return }
        Task {
            isCheckingAccess = true
            defer { isCheckingAccess = false }
            await refreshSubscriptionAccess()
        }
    }

    /// Live E2E: wait until Supabase session is visible to SwiftUI after programmatic sign-in.
    func checkSessionAndWait(maxAttempts: Int = 40) async {
        bootstrapAuthError = nil
        for _ in 0..<maxAttempts {
            await refreshSessionState()
            if isLoggedIn, hasSubscriptionAccess { return }
            try? await Task.sleep(nanoseconds: 500_000_000)
        }
    }

    private func refreshSessionState() async {
        let session = await auth.currentSession()
        guard let session else {
            isLoggedIn = false
            currentUser = nil
            hasSubscriptionAccess = true
            choosePlanURL = nil
            subscriptionGateUsesRegisterCTA = false
            isCheckingAccess = false
            return
        }
        isLoggedIn = true
        currentUser = session.user.email
        isCheckingAccess = true
        defer { isCheckingAccess = false }
        await refreshSubscriptionAccess()
    }

    private func refreshSubscriptionAccess() async {
        do {
            let status = try await BillingAccessService.fetchStatus()
            hasSubscriptionAccess = status.allowed
            choosePlanURL = BillingWebsiteURLs.resolveChoosePlan(from: status)
            subscriptionGateUsesRegisterCTA = status.reason == "plan_required"
        } catch {
            // Offline and server errors are not an unpaid plan. Keep access so a
            // signed-in worker still reaches home, push registration, and the queue.
        }
    }
    
    func logout() {
        Task {
            if await auth.currentSession() != nil {
                try? await WorkerAPI.unregisterDevice()
            }
            await auth.signOut()
            AppStateStoreManager.shared.clearSessionScopedCache()
            isLoggedIn = false
            currentUser = nil
            hasSubscriptionAccess = true
            choosePlanURL = nil
            subscriptionGateUsesRegisterCTA = false
        }
    }
}