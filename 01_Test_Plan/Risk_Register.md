# Risk Register

| ID | Risk | Impact | Likelihood | Mitigation / evidence | Priority |
|---|---|---|---|---|---|
| R-01 | Concurrent transactions oversell a room | Critical inventory corruption and customer harm | Medium | Real PostgreSQL race test; assert every persisted night after each run; bounded retry | P0 |
| R-02 | Hold expiry or duplicate cancellation releases inventory twice | Over-capacity inventory or incorrect refunds | Medium | Idempotency and concurrent retry tests; state transition guards; persisted counters | P0 |
| R-03 | Customer can read/pay/cancel another booking | Data exposure and unauthorized mutation | Medium | Two-customer API tests; uniform foreign-object response; server-side ownership checks | P0 |
| R-04 | Customer can call administrator routes | Catalog/inventory tampering | Medium | Server-side role tests on each admin API; verify no mutation | P0 |
| R-05 | Float arithmetic or wrong cutoff changes quote/refund | Incorrect booking receipt or refund | Medium | Integer paise helpers, exact boundary tests and immutable quote snapshots | P1 |
| R-06 | Invalid date/occupancy input reaches database logic | Incorrect availability or server errors | Medium | Strict Zod DTOs, real calendar checks, EP/BVA and malformed-input tests | P1 |
| R-07 | Session token leak, fixation or missing CSRF check | Account compromise or cross-site mutation | Low/Medium | Hashed opaque tokens, login rotation, cookie inspection, origin/CSRF negative tests | P1 |
| R-08 | Test and demo records contaminate one another | Flaky output or accidental data loss | Medium | Separate `_test` database, unique fixture IDs, explicit hostname/database guard | P1 |
| R-09 | Browser tests flake on moving dates or backend startup | False failures / missed regressions | Medium | Injected clock, isolated seed, readiness polling and preserved traces | P2 |
| R-10 | Proposed performance targets are reported as measured | Misleading academic conclusion | Medium | Keep target and observed result separate; save machine details and raw command output | P1 |
| R-11 | Mutation or security tooling is blocked by environment | Incomplete test-strength/security evidence | Medium | Record exact blocker and leave status BLOCKED/NOT RUN; never infer success | P2 |
| R-12 | Test failures are relabeled as product defects without reproduction | False defect record | Low | Defect template requires actual repro, evidence, root cause and retest; separate test fixture failures | P2 |

Priority meanings: P0 release blocking; P1 high; P2 normal; P3 cosmetic. The ranking is a project risk assessment, not a faculty grade.
