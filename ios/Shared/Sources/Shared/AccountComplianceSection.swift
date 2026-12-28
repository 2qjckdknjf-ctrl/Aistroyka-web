import SwiftUI

public struct AccountComplianceSection: View {
    private let privacyTitle: String
    private let termsTitle: String
    private let deletionInstructionsTitle: String
    private let deleteTitle: String
    private let linkColor: Color
    private let deleteColor: Color
    private let isDeleting: Bool
    private let onDelete: () -> Void

    public init(
        privacyTitle: String,
        termsTitle: String,
        deletionInstructionsTitle: String,
        deleteTitle: String,
        linkColor: Color,
        deleteColor: Color,
        isDeleting: Bool,
        onDelete: @escaping () -> Void
    ) {
        self.privacyTitle = privacyTitle
        self.termsTitle = termsTitle
        self.deletionInstructionsTitle = deletionInstructionsTitle
        self.deleteTitle = deleteTitle
        self.linkColor = linkColor
        self.deleteColor = deleteColor
        self.isDeleting = isDeleting
        self.onDelete = onDelete
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            legalLink(title: privacyTitle, page: .privacy, identifier: "pilot_account_privacy")
            legalLink(title: termsTitle, page: .terms, identifier: "pilot_account_terms")
            legalLink(
                title: deletionInstructionsTitle,
                page: .accountDeletion,
                identifier: "pilot_account_deletion_instructions"
            )
            Button(action: onDelete) {
                Text(deleteTitle)
                    .frame(maxWidth: .infinity, minHeight: 44)
            }
            .buttonStyle(.plain)
            .foregroundStyle(deleteColor)
            .disabled(isDeleting)
            .accessibilityIdentifier("pilot_account_delete")
        }
    }

    private func legalLink(title: String, page: ProductLegalPage, identifier: String) -> some View {
        let url = ProductLegalLinks.pageURL(page, languageCode: ProductLegalLinks.currentLanguageCode())
        return Link(destination: url) {
            Text(title)
                .frame(maxWidth: .infinity, alignment: .leading)
                .frame(minHeight: 44)
        }
        .foregroundStyle(linkColor)
        .accessibilityIdentifier(identifier)
    }
}
