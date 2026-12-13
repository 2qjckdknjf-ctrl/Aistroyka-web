#!/usr/bin/env python3
"""Offline Customer invite-only source/resource regression guard (macOS).

Run: python3 ios/scripts/check-customer-invite-flow.py
Checks form wiring, the access-screen actions, locale copy and Xcode membership;
Foundation resolves the 16 invite/access strings from the actual locale files.
This is not a SwiftUI build or device test. No network, accounts or credentials.
"""

import argparse
import importlib.util
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location(
    "store_localization", Path(__file__).with_name("check-store-localization.py")
)
localization = importlib.util.module_from_spec(spec)
spec.loader.exec_module(localization)

APP = "AiStroykaCustomer"
SCOPES = {
    "cust_login_no_invite_hint": "CustomerLoginView.swift",
    "cust_subscription_required_title": "./CustomerRootView.swift",
    "cust_subscription_required_body": "./CustomerRootView.swift",
    "cust_subscription_recheck": "./CustomerRootView.swift",
}
REMOVED_KEYS = ("cust_login_register_on_website", "cust_subscription_register_and_pay")
INVITE_TERMS = {
    "en": ("contractor", "invitation", "email"),
    "ru": ("подрядчик", "приглашени", "email"),
    "es": ("contratista", "invitación", "correo"),
    "it": ("appaltatore", "invito", "email"),
}
COMMERCE_COPY = re.compile(
    r"register|subscrib|subscription|buy|\bplans?\b|checkout|"
    r"регистр|подписк|оплат|купит|платн|тариф|пакет|"
    r"registr|suscrib|suscrip|pagu|pagar|compre|comprar|abbon|paga|acquist|\bpian[oi]\b",
    re.IGNORECASE,
)


def swift_code(source):
    """Discard comments, retaining strings (including URL // sequences)."""
    return re.sub(r'("(?:\\.|[^"\\])*")|//[^\n]*|/\*[\s\S]*?\*/',
                  lambda match: match[1] or "", source)


