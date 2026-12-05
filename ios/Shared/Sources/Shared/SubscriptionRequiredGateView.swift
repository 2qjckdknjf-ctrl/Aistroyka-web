//
//  SubscriptionRequiredGateView.swift
//  Shared
//

import SwiftUI

/// Blocking screen: native apps are free to install; org plan is purchased on the website.
public struct SubscriptionRequiredGateView: View {
    @Environment(\.scenePhase) private var scenePhase

    public let title: String
    public let bodyText: String
    public let choosePlanTitle: String
    public let signOutTitle: String
    public let choosePlanURL: URL
    public let onSignOut: () -> Void
    /// Called when the app returns to foreground after website Checkout / login→subscribe.
    public let onRecheckAccess: (() -> Void)?
    public let accessibilityId: String

    public init(
        title: String,
        bodyText: String,
        choosePlanTitle: String,
        signOutTitle: String,
        choosePlanURL: URL,
        accessibilityId: String = "subscription_required",
        onSignOut: @escaping () -> Void,
        onRecheckAccess: (() -> Void)? = nil
    ) {
        self.title = title
        self.bodyText = bodyText
        self.choosePlanTitle = choosePlanTitle
        self.signOutTitle = signOutTitle
        self.choosePlanURL = choosePlanURL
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
            Link(destination: choosePlanURL) {
                Text(choosePlanTitle)
                    .font(.headline)
                    .frame(maxWidth: .infinity)
                    .padding()
                    .background(Color.accentColor)
                    .foregroundStyle(.white)
                    .clipShape(RoundedRectangle(cornerRadius: 12))
            }
            .padding(.horizontal, 24)
            .accessibilityIdentifier("\(accessibilityId)_open_website")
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
