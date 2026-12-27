#!/usr/bin/env python3
"""Offline companion source + executable Swift regression suite. No network/accounts.
Run from the export root: python3 ios/scripts/check-companion-release.py
This compiles unchanged Foundation production files, existing XCTest cases, and
exact extracted invite/refresh methods. It is not a SwiftUI or simulator test.
"""
import argparse
import importlib.util
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('l10n', Path(__file__).with_name('check-store-localization.py'))
l10n = importlib.util.module_from_spec(spec)
spec.loader.exec_module(l10n)
APPS = [('AiStroykaManager', 'mgr', 'ManagerRootView.swift', 'ManagerSessionState.swift', 'ManagerLoginView.swift'),
        ('AiStroykaWorker', 'worker', 'RootView.swift', 'AppState.swift', 'LoginView.swift'),
        ('AiStroykaCustomer', 'cust', 'CustomerRootView.swift', 'CustomerSessionState.swift', 'CustomerLoginView.swift')]

def read(path):
    return (ROOT / path).read_text()

def code(source):
    return re.sub(r'("(?:\\.|[^"\\])*")|//[^\n]*|/\*[\s\S]*?\*/', lambda m: m[1] or '', source)

def method(source, name):
    # Balanced braces while ignoring strings/comments; preserve exact method body.
    start = re.search(r'(?:public |private |static )*func ' + re.escape(name) + r'\(', source).start()
    opening = source.index('{', start)
    depth = 1
    tokens = re.compile(r'"(?:\\.|[^"\\])*"|//[^\n]*|/\*[\s\S]*?\*/|[{}]')
    for match in tokens.finditer(source, opening + 1):
        if match[0] == '{': depth += 1
        elif match[0] == '}': depth -= 1
        if depth == 0: return source[start:match.end()]
    raise ValueError(f'Unbalanced method: {name}')

