# Test Plan

## Purpose and objectives

Validate the fictional StayWise reservation application and its primary correctness, security and inventory invariants. The test program is designed to find incorrect observable behavior, not merely prove that routes or screens render.

## Scope

In scope: registration and sessions; hotel catalog/search; date, occupancy and price validation; per-night inventory; temporary holds; simulated payments; confirmation and cancellation/refund; customer ownership; administrator permissions and audit entries; health/readiness; accessible responsive UI; race, failure and recovery behavior.

Out of scope: real hotels or property-management systems, geolocation, email/SMS delivery, social login, real payment providers, card/bank/UPI credentials, legal tax calculation, production deployment, and security testing of third-party targets.

## Requirements under test

The test anchors are FR-01 through FR-16 in [Requirements.md](../docs/Requirements.md). The complete supplied inventory is retained unchanged at `02_Test_Case_Design/Test_Case_Catalog_Initial.csv`; the expanded design and execution state are in `02_Test_Case_Design/Test_Case_Catalog.csv` and `03_Test_Execution/Execution_Log.csv`.

## Approach

1. Unit-test pure date, pricing, refund and transition logic.
2. Run API and database integration tests against local PostgreSQL, using the separate `_test` database and synthetic fixtures.
3. Verify the customer and administrator paths in Playwright against the running Next.js and Fastify services.
4. Use axe-core and keyboard checks for accessible flows.
5. Exercise authorization, CSRF, malformed input, error redaction and rate limiting only against this local app.
6. Fire concurrent requests at real PostgreSQL and query persisted nightly counters and booking rows afterward.
7. Measure performance and mutation sensitivity only when actual tooling and raw output are available; label the blueprint budgets as targets.
8. Repair genuine application failures, retain before/after evidence, and rerun regression cases.

## Test levels and design techniques

| Level / technique | Purpose | Evidence |
|---|---|---|
| Unit | Isolated date, pricing, refund and transition logic | Vitest output and coverage report |
| API | HTTP status, DTO, cookies, error envelope and authorization | Playwright API/JUnit report |
| Integration | Fastify plus real PostgreSQL state and transaction effects | API report and persisted-row assertions |
| System / E2E | Customer and administrator journeys in the browser | Playwright report, trace and real screenshots |
| EP / BVA | Input partitions and threshold boundaries | Design tables and linked catalog IDs |
| Decision / state transition | Payment decisions and legal booking-state changes | Decision table, transition table and replay tests |
| Security / accessibility | Local authorization, abuse controls and usable accessible UI | Security test output, axe output and keyboard notes |
| Concurrency / performance / mutation | Inventory safety, observed load behavior and test sensitivity | Raw results with machine, command, time and database oracle |

## Critical acceptance gates

- The system never allows `heldUnits + soldUnits > totalUnits` for any `(roomTypeId, night)`.
- Twenty simultaneous attempts for the final available room yield exactly one successful hold, with actual persisted rows checked; repeat the scenario ten times.
- Overlapping nights contend, while adjacent checkout/check-in stays do not.
- Hold, payment and cancellation retries do not duplicate inventory or payment effects.
- Foreign customer bookings and administrator operations are rejected server-side.
- Quotes and refunds match integer-paise policy at boundary values.
- No open critical/high defects at release; any unmet gate remains an explicit blocker.

## Entry and exit criteria

Entry: dependencies install from the lockfile; the local PostgreSQL service is healthy; main and isolated test databases are migrated; seed data is synthetic; API and web start; test clock and run metadata are known.

Exit: implemented suites have real reports; all critical cases pass or are explicitly blocked with reason; persisted concurrency invariants are checked; final regressions pass; authentic defects have retest evidence; coverage, mutation and performance numbers come from raw output; the README cold-start and demo steps are checked. A count of cases alone is not an exit criterion.

## Test data and isolation

Use fictional Bengaluru, Mysuru and Goa hotels, synthetic `example.test` accounts, and a deterministic Asia/Kolkata test clock. Use the dedicated local database whose name ends in `_test`. Do not run destructive fixture setup against another host or database. Each suite must create unique data or clean up only data it owns.

## Evidence and reporting

Every execution row records case ID, linked requirement, input/preconditions, expected and actual result, status, UTC timestamp, environment/run ID, evidence path and defect link. Keep raw logs, JUnit/HTML reports, Playwright traces/screenshots and database assertions under `03_Test_Execution/` or the linked report folder. See [Execution_Log_Schema.md](../03_Test_Execution/Execution_Log_Schema.md).