def inspect(root):
    errors = []
    app = root / "ios" / APP / APP
    login = swift_code((app / "Views/CustomerLoginView.swift").read_text())
    root_view = swift_code((app / "CustomerRootView.swift").read_text())

    def require(condition, message):
        if not condition:
            errors.append(message)

    require(not re.search(r"\b(?:Link|openURL)\s*\(", login),
            "login must contain invite instructions, not an external link")
    require('"pilot_customer_register_website"' not in login,
            "login contractor commerce control returned")
    require('"pilot_customer_invite_hint"' in login,
            "login invite instructions need their accessibility identifier")
    for pattern, description in (
        (r'TextField\(NSLocalizedString\("cust_email_placeholder",\s*comment:\s*""\),\s*text:\s*\$email\)', "email binding"),
        (r'SecureField\(NSLocalizedString\("cust_password_placeholder",\s*comment:\s*""\),\s*text:\s*\$password\)', "secure password binding"),
        (r'Button\(action:\s*signIn\)', "sign-in button action"),
        (r'\.onSubmit\s*\{\s*signIn\(\)\s*\}', "keyboard submit action"),
        (r'AuthService\.shared\.signIn\(email:\s*emailTrimmed,\s*password:\s*passwordTrimmed\)\s*sessionState\.checkSession\(\)', "password auth followed by session check"),
        (r'guard !emailTrimmed\.isEmpty, !passwordTrimmed\.isEmpty else\s*\{\s*errorMessage = NSLocalizedString\("cust_err_empty_credentials", comment: ""\)\s*return\s*\}', "empty-credential validation before auth"),
    ):
        require(re.search(pattern, login) is not None, f"login lost {description}")
    for identifier in ("email", "password", "sign_in", "login_error", "apple_sign_in", "google_sign_in"):
        require(f'"pilot_customer_{identifier}"' in login, f"login lost {identifier} UI identifier")
    require("SignInWithAppleButton(.signIn)" in login and "Button(action: startGoogle)" in login,
            "existing social sign-in controls must remain")
    require('recheckTitle: NSLocalizedString("cust_subscription_recheck"' in root_view
            and "choosePlanURL:" not in root_view,
            "Customer access screen must recheck access without a website destination")
    require("sessionState.choosePlanURL" not in root_view and "subscriptionGateUsesRegisterCTA" not in root_view,
            "Customer access screen must not consume contractor commerce routing state")
    require("!sessionState.hasSubscriptionAccess" in root_view
            and "!sessionState.isAuthorizedRole" in root_view
            and "sessionState.recheckSubscriptionAccess()" in root_view,
            "existing access, role and recheck gates must remain")

    for path in app.rglob("*.swift"):
        source = swift_code(path.read_text())
        require(not re.search(r"BillingWebsiteURLs\.(?:registerAndSubscribe|loginThenSubscribe|subscribe)\s*\(", source)
                and not re.search(r'"[^"\n]*/(?:subscribe|register|checkout)\b', source),
                f"Customer commerce destination in {path.relative_to(root)}")

    cases = []
    all_keys = None
    english = None
    for locale in localization.LOCALES:
        path = app / f"{locale}.lproj/Localizable.strings"
        values = localization.load_plist(path)
        require(not localization.duplicate_keys(path), f"{locale}: duplicate localization keys")
        if all_keys is None:
            all_keys, english = set(values), values
        require(set(values) == all_keys, f"{locale}: Customer full key-set parity")
        for key in REMOVED_KEYS:
            require(key not in values, f"{locale}: obsolete commerce key {key}")
        for key in SCOPES:
            value = values.get(key, "")
            require(bool(value.strip()), f"{locale}: missing {key}")
            require(not COMMERCE_COPY.search(value), f"{locale}: commerce instruction in {key}")
            require(not localization.placeholders(value), f"{locale}: unexpected placeholder in {key}")
            if locale != "en":
                require(value != english.get(key), f"{locale}: English fallback copy in {key}")
        for key in ("cust_login_no_invite_hint", "cust_subscription_required_body"):
            for term in INVITE_TERMS[locale]:
                require(term in values.get(key, "").lower(), f"{locale}: {key} must mention {term}")
        cases.append({"app": APP, "locale": locale, "bundlePath": str(path.parent),
                      "values": {key: values.get(key, "") for key in SCOPES}, "formats": {}})
    localization.check_project_and_sources(root, APP, SCOPES, errors)
    return errors, cases


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[2])
    parser.add_argument("--skip-runtime", action="store_true")
    parser.add_argument("--runtime-report", type=Path)
    args = parser.parse_args()
    if args.skip_runtime and args.runtime_report:
        parser.error("--runtime-report requires the Foundation runtime check")
    try:
        errors, cases = inspect(args.root.resolve())
    except (OSError, ValueError, KeyError) as error:
        print(f"FAIL: cannot inspect Customer source/resources: {error}")
        return 1
    if errors:
        for error in errors:
            print(f"FAIL: {error}")
        return 1
    print("PASS: Customer form wiring, invite-only destinations, access gates, 4 locale copies and Xcode membership (source checks)", flush=True)
    if args.skip_runtime:
        print("NOT_RUN: Foundation lookup (--skip-runtime)")
        return 0
    with tempfile.TemporaryDirectory(prefix="customer-invite-check-") as temporary:
        temp = Path(temporary)
        probe = temp / "lookup.swift"
        probe.write_text(localization.SWIFT)
        manifest = temp / "lookups.json"
        manifest.write_text(json.dumps(cases, ensure_ascii=False))
        report = args.runtime_report.resolve() if args.runtime_report else temp / "runtime-report.json"
        result = subprocess.run(["/usr/bin/xcrun", "swift", "-module-cache-path", str(temp / "module-cache"),
                                 str(probe), str(manifest), str(report)], check=False, timeout=120)
        return result.returncode


if __name__ == "__main__":
    sys.exit(main())
