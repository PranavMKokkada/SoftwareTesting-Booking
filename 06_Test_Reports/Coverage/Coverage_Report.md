# Coverage Report — API Core Domain

## Run summary

The final root coverage command `pnpm test:coverage` completed both configured unit suites successfully:

| Suite | Result |
| --- | ---: |
| API domain unit suite | 22/22 tests passed |
| `@hotel/tests` unit suite | 3/3 tests passed |

The final coverage output is retained in [`command-final.log`](command-final.log) with refreshed reports under `api-domain/` and `tests-package/`. It records Vitest v4.1.12 and local start times `00:38:32` and `00:38:33`, but does not preserve a date, timezone, Node version, or OS version for this coverage run; none are inferred here. No separate run ID is recorded.

A post-move verification from the Downloads repository reran `pnpm test:coverage` on 18 November 2026: API domain 22/22 and shared tests 3/3 passed, with the same measured API-domain coverage. Its command output is retained in [`command-download-verification.log`](command-download-verification.log).

## Measured API coverage

Coverage is scoped to [`apps/api/src/domain.ts`](../../apps/api/src/domain.ts) only.

| Metric | Covered / total | Coverage |
| --- | ---: | ---: |
| Statements | 53 / 53 | 100% |
| Branches | 55 / 55 | 100% |
| Functions | 14 / 14 | 100% |
| Lines | 48 / 48 | 100% |

The proposed core-domain branch target is 90%; the final measured 100% meets it. The earlier `command.log` records the initial 81.81% branch result before the API domain suite expanded from 10 to 22 tests; it is superseded by this final run.

Inspect the detailed [`domain.ts` coverage view](api-domain/domain.ts.html), [API coverage index](api-domain/index.html), [Clover XML](api-domain/clover.xml), and [raw V8 coverage JSON](api-domain/coverage-final.json).

## Test-package coverage scope

The `@hotel/tests` unit suite passed 3/3, but its coverage summary is **Unknown (0/0)** because the configured coverage run measured no source files in that package. This is a tooling scope/result, not evidence of test-package source coverage. See the [`tests-package` report](tests-package/index.html) and [summary JSON](tests-package/coverage-summary.json).

## Limits

These figures describe only `apps/api/src/domain.ts`. They are not total API, backend, frontend, test-package, or application coverage. The proposed 90% branch target is evaluated only against the measured core-domain file and was met in the final run. API and database integration behavior, UI code, and other source files are outside this coverage denominator.

## Evidence

- [`command-final.log`](command-final.log) — final root command and both Vitest run outputs.
- [`command.log`](command.log) — earlier 10-test API domain run, superseded by the final 22-test run.
- [`api-domain/`](api-domain/) — detailed API domain coverage artifacts.
- [`tests-package/`](tests-package/) — test-package HTML and JSON summary showing 0/0 measured sources.
