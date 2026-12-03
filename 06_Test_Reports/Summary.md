# Final Test Execution Summary

## Readiness

**Local faculty demonstration: ready, with the limits below. Production release: not cleared.** The application, database, UI, portfolio, and final evidence are integrated. The project does not claim that all 120 designed cases ran or that GitHub CI passed.

## Catalogue accounting

The original 120-case catalogue is preserved in [`02_Test_Case_Design/Test_Case_Catalog_Initial.csv`](../02_Test_Case_Design/Test_Case_Catalog_Initial.csv). The reconciled case ledger and JSON record are [`Execution_Log.csv`](../03_Test_Execution/Execution_Log.csv) and [`2026-11-18-final-evidence-reconciliation.json`](../03_Test_Execution/2026-11-18-final-evidence-reconciliation.json). The expanded design catalog's execution columns are synchronized with the ledger.

| Status | Cases | Interpretation |
|---|---:|---|
| PASS | 71 | Final passing evidence is linked from the row. |
| FAIL | 0 | No final case is recorded as failed. |
| BLOCKED | 2 | U-03 has a blocked WebKit keyboard-focus leg; U-09's Firefox leg could not launch. |
| SKIPPED | 0 | No catalogue case is classified as intentionally skipped. The E2E runner separately recorded one skip for the blocked WebKit U-03 leg. |
| NOT RUN | 47 | No execution is claimed; the ledger records explicit non-execution metadata and points to the catalogue and ledger row. |

Fourteen of the fifteen planned P0 cases passed. X-13 combines dependency auditing with secret scanning; the audits ran, but no dedicated secret scanner was available, so the full X-13 case remains `NOT RUN`. Other unexecuted cases also remain `NOT RUN`; they are not inferred from test definitions or similar scenarios.

The supplied plan includes functional, unit, API, integration, E2E, regression, equivalence partitioning, boundary analysis, decision tables, state transitions, security, accessibility, concurrency, performance, mutation, and negative-path testing. Execution remains partial as shown above.

## Final commands and results

| Command | Final result | Evidence |
|---|---|---|
| `bash scripts/bootstrap.sh` | Passed against a fresh isolated PostgreSQL 17 volume; first migration and seed created 3 hotels and 6 room types. | [`clean-start/bootstrap.log`](raw-runs/clean-start/bootstrap.log) |
| `pnpm lint` | Passed. | [`quality/lint.log`](raw-runs/quality/lint.log) |
| `pnpm typecheck` | Passed for contracts, API, web, and tests packages, including the added P0 tests. | [`quality/typecheck.log`](raw-runs/quality/typecheck.log) |
| `pnpm build` | Passed; API TypeScript build and Next.js production build completed. | [`quality/build.log`](raw-runs/quality/build.log) |
| `pnpm test:unit` | API domain 22/22; shared tests package 3/3. | [`quality/unit.log`](raw-runs/quality/unit.log) |
| `pnpm test:integration` | Database lifecycle 2/2 and API booking lifecycle 19/19, including rollback, payment idempotency, cancellation, and cross-user access cases. | [`integration/`](raw-runs/integration/) |
| `pnpm test:api` | 29/29 passed, including admin capacity and authorization cases. | [`api/`](raw-runs/api/) |
| `pnpm test:security` | 12/12 passed. | [`security/`](raw-runs/security/) |
| `pnpm test:concurrency` | 5/5 passed. I-07 repeated 20 simultaneous last-room requests ten times; I-08 sent 50 requests for two units; I-09 checked overlapping multi-night inventory; I-11 exercised transient and bounded serialization retries. Persisted inventory was checked. | [`concurrency/`](raw-runs/concurrency/) |
| `pnpm test:e2e` | 21 passed, 1 skipped. Chromium and WebKit reservation/admin flows ran; WebKit U-03 was skipped after the retained platform focus failure. | [`e2e/`](raw-runs/e2e/) |
| `pnpm test:accessibility` | 2/2 passed, Chromium and WebKit. | [`accessibility/`](raw-runs/accessibility/) |
| `pnpm test:performance` | 2/2 passed. PERF-01: 47,461/47,461 successful requests, 0 errors, 395.44 RPS, p50 74.30 ms, p95 225.47 ms, p99 262.69 ms. N-02: one of 20 simultaneous last-room requests succeeded, 19 conflicted; p95 176.20 ms recorded without a latency threshold. | [Performance report](Performance/PERF-01-Search-Load.md) and [`raw-runs/performance/`](raw-runs/performance/) |
| `pnpm test:coverage` | Both suites passed (22 + 3 tests). `apps/api/src/domain.ts`: 100% statements, branches, functions, and lines. | [Coverage report](Coverage/Coverage_Report.md) |
| `TZ=UTC pnpm --filter @hotel/api test:mutation` | 202/220 mutants killed; 18 survived; 0 timeouts, uncovered mutants, or errors; 91.82%. | [Mutation report](Mutation/Mutation_Report.md) |
| `pnpm audit --prod --json` | Exit 0; 0 production dependency vulnerabilities. | [Production audit JSON](Security/audit-prod-2026-11-18.json) |
| `pnpm audit --json` | Exit 1; one high-severity development-only `picomatch` finding, no patched version listed upstream. | [Full audit report](Security/Dependency_Audit.md) |
| `pnpm reports:generate` | Passed; generated counts match the 120-row JSON reconciliation. | [`Generated_Summary.json`](Generated_Summary.json) |

