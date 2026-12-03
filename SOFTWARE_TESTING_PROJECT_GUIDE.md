# Software Testing Project Guide — StayWise

**Subject:** Software Testing  
**Project:** Hotel Reservation and Booking System  
**Team:** Pranav Sreeharsha (1MS23IS093), Pranav M K (1MS23IS092)  
**Repository:** `Software-Testing-Portfolio`  
**Status date:** 18 November 2026

## 1. Project purpose

StayWise is a locally runnable hotel reservation application created to demonstrate how software testing is applied throughout a project. The work includes requirements, risk analysis, test design, automation, execution, defect correction, regression testing, evidence, and a final release assessment.

The system uses fictional hotels, synthetic users, and a deterministic fake payment service. It does not connect to real hotels or payment providers and never accepts card, bank, or UPI credentials.

### Repository location

The current local repository is stored at:

```text
/Users/pranavmk/Downloads/Software-Testing-Portfolio
```

The folder is a local Git repository named `Software-Testing-Portfolio`. At the status date above, no Git remote is configured, so this copy has not been pushed to GitHub and no GitHub Actions run can be claimed. The project includes a GitHub Actions workflow for future use.

## 2. What the application does

Customers can register and sign in, search and filter hotels, inspect hotel and room details, check dates and occupancy, place a temporary hold, simulate payment, view bookings, and cancel eligible confirmed bookings. Administrators can manage hotels, room types, rates, future inventory, bookings, and audit records.

The system's important business rules are also its main correctness oracles:

- Check-in is inclusive and checkout is exclusive.
- Stay dates, room count, and guest capacity are validated on the server.
- Prices use integer paise; each booking keeps a price snapshot.
- A hold reserves every night atomically. Inventory must always satisfy `heldUnits + soldUnits <= totalUnits`.
- Payment, booking, expiry, cancellation, and inventory operations use legitimate state transitions and idempotency rules.
- A customer can only access their own bookings. Administrator permission is checked by the server.
- Payment outcomes are simulated as `SUCCESS`, `DECLINE`, or `TIMEOUT`.

## 3. Architecture and data flow

The repository is a TypeScript pnpm workspace. PostgreSQL is the persistent source of truth; Prisma manages the data model and migrations. Shared Zod schemas define API contracts used across services.

```mermaid
flowchart LR
  Browser --> Web[Next.js frontend]
  Web -->|same-origin /api/v1| API[Fastify API + Zod]
  API --> Domain[Booking and authentication logic]
  Domain -->|Prisma transactions| DB[(PostgreSQL)]
  Domain --> Fake[Deterministic fake payment]
```

| Component | Location | Responsibility |
|---|---|---|
| Web application | `apps/web/` | Search, hotel detail, checkout, customer account, bookings, and admin interface. |
| API and domain | `apps/api/` | Authentication, validation, booking rules, pricing, simulated payments, inventory, and API error handling. |
| Shared contracts | `packages/contracts/` | Zod request/response schemas and shared types. |
| Database | `prisma/`, `infra/` | Prisma schema and migrations; PostgreSQL initialization. |
| Test harness | `tests/` and `apps/api/src/domain.test.ts` | Unit, API, integration, browser, security, concurrency, and performance tests. |
| Local tooling | `scripts/`, `docker-compose.yml`, `.env.example` | Safe local bootstrap, database setup, and configuration template. |

## 4. How this project demonstrates the Software Testing Life Cycle

| Testing activity | How it appears in this repository |
|---|---|
| Requirements analysis | `docs/Requirements.md` defines FR-01 through FR-16 and the core business rules. `docs/reference/Source_Interpretation.md` explains how the attached blueprint and catalog were treated as specification inputs, not as evidence that a feature works. |
| Test planning and risk analysis | `01_Test_Plan/Test_Plan.md`, `Risk_Register.md`, and `Test_Environment.md` define scope, risks, environment, entry/exit criteria, and acceptance gates. Inventory overbooking, duplicate release, and unauthorized booking access receive high priority. |
| Traceability | `02_Test_Case_Design/RTM.csv` maps requirements to test cases. `Test_Case_Catalog_Initial.csv` preserves the supplied 120-case inventory; `Test_Case_Catalog.csv` adds design and execution fields. |
| Test design | Equivalence classes, boundary values, decision tables, state transitions, and pairwise combinations are documented under `02_Test_Case_Design/`. They help select tests systematically instead of relying only on typical examples. |
| Test implementation | Vitest covers domain and shared-contract tests; Playwright covers HTTP/API and browser flows; axe-core supports accessibility checks. Synthetic fixtures and an isolated test database make runs repeatable. |
| Test execution | `03_Test_Execution/Execution_Log.csv` records case status, actual outcome, run/environment metadata, and evidence path. Raw logs and reports are under `06_Test_Reports/`. |
| Defect management | `04_Defect_Reports/` records reproduced problems, fixes, regression checks, and evidence limitations. A defect is not inferred from a test that was never run. |
| Test reporting and release decision | `06_Test_Reports/Summary.md`, coverage/mutation/performance/security reports, and `Conclusion.md` summarize results and limits. The conclusion is local faculty-demo readiness, not production approval. |

