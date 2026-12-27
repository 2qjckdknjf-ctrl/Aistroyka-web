#!/usr/bin/env python3
"""Offline regression guard for Worker/Customer App Store mixed-language chrome.

Run on macOS from any directory:
    python3 ios/scripts/check-store-localization.py

Requires Python 3, Apple's plutil, and Swift (use --skip-runtime for static checks).
--resources-root can select a baseline export containing ios/<app>/<app>/*.lproj;
source wiring and Xcode projects are always inspected under --root.

This checks every Worker wrk_v43_* resource key (discovered from English) and the
11 Customer Wave 1 keys, not every translation in the apps. An exact-value,
locale-specific allowlist covers shared units, names and format-only labels.
Foundation resolves the actual locale resource files and formats every scoped
format string against independently generated synthetic expected output;
this is not an app build, simulator/device UI test, or App Store binary check.
No credentials, network requests, package resolution, or project builds are used.
"""

import argparse
from collections import Counter
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile


LOCALES = ("en", "es", "ru", "it")
WORKER = "AiStroykaWorker"
CUSTOMER = "AiStroykaCustomer"

# Key -> production Swift source. These are resource keys, never expected copy.
SCOPES = {
    WORKER: {
        "wrk_v43_greeting_morning_fmt": "TodayHomeView.swift",
        "wrk_v43_greeting_day_fmt": "TodayHomeView.swift",
        "wrk_v43_greeting_evening_fmt": "TodayHomeView.swift",
        "wrk_v43_my_tasks": "MyTasksView.swift",
        "wrk_v43_continue_work": "TodayHomeView.swift",
        "wrk_v43_quick_issue": "TodayHomeView.swift",
        "wrk_v43_report_issue": "WorkInProgressView.swift",
        "wrk_v43_documents": "DocumentsDrawingsView.swift",
        "wrk_v43_daily_report": "DailyReportFormView.swift",
        "wrk_v43_daily_reports": "ProfileOfflineSettingsView.swift",
        "wrk_v43_check_continue": "DailyReportFormView.swift",
        "wrk_v43_chats": "MessagesHubView.swift",
        "wrk_v43_notifications_fmt": "MessagesHubView.swift",
        "wrk_v43_announcements": "MessagesHubView.swift",
        "wrk_v43_notifications": "ProfileOfflineSettingsView.swift",
        "wrk_v43_messages": "MessagesHubView.swift",
        "wrk_v43_tab_messages": "TodayHomeView.swift",
    },
    CUSTOMER: {
        "cust_profile_title": "CustomerProfileView.swift",
        "cust_profile_what_you_see": "CustomerProfileView.swift",
        "cust_profile_what_you_see_body": "CustomerProfileView.swift",
        "cust_profile_native_hint": "CustomerProfileView.swift",
        "cust_profile_native_hint_body": "CustomerProfileView.swift",
        "cust_actions_loading": "CustomerActionsView.swift",
        "cust_actions_empty": "CustomerActionsView.swift",
        "cust_actions_error": "CustomerActionsView.swift",
        "cust_actions_kind_request": "CustomerActionsView.swift",
        "cust_actions_kind_estimate": "CustomerActionsView.swift",
        "cust_actions_kind_change_order": "CustomerActionsView.swift",
    },
}

# These source anchors supplement the Wave 1 call-site guards. Resource coverage
# is independent of this list: all wrk_v43_* English keys are always checked.
SCOPES[WORKER].update({
    "wrk_v43_shift_home_hint": "TodayHomeView.swift",
    "wrk_v43_main_task": "TodayHomeView.swift",
    "wrk_v43_quick_photo": "TodayHomeView.swift",
    "wrk_v43_quick_photo_sub": "TodayHomeView.swift",
    "wrk_v43_quick_issue_sub": "TodayHomeView.swift",
    "wrk_v43_quick_drawing": "TodayHomeView.swift",
    "wrk_v43_quick_drawing_sub": "TodayHomeView.swift",
    "wrk_v43_next_today": "TodayHomeView.swift",
    "wrk_v43_in_progress": "MyTasksView.swift",
    "wrk_v43_filter_week": "MyTasksView.swift",
    "wrk_v43_filter_done": "MyTasksView.swift",
    "wrk_v43_message_search": "MessagesHubView.swift",
    "wrk_v43_manage_sync": "ProfileOfflineSettingsView.swift",
    "wrk_v43_work": "ProfileOfflineSettingsView.swift",
    "wrk_v43_issues": "ProfileOfflineSettingsView.swift",
    "wrk_v43_scan_qr": "ProfileOfflineSettingsView.swift",
    "wrk_v43_camera_quality": "ProfileOfflineSettingsView.swift",
    "wrk_v43_open_settings": "ProfileOfflineSettingsView.swift",
    "wrk_v43_photo_before_ready": "DailyReportFormView.swift",
    "wrk_v43_actual_volume": "DailyReportFormView.swift",
    "wrk_v43_preview_task_main": "Services/WorkerV43PreviewCatalog.swift",
    "wrk_v43_preview_task_next": "Services/WorkerV43PreviewCatalog.swift",
    "wrk_v43_preview_task_cleanup": "Services/WorkerV43PreviewCatalog.swift",
    "wrk_v43_preview_task_review": "Services/WorkerV43PreviewCatalog.swift",
    "wrk_v43_preview_task_overdue": "Services/WorkerV43PreviewCatalog.swift",
})