class CompanionSourceTests(unittest.TestCase):
    def test_C06_signed_out_active_and_unpaid_have_no_commerce_sink(self):
        gate = code(read('ios/Shared/Sources/Shared/SubscriptionRequiredGateView.swift'))
        self.assertNotRegex(gate, r'\b(?:Link|URL|openURL)\s*\(')
        self.assertIn('Button(signOutTitle, action: onSignOut)', gate)
        self.assertIn('onRecheckAccess?()', gate)
        self.assertIn('phase == .active', gate)
        self.assertIn('_recheck', gate)
        for app, prefix, rootfile, statefile, loginfile in APPS:
            with self.subTest(app=app):
                base = f'ios/{app}/{app}'
                root = code(read(f'{base}/{rootfile}'))
                login = code(read(f'{base}/Views/{loginfile}'))
                state = code(read(f'{base}/{statefile}'))
                self.assertIn('!'+('appState' if prefix == 'worker' else 'sessionState')+'.hasSubscriptionAccess', root)
                self.assertIn('SubscriptionRequiredGateView(', root)
                self.assertIn(f'"{prefix}_subscription_recheck"', root)
                self.assertIn('.recheckSubscriptionAccess()', root)
                self.assertNotRegex(root + login + state, r'BillingWebsiteURLs|choosePlanURL|subscriptionGateUsesRegisterCTA|\bLink\(')
                self.assertIn('hasSubscriptionAccess = status.allowed', state)
                self.assertIn('BillingAccessService.fetchStatus()', state)
                self.assertIn('SignInWithAppleButton(.signIn)', login)
                self.assertIn('AuthService.shared.signIn(', login)
                self.assertIn('AuthOAuthSession.shared.signIn(', login)
                if prefix != 'worker': self.assertIn('!sessionState.isAuthorizedRole', root)
        self.assertNotIn('openCabinetDashboard', read('ios/AiStroykaManager/AiStroykaManager/Views/ManagerMoreView.swift'))
        billing = code(read('ios/Shared/Sources/Shared/BillingAccess.swift'))
        self.assertIn('billing/access-status?locale=', billing)
        self.assertIn('method: "GET"', billing)

    def test_C07_outbound_sink_inventory_and_native_help(self):
        # Every OS outbound sink has an explicit non-commerce purpose. New sinks
        # must be reviewed, not silently allowed by a broad word blacklist.
        expected = {
            'AiStroykaManager/AiStroykaManager/Views/ManagerSettingsView.swift': 1,
            'AiStroykaManager/AiStroykaManager/Views/ManagerMoreView.swift': 1,
            'AiStroykaManager/AiStroykaManager/Views/TeamOverviewView.swift': 1,
            'AiStroykaWorker/AiStroykaWorker/Views/ProfileOfflineSettingsView.swift': 2,
        }
        actual = {}
        for app in [a[0] for a in APPS] + ['Shared']:
            source_root = ROOT/'ios'/app/('Sources/Shared' if app == 'Shared' else app)
            for path in source_root.rglob('*.swift'):
                source = code(path.read_text())
                self.assertNotRegex(source, r'\bLink\s*\(|\bopenURL\s*\(|SFSafariViewController')
                count = source.count('UIApplication.shared.open(')
                if count: actual[str(path.relative_to(ROOT/'ios'))] = count
        self.assertEqual(actual, expected)
        for app, view in [('AiStroykaManager', 'ManagerSettingsView'), ('AiStroykaManager','ManagerMoreView'), ('AiStroykaWorker','ProfileOfflineSettingsView')]:
            self.assertIn('UIApplication.openSettingsURLString', read(f'ios/{app}/{app}/Views/{view}.swift'))
        self.assertIn('mailto:', read('ios/AiStroykaManager/AiStroykaManager/Views/TeamOverviewView.swift'))
        self.assertIn('tel://112', read('ios/AiStroykaWorker/AiStroykaWorker/Views/ProfileOfflineSettingsView.swift'))
        self.assertIn('ManagerHowItWorksView()', read('ios/AiStroykaManager/AiStroykaManager/Views/ManagerMoreView.swift'))
        self.assertIn('DiagnosticsView()', read('ios/AiStroykaWorker/AiStroykaWorker/Views/ProfileOfflineSettingsView.swift'))

    def test_C08_server_content_uses_policy_at_navigation_and_response(self):
        viewer = code(read('ios/Shared/Sources/Shared/CompanionContentView.swift'))
        self.assertIn('CompanionLinkPolicy.allows(url, kind: kind, initialURL: url)', viewer)
        self.assertIn('CompanionLinkPolicy.allows(url, kind: parent.kind, initialURL: parent.url)', viewer)
        self.assertIn('CompanionLinkPolicy.allowsResponse(', viewer)
        self.assertIn('allowsContentJavaScript = false', viewer)
        self.assertIn('action.targetFrame?.isMainFrame == true', viewer)
        self.assertIn('decisionHandler(.cancel)', viewer)
        self.assertIn('-> WKWebView? { nil }', viewer)
        self.assertIn('main, article, [role=', viewer)
        self.assertIn('document.body.replaceChildren(copy)', viewer)
        self.assertIn('.accessibilityHidden(!loaded || failed)', viewer)
        for app,view in [('AiStroykaManager','ProjectDetailView'),('AiStroykaWorker','DocumentPreviewView')]:
            self.assertIn('kind: .evidence', read(f'ios/{app}/{app}/Views/{view}.swift'))
        worker = code(read('ios/AiStroykaWorker/AiStroykaWorker/Views/DocumentPreviewView.swift'))
        self.assertNotIn('URLSession.shared', worker)
        compliance = code(read('ios/Shared/Sources/Shared/AccountComplianceSection.swift'))
        self.assertIn('kind: .legal', compliance)
        self.assertIn('Button(action: onDelete)', compliance)

    def test_C09_four_locale_admin_copy_no_stale_purchase_keys(self):
        commerce = re.compile(r'subscrib|checkout|buy|website|регистр|оплат|купит|тариф|сайт|registr|suscrib|compre|abbon|acquist|sito', re.I)
        admin = {'en':'administrator', 'ru':'администратор', 'es':'administrador', 'it':'amministratore'}
        for app, prefix, *_ in APPS:
            keysets = []
            for locale in l10n.LOCALES:
                with self.subTest(app=app, locale=locale):
                    path = ROOT/f'ios/{app}/{app}/{locale}.lproj/Localizable.strings'
                    values = l10n.load_plist(path)
                    self.assertFalse(l10n.duplicate_keys(path))
                    keysets.append(set(values))
                    for obsolete in ['subscription_choose_plan','subscription_register_and_pay','login_register_on_website']:
                        self.assertNotIn(prefix+'_'+obsolete, values)
                    self.assertNotIn('mgr_v43_manage_plan', values)
                    for suffix in ['subscription_required_title', 'subscription_required_body','subscription_recheck','content_unavailable','login_no_invite_hint']:
                        value = values[prefix+'_'+suffix]
                        self.assertTrue(value.strip())
                        self.assertNotRegex(value, commerce)
                    self.assertIn(admin[locale], values[prefix+'_subscription_required_body'].lower())
            self.assertTrue(all(keys == keysets[0] for keys in keysets))

    def test_C10_auth_invite_entitlement_and_prior_localization_preserved(self):
        baseline = ROOT/'evidence/before-source'
        self.assertTrue(baseline.is_dir(), 'Use the captured export baseline for the preservation check')
        protected = ['Shared/Sources/Shared/'+name for name in ['AuthService.swift','AuthOAuthSession.swift','AuthPKCE.swift','CustomerAuthGate.swift','APIClient.swift','ProductLegalLinks.swift','AccountDeletionAPI.swift']]
        protected += ['AiStroykaWorker/AiStroykaWorker/'+name for name in ['Design/WorkerV43Tokens.swift','Views/QRScannerView.swift','Views/ProjectPickerView.swift','Services/WorkerAPI.swift','Services/WorkerV43API.swift']]
        protected += ['AiStroykaCustomer/AiStroykaCustomer/Views/CustomerLoginView.swift', 'scripts/check-store-localization.py']
        for relative in protected:
            self.assertEqual((baseline/'ios'/relative).read_bytes(), (ROOT/'ios'/relative).read_bytes(), relative)
        for app, _, _, _, loginfile in APPS:
            relative = f'ios/{app}/{app}/Views/{loginfile}'
            before = (baseline/relative).read_text(); after = (ROOT/relative).read_text()
            for name in re.findall(r'func (\w+)\(', before):
                self.assertEqual(method(before, name), method(after, name), f'{app} auth method {name}')
        # Only the approved CTA/copy keys and checkout-photo disclosure change.
        # The disclosure clarifies local-only storage; all other translations survive.
        for app,prefix,*_ in APPS:
            permitted = {prefix+'_'+suffix for suffix in ['subscription_required_title','subscription_required_body','subscription_choose_plan','subscription_register_and_pay','login_register_on_website','login_no_invite_hint','subscription_recheck','content_unavailable']}
            if prefix=='mgr': permitted.add('mgr_v43_manage_plan')
            if prefix=='worker': permitted.add('wrk_v43_shift_end_photo_required')
            for locale in l10n.LOCALES:
                relative=f'ios/{app}/{app}/{locale}.lproj/Localizable.strings'
                before=l10n.load_plist(baseline/relative);after=l10n.load_plist(ROOT/relative)
                changed={k for k in set(before)|set(after) if before.get(k)!=after.get(k)}
                self.assertFalse(changed-permitted, str(changed-permitted))
        manager=read('ios/AiStroykaManager/AiStroykaManager/ManagerSessionState.swift')
        refresh=method(manager,'recheckSubscriptionAccess')
        self.assertIn('checkSession()', refresh)
        self.assertNotIn('hasSubscriptionAccess = true', refresh)
        self.assertIn('let roleCheck = await fetchRoleCheckResult()', method(manager,'runSessionCheck'))


