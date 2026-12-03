# Test Automation Guide

## Prerequisites

Run `bash scripts/bootstrap.sh` once to copy `.env.example` when needed, install the frozen workspace, start the local PostgreSQL service, ensure the dedicated `_test` database, and apply development migrations/seed. The Playwright test setup separately guards and prepares `TEST_DATABASE_URL`. Do not replace that URL with a non-local or non-`_test` database.

Install browser binaries when needed:

```bash
pnpm --filter @hotel/tests exec playwright install chromium firefox webkit
```

## Commands

| Command | Purpose | Final evidence |
|---|---|---|
| `pnpm test:unit` | Domain and shared-contract unit tests | API domain 22/22 and shared tests 3/3; see [final summary](../06_Test_Reports/Summary.md) |
| `pnpm test:integration` | PostgreSQL-backed transaction/integration checks | Database lifecycle 2/2 and API lifecycle 19/19; see [`raw-runs/integration/`](../06_Test_Reports/raw-runs/integration/) |
| `pnpm test:api` | HTTP schemas, status, auth and booking behavior | 29/29; see [`raw-runs/api/`](../06_Test_Reports/raw-runs/api/) |
| `pnpm test:e2e` | Browser customer/admin journeys | 21 passed, 1 skipped for blocked WebKit U-03; see [`raw-runs/e2e/`](../06_Test_Reports/raw-runs/e2e/) |
| `pnpm test:accessibility` | axe-tagged and keyboard-facing checks | Chromium/WebKit 2/2; see [`raw-runs/accessibility/`](../06_Test_Reports/raw-runs/accessibility/) |
| `pnpm test:concurrency` | Real database contention and persisted inventory oracle | 5/5; I-07 repeated ten times; see [`raw-runs/concurrency/`](../06_Test_Reports/raw-runs/concurrency/) |
| `pnpm test:security` | Local negative/authorization/error checks | 12/12; see [`raw-runs/security/`](../06_Test_Reports/raw-runs/security/) |
| `pnpm test:performance` | Local search workload and concurrent last-room measurement | 2/2; 47,461 search requests with zero errors and p95 225.47 ms; N-02 recorded 1 success/19 conflicts and p95 176.20 ms. See [performance report](../06_Test_Reports/Performance/PERF-01-Search-Load.md) |
| `TZ=UTC pnpm --filter @hotel/api test:mutation` | Scoped Stryker checks over domain logic | 202/220 killed, 18 survived, 91.82%; see [mutation report](../06_Test_Reports/Mutation/Mutation_Report.md) |
| `pnpm test:coverage` | Unit coverage reports | API core domain 100% for statements, branches, functions, and lines; scope limitations in [coverage report](../06_Test_Reports/Coverage/Coverage_Report.md) |
| `pnpm reports:generate` | Summarize actual JSON execution records | Generated counts match the 120-case ledger; see [`Generated_Summary.json`](../06_Test_Reports/Generated_Summary.json) |

## Evidence handling

Playwright is configured for JUnit and HTML reports plus traces/screenshots on retry/failure. Durable outputs are retained under `06_Test_Reports/raw-runs/`; per-case outcomes are in `03_Test_Execution/Execution_Log.csv`. Redact session cookies and credentials. Use unique synthetic data and the test database guard. A test definition is not a test execution.

## Automation status

The complete command accounting, 120-case totals, genuine blockers, security advisory, and evidence paths are in `06_Test_Reports/Summary.md`. Firefox could not launch, and the WebKit U-03 focus case is blocked; 47 catalogue cases remain `NOT RUN`.