# Exact values prevent an approved key from becoming a blanket exception if its
# English meaning changes. Never exempt a whole family, locale or arbitrary name.
SHARED_VALUES = {
    "wrk_v43_hours_short": ("h", "Shared hour unit symbol"),
    "wrk_v43_minutes_short": ("min", "Shared minute unit symbol"),
    "wrk_v43_volume_pair_fmt": ("%.0f / %.0f m³", "Numeric format and SI unit only"),
    "wrk_v43_volume_m3_fmt": ("%.0f m³", "Numeric format and SI unit only"),
    "wrk_v43_normal": ("OK", "Shared status abbreviation"),
    "wrk_v43_preview_project": ("Solnechny", "Synthetic project proper name"),
    "wrk_v43_preview_worker_name": ("Ivan", "Synthetic person proper name"),
}
IDENTICAL_ALLOWED = {
    (WORKER, locale, key): value_reason
    for locale in ("es", "it") for key, value_reason in SHARED_VALUES.items()
}
IDENTICAL_ALLOWED[(WORKER, "es", "wrk_v43_chats")] = ("Chats", "Established Spanish UI term")
GREETING_KEYS = {key for key in SCOPES[WORKER] if key.startswith("wrk_v43_greeting_")}

# Tokenize before plutil: plist parsers silently collapse duplicate .strings keys.
TOKEN = re.compile(r'\s+|//[^\n]*|/\*[\s\S]*?\*/|"(?:\\[\s\S]|[^"\\])*"|[=;]')
FORMAT = re.compile(
    r"%(?:(?P<position>\d+)\$)?(?P<spec>[-+#0 ']*(?:\d+)?(?:\.\d+)?"
    r"(?P<type>hh[diuoxX]|ll[diuoxX]|[hljztLq]?[diuoxXfFeEgGaAcCsSp]|@))"
)


def load_plist(path):
    result = subprocess.run(
        ["/usr/bin/plutil", "-convert", "json", "-o", "-", str(path)],
        capture_output=True, text=True, check=False,
    )
    if result.returncode:
        raise ValueError(f"plutil rejected {path}: {result.stderr.strip() or result.stdout.strip()}")
    return json.loads(result.stdout)


def duplicate_keys(path):
    source = path.read_text(encoding="utf-8-sig")
    tokens = []
    offset = 0
    while offset < len(source):
        match = TOKEN.match(source, offset)
        if not match:
            raise ValueError(f"unexpected .strings syntax at character {offset}")
        token = match.group()
        if not token.isspace() and not token.startswith(("//", "/*")):
            tokens.append(token)
        offset = match.end()
    if len(tokens) % 4:
        raise ValueError("incomplete .strings entry")
    keys = []
    for offset in range(0, len(tokens), 4):
        key, equals, value, semicolon = tokens[offset:offset + 4]
        if not key.startswith('"') or equals != "=" or not value.startswith('"') or semicolon != ";":
            raise ValueError("expected a quoted key = quoted value; entry")
        # All product keys are ASCII identifiers; reject alternate escapes rather
        # than let a differently escaped spelling bypass duplicate detection.
        if not re.fullmatch(r'"[A-Za-z0-9_.-]+"', key):
            raise ValueError(f"unsupported localization key spelling: {key}")
        keys.append(key[1:-1])
    return [key for key, count in Counter(keys).items() if count > 1]