### Test design techniques in practice

- **Equivalence partitioning:** groups inputs expected to behave alike. For example, room counts below 1, from 1 to 3, and above 3 represent invalid and valid classes.
- **Boundary value analysis:** tests just below, at, and above limits. Examples include 1–14 night stays, the 1–180 day booking horizon, the cancellation refund cutoff, and inventory capacity.
- **Decision-table testing:** checks combinations of booking state, hold validity, ownership, payment outcome, and idempotency request. This is useful when the result depends on several conditions together.
- **State-transition testing:** checks allowed and rejected booking changes, such as `HELD → CONFIRMED`, `HELD → EXPIRED`, and `CONFIRMED → CANCELLED`, including replay and duplicate-action behavior.
- **Pairwise testing:** reduces a larger set of browser, viewport, role, and payment-outcome combinations while ensuring value pairs are represented. The combinations are design artifacts; they are not all reported as executed.
- **Risk-based testing:** prioritizes overbooking, duplicate inventory release, and cross-user or customer-to-admin access because their impact is high.

## 5. Automated test suites and their purpose

| Suite | Tool and location | What it checks | Final recorded result |
|---|---|---|---|
| Unit | Vitest; `apps/api/src/domain.test.ts`, `tests/src/unit/` | Isolated date, pricing, refund, transition, and shared-contract logic. | API domain 22/22; shared test package 3/3. |
| Integration | Vitest and Playwright; `tests/src/integration/` | Fastify with PostgreSQL, database lifecycle, persisted changes, transaction rollback, booking/payment/cancellation behavior. | Database lifecycle 2/2; API booking lifecycle 19/19. |
| API | Playwright API; `tests/src/api/` | HTTP validation, response contracts, authentication, search, admin authorization, and no-mutation checks. | 29/29. |
| Security | Playwright API; `tests/src/security/` and API security coverage | Local negative cases, authorization, safe error handling, and abuse-control behavior. | 12/12. |
| Concurrency | Playwright with real PostgreSQL; `tests/src/concurrency/` | Simultaneous holds, capacity, overlapping nights, persisted inventory, and bounded serialization-conflict retry. | 5/5. The 20-request one-room case was repeated ten times. |
| End-to-end | Playwright; `tests/src/e2e/` | Customer and administrator journeys through the browser. | 21 passed; 1 skipped for the blocked WebKit U-03 keyboard-focus leg. |
| Accessibility | Playwright and axe-core | Accessibility-tagged browser checks in Chromium and WebKit. | 2/2. |
| Performance | Playwright; `tests/src/performance/` | Local search workload and last-room contention measurement. | 2/2. Search: 47,461 successful requests, zero errors, 395.44 RPS, p95 225.47 ms. Last-room p95 was recorded without a threshold assertion. |
| Coverage | Vitest coverage provider | Which statements, branches, functions, and lines in the measured source were exercised. | `apps/api/src/domain.ts`: 100% for all four metrics. Test-package source coverage is unknown (0/0 measured files). |
| Mutation | Stryker on `apps/api/src/domain.ts` | Whether tests detect small deliberate changes to the measured domain logic. | 202/220 mutants killed; 18 survived; 91.82%. This is not an application-wide score. |
| Dependency audit | `pnpm audit` | Known advisories in installed dependencies. | Production-only audit clean. Full audit has one high-severity development-only `picomatch` advisory. |

Test suites overlap in what they exercise, so their test totals should not be added together as a count of unique catalogue cases.

## 6. Critical inventory test

The project's central concurrency risk is overbooking. The test creates a fixture with exactly one available room and fires 20 booking requests at the same time. It checks both HTTP outcomes and the persisted database inventory after the requests complete. Exactly one request must succeed and the other 19 must conflict. The test repeats this scenario ten times.

Additional concurrency cases send 50 requests for two units, exercise overlapping multi-night holds, and inject transient and repeated PostgreSQL serialization conflicts. Assertions verify that stored nightly inventory never exceeds capacity and that bounded retries do not leave partial writes. See `06_Test_Reports/raw-runs/concurrency/` and the case entries linked from `03_Test_Execution/Execution_Log.csv`.

## 7. Commands to run the project

Prerequisites are Node.js 22 or newer, pnpm 11, Docker Engine, and Docker Compose. From the repository root:

```bash
bash scripts/bootstrap.sh
pnpm dev
```

Then open `http://localhost:3000`. The bootstrap starts PostgreSQL, prepares the local environment, applies migrations, and loads synthetic seed data. Demo accounts are in `.env.example`; keep local `.env` private.

Database-backed tests use a separate local database ending in `_test`. The harness rejects other hosts/database names, and test suites should be run serially because setup resets the shared test database. Do not point the test harness at a production or unrelated database.

## 8. Final validation record

The following results are recorded in `06_Test_Reports/Summary.md` and its linked raw output:

