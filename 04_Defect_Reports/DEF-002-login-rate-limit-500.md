# DEF-002 — Login rate-limit response surfaced as HTTP 500

- **Status:** Fixed; the final API and security regression suites passed.
- **Severity / priority:** Medium / P1.
- **Related requirements:** FR-01 (authentication and sessions), FR-13 (security and authorization).
- **Related test:** A-07.
- **Environment:** Local API with the isolated test environment. The historical run's exact OS/database versions and precise UTC timestamp were not retained. The current toolchain is pnpm 11.25.0 and Node.js v26.8.2.
- **Defect observed:** 2026-11-17; pre-fix raw stdout was not persisted.

## Preconditions and reproduction

From one client IP, submit six invalid login attempts for the same normalized email within the configured one-minute window.

## Expected and actual results

- **Expected:** Attempts 1–5 return 401. Attempt 6 returns 429 with `error.code = RATE_LIMITED`; after the rate-limit window, another invalid attempt returns 401.
- **Observed before fix:** Attempts 1–5 returned 401, while attempt 6 returned 500 instead of 429.

The pre-fix response body and raw stdout were not retained; no screenshot is claimed.

## Root cause and fix

The Fastify rate-limit plugin emitted its configured `RATE_LIMITED` response shape, but the API error serializer did not recognize that shape and converted the plugin error into a generic internal error. The current code in [`apps/api/src/app.ts`](../apps/api/src/app.ts) validates the rate-limit error shape and preserves its status and body.

## Final regression evidence

The final root reruns passed:

| Command | Outcome | Evidence |
|---|---|---|
| `pnpm test:api` | 29/29 passed; includes A-07's six-attempt rate-limit scenario. | [`raw-runs/api/`](../06_Test_Reports/raw-runs/api/) |
| `pnpm test:security` | 12/12 passed. | [`raw-runs/security/`](../06_Test_Reports/raw-runs/security/) |

The pre-fix response body and raw output were not retained. The pre-fix 500 behavior is documented as an observed historical result, not as linked raw proof. No commit SHA is recorded for this working-tree fix.