def format_tokens(value):
    """Parse formats without losing width/precision, argument order or %% literals."""
    result = []
    offset, argument = 0, 0
    positions = set()
    while offset < len(value):
        if value[offset] != "%":
            offset += 1
            continue
        if value.startswith("%%", offset):
            result.append((offset, offset + 2, 0, "%", "%"))
            offset += 2
            continue
        match = FORMAT.match(value, offset)
        if not match:
            raise ValueError(f"unsupported format placeholder near {value[offset:offset + 16]!r}")
        argument += 1
        positions.add(bool(match["position"]))
        index = int(match["position"] or argument)
        if index < 1:
            raise ValueError("format argument positions must start at 1")
        result.append((offset, match.end(), index, match["spec"], match["type"]))
        offset = match.end()
    if len(positions) > 1:
        raise ValueError("mixed positional and sequential format arguments")
    indexes = {token[2] for token in result if token[2]}
    if indexes != set(range(1, max(indexes, default=0) + 1)):
        raise ValueError("format argument positions must be contiguous")
    return result


def placeholders(value):
    """Exact spec + index parity; permit explicit positional reordering only."""
    return Counter((index, spec) for _, _, index, spec, _ in format_tokens(value))


def format_fixture(value, locale):
    """Independent expected text; fail closed on formats we cannot safely exercise."""
    tokens = format_tokens(value)
    if not tokens:
        return None
    arguments, pieces, offset = {}, [], 0
    for start, end, index, spec, kind in tokens:
        pieces.append(value[offset:start])
        if index == 0:
            rendered = "%"
        else:
            if spec == "@":
                arg = {"kind": "string", "value": f"SAMPLE-{index}"}
                rendered = arg["value"]
            elif spec in ("d", "lld"):
                number = 7 + index if spec == "d" else 4294967300 + index
                arg = {"kind": "int32" if spec == "d" else "int64", "value": str(number)}
                # String(format:locale:arguments:) groups large integers. Keep
                # expected output independent of Foundation; use a >32-bit
                # sample for %lld so a truncated argument cannot pass unnoticed.
                separator = {"en": ",", "es": ".", "it": ".", "ru": "\u00a0"}[locale]
                rendered = format(number, ",d").replace(",", separator)
            elif spec == ".0f":
                arg = {"kind": "double", "value": str(12 + index)}
                rendered = format(float(arg["value"]), ".0f")
            else:
                raise ValueError(f"runtime fixture does not support %{spec}; add a typed fixture")
            if index in arguments and arguments[index] != arg:
                raise ValueError(f"conflicting types for argument {index}")
            arguments[index] = arg
        pieces.append(rendered)
        offset = end
    pieces.append(value[offset:])
    return {"arguments": [arguments[i] for i in sorted(arguments)], "expected": "".join(pieces)}


def check_resources(resources_root, errors):
    runtime_cases = []
    for app, source_scope in SCOPES.items():
        tables = {}
        for locale in LOCALES:
            path = resources_root / "ios" / app / app / f"{locale}.lproj" / "Localizable.strings"
            try:
                duplicates = duplicate_keys(path)
                if duplicates:
                    errors.append(f"{app}/{locale}: duplicate keys: {', '.join(duplicates)}")
                tables[locale] = load_plist(path)
            except (OSError, ValueError) as error:
                errors.append(f"{app}/{locale}: {error}")
        scope = sorted(key for key in tables.get("en", {}) if key.startswith("wrk_v43_")) \
            if app == WORKER else sorted(source_scope)
        if app == WORKER and not scope:
            errors.append(f"{app}: no wrk_v43_* keys found in English")
        for locale, table in tables.items():
            if "en" in tables:
                missing = sorted(set(tables["en"]) - set(table))
                extra = sorted(set(table) - set(tables["en"]))
                if missing or extra:
                    errors.append(f"{app}/{locale}: full key-set mismatch; missing={missing}, extra={extra}")
            case = {"app": app, "locale": locale, "bundlePath": str(
                resources_root / "ios" / app / app / f"{locale}.lproj"
            ), "values": {}, "formats": {}}
            for key in scope:
                value = table.get(key)
                prefix = f"{app}/{locale}/{key}"
                if not isinstance(value, str) or not value.strip():
                    errors.append(f"{prefix}: missing or empty value")
                    continue
                if value == key:
                    errors.append(f"{prefix}: value is the untranslated resource key")
                english = tables.get("en", {}).get(key)
                if isinstance(english, str):
                    if locale != "en" and value.strip().casefold() == english.strip().casefold():
                        allowed = IDENTICAL_ALLOWED.get((app, locale, key))
                        if not allowed or value != allowed[0] or english != allowed[0]:
                            errors.append(f"{prefix}: copied English value")
                    try:
                        if placeholders(value) != placeholders(english):
                            errors.append(f"{prefix}: placeholder mismatch against English")
                        fixture = format_fixture(value, locale)
                        if fixture is not None:
                            case["formats"][key] = fixture
                    except ValueError as error:
                        errors.append(f"{prefix}: {error}")
                case["values"][key] = value
            runtime_cases.append(case)
    return runtime_cases


