# T15 — revoked protocol clears handover READY — 2026-11-30

## Prior MERGED

#592 P0-B · #591 P0-A+T10/T17 · #593 T09 · #595 T11 (`0319468d`)

## CODE_PRESENT

- Document policy: `approved → under_review` allowed (revoke / re-acceptance)
- Audit action `document_revoke` on that transition
- Applicable protocol evaluation: prior `approved` events + zero current accepted → `required_protocol_revoked`
- Handover readiness queries document events; READY cannot stick after revoke

## Tests

handover-readiness + applicable-protocols + document.policy → 25 passed

## Verdicts

CODE_PRESENT yes · unit PASS · MERGED/RELEASED no