```text
bash scripts/bootstrap.sh                         passed on fresh isolated PostgreSQL 17
pnpm lint                                         passed
pnpm typecheck                                    passed
pnpm build                                        passed
pnpm test:unit                                    22 API + 3 shared tests passed
pnpm test:integration                            2 database + 19 API lifecycle tests passed
pnpm test:api                                     29/29 passed
pnpm test:security                                12/12 passed
pnpm test:concurrency                             5/5 passed
pnpm test:e2e                                     21 passed, 1 skipped
pnpm test:accessibility                           2/2 passed
pnpm test:performance                             2/2 passed
pnpm test:coverage                                both suites passed; scoped coverage reported
TZ=UTC pnpm --filter @hotel/api test:mutation     202/220 killed; 18 survived
pnpm audit --prod --json                          exit 0; no production vulnerabilities
pnpm audit --json                                 exit 1; one high dev-only advisory
pnpm reports:generate                            passed; generated totals match the ledger
```

### Catalogue status: designed versus executed

The original catalog has 120 cases. The reconciled ledger records:

| Status | Count | Meaning |
|---|---:|---|
| PASS | 71 | Executed with passing evidence linked from the row. |
| FAIL | 0 | No final case is recorded as failed. |
| BLOCKED | 2 | WebKit U-03 focus leg and Firefox U-09 leg could not be completed in this environment. |
| SKIPPED | 0 | No catalogue case is categorized as intentionally skipped. The E2E runner separately reports one skip for the blocked WebKit U-03 leg. |
| NOT RUN | 47 | These cases remain unexecuted and must not be described as passed. |

Fourteen of fifteen planned P0 cases passed. X-13 remains `NOT RUN`: dependency audits were performed, but no dedicated secret-scanning tool was available. Firefox could not launch (`Could not find profile folder`). These are test/environment limits, not passing results.

## 9. Defects, evidence, and limitations

Three defects are documented as fixed: serialization conflicts surfaced as server errors (DEF-001), a login rate-limit response surfaced as a server error (DEF-002), and accessibility issues were found in search cards (DEF-003). Regression suites pass after the fixes. DEF-003 has retained before-and-after evidence. The original pre-fix raw output for DEF-001 and DEF-002 was not retained; their reports disclose that limitation.

Coverage and mutation results apply only to `apps/api/src/domain.ts`, not the complete application. Eighteen mutants survived. The full dependency audit is non-zero because of the development-only advisory noted above. GitHub Actions configuration exists, but no remote is configured and CI has not run on GitHub.

These limits do not negate the successful local demonstration, but they mean the accurate claim is: **the implemented application and listed suites were validated locally, with the stated blockers; the full 120-case test campaign is not complete and the project is not production-cleared.**

## 10. How to present the project

Suggested order for a faculty review:

1. Explain the requirements, risk register, and traceability matrix.
2. Start the app and demonstrate hotel search, a booking hold, simulated payment, booking history, cancellation, and an admin inventory workflow.
3. Show the one-room/20-request concurrency evidence and persisted inventory assertion.
4. Open the execution ledger and show the difference between `PASS`, `BLOCKED`, and `NOT RUN`.
5. Show the coverage and mutation scope, the fixed defect reports, and the documented limitations.

The `docs/Demo_Runbook.md` provides a timed walkthrough. `docs/Viva.md` contains preparation questions. The [Test Inventory and Applied Methods](TEST_INVENTORY_AND_METHODS.md) file maps techniques to test source files and evidence. The report evidence, browser outputs, and genuine application screenshots are linked from the portfolio folders below.

## 11. Portfolio navigation

| Path | What to show |
|---|---|
| [`README.md`](README.md) | Project overview, setup, and short repository map. |
| [`TEST_INVENTORY_AND_METHODS.md`](TEST_INVENTORY_AND_METHODS.md) | Applied EP, BVA, statement coverage, branch coverage, suite purposes, test files, results, and evidence. |
| [`AGENTS.md`](AGENTS.md) | Engineering contract and business invariants. |
| [`Architecture`](docs/Architecture.md), [`API`](docs/API.md), [`Requirements`](docs/Requirements.md) | Architecture, route contracts, requirements, and domain rules. |
| [`01_Test_Plan/`](01_Test_Plan/) | Test scope, risk register, and environment. |
| [`02_Test_Case_Design/`](02_Test_Case_Design/) | Original and expanded catalog, `RTM.csv`, and test-design techniques. |
| [`03_Test_Execution/`](03_Test_Execution/) | Per-case execution log and reconciled JSON evidence record. |
| [`04_Defect_Reports/`](04_Defect_Reports/) | Reproduction, root cause, fixes, regression results, and evidence limits. |
| [`05_Test_Automation/`](05_Test_Automation/) | Suite commands, purposes, and evidence handling. |
| [`06_Test_Reports/`](06_Test_Reports/) | Final summary, raw runs, JUnit/HTML reports, performance, security, coverage, and mutation results. |
| [`07_Screenshots/`](07_Screenshots/) | Screenshots from the application and reports. |
| [`Conclusion.md`](Conclusion.md) | Final academic and release-readiness assessment. |
