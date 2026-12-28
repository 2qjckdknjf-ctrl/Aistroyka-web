#!/usr/bin/env python3
"""Prove Gitleaks scans the outgoing commit range, including a later-deleted secret."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import secrets
import string
import subprocess
import tempfile


def run(command: list[str], cwd: Path | None = None) -> subprocess.CompletedProcess[str]:
    return subprocess.run(command, cwd=cwd, capture_output=True, text=True, check=False)


def git(repo: Path, *args: str) -> None:
    result = run(["git", *args], cwd=repo)
    if result.returncode != 0:
        raise SystemExit(f"FAIL: git {' '.join(args)} exited {result.returncode}")


def scan(
    gitleaks: str,
    repo: Path,
    config: Path,
    report: Path,
    extra: list[str],
) -> tuple[int, list[dict[str, object]]]:
    result = run(
        [
            gitleaks,
            "detect",
            "--source",
            str(repo),
            "--config",
            str(config),
            "--redact",
            "--report-format",
            "json",
            "--report-path",
            str(report),
            "--exit-code",
            "1",
            *extra,
        ]
    )
    findings: list[dict[str, object]] = []
    if report.exists() and report.stat().st_size > 0:
        loaded = json.loads(report.read_text(encoding="utf-8"))
        if isinstance(loaded, list):
            findings = [item for item in loaded if isinstance(item, dict)]
    return result.returncode, findings


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--gitleaks", default="gitleaks")
    args = parser.parse_args()
    config = Path(__file__).resolve().parents[2] / ".gitleaks.toml"

    with tempfile.TemporaryDirectory(prefix="gitleaks-history-range-") as temporary:
        root = Path(temporary)
        repo = root / "repo"
        repo.mkdir()
        git(repo, "init", "-q")
        git(repo, "config", "user.email", "roma-fixture@example.test")
        git(repo, "config", "user.name", "ROMA Fixture")
        (repo / "README.md").write_text("ok\n", encoding="utf-8")
        git(repo, "add", "README.md")
        git(repo, "commit", "-q", "-m", "base")
        base = run(["git", "rev-parse", "HEAD"], cwd=repo).stdout.strip()

        token = "gh" + "p_" + "".join(
            secrets.choice(string.ascii_letters + string.digits) for _ in range(36)
        )
        leak = repo / "leak.txt"
        leak.write_text(f'token = "{token}"\n', encoding="utf-8")
        git(repo, "add", "leak.txt")
        git(repo, "commit", "-q", "-m", "introduce synthetic token")
        git(repo, "rm", "-q", "leak.txt")
        git(repo, "commit", "-q", "-m", "remove synthetic token file")
        head = run(["git", "rev-parse", "HEAD"], cwd=repo).stdout.strip()

        tree_code, tree_findings = scan(
            args.gitleaks, repo, config, root / "tree.json", ["--no-git"]
        )
        range_code, range_findings = scan(
            args.gitleaks,
            repo,
            config,
            root / "range.json",
            ["--log-opts", f"{base}..{head}"],
        )

        range_files = {
            Path(str(item.get("File", ""))).name
            for item in range_findings
            if item.get("File")
        }
        if tree_code != 0 or tree_findings:
            raise SystemExit(
                f"FAIL: working-tree scan should be clean after deletion; exit={tree_code}; findings={len(tree_findings)}"
            )
        if range_code != 1 or "leak.txt" not in range_files:
            raise SystemExit(
                f"FAIL: commit-range scan missed a later-deleted secret; exit={range_code}; files={sorted(range_files)}"
            )
        print("PASS: Gitleaks commit-range scan detects a synthetic secret deleted later in the same range")


if __name__ == "__main__":
    main()
