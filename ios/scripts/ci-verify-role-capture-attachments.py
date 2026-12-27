#!/usr/bin/env python3
"""Fail closed on incomplete xcresulttool attachment exports.

Usage: python3 ios/scripts/ci-verify-role-capture-attachments.py ATTACHMENTS_ROOT
Prints one JSON receipt to stdout and exits 1 on missing or invalid evidence.
The default medium profile verifies Worker/Customer; ipad13 also requires all
13 Manager catalog frames from the latest attempt. Only the selected synthetic
preview frames and empty Customer login are coverage claims.
"""

import argparse
import json
from pathlib import Path, PurePosixPath
import re
import struct
import sys
import zlib


WORKER_TESTS = {
    "WorkerV43UITests/testPreviewCatalogOpensTodayWithoutAuth()": {
        "worker-02-today-en", "worker-03-tasks-en", "worker-04-messages-en", "worker-05-more-en",
    },
    "WorkerV43UITests/testPreviewOpensTaskDetailAndWIP()": {
        "worker-06-task-detail-en", "worker-07-work-in-progress-en",
    },
    "WorkerV43UITests/testPreviewOpensIssuesDocumentsAndShift()": {
        "worker-08-issues-en", "worker-09-documents-en",
    },
    "WorkerV43UITests/testPreviewOpensCameraReportFeedbackAndIssueResolution()": {
        "worker-10-report-draft-en", "worker-11-report-review-en",
    },
}
CUSTOMER_TESTS = {
    "CustomerSmokeUITests/testLoginScreen_reachableWithPilotIdentifiers()": {"customer-01-login-en"},
}
ALLOWED_DIMENSIONS = {(1179, 2556), (1206, 2622)}
PROFILE_DIMENSIONS = {"iphone-medium": ALLOWED_DIMENSIONS, "ipad13": {(2064, 2752)}}
MANAGER_TEST = "ManagerV43UITests/testPreviewCatalog_captureCanonScreenshots()"
MANAGER_REQUIRED = {
    "02-home-today", "03-project-portfolio", "05-tasks-list", "06-create-task",
    "07-reports-review-queue", "08-report-review", "09-ai-center-risks", "10-ai-risk-detail",
    "11-documents-hub", "12-team", "13-analytics", "14-notifications", "15-more-menu",
}
MANAGER_OPTIONAL = {"04-project-command-center"}
CUSTOM_NAME = re.compile(
    r"(?P<name>.+)_[0-9]+_[0-9A-Fa-f]{8}-(?:[0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}\.(?P<ext>png|txt)"
)
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
MAX_FILE_BYTES = 64 * 1024 * 1024


class InvalidEvidence(ValueError):
    pass


def require(condition, message):
    if not condition:
        raise InvalidEvidence(message)


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, f"Duplicate JSON key: {key}")
        result[key] = value
    return result


def read_json(path):
    require(path.stat().st_size <= 4 * 1024 * 1024, f"Oversized JSON: {path.name}")
    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique_object)


def safe_file(directory, relative):
    require(isinstance(relative, str) and relative and "\\" not in relative and "\0" not in relative,
            "Invalid exportedFileName")
    parts = relative.split("/")
    require(not PurePosixPath(relative).is_absolute() and not any(p in {"", ".", ".."} for p in parts),
            f"Unsafe exported path: {relative}")
    path = (directory / relative).resolve(strict=True)
    require(path.is_relative_to(directory), f"Exported path escapes its role directory: {relative}")
    require(path.is_file(), f"Attachment is not a regular file: {relative}")
    return path