def run_swift_tests(runtime_report=None):
    production = ['BillingAccessStatus.swift','CompanionLinkPolicy.swift','ProductLegalLinks.swift','AuthPKCE.swift','CustomerAuthGate.swift','MobileClientProfile.swift']
    tests = ['CompanionReleaseTests.swift','AuthPKCETests.swift','CustomerAuthGateTests.swift','ProductLegalLinksTests.swift']
    with tempfile.TemporaryDirectory(prefix='companion-regression-') as name:
        temp=Path(name)
        sdk=subprocess.check_output(['xcrun','--sdk','macosx','--show-sdk-path'],text=True).strip()
        developer=subprocess.check_output(['xcode-select','-p'],text=True).strip()
        frameworks=str(Path(developer)/'Platforms/MacOSX.platform/Developer/Library/Frameworks')
        testlib=str(Path(developer)/'Platforms/MacOSX.platform/Developer/usr/lib')
        common=['xcrun','swiftc','-sdk',sdk,'-module-cache-path',str(temp/'cache')]
        subprocess.run(common+['-emit-library','-emit-module','-enable-testing','-module-name','Shared']+
                       [str(ROOT/'ios/Shared/Sources/Shared'/p) for p in production]+['-o',str(temp/'libShared.dylib'),'-emit-module-path',str(temp/'Shared.swiftmodule')],check=True)
        # Compile exact invite parser methods; no copied reimplementation of behavior.
        worker=read('ios/AiStroykaWorker/AiStroykaWorker/Design/WorkerV43Tokens.swift')
        query=worker[worker.index('private extension URL {'):]
        probe='import Foundation\nimport XCTest\nstruct InviteProbe {\n'+method(worker,'inviteToken')+'\n'+method(worker,'sanitizedInviteToken')+'\n}\n'+query+'\n'
        manager=read('ios/AiStroykaManager/AiStroykaManager/ManagerSessionState.swift')
        probe+='class RefreshProbe { var isLoggedIn = true; var hasSubscriptionAccess = false; var isCheckingSession = false; var checks = 0; func checkSession() { checks += 1 }\n'+method(manager,'recheckSubscriptionAccess')+'\n}\n'
        probe+='''final class CompanionExtractedFlowTests: XCTestCase {
    func testC11GenuineInviteQRAndDeepLinkTokensStillReachJoinAPIInput() {
        let token = String(repeating: "a0_-", count: 8)
        for raw in [token, "https://aistroyka.ai/invite/accept?token=\\(token)", "aistroyka://join?token=\\(token)", "aistroyka://invite/\\(token)"] {
            XCTAssertEqual(InviteProbe.inviteToken(fromScan: raw), token)
        }
        for raw in ["https://aistroyka.ai/en/register?next=/subscribe", "https://aistroyka.ai/en/subscribe", "aistroyka://subscribe", "project-id", ""] {
            XCTAssertNil(InviteProbe.inviteToken(fromScan: raw))
        }
    }
    func testC12RefreshRequestsServerRolePathWithoutLocalUnlock() {
        let p = RefreshProbe(); p.recheckSubscriptionAccess()
        XCTAssertEqual(p.checks, 1); XCTAssertFalse(p.hasSubscriptionAccess)
        p.isLoggedIn = false; p.recheckSubscriptionAccess(); XCTAssertEqual(p.checks, 1)
        p.isLoggedIn = true; p.hasSubscriptionAccess = true; p.recheckSubscriptionAccess(); XCTAssertEqual(p.checks, 1)
        p.hasSubscriptionAccess = false; p.isCheckingSession = true; p.recheckSubscriptionAccess(); XCTAssertEqual(p.checks, 1)
    }
}
'''
        (temp/'ExtractedTests.swift').write_text(probe)
        paths=[ROOT/'ios/Shared/Tests/SharedTests'/p for p in tests]+[temp/'ExtractedTests.swift']
        registrations=[]
        expected_tests = 0
        for path in paths:
            source=path.read_text();cls=re.search(r'final class (\w+): XCTestCase',source)[1]
            names=re.findall(r'    func (test\w+)\(',source)
            expected_tests += len(names)
            registrations.append(f'suite.addTest({cls}.defaultTestSuite)')
        runner = 'import XCTest\nlet suite = XCTestSuite(name: "Companion offline regression")\n'
        runner += '\n'.join(registrations)
        runner += f'\nsuite.run()\nguard let run = suite.testRun, run.executionCount == {expected_tests}, run.hasSucceeded else {{ exit(1) }}\n'
        (temp/'main.swift').write_text(runner)
        subprocess.run(common+['-I',str(temp),'-L',str(temp),'-lShared','-I',testlib,'-L',testlib,'-lXCTestSwiftSupport','-Xlinker','-rpath','-Xlinker',testlib,'-F',frameworks,'-Xlinker','-rpath','-Xlinker',str(temp),'-Xlinker','-rpath','-Xlinker',frameworks]+[str(p) for p in paths]+[str(temp/'main.swift'),'-o',str(temp/'tests')],check=True)
        subprocess.run([str(temp/'tests')],check=True)
        print('PASS: unchanged production Foundation sources + XCTest + exact extracted invite/refresh methods; no UI/network',flush=True)
        cases=[]
        for app,prefix,*_ in APPS:
            for locale in l10n.LOCALES:
                path=ROOT/f'ios/{app}/{app}/{locale}.lproj/Localizable.strings'
                table=l10n.load_plist(path)
                keys=[prefix+'_'+suffix for suffix in ['subscription_required_title','subscription_required_body','subscription_recheck','content_unavailable','login_no_invite_hint']]
                cases.append({'app':app,'locale':locale,'bundlePath':str(path.parent),'values':{key:table[key] for key in keys},'formats':{}})
        (temp/'lookup.swift').write_text(l10n.SWIFT)
        (temp/'lookup.json').write_text(json.dumps(cases,ensure_ascii=False))
        report=runtime_report.resolve() if runtime_report else temp/'lookup-report.json'
        subprocess.run(['xcrun','swift','-module-cache-path',str(temp/'cache'),str(temp/'lookup.swift'),str(temp/'lookup.json'),str(report)],check=True)


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source-only',action='store_true')
    parser.add_argument('--runtime-report',type=Path)
    args=parser.parse_args()
    suite=unittest.defaultTestLoader.loadTestsFromTestCase(CompanionSourceTests)
    result=unittest.TextTestRunner(verbosity=2).run(suite)
    if not result.wasSuccessful(): sys.exit(1)
    if not args.source_only: run_swift_tests(args.runtime_report)
