import SwiftUI

struct CustomerStatusView: View {
    enum Kind { case loading, unauthorized, error, empty }

    let kind: Kind
    let message: String
    var actionTitle: String?
    var action: (() -> Void)?

    var body: some View {
        VStack(spacing: CustomerTokens.space4) {
            statusMark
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

    @ViewBuilder
    private var statusMark: some View {
        switch kind {
        case .loading:
            ProgressView()
                .tint(CustomerTokens.yellow)
        case .unauthorized:
            symbol("person.crop.circle.badge.exclamationmark", tint: CustomerTokens.warning)
        case .error:
            symbol("exclamationmark.triangle.fill", tint: CustomerTokens.danger)
        case .empty:
            symbol("tray", tint: CustomerTokens.textSecondary)
        }
    }

    private func symbol(_ name: String, tint: Color) -> some View {
        Image(systemName: name)
            .font(.system(size: 28, weight: .semibold))
            .foregroundStyle(tint)
            .accessibilityHidden(true)
    }
}
