# Faculty Demonstration Runbook (8–12 minutes)

## Start the application on this machine

The hotel app uses port 4000 for the API. Port 3000 is occupied by another local project, so run this frontend on port 3001. Do not stop the other project to make room.

From the repository root, bootstrap PostgreSQL and the synthetic demo data if the database is not already prepared:

```bash
bash scripts/bootstrap.sh
```

Run these in two terminals from the repository root:

```bash
APP_ORIGIN=http://localhost:3001 API_PORT=4000 pnpm --filter @hotel/api dev
```

```bash
API_ORIGIN=http://127.0.0.1:4000 pnpm --filter @hotel/web exec next dev --port 3001
```

Open [http://localhost:3001](http://localhost:3001). Confirm the API at [http://127.0.0.1:4000/health/ready](http://127.0.0.1:4000/health/ready). The customer/admin demo credentials are in local `.env`; keep them private. On this run, the home page and a hotel search through the Next.js API proxy both returned HTTP 200.

For the full test source map and EP, BVA, statement-coverage, and branch-coverage evidence, see [Test Inventory and Applied Methods](../TEST_INVENTORY_AND_METHODS.md).

## Exact faculty walkthrough

1. Open `http://localhost:3001` and show the hotel search page. For this run, a Bengaluru search for 20–21 November 2026 returned two seeded stays. On another day, choose a future check-in within 180 days and a 1–14-night stay.
2. Open a hotel result and select its room. Explain that the quote uses integer paise and the requested nights are checked against inventory.
3. Go to `/login` and sign in with the synthetic customer credentials in `.env`, or register a synthetic `example.test` account. Create the hold and select simulated `SUCCESS`; show the confirmation receipt.
4. Open `/my-bookings` and show the confirmed reservation. Cancel it through the confirmation dialog and explain the full-refund/zero-refund 24-hour rule. Use only synthetic data.
5. Sign out and sign in with the synthetic administrator credentials in `.env`. Open `/admin`, show the hotel/room inventory, and point out the audit log. Do not change inventory unless you intend to demonstrate that workflow.
6. Open `TEST_INVENTORY_AND_METHODS.md`. Explain equivalence partitioning and boundary-value analysis from the API cases, then statement and branch coverage from `domain.ts`. Show the 120-case ledger and state that unrun/blocked cases remain so.
7. Show the concurrency report for the 20 simultaneous last-room requests, followed by coverage, mutation, security, and defect evidence. End with the documented limitations and local-only release decision.

The customer and administrator logins plus the admin hotel listing were smoke-checked through the running web proxy without printing credentials. See `06_Test_Reports/raw-runs/downloads-verification/live-auth-admin-smoke.log`.

Use actual local run outputs and the current report files. If an evidence item is still `NOT RUN`, show that status and explain the blocker; do not present a planned assertion as a passed test.

Final case inventory: 71 `PASS`, 2 `BLOCKED`, 47 `NOT RUN`. Fourteen of fifteen planned P0 cases passed; X-13 remains `NOT RUN` because no dedicated secret scanner was available. The overall E2E report is 21 passed and one skipped WebKit U-03; Firefox could not launch for the U-09 Firefox leg. Open [the final execution summary](../06_Test_Reports/Summary.md) and [the case ledger](../03_Test_Execution/Execution_Log.csv) before presenting results.

| Time | Action | Evidence / explanation |
|---|---|---|
| 0:00–1:00 | Open README, test plan and portfolio folders | Assignment, team identity, scope and traceability |
| 1:00–2:30 | Search Bengaluru for a future date range and inspect a hotel/room | Live API inventory, checkout-exclusive dates, occupancy and room quote |
| 2:30–4:00 | Register or sign in, create a hold, inspect expiry, choose fake `SUCCESS` | Session cookie, integer-paise breakdown, hold state and confirmed receipt |
| 4:00–5:00 | Open My Bookings and use cancellation confirmation | Policy and refund amount shown before submit; explain the 24-hour boundary |
| 5:00–6:30 | Show the last-room concurrency report | 20 parallel requests, one winner, 19 conflicts, persisted inventory, and the ten repeated I-07 runs in [`concurrency/`](../06_Test_Reports/raw-runs/concurrency/) |
| 6:30–7:30 | Run/show cross-customer access and customer-to-admin checks | Server-side authorization results and no-mutation assertions |
| 7:30–9:00 | Open unit/API/browser reports and traceability matrix | Executed versus planned cases, techniques and report artifacts |
| 9:00–10:00 | Review an authentic defect and regression | DEF-003 has retained before/after accessibility evidence. DEF-001 and DEF-002 have reported pre-fix observations without retained raw pre-fix output; their final regression reports are linked from the defect reports. |
| 10:00–11:00 | Open coverage, mutation, security and performance reports | Explain measured scope and known limitations; never substitute proposed targets for measurements |
| 11:00–12:00 | Read conclusion and limitations | Both team members explain their contribution and the release decision |

## Before the demonstration

1. Follow the README clean-start instructions.
2. Confirm `/health/ready` and database seed state. The clean-start bootstrap, integration, and focused browser evidence is under [`clean-start/`](../06_Test_Reports/raw-runs/clean-start/).
3. Use demo credentials stored in local `.env`; do not expose secrets in screenshots.
4. Choose dates relative to the injected test clock, not a hard-coded stale calendar.
5. Verify the latest report's run ID and timestamp.

## Demo safety

All data and payments are synthetic. Do not enter real card or guest information. The local fake payment service is not real payment infrastructure.