The isolated clean-start test database also passed `pnpm test:integration` and a focused Chromium booking/admin run; the raw bootstrap, integration, and E2E output is under [`raw-runs/clean-start/`](raw-runs/clean-start/). The temporary container and volume were removed after verification. The normal development database was not deleted.

## Critical invariants and defects

- Last-room contention succeeded exactly once per 20-request iteration; all other requests received controlled conflicts, and persisted inventory remained within capacity. The I-07 test repeated this ten times. I-09 verified overlapping multi-night stays, and I-11 verified one injected SQLSTATE 40001 retry plus bounded failure with no partial writes.
- P0 regressions passed for server-calculated pricing, post-hold transaction rollback, payment replay and amount mismatch, confirmed-booking cancellation, concurrent cancellation, foreign-user cancellation, and admin inventory authorization/capacity checks.
- Integration regressions also passed for concurrent duplicate payments, simultaneous hold expiry, repeated cancellation, injected transaction failures/rollback, and cross-customer booking access.
- DEF-001 (serialization conflicts) and DEF-002 (rate-limit error serialization) are fixed and have final regression evidence. Their original pre-fix raw outputs were not retained; reports identify the observed pre-fix results as historical reports, not linked raw proof.
- DEF-003 (search-card accessibility) has retained pre-fix and final evidence. U-05 and the separate Chromium/WebKit axe run pass after the fixes.

See [`04_Defect_Reports/`](../04_Defect_Reports/) for reproduction, fix, regression evidence, and retention limits.

## Coverage, mutation, and environment limits

Coverage and mutation numbers apply only to `apps/api/src/domain.ts`; the `@hotel/tests` coverage result is unknown (0/0 measured source files). They are not whole-application percentages. The 18 surviving mutants are reported in the mutation report and are not silently treated as killed.

Firefox could not launch on this macOS runner (`Could not find profile folder`); the selected Firefox test body did not run. U-03's WebKit keyboard-focus case remains blocked; Chromium U-03 passed. The rest of the configured final E2E run passed. The full dependency audit remains non-zero because of the high development-only advisory [GHSA-fc5q-39xc-vjpf](https://github.com/advisories/GHSA-fc5q-39xc-vjpf); production-only audit is clean.

GitHub Actions configuration is present in [`.github/workflows/validate.yml`](../.github/workflows/validate.yml) and parsed locally. No Git remote is configured, so there is no pushed commit or GitHub Actions run to report. The working tree has no commit SHA.

## Demo and artifacts

Use [`README.md`](../README.md) to bootstrap and run the application, then follow [`docs/Demo_Runbook.md`](../docs/Demo_Runbook.md). Final application screenshots are in [`07_Screenshots/app/`](../07_Screenshots/app/). Test logs, JUnit XML, browser HTML reports, screenshots, concurrency artifacts, coverage, mutation, performance, and audit evidence are retained under this report folder and the execution ledger's referenced paths.