def check_project_and_sources(root, app, scope, errors):
    project_dir = root / "ios" / app
    project = load_plist(project_dir / f"{app}.xcodeproj" / "project.pbxproj")
    objects = project["objects"]
    pbx_project = objects[project["rootObject"]]
    if not set(LOCALES).issubset(pbx_project.get("knownRegions", [])):
        errors.append(f"{app}: knownRegions must include all four locales")
    if pbx_project.get("developmentRegion") != "en":
        errors.append(f"{app}: expected English developmentRegion")
    targets = [objects[ref] for ref in pbx_project["targets"]
               if objects[ref].get("name") == app
               and objects[ref].get("productType") == "com.apple.product-type.application"]
    if len(targets) != 1:
        errors.append(f"{app}: expected exactly one matching application target")
        return
    phases = [objects[ref] for ref in targets[0]["buildPhases"]]

    def build_refs(kind):
        return [objects[ref]["fileRef"] for phase in phases if phase["isa"] == kind
                for ref in phase.get("files", [])]

    resolved = {}

    def visit(ref, parent):
        obj = objects[ref]
        base = project_dir if obj.get("sourceTree") == "SOURCE_ROOT" else parent
        path = base / obj.get("path", "")
        resolved[ref] = path.resolve()
        for child in obj.get("children", []):
            visit(child, path)

    visit(pbx_project["mainGroup"], project_dir)
    resources = build_refs("PBXResourcesBuildPhase")
    variants = [ref for ref in resources if objects[ref].get("isa") == "PBXVariantGroup"
                and objects[ref].get("name") == "Localizable.strings"]
    if len(variants) != 1:
        errors.append(f"{app}: Localizable.strings must be in the app Resources phase exactly once")
    else:
        children = objects[variants[0]].get("children", [])
        bundled = Counter(resolved.get(ref) for ref in children)
        for locale in LOCALES:
            expected = (project_dir / app / f"{locale}.lproj" / "Localizable.strings").resolve()
            if bundled[expected] != 1:
                errors.append(f"{app}/{locale}: missing or duplicate locale in bundled variant group")

    compiled = {resolved.get(ref) for ref in build_refs("PBXSourcesBuildPhase")}
    def source_path(filename):
        return project_dir / app / (filename if "/" in filename else f"Views/{filename}")

    for filename in set(scope.values()):
        expected = source_path(filename).resolve()
        if expected not in compiled:
            errors.append(f"{app}/{filename}: production view is not in the app Sources phase")
    for key, filename in scope.items():
        source = source_path(filename).read_text()
        # Strip comments so a commented-out call cannot satisfy this guard.
        source = re.sub(r"/\*[\s\S]*?\*/|//[^\n]*", "", source)
        if key in GREETING_KEYS:
            greeting = re.search(r"private var greeting: String\s*\{([\s\S]*?)\n    \}", source)
            if not greeting or not re.search(r'key\s*=\s*"' + re.escape(key) + '"', greeting[1]) \
                    or not re.search(r"NSLocalizedString\(\s*key\s*,", greeting[1]):
                errors.append(f"{app}/{filename}: {key} no longer feeds the localized greeting")
        elif not re.search(r'NSLocalizedString\(\s*"' + re.escape(key) + r'"\s*,', source):
            errors.append(f"{app}/{filename}: missing production NSLocalizedString call for {key}")


