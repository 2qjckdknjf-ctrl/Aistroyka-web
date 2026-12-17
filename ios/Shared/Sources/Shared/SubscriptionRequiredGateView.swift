//
//  SubscriptionRequiredGateView.swift
//  Shared
//

import SwiftUI

/// Blocking companion screen. Access is determined by the server, not a local action.
public struct SubscriptionRequiredGateView: View {
    @Environment(\.scenePhase) private var scenePhase

    public let title: String
    public let bodyText: String
    public let recheckTitle: String
    public let signOutTitle: String
    public let onSignOut: () -> Void
    /// Rechecks server access on request and when the app returns to the foreground.
    public let onRecheckAccess: (() -> Void)?
    public let accessibilityId: String

    public init(
        title: String,
        bodyText: String,
        recheckTitle: String,
        signOutTitle: String,
        accessibilityId: String = "subscription_required",
        onSignOut: @escaping () -> Void,
        onRecheckAccess: (() -> Void)? = nil
    ) {
        self.title = title
        self.bodyText = bodyText
        self.recheckTitle = recheckTitle
        self.signOutTitle = signOutTitle
        self.accessibilityId = accessibilityId
        self.onSignOut = onSignOut
        self.onRecheckAccess = onRecheckAccess
    }

    public var body: some View {
        VStack(spacing: 20) {
            Spacer()
            Text(title)
                .font(.title2.weight(.semibold))
                .multilineTextAlignment(.center)
            Text(bodyText)
                .font(.body)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
                .padding(.horizontal, 24)
            Button {
                onRecheckAccess?()
            } label: {
                Text(recheckTitle)
                    .font(.headline)
                    .frame(maxWidth: .infinity)
                    .padding()
                    .background(Color.accentColor)
                    .foregroundStyle(.white)
                    .clipShape(RoundedRectangle(cornerRadius: 12))
            }
            .padding(.horizontal, 24)
            .disabled(onRecheckAccess == nil)
            .accessibilityIdentifier("\(accessibilityId)_recheck")
            Button(signOutTitle, action: onSignOut)
                .padding(.top, 8)
                .accessibilityIdentifier("\(accessibilityId)_sign_out")
            Spacer()
        }
        .padding()
        .accessibilityIdentifier(accessibilityId)
        .onChange(of: scenePhase) { phase in
            if phase == .active {
                onRecheckAccess?()
            }
        }
    }
}
