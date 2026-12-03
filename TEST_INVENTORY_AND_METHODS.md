# Test Inventory and Applied Methods

**Project:** StayWise Hotel Reservation and Booking System  
**Subject:** Software Testing  
**Status date:** 18 November 2026

## 1. The four required methods are applied

The project applies two black-box techniques at the API boundary and two white-box coverage criteria to the API domain unit suite. The methods below have execution evidence; they are not only listed as plans.

| Type | Method | Where applied | Representative executed cases and result | Why it is used |
|---|---|---|---|---|
| Black box | Equivalence partitioning (EP) | `tests/src/api/auth.spec.ts`; cases A-01, A-04, A-05 in `02_Test_Case_Design/Test_Case_Catalog.csv` | Valid registration, too-short password, and valid login are representative input classes; all three catalog cases are `PASS`. The API suite rerun passed 29/29. | Checks that representative valid and invalid input classes receive the correct observable HTTP response and session behavior without relying on internal implementation. |
| Black box | Boundary value analysis (BVA) | `tests/src/api/search.spec.ts`; cases S-03, S-04, S-05 | Today/tomorrow, day 180/day 181, and 0/1/14/15-night inputs; all three catalog cases are `PASS`. The API suite rerun passed 29/29. | Finds off-by-one date and stay-length errors by checking values at and immediately around the allowed limits. |
| White box | Statement coverage | `apps/api/src/domain.test.ts`, measured by Vitest V8 coverage | 53/53 statements executed (100%) in `apps/api/src/domain.ts`. Latest `pnpm test:coverage` run passed 22 API domain tests. | Shows whether each executable statement in the measured domain module ran during the test suite. |
| White box | Branch / decision coverage | `apps/api/src/domain.test.ts`, measured by Vitest V8 coverage | 55/55 branches executed (100%) in `apps/api/src/domain.ts`. Latest `pnpm test:coverage` run passed 22 API domain tests. | Shows whether both outcomes of each measured decision were exercised, helping find missing true/false paths. |

EP and BVA are black-box here because the selected cases send inputs through public HTTP routes and check externally visible responses. Statement and branch coverage are white-box criteria because the coverage tool measures execution against source statements and decisions. Coverage figures apply only to `apps/api/src/domain.ts`, not the whole application. The test-package coverage result is unknown (0/0 source files measured).

### Other methods in the project

| Method | Design/source location | Execution status |
|---|---|---|
| Decision-table testing | `02_Test_Case_Design/Decision_Tables.md`; exercised in booking lifecycle and critical-invariant API tests. | Applied for payment success/decline/timeout, ownership, and idempotency combinations; the linked executed cases are recorded in the ledger. |
| State-transition testing | `02_Test_Case_Design/State_Transitions.md`; `canTransition` matrix in `apps/api/src/domain.test.ts`; persisted lifecycle assertions in integration tests. | Applied to valid and invalid booking transitions and their inventory/payment effects. |
| Pairwise combination design | `02_Test_Case_Design/Pairwise.md` and `Pairwise_Combinations.csv`. | Designed but not executed as a complete pairwise run; do not present all combinations as passing. |
| Mutation testing | Stryker configuration and `apps/api/src/domain.ts`. | Executed as a white-box test-strength check; 18 mutants survived. |

## 2. Test suites: location, purpose, and evidence

