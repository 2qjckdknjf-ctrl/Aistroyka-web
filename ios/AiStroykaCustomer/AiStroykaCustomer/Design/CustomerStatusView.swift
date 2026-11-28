import SwiftUI

struct CustomerStatusView: View {
    enum Kind { case loading, unauthorized, error }

    let kind: Kind
    let message: String
    var actionTitle: String?
    var action: (() -> Void)?

    var body: some View {
        VStack(spacing: CustomerTokens.space4) {
            if kind == .loading {
                ProgressView()
                    .tint(CustomerTokens.yellow)
            } else {
                Image(systemName: kind == .unauthorized ? "person.crop.circle.badge.exclamationmark" : "exclamationmark.triangle.fill")
                    .font(.system(size: 28, weight: .semibold))
                    .foregroundStyle(kind == .unauthorized ? CustomerTokens.warning : CustomerTokens.danger)
                    .accessibilityHidden(true)
            }
            Text(message)
                .font(.system(size: 17))
                .multilineTextAlignment(.center)
                .foregroundStyle(CustomerTokens.textPrimary)
                .padding(.horizontal, CustomerTokens.space6)
            if let actionTitle, let action {
                Button(actionTitle, action: action)
                    .buttonStyle(CustomerPrimaryButtonStyle())
                    .padding(.horizontal, CustomerTokens.space6)
                    .frame(maxWidth: 320)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(CustomerTokens.bg.ignoresSafeArea())
    }
}