def png_dimensions(path, allowed_dimensions=ALLOWED_DIMENSIONS):
    """Check every chunk CRC and decompress every non-interlaced image row."""
    require(path.stat().st_size <= MAX_FILE_BYTES, f"Oversized PNG: {path.name}")
    data = path.read_bytes()
    require(data.startswith(PNG_SIGNATURE), f"Invalid PNG signature: {path.name}")
    offset = 8
    header = None
    palette = False
    image_data = []
    image_data_closed = False
    ended = False
    while offset < len(data):
        require(offset + 12 <= len(data), f"Truncated PNG chunk: {path.name}")
        length = struct.unpack_from(">I", data, offset)[0]
        kind = data[offset + 4:offset + 8]
        end = offset + 12 + length
        require(end <= len(data), f"Truncated PNG payload: {path.name}")
        require(re.fullmatch(b"[A-Za-z]{4}", kind) and kind[2:3].isupper(), "Invalid PNG chunk type")
        payload = data[offset + 8:end - 4]
        checksum = struct.unpack_from(">I", data, end - 4)[0]
        require(zlib.crc32(kind + payload) & 0xFFFFFFFF == checksum, f"PNG CRC mismatch: {path.name}")
        require(header is not None or kind == b"IHDR", "PNG must start with IHDR")
        if kind == b"IHDR":
            require(header is None and length == 13, "Invalid or repeated PNG IHDR")
            header = struct.unpack(">IIBBBBB", payload)
            width, height, depth, color, compression, filtering, interlace = header
            require((width, height) in allowed_dimensions,
                    f"Unsupported screenshot dimensions {width}x{height}: {path.name}")
            depths = {0: {1, 2, 4, 8, 16}, 2: {8, 16}, 3: {1, 2, 4, 8}, 4: {8, 16}, 6: {8, 16}}
            require(color in depths and depth in depths[color], "Invalid PNG color type/bit depth")
            require((compression, filtering, interlace) == (0, 0, 0), "Unsupported PNG encoding")
        elif kind == b"PLTE":
            require(not palette and not image_data and 0 < length <= 768 and length % 3 == 0,
                    "Invalid PNG palette")
            require(header[3] not in {0, 4}, "Palette is forbidden for grayscale PNG")
            if header[3] == 3:
                require(length // 3 <= 2 ** header[2], "Palette exceeds PNG bit depth")
            palette = True
        elif kind == b"IDAT":
            require(not image_data_closed, "Nonconsecutive PNG image data")
            require(header[3] != 3 or palette, "Indexed PNG requires a palette")
            image_data.append(payload)
        elif kind == b"IEND":
            require(length == 0 and image_data and end == len(data), "Invalid PNG end or trailing bytes")
            ended = True
        else:
            require(kind[0:1].islower(), f"Unknown critical PNG chunk: {kind!r}")
        if image_data and kind != b"IDAT":
            image_data_closed = True
        offset = end
    require(header is not None and ended, f"Incomplete PNG: {path.name}")
    width, height, depth, color, *_ = header
    channels = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[color]
    stride = (width * channels * depth + 7) // 8 + 1
    expected_size = stride * height
    decoder = zlib.decompressobj()
    raw = decoder.decompress(b"".join(image_data), expected_size + 1)
    require(len(raw) == expected_size and decoder.eof and not decoder.unused_data and not decoder.unconsumed_tail,
            f"Invalid PNG compressed image data: {path.name}")
    require(all(raw[row] <= 4 for row in range(0, len(raw), stride)), "Invalid PNG scanline filter")
    return width, height


def name_set(value, context):
    require(isinstance(value, list) and all(isinstance(item, str) for item in value), f"Invalid {context}")
    require(len(value) == len(set(value)), f"Duplicate names in {context}")
    return set(value)


def verify_role(root, role, tests, allowed_dimensions=ALLOWED_DIMENSIONS):
    directory = (root / role).resolve(strict=True)
    require(directory.is_dir() and directory.is_relative_to(root), f"Invalid {role} export directory")
    groups = read_json(safe_file(directory, "manifest.json"))
    require(isinstance(groups, list), f"{role}/manifest.json must contain test groups")
    expected_names = set().union(*tests.values())
    frames = {}
    manifests = {}
    files_seen = set()
    for group in groups:
        require(isinstance(group, dict) and isinstance(group.get("attachments"), list), "Invalid test group")
        test = group.get("testIdentifier")
        require(isinstance(test, str), "Missing testIdentifier")
        for entry in group["attachments"]:
            require(isinstance(entry, dict), "Invalid attachment entry")
            suggestion = entry.get("suggestedHumanReadableName")
            require(isinstance(suggestion, str), "Missing attachment display name")
            path = safe_file(directory, entry.get("exportedFileName"))
            if not suggestion.startswith(("worker-", "customer-")):
                continue  # Xcode recordings, failure screenshots and UI hierarchy diagnostics.
            match = CUSTOM_NAME.fullmatch(suggestion)
            require(match is not None, f"Malformed role capture name: {suggestion}")
            logical, extension = match.group("name", "ext")
            require(logical.startswith(role + "-"), f"Cross-role attachment in {role}: {logical}")
            require(test in tests, f"Unexpected test for {role} capture: {test}")
            require(entry.get("isAssociatedWithFailure") is False, f"Failure-associated role capture: {logical}")
            require(path not in files_seen, f"Reused exported file: {path.name}")
            files_seen.add(path)
            require(path.suffix == "." + extension, f"Attachment extension mismatch: {logical}")
            if logical.startswith(role + "-capture-manifest-"):
                require(extension == "txt" and test not in manifests, f"Duplicate/invalid {role} capture manifest: {test}")
                if role == "customer":
                    require(logical == "customer-capture-manifest-login-only", "Unexpected Customer manifest name")
                manifests[test] = read_json(path)
            else:
                require(extension == "png" and logical in tests[test], f"Unexpected role frame: {logical}")
                require(logical not in frames, f"Duplicate role frame: {logical}")
                frames[logical] = png_dimensions(path, allowed_dimensions)
    require(set(frames) == expected_names,
            f"{role} frame inventory mismatch; missing={sorted(expected_names - set(frames))}")
    require(set(manifests) == set(tests),
            f"{role} manifest inventory mismatch; missing={sorted(set(tests) - set(manifests))}")
    for test, manifest in manifests.items():
        require(isinstance(manifest, dict), f"Invalid {role} capture manifest payload")
        require(manifest.get("role") == role and manifest.get("locale") == "en", "Manifest role/locale mismatch")
        require(manifest.get("synthetic") is (role == "worker"), "Manifest synthetic provenance mismatch")
        if role == "customer":
            require(manifest.get("coverage") == "login-only", "Customer coverage must be login-only")
        else:
            method = test.split("/", 1)[1][:-2]
            require(isinstance(manifest.get("test"), str)
                    and re.search(r"(?<!\w)" + re.escape(method) + r"(?!\w)", manifest["test"]),
                    "Worker manifest test provenance mismatch")
        require(name_set(manifest.get("expected"), "manifest expected names") == tests[test],
                f"Wrong expected frame subset for {test}")
        captures = manifest.get("captures")
        require(isinstance(captures, list) and all(isinstance(item, dict) for item in captures), "Invalid manifest captures")
        actual = name_set([item.get("name") for item in captures], "manifest captured names")
        require(actual == tests[test], f"Incomplete manifest captures for {test}")
        for field in ("expected_count", "captured_count"):
            require(type(manifest.get(field)) is int and manifest[field] == len(tests[test]), f"Invalid {field} for {test}")
        for item in captures:
            require(type(item.get("width")) is int and type(item.get("height")) is int, "Invalid manifest dimensions")
            require((item["width"], item["height"]) == frames[item["name"]], "Manifest/PNG dimensions mismatch")
    return {"frame_count": len(frames), "manifest_count": len(manifests), "names": sorted(frames),
            "dimensions": sorted({f"{width}x{height}" for width, height in frames.values()})}


def verify_manager(root, allowed_dimensions):
    # A failed/incomplete retry must not be hidden by an earlier complete export.
    attempts = [path for path in root.iterdir() if re.fullmatch(r"manager-attempt-[12]", path.name)]
    require(attempts, "Missing Manager capture export")
    directory = max(attempts, key=lambda path: path.name).resolve(strict=True)
    require(directory.is_dir() and directory.is_relative_to(root), "Invalid Manager export directory")
    groups = read_json(safe_file(directory, "manifest.json"))
    require(isinstance(groups, list), "Manager manifest.json must contain test groups")
    frames = {}
    files_seen = set()
    for group in groups:
        require(isinstance(group, dict) and isinstance(group.get("attachments"), list), "Invalid Manager test group")
        test = group.get("testIdentifier")
        require(isinstance(test, str), "Missing Manager testIdentifier")
        for entry in group["attachments"]:
            require(isinstance(entry, dict), "Invalid Manager attachment entry")
            suggestion = entry.get("suggestedHumanReadableName")
            require(isinstance(suggestion, str), "Missing Manager attachment display name")
            path = safe_file(directory, entry.get("exportedFileName"))
            if not re.match(r"\d{2}-", suggestion):
                continue  # Xcode recordings, failure screenshots and UI hierarchy diagnostics.
            match = CUSTOM_NAME.fullmatch(suggestion)
            require(match is not None, f"Malformed Manager capture name: {suggestion}")
            logical, extension = match.group("name", "ext")
            require(test == MANAGER_TEST, f"Unexpected test for Manager capture: {test}")
            require(logical in MANAGER_REQUIRED | MANAGER_OPTIONAL and extension == "png",
                    f"Unexpected Manager frame: {logical}")
            require(entry.get("isAssociatedWithFailure") is False, f"Failure-associated Manager capture: {logical}")
            require(logical not in frames and path not in files_seen, f"Duplicate Manager capture: {logical}")
            require(path.suffix == ".png", f"Manager attachment extension mismatch: {logical}")
            files_seen.add(path)
            frames[logical] = png_dimensions(path, allowed_dimensions)
    require(MANAGER_REQUIRED <= set(frames),
            f"Manager frame inventory mismatch; missing={sorted(MANAGER_REQUIRED - set(frames))}")
    return {"frame_count": len(frames), "required_count": len(MANAGER_REQUIRED),
            "export": directory.name, "names": sorted(frames),
            "dimensions": sorted({f"{width}x{height}" for width, height in frames.values()})}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("attachments_root", type=Path)
    parser.add_argument("--profile", choices=sorted(PROFILE_DIMENSIONS), default="iphone-medium")
    args = parser.parse_args()
    receipt = {"status": "fail", "profile": args.profile, "roles": {}}
    try:
        root = args.attachments_root.resolve(strict=True)
        for role, tests in (("worker", WORKER_TESTS), ("customer", CUSTOMER_TESTS)):
            receipt["roles"][role] = verify_role(root, role, tests, PROFILE_DIMENSIONS[args.profile])
        if args.profile == "ipad13":
            receipt["roles"]["manager"] = verify_manager(root, PROFILE_DIMENSIONS[args.profile])
        receipt["status"] = "pass"
    except (InvalidEvidence, OSError, ValueError, zlib.error) as error:
        receipt["error"] = str(error)
    print(json.dumps(receipt, indent=2, sort_keys=True))
    return 0 if receipt["status"] == "pass" else 1


if __name__ == "__main__":
    sys.exit(main())