| Test suite / command | Test files | Purpose | Recorded result |
|---|---|---|---|
| Unit — `pnpm test:unit` | `apps/api/src/domain.test.ts`; `tests/src/unit/contracts.test.ts` | Test date rules, pricing and rounding, refund boundaries, state transitions, idempotency-key validation, and shared contracts in isolation. | API 22/22 and shared package 3/3 passed. The latest coverage run reran both suites successfully. |
| Integration — `pnpm test:integration` | `tests/src/integration/database-integration.test.ts`; `booking-lifecycle.spec.ts`; `critical-invariants.spec.ts` | Exercise Fastify with real PostgreSQL; verify persisted booking, inventory, payment, rollback, expiry, cancellation, and ownership effects. | Database lifecycle 2/2 and API lifecycle 19/19 passed in the recorded final run. |
| API — `pnpm test:api` | `tests/src/api/admin-invariants.spec.ts`; `auth.spec.ts`; `search.spec.ts`; `security-coverage.spec.ts` | Validate HTTP contracts, input rejection, auth/session behavior, search boundaries, authorization, and admin inventory rules. | Latest run from Downloads: 29/29 passed. |
| Security — `pnpm test:security` | `tests/src/security/errors.spec.ts`; `tests/src/api/security-coverage.spec.ts` | Check local negative paths: malformed or forged sessions, unsafe origins, malformed JSON, safe error responses, rate limits, and DTO exposure. | 12/12 passed in the recorded final run. This is local application testing, not a third-party penetration test. |
| Concurrency — `pnpm test:concurrency` | `tests/src/concurrency/holds.spec.ts` | Send simultaneous real database requests and assert the persisted nightly inventory never exceeds capacity; exercise bounded retry behavior. | 5/5 passed. I-07 repeated 20 simultaneous last-room requests ten times; each repetition had one winner. |
| End to end — `pnpm test:e2e` | `tests/src/e2e/reservation-flow.spec.ts` | Test customer and admin workflows in a browser, including mobile layout, validation, timeout, expiry, cancellation, and key page content. | 21 passed, 1 skipped for the blocked WebKit U-03 keyboard-focus leg. Firefox could not launch for the U-09 leg. |
| Accessibility — `pnpm test:accessibility` | `tests/src/e2e/reservation-flow.spec.ts` tests tagged `@a11y` | Run accessibility and keyboard-facing checks with axe-core in supported browsers. | 2/2 passed in Chromium and WebKit. |
| Performance — `pnpm test:performance` | `tests/src/performance/search.spec.ts`; `holds.spec.ts` | Measure concurrent search behavior and record last-room contention latency while checking the inventory oracle. | 2/2 passed. Search: 47,461 successful requests, 0 errors, p95 225.47 ms. Last-room: 1 success/19 conflicts; p95 176.20 ms, with no asserted latency threshold. |
| Coverage — `pnpm test:coverage` | Same unit sources as the unit suite | Measure statement, branch, function, and line coverage from actual Vitest execution. | Latest run: API domain 100% statements, branches, functions, and lines; shared package tests 3/3 passed, source coverage unknown (0/0). |
| Mutation — `TZ=UTC pnpm --filter @hotel/api test:mutation` | Stryker mutates `apps/api/src/domain.ts`; runs `apps/api/src/domain.test.ts` | Check whether domain unit tests detect small changes to behavior and conditions. This is an additional white-box test-strength check. | 202/220 mutants killed; 18 survived; 91.82%. Scope is the domain module only. |
| Static quality — `pnpm lint`, `pnpm typecheck`, `pnpm build` | API, web, contracts, tests workspace | Catch lint, type, and production-build problems before functional runs. | All passed in the recorded final validation. |
| Dependency audit — `pnpm audit --prod --json`, `pnpm audit --json` | Workspace lockfile/dependency tree | Identify known package advisories; compare production dependencies with all dependencies. | Production audit exit 0 with none reported; full audit exit 1 with one high development-only `picomatch` advisory. |

The suites overlap, so their totals are not unique test-case counts. The authoritative 120-case catalogue status remains **71 PASS, 2 BLOCKED, 47 NOT RUN, 0 FAIL, 0 SKIPPED**; see `03_Test_Execution/Execution_Log.csv`.

## 3. Test source map

