import SwiftUI
import AuthenticationServices
import Shared

struct CustomerLoginView: View {
    @EnvironmentObject var sessionState: CustomerSessionState
    @FocusState private var focusedField: Field?
    @State private var email = ""
    @State private var password = ""
    @State private var errorMessage: String?
    @State private var isLoading = false
    @State private var appleNonce = ""

    private enum Field { case email, password }

    private var shownError: String? { errorMessage ?? sessionState.authErrorMessage }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: CustomerTokens.space4) {
                brandHeader
                formCard
            }
            .padding(.horizontal, CustomerTokens.screenX)
            .padding(.vertical, CustomerTokens.space6)
        }
        .background(CustomerTokens.bg.ignoresSafeArea())
        #if DEBUG
        .onAppear {
            guard E2EAutoSignIn.isEnabled,
                  let fixtureEmail = E2EAutoSignIn.email,
                  let fixturePassword = E2EAutoSignIn.password else { return }
            email = fixtureEmail
            password = fixturePassword
        }
        #endif
    }

    private var brandHeader: some View {
        VStack(alignment: .leading, spacing: CustomerTokens.space3) {
            HStack(spacing: 0) {
                Text("AISTROYKA")
                    .font(.system(size: 18, weight: .semibold))
                    .foregroundStyle(CustomerTokens.textPrimary)
                Text(".AI")
                    .font(.system(size: 18, weight: .semibold))
                    .foregroundStyle(CustomerTokens.yellow)
            }
            Text(NSLocalizedString("cust_login_headline", comment: ""))
                .font(.system(size: 28, weight: .semibold))
                .foregroundStyle(CustomerTokens.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
            Text(NSLocalizedString("cust_login_subhead", comment: ""))
                .font(.system(size: 15))
                .foregroundStyle(CustomerTokens.textSecondary)
            Text(NSLocalizedString("cust_login_native_note", comment: ""))
                .font(.system(size: 13))
                .foregroundStyle(CustomerTokens.textSecondary)
                .accessibilityIdentifier("pilot_customer_login_native_note")
        }
    }

    private var formCard: some View {
        VStack(alignment: .leading, spacing: 14) {
            field(
                TextField(NSLocalizedString("cust_email_placeholder", comment: ""), text: $email)
                    .textContentType(.emailAddress)
                    .keyboardType(.emailAddress)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled(true)
                    .focused($focusedField, equals: .email)
                    .accessibilityIdentifier("pilot_customer_email")
            )

            field(
                SecureField(NSLocalizedString("cust_password_placeholder", comment: ""), text: $password)
                    .textContentType(.password)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled(true)
                    .focused($focusedField, equals: .password)
                    .submitLabel(.go)
                    .onSubmit { signIn() }
                    .accessibilityIdentifier("pilot_customer_password")
            )

            if let err = shownError {
                Text(err)
                    .font(.subheadline)
                    .foregroundStyle(CustomerTokens.danger)
                    .accessibilityIdentifier("pilot_customer_login_error")
            }

            Button(action: signIn) {
                Text(isLoading ? NSLocalizedString("cust_signing_in", comment: "") : NSLocalizedString("cust_sign_in", comment: ""))
            }
            .buttonStyle(CustomerPrimaryButtonStyle(disabled: isLoading))
            .disabled(isLoading)
            .accessibilityIdentifier("pilot_customer_sign_in")
            #if DEBUG
            .accessibilityValue(Text(fixtureInputStatus))
            #endif

            // Store download without invite: register + pay on the website.
            Text(NSLocalizedString("cust_login_no_invite_hint", comment: ""))
                .font(.system(size: 13))
                .foregroundStyle(CustomerTokens.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
            Link(destination: BillingWebsiteURLs.registerAndSubscribe()) {
                Text(NSLocalizedString("cust_login_register_on_website", comment: ""))
                    .font(.system(size: 16, weight: .semibold))
                    .frame(maxWidth: .infinity)
                    .frame(minHeight: CustomerTokens.touch)
                    .foregroundStyle(CustomerTokens.textPrimary)
                    .background(CustomerTokens.elevated)
                    .clipShape(RoundedRectangle(cornerRadius: CustomerTokens.corner, style: .continuous))
            }
            .accessibilityIdentifier("pilot_customer_register_website")

            SignInWithAppleButton(.signIn) { request in
                appleNonce = AuthNonce.random()
                request.requestedScopes = [.fullName, .email]
                request.nonce = AuthNonce.sha256Hex(appleNonce)
            } onCompletion: { result in
                handleApple(result)
            }
            .signInWithAppleButtonStyle(.whiteOutline)
            .frame(height: CustomerTokens.touch)
            .disabled(isLoading)
            .accessibilityIdentifier("pilot_customer_apple_sign_in")

            Button(action: startGoogle) {
                Text(NSLocalizedString("cust_continue_google", comment: ""))
            }
            .buttonStyle(CustomerSecondaryButtonStyle())
            .disabled(isLoading)
            .accessibilityIdentifier("pilot_customer_google_sign_in")

            Text(NSLocalizedString("cust_login_google_browser_hint", comment: ""))
                .font(.system(size: 12))
                .foregroundStyle(CustomerTokens.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(CustomerTokens.space4)
        .background(CustomerTokens.card)
        .overlay(
            RoundedRectangle(cornerRadius: CustomerTokens.radiusCard, style: .continuous)
                .stroke(CustomerTokens.border, lineWidth: 1)
        )
        .clipShape(RoundedRectangle(cornerRadius: CustomerTokens.radiusCard, style: .continuous))
    }

    private func field<Content: View>(_ content: Content) -> some View {
        content
            .padding(.horizontal, 12)
            .frame(minHeight: CustomerTokens.touch)
            .background(CustomerTokens.elevated)
            .clipShape(RoundedRectangle(cornerRadius: CustomerTokens.corner, style: .continuous))
            .foregroundStyle(CustomerTokens.textPrimary)
            .tint(CustomerTokens.yellow)
    }

    #if DEBUG
    private var fixtureInputStatus: String {
        guard E2EAutoSignIn.isEnabled,
              let expectedEmail = E2EAutoSignIn.email,
              let expectedPassword = E2EAutoSignIn.password else { return "" }
        if email != expectedEmail { return "fixture_email_mismatch" }
        if password != expectedPassword { return "fixture_password_mismatch" }
        return "fixture_match"
    }
    #endif

    private func signIn() {
        sessionState.clearAuthError()
        errorMessage = nil
        let emailTrimmed = email.trimmingCharacters(in: .whitespacesAndNewlines)
        let passwordTrimmed = password.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !emailTrimmed.isEmpty, !passwordTrimmed.isEmpty else {
            errorMessage = NSLocalizedString("cust_err_empty_credentials", comment: "")
            return
        }
        Task { @MainActor in
            isLoading = true
            defer { isLoading = false }
            do {
                try await AuthService.shared.signIn(email: emailTrimmed, password: passwordTrimmed)
                sessionState.checkSession()
            } catch let apiError as APIError {
                errorMessage = apiError.code == "invalid_credentials"
                    ? NSLocalizedString("cust_err_invalid_credentials", comment: "")
                    : apiError.message
            } catch {
                errorMessage = error.localizedDescription
            }
        }
    }

    private func handleApple(_ result: Result<ASAuthorization, Error>) {
        switch result {
        case .success(let auth):
            guard let credential = auth.credential as? ASAuthorizationAppleIDCredential,
                  let tokenData = credential.identityToken,
                  let idToken = String(data: tokenData, encoding: .utf8) else {
                errorMessage = NSLocalizedString("cust_err_apple_sign_in", comment: "")
                return
            }
            let fullName = [credential.fullName?.givenName, credential.fullName?.familyName]
                .compactMap { $0 }
                .joined(separator: " ")
                .trimmingCharacters(in: .whitespacesAndNewlines)
            Task { @MainActor in
                isLoading = true
                defer { isLoading = false }
                do {
                    try await AuthService.shared.signInWithApple(
                        idToken: idToken,
                        nonce: appleNonce.isEmpty ? nil : appleNonce,
                        fullName: fullName.isEmpty ? nil : fullName
                    )
                    sessionState.checkSession()
                } catch let apiError as APIError {
                    errorMessage = apiError.message
                } catch {
                    errorMessage = error.localizedDescription
                }
            }
        case .failure(let error):
            if (error as NSError).code == ASAuthorizationError.canceled.rawValue { return }
            errorMessage = error.localizedDescription
        }
    }

    private func startGoogle() {
        errorMessage = nil
        isLoading = true
        Task { @MainActor in
            defer { isLoading = false }
            do {
                try await AuthOAuthSession.shared.signIn(provider: .google, ephemeralSession: true)
                sessionState.checkSession()
            } catch AuthOAuthError.canceled {
                return
            } catch let apiError as APIError {
                errorMessage = apiError.message
            } catch {
                errorMessage = NSLocalizedString("cust_err_google_sign_in", comment: "")
            }
        }
    }
}
