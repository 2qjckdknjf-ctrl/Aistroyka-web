# P0-A — handover required-source error → UNKNOWN — 2026-11-30

## Plan source

Draft PR #579 / `roadmap/weekly-ai-reconciliation-2026-11-29` Dubai extension (2026-11-30): next Cursor/Codex assignment — reproduce `countBlockingOpen` / `computeHandoverReadiness` error-to-zero, then bounded compatible fix with T01 + READY/BLOCKED regression.

Base SHA: `7f322857` (`origin/main` after #590).

## STATIC_FINDING (reproduced)

| Location | Behavior before |
|---|---|
| `defects.repository.ts` `countBlockingOpen` | `if (error) return 0` |
| `handover-readiness.ts` count queries | `count ?? 0` without checking `error` |

Consequence: unavailable required sources looked like zero blockers → `ready: true`.

## CODE_PRESENT (this slice)

- `countBlockingOpen` returns `number | null` (`null` = UNAVAILABLE).
- Readiness adds `outcome: READY | BLOCKED | UNKNOWN` and `checkedAt`.
- Source query errors emit `*_unavailable` blockers; `ready` is true only for `READY`.
- `transitionHandover` already rejects when `!ready` — UNKNOWN blocks handover_ready / handed_over.
- i18n en/ru/es/it for new blocker codes under `handoverPack`.

## Tests

```text
vitest: handover-readiness / project-handover.service / handover-pack.service
→ 10 passed
```

T01 covered: defect count `null` → `outcome: UNKNOWN`, not READY. Documents source error → UNKNOWN. Existing READY/BLOCKED paths regress.

## Not closed by this PR

- T10/T17 applicable checklist / never-created protocol (PARTIAL readiness gate remains).
- P0-B premature `closed` on defects (next independent slice).
- OWNER_GATE: device smoke, Play Customer listing, Gemini/ZDR.

## Verdicts

| Layer | Status |
|---|---|
| CODE_PRESENT | YES (this branch) |
| VERIFIED_AT_SHA | unit tests on this branch only |
| MERGED | NO |
| RELEASED | NO |