| Source | What it verifies |
|---|---|
| `apps/api/src/domain.test.ts` | API domain unit tests for date parsing, stay length, quote arithmetic, refund cutoff, state transitions, and idempotency keys. |
| `tests/src/unit/contracts.test.ts` | Shared schema/contract behavior. |
| `tests/src/api/auth.spec.ts` | Registration, duplicate/invalid input, login, session rotation/logout, and access control. |
| `tests/src/api/search.spec.ts` | Search result behavior, date and stay boundaries, filtering, sorting, and malformed calendar input. |
| `tests/src/api/security-coverage.spec.ts` | Rate limiting, session expiry, role escalation, oversized payloads, DTO exposure, and audit data. |
| `tests/src/api/admin-invariants.spec.ts` | Inventory commitment guard, customer authorization, and invalid admin entity references. |
| `tests/src/integration/database-integration.test.ts` | Real database booking persistence and rollback when one requested night lacks capacity. |
| `tests/src/integration/booking-lifecycle.spec.ts` | Hold, payment, cancellation, refund, expiry, idempotency, ownership, and injected transaction failure cases. |
| `tests/src/integration/critical-invariants.spec.ts` | P0 pricing, rollback, payment replay, amount mismatch, cancellation release, and foreign-user denial cases. |
| `tests/src/concurrency/holds.spec.ts` | Twenty-request last-room contention, two-unit load, overlapping stays, and bounded serialization retries. |
| `tests/src/security/errors.spec.ts` | Malformed cookies/JSON, safe errors, CSRF-origin checks, and rejected forged sessions. |
| `tests/src/e2e/reservation-flow.spec.ts` | Browser customer/admin journeys, keyboard/accessibility, responsive behavior, expiry, and failure-state presentation. |
| `tests/src/performance/search.spec.ts`; `holds.spec.ts` | Search load and concurrent hold timing with persisted-state checks. |
| `tests/src/support/` | Isolated test database guard/setup, API/browser fixtures, synthetic data, injected faults, and shared helpers; these support tests rather than add independent cases. |

## 4. Current post-move verification evidence

These focused checks were run from `/Users/pranavmk/Downloads/Software-Testing-Portfolio` after the repository move:

| Command / check | Result | Retained evidence |
|---|---|---|
| `pnpm test:api` | 29/29 passed, including the EP and BVA examples above. | `06_Test_Reports/raw-runs/downloads-verification/api-command.log` and `api.xml` |
| `pnpm test:coverage` | API domain 22/22 and shared tests 3/3 passed; statements 53/53, branches 55/55. | `06_Test_Reports/Coverage/command-download-verification.log` |
| Running API on port 4000; readiness check | `/health/ready` returned HTTP 200 with `{"status":"ready"}`. | `06_Test_Reports/raw-runs/downloads-verification/api-server.log` |
| Running web on port 3001; browser page and proxied search | Web page HTTP 200; web-to-API search HTTP 200 with two Bengaluru stays. | `06_Test_Reports/raw-runs/downloads-verification/web-server.log` and `smoke-check.log` |
| Live customer/admin session through the web proxy | Customer login, `/auth/me`, and logout returned HTTP 200; admin login and hotel list returned HTTP 200 with 3 seeded hotels. Credentials were read from local `.env` and were not printed. | `06_Test_Reports/raw-runs/downloads-verification/live-auth-admin-smoke.log` |

Port 3000 was occupied by another local project, so this repository's frontend is running at `http://localhost:3001`. The API is at `http://127.0.0.1:4000`. The original combined `pnpm dev` attempt and its port conflict are recorded in `dev-server.log`; the hotel services were then started separately without stopping the other project. The log and XML files are [API output](06_Test_Reports/raw-runs/downloads-verification/api-command.log), [API JUnit](06_Test_Reports/raw-runs/downloads-verification/api.xml), [coverage output](06_Test_Reports/Coverage/command-download-verification.log), [readiness/search smoke check](06_Test_Reports/raw-runs/downloads-verification/smoke-check.log), and [customer/admin smoke check](06_Test_Reports/raw-runs/downloads-verification/live-auth-admin-smoke.log).

## 5. Honest limits

- The four requested methods are applied and evidenced, but that does not mean every designed case was executed. Forty-seven catalogue cases remain `NOT RUN` and two browser legs remain `BLOCKED`.
- X-13's dedicated secret scan remains `NOT RUN`; dependency audits were run, but no dedicated secret scanner was available.
- Eighteen domain mutants survived. Review the mutation report for their categories.
- Coverage and mutation figures are scoped to `apps/api/src/domain.ts`; they are not whole-application figures.
- The unrelated service on port 3000 was not stopped. Use port 3001 for this project's frontend on this machine.
- The `.env` file contains local demo configuration. Do not upload or show it; use `.env.example` as the shareable template.

See `06_Test_Reports/Summary.md` for the full suite results and `docs/Demo_Runbook.md` for the teacher walkthrough.
