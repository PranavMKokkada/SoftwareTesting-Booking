# DEF-001 — Concurrent serialization conflicts leaked as HTTP 500

- **Status:** Fixed; final integration and concurrency regression runs passed.
- **Severity / priority:** High / P1.
- **Related requirements:** FR-05 (transactional holds and inventory), FR-06 (idempotent simulated payments).
- **Related tests:** P-06, I-13, I-07, I-08.
- **Environment:** Local application and isolated PostgreSQL test database. The historical run's exact OS/database versions and precise UTC timestamp were not retained. The current toolchain is pnpm 11.25.0 and Node.js v26.8.2.
- **Defect observed:** 2026-11-17; pre-fix raw stdout was not persisted.

## Preconditions and reproduction

Use the integration fixture with one held booking for the payment and expiry cases. For inventory, create a room fixture with capacity one and send 20 simultaneous distinct-key hold requests (I-07), then create capacity two and send 50 simultaneous distinct-key requests (I-08). Run the expiry task twice at the same hold-expiration instant (I-13).

## Expected and actual results

| Test | Expected | Observed before fix |
| --- | --- | --- |
| P-06 | Both same-key requests return the same successful payment result; exactly one payment is persisted. | Concurrent same-key payment statuses were `[200, 500]`. |
| I-13 | One expiry transition releases the hold once; the second expiry is harmless. | One concurrent expiry surfaced PostgreSQL SQLSTATE `40001` as an unhandled failure. |
| I-07 | One request returns 201, 19 return 409, and persisted inventory stays within capacity. | 1×201, 13×409, and 6×500. |
| I-08 | Two requests return 201, 48 return 409, and persisted inventory stays within capacity. | 2×201, 31×409, and 17×500. |

These are observed HTTP/database outcomes reported from the original runs. Their raw pre-fix output was not retained, so no screenshot or raw log is claimed.

## Root cause and fix

The API did not classify every PostgreSQL serialization failure returned through Prisma. In particular, raw-query failures use Prisma code `P2010` with metadata SQLSTATE `40001`, while Prisma's transaction conflict can use `P2034`. Unrecognized conflicts escaped as 500s instead of being retried or returned as a controlled conflict.

The current implementation in [`apps/api/src/app.ts`](../apps/api/src/app.ts) narrowly recognizes `P2034` and `P2010` with SQLSTATE `40001`. The idempotent transaction and expiry paths make bounded retries; exhausted idempotent retries become a 409 `TRANSACTION_RETRY_EXHAUSTED`. No commit SHA is recorded for this working-tree fix.

## Final regression evidence

The final root reruns on 2026-11-18 include:

| Command | Outcome | Evidence retention |
| --- | --- | --- |
| `pnpm test:integration` | Database lifecycle 2/2 and API lifecycle 19/19 passed, including P-06 same-key concurrent payment and I-13 simultaneous expiry. | [`raw-runs/integration/`](../06_Test_Reports/raw-runs/integration/) |
| `pnpm test:concurrency` | 5/5 passed. I-07 ran 20 last-room requests ten times; I-08 ran 50 requests for capacity two; I-09 exercised overlapping multi-night holds; I-11 tested transient and bounded serialization retries. Persisted inventory/capacity assertions passed. | [`raw-runs/concurrency/`](../06_Test_Reports/raw-runs/concurrency/) |

The regression source remains available in [`booking-lifecycle.spec.ts`](../tests/src/integration/booking-lifecycle.spec.ts) and [`holds.spec.ts`](../tests/src/concurrency/holds.spec.ts). The pre-fix raw output was not retained; the historical response counts above are reported observations and are not linked as raw proof.