SWIFT = r'''
import Foundation

struct LookupCase: Decodable {
    let app: String
    let locale: String
    let bundlePath: String
    let values: [String: String]
    let formats: [String: FormatFixture]
}
struct FormatFixture: Decodable {
    let arguments: [FormatArgument]
    let expected: String
}
struct FormatArgument: Decodable {
    let kind: String
    let value: String
    func cVarArg() throws -> CVarArg {
        switch kind {
        case "string": return value as NSString
        case "int32": if let number = Int32(value) { return number }
        case "int64": if let number = Int64(value) { return number }
        case "double": if let number = Double(value) { return number }
        default: break
        }
        throw NSError(domain: "InvalidSyntheticFormatArgument", code: 1)
    }
}

let cases = try JSONDecoder().decode([LookupCase].self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
var failures = [String]()
var lookups = 0
var formats = 0
var receipts = [[String: Any]]()
for item in cases {
    guard let bundle = Bundle(path: item.bundlePath) else {
        failures.append("Cannot open locale bundle: \(item.bundlePath)")
        continue
    }
    for (key, expected) in item.values.sorted(by: { $0.key < $1.key }) {
        let value = bundle.localizedString(forKey: key, value: "__MISSING_LOCALIZATION__", table: "Localizable")
        lookups += 1
        if value != expected {
            failures.append("\(item.app)/\(item.locale)/\(key): Foundation lookup differs from resource")
        }
        var receipt: [String: Any] = ["app": item.app, "locale": item.locale, "key": key,
                                    "expected": expected, "actual": value, "lookupPass": value == expected]
        if let fixture = item.formats[key], value == expected {
            let arguments = try fixture.arguments.map { try $0.cVarArg() }
            let locale = Locale(identifier: ["es": "es_ES", "it": "it_IT", "en": "en_US", "ru": "ru_RU"][item.locale] ?? item.locale)
            let rendered = String(format: value, locale: locale, arguments: arguments)
            formats += 1
            receipt["formatLocale"] = locale.identifier
            receipt["formattedExpected"] = fixture.expected
            receipt["formattedActual"] = rendered
            receipt["formatPass"] = rendered == fixture.expected
            if rendered != fixture.expected {
                failures.append("\(item.app)/\(item.locale)/\(key): formatted result differs; expected \(fixture.expected), got \(rendered)")
            }
        }
        receipts.append(receipt)
    }
}
let report = try JSONSerialization.data(withJSONObject: receipts, options: [.prettyPrinted, .sortedKeys])
try report.write(to: URL(fileURLWithPath: CommandLine.arguments[2]))
if !failures.isEmpty {
    failures.forEach { print("FAIL: \($0)") }
    exit(1)
}
print("PASS: Foundation explicit-locale lookup: \(lookups) values; \(formats) formatted values")
'''


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[2])
    parser.add_argument("--resources-root", type=Path,
                        help="optional baseline root with ios/<app>/<app>/<locale>.lproj resources")
    parser.add_argument("--skip-runtime", action="store_true", help="skip Swift/Foundation lookup; still use plutil")
    parser.add_argument("--runtime-report", type=Path, help="write exact Foundation lookup/format receipts as JSON")
    args = parser.parse_args()
    if args.skip_runtime and args.runtime_report:
        parser.error("--runtime-report requires the runtime check")
    root = args.root.resolve()
    resources_root = (args.resources_root or root).resolve()
    errors = []
    runtime_cases = check_resources(resources_root, errors)
    for app, scope in SCOPES.items():
        try:
            check_project_and_sources(root, app, scope, errors)
        except (OSError, ValueError, KeyError) as error:
            errors.append(f"{app}: source/project check failed: {error}")
    if errors:
        print("\n".join(f"FAIL: {error}" for error in errors))
        print(f"FAIL: {len(errors)} localization regression(s)")
        return 1
    counts = {case["app"]: len(case["values"]) for case in runtime_cases if case["locale"] == "en"}
    count = sum(counts.values())
    print(f"PASS: {count} scoped keys x {len(LOCALES)} locales ({counts[WORKER]} Worker wrk_v43_* + {counts[CUSTOMER]} Customer); syntax, duplicates, full key-set parity, exact placeholder specs, English-copy guard, source anchors and app resource membership", flush=True)
    if args.skip_runtime:
        print("SKIPPED: Foundation runtime lookup (--skip-runtime)")
        return 0
    with tempfile.TemporaryDirectory(prefix="aistroyka-l10n-check-") as temporary:
        temp = Path(temporary)
        swift = temp / "lookup.swift"
        swift.write_text(SWIFT)
        manifest = temp / "lookups.json"
        manifest.write_text(json.dumps(runtime_cases, ensure_ascii=False))
        report = args.runtime_report.resolve() if args.runtime_report else temp / "runtime-report.json"
        command = ["/usr/bin/xcrun", "swift", "-module-cache-path", str(temp / "module-cache"), str(swift), str(manifest), str(report)]
        try:
            result = subprocess.run(command, check=False, timeout=120)
        except (OSError, subprocess.TimeoutExpired) as error:
            print(f"FAIL: Foundation runtime check could not run: {error}")
            return 1
        if result.returncode:
            print(f"FAIL: Foundation runtime check exited {result.returncode}")
            return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
