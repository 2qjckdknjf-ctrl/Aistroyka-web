//
//  CustomerProfileView.swift
//  AiStroykaCustomer
//

import SwiftUI
import Shared

struct CustomerProfileView: View {
    @EnvironmentObject var sessionState: CustomerSessionState
    @State private var confirmDelete = false
    @State private var isDeletingAccount = false
    @State private var deleteError: String?

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: CustomerTokens.space4) {
                    VStack(alignment: .leading, spacing: 8) {
                        Text(NSLocalizedString("cust_profile_title", comment: ""))
                            .font(.system(size: 28, weight: .semibold))
                            .foregroundStyle(CustomerTokens.textPrimary)
                        if CustomerStorePreview.isEnabled {
                            Text(NSLocalizedString("cust_preview_profile_role", comment: ""))
                                .font(.system(size: 15))
                                .foregroundStyle(CustomerTokens.yellow)
                                .accessibilityIdentifier("pilot_customer_profile_email")
                        } else if let email = sessionState.signedInEmail, !email.isEmpty {
                            Text(email)
                                .font(.system(size: 15))
                                .foregroundStyle(CustomerTokens.yellow)
                                .accessibilityIdentifier("pilot_customer_profile_email")
                        }
                    }

                    profileCard(
                        title: NSLocalizedString("cust_profile_what_you_see", comment: ""),
                        body: NSLocalizedString("cust_profile_what_you_see_body", comment: "")
                    )
                    profileCard(
                        title: NSLocalizedString("cust_profile_native_hint", comment: ""),
                        body: NSLocalizedString("cust_profile_native_hint_body", comment: "")
                    )

                    Button {
                        Task { await sessionState.signOut() }
                    } label: {
                        Text(NSLocalizedString("cust_sign_out", comment: ""))
                            .frame(maxWidth: .infinity)
                            .frame(minHeight: CustomerTokens.touch)
                    }
                    .buttonStyle(CustomerSecondaryButtonStyle())
                    .accessibilityIdentifier("pilot_customer_profile_sign_out")

                    AccountComplianceSection(
                        privacyTitle: NSLocalizedString("cust_privacy_policy", comment: ""),
                        termsTitle: NSLocalizedString("cust_terms", comment: ""),
                        deleteTitle: NSLocalizedString("cust_delete_account", comment: ""),
                        unavailableTitle: NSLocalizedString("cust_content_unavailable", comment: ""),
                        retryTitle: NSLocalizedString("cust_retry", comment: ""),
                        linkColor: CustomerTokens.yellow,
                        deleteColor: CustomerTokens.danger,
                        isDeleting: isDeletingAccount,
                        onDelete: { confirmDelete = true }
                    )
                    if let deleteError {
                        Text(deleteError)
                            .font(.caption)
                            .foregroundStyle(CustomerTokens.danger)
                    }
                }
                .padding(.horizontal, CustomerTokens.screenX)
                .padding(.vertical, CustomerTokens.space6)
            }
            .background(CustomerTokens.bg.ignoresSafeArea())
            .navigationTitle(NSLocalizedString("cust_tab_profile", comment: ""))
            .toolbarBackground(CustomerTokens.elevated, for: .navigationBar)
            .toolbarBackground(.visible, for: .navigationBar)
            .toolbarColorScheme(.dark, for: .navigationBar)
            .accessibilityIdentifier("pilot_customer_profile")
            .confirmationDialog(
                NSLocalizedString("cust_delete_account_title", comment: ""),
                isPresented: $confirmDelete,
                titleVisibility: .visible
            ) {
                Button(NSLocalizedString("cust_delete_account_action", comment: ""), role: .destructive) {
                    Task { await deleteAccount() }
                }
                Button(NSLocalizedString("cust_cancel", comment: ""), role: .cancel) {}
            } message: {
                Text(NSLocalizedString("cust_delete_account_body", comment: ""))
            }
        }
    }

    private func deleteAccount() async {
        isDeletingAccount = true
        deleteError = nil
        defer { isDeletingAccount = false }
        do {
            _ = try await AccountDeletionAPI.deleteOwnAccount()
            await sessionState.signOut()
        } catch {
            deleteError = NSLocalizedString("cust_delete_account_failed", comment: "")
        }
    }

    private func profileCard(title: String, body: String) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title)
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(CustomerTokens.textPrimary)
            Text(body)
                .font(.system(size: 14))
                .foregroundStyle(CustomerTokens.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(CustomerTokens.space4)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(CustomerTokens.card)
        .overlay(
            RoundedRectangle(cornerRadius: CustomerTokens.radiusCard, style: .continuous)
                .stroke(CustomerTokens.border, lineWidth: 1)
        )
        .clipShape(RoundedRectangle(cornerRadius: CustomerTokens.radiusCard, style: .continuous))
    }
}
