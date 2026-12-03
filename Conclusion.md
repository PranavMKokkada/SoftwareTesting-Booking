# Conclusion

## Submission state

StayWise is an implemented, locally runnable hotel reservation system with a real PostgreSQL-backed API, responsive Next.js frontend, customer and admin workflows, automated tests, and a faculty portfolio. A clean database start, migrations, seed data, application build, regression suites, and evidence generation were completed.

The 120-case catalogue currently records **71 PASS, 2 BLOCKED, 47 NOT RUN, 0 FAIL, and 0 SKIPPED**. The application is ready for a local faculty demonstration, with the test limitations below stated explicitly. It is not presented as a production security release or as a fully executed 120-case campaign.

## Verified results

- Final lint, typecheck, build, unit, integration, API, security, concurrency, E2E, and accessibility runs passed. E2E recorded one skipped WebKit U-03 case; the Firefox U-09 leg was blocked before its test body ran.
- In the critical last-room test, one of 20 simultaneous requests succeeded and 19 conflicted; the persisted inventory was checked. The test repeated this scenario ten times. A second test verified that 50 simultaneous requests for two units never exceeded persisted capacity. Additional passing P0 cases cover overlapping multi-night requests and serialization retry bounds.
- API core domain coverage measured 100% statements, branches, functions, and lines. This is scoped to `apps/api/src/domain.ts`, not the full application.
- Mutation testing killed 202 of 220 mutants (91.82%) in that same domain file; 18 survived.
- The local search load run handled 47,461 requests with no errors and 225.47 ms p95 latency. A separate 20-request last-room run recorded a 176.20 ms p95 without asserting a latency threshold.
- Three defects were documented and fixed. Two pre-fix failures were reported from earlier runs but their raw outputs were not retained; the accessibility defect has retained before-and-after evidence.

See [06_Test_Reports/Summary.md](06_Test_Reports/Summary.md) for exact commands, report paths, scope, and the full case status ledger.

## Limitations and release decision

- 47 cases remain `NOT RUN`; U-03 and U-09 remain `BLOCKED` for browser/platform reasons. The full E2E run recorded 21 passed and one skipped WebKit U-03; Firefox could not launch, so its U-09 leg did not run. Fourteen of the fifteen planned P0 cases passed; X-13's secret scan remains `NOT RUN` because no dedicated scanner was available.
- The production dependency audit found no vulnerabilities. The full audit remains non-zero for one high-severity development-only `picomatch` advisory with no upstream patched version listed.
- Mutation survivors remain and the measured coverage/mutation scopes cover one core-domain file only.
- GitHub Actions configuration is included and its YAML parsed locally, but there is no configured Git remote or GitHub CI result.

The appropriate decision is **ready for a local faculty demo with disclosed limits; not cleared for a production release**. The demo uses synthetic hotel and account data and a deterministic fake payment service. It never collects real payment credentials.
