# Pre-integration Test Status (Historical)

This note preserves checks reported by implementation agents before the integrated API/database/browser run. It is historical context only. Final root runs and case-level evidence were subsequently captured; use [`Execution_Log.csv`](Execution_Log.csv) and [`2026-11-18-final-evidence-reconciliation.json`](2026-11-18-final-evidence-reconciliation.json) for current case statuses.

| Command | Reported result | Qualification |
|---|---|---|
| `pnpm --filter @hotel/api test:unit` | Agent 1 reported 10/10 domain tests passing | Raw output and exact UTC timestamp not yet saved; root rerun required |
| `pnpm --filter @hotel/tests test:unit` | Initial run failed 1/3 because the fixture used a non-UUID room type ID; after fixture correction, Agent 3 reported 3/3 passing | Failure was a test-fixture issue, not an application defect; raw corrected output and root rerun required |
| `pnpm --filter @hotel/tests exec tsc --noEmit -p tsconfig.json` | Agent 3 reported pass | Raw output and environment metadata not yet saved |
| `pnpm --filter @hotel/web typecheck` | Agent 2 reported pass | Root rerun required |
| `pnpm --filter @hotel/web lint` | Agent 2 reported pass | Root rerun required |
| `pnpm --filter @hotel/web build` | Agent 2 reported pass; Next generated 11 routes | Root rerun required; this is a build check, not browser evidence |
| `pnpm --filter @hotel/contracts typecheck` | Agent 0 observed exit 0 | Root command output was observed, but no raw artifact or run metadata saved yet |

The table above is not a source for current execution statuses. The current ledger records only cases tied to retained final evidence; the remaining catalog cases stay `NOT RUN`. The run JSON contains the exact 120-case status distribution.
