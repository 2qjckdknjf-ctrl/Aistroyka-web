import SwiftUI

/// Customer shell tokens aligned with iOS V4.3 brand kit (`DESIGN_SYSTEM.md`: navy + `#FFC400`).
enum CustomerTokens {
    static let bg = Color(red: 3 / 255, green: 11 / 255, blue: 22 / 255)
    static let elevated = Color(red: 7 / 255, green: 20 / 255, blue: 37 / 255)
    static let card = Color(red: 9 / 255, green: 24 / 255, blue: 42 / 255)
    static let cardStrong = Color(red: 13 / 255, green: 32 / 255, blue: 54 / 255)
    static let border = Color(red: 32 / 255, green: 54 / 255, blue: 80 / 255)
    static let textPrimary = Color(red: 244 / 255, green: 247 / 255, blue: 252 / 255)
    static let textSecondary = Color(red: 163 / 255, green: 175 / 255, blue: 192 / 255)
    static let yellow = Color(red: 255 / 255, green: 196 / 255, blue: 0 / 255)
    static let yellowInk = Color(red: 5 / 255, green: 11 / 255, blue: 28 / 255)
    static let dataBlue = Color(red: 37 / 255, green: 151 / 255, blue: 255 / 255)
    static let cyan = Color(red: 34 / 255, green: 199 / 255, blue: 242 / 255)
    static let success = Color(red: 39 / 255, green: 211 / 255, blue: 107 / 255)
    static let warning = Color(red: 255 / 255, green: 159 / 255, blue: 10 / 255)
    static let danger = Color(red: 255 / 255, green: 69 / 255, blue: 58 / 255)

    // Backward-compatible aliases used across existing Customer views.
    static let canvas = bg
    static let fieldFill = card
    static let gold = yellow
    static let error = danger

    static let screenX: CGFloat = 16
    static let space2: CGFloat = 8
    static let space3: CGFloat = 12
    static let space4: CGFloat = 16
    static let space6: CGFloat = 24
    static let corner: CGFloat = 14
    static let radiusCard: CGFloat = 16
    static let touch: CGFloat = 48
    static let ctaHeight: CGFloat = 56
    static let motion: Double = 0.22
}

struct CustomerPrimaryButtonStyle: ButtonStyle {
    var disabled: Bool = false

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: 16, weight: .semibold))
            .foregroundStyle(CustomerTokens.yellowInk)
            .frame(maxWidth: .infinity)
            .frame(minHeight: CustomerTokens.ctaHeight)
            .background(CustomerTokens.yellow.opacity(disabled || configuration.isPressed ? 0.7 : 1))
            .clipShape(RoundedRectangle(cornerRadius: CustomerTokens.corner, style: .continuous))
    }
}

struct CustomerSecondaryButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: 16, weight: .semibold))
            .foregroundStyle(CustomerTokens.textPrimary)
            .frame(maxWidth: .infinity)
            .frame(minHeight: CustomerTokens.touch)
            .background(CustomerTokens.elevated.opacity(configuration.isPressed ? 0.7 : 1))
            .overlay(
                RoundedRectangle(cornerRadius: CustomerTokens.corner, style: .continuous)
                    .stroke(CustomerTokens.border, lineWidth: 1)
            )
            .clipShape(RoundedRectangle(cornerRadius: CustomerTokens.corner, style: .continuous))
    }
}
