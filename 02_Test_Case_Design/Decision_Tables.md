# Decision Tables

## Payment acceptance

| Rule | Current state | Hold valid | Caller owns booking | Requested result | Expected outcome |
|---|---|---:|---:|---|---|
| P1 | HELD | Yes | Yes | SUCCESS | Confirm once; held units move to sold |
| P2 | HELD | Yes | Yes | DECLINE | Return simulated decline; remain HELD |
| P3 | HELD | Yes | Yes | TIMEOUT | Retryable timeout; remain HELD |
| P4 | HELD | No | Yes | SUCCESS | Reject; expire/release once; no successful payment |
| P5 | CONFIRMED | N/A | Yes | SUCCESS | Reject or documented no-op; no second effect |
| P6 | CANCELLED | N/A | Yes | SUCCESS | Reject; state and inventory unchanged |
| P7 | HELD | Yes | No | SUCCESS | Reject as foreign object; no payment or inventory mutation |

Linked cases: P-01 through P-09, X-01, X-06 and A-13 as applicable. Execute each valid and invalid rule at API boundary and verify persisted booking/payment/inventory state.

## Hold creation decision

| Rule | Authenticated customer | Dates valid | Occupancy valid | Capacity all nights | Idempotency request | Expected outcome |
|---|---:|---:|---:|---:|---|---|
| H1 | Yes | Yes | Yes | Yes | New key | Create one HELD booking and increment every night |
| H2 | No | Any | Any | Any | Any | 401; no inventory change |
| H3 | Yes | No | Any | Any | New key | 400; no inventory read/mutation beyond validation |
| H4 | Yes | Yes | No | Any | New key | 400; no inventory mutation |
| H5 | Yes | Yes | Yes | No | New key | 409; no partial nightly increment |
| H6 | Yes | Yes | Yes | Yes | Same key, same payload | Return stored result; no duplicate booking/debit |
| H7 | Yes | Any | Any | Any | Same key, changed payload | 409; original result remains unchanged |

Linked cases: B-01–B-06, B-14–B-16 and I-01–I-11.

These are test decision tables, not evidence that each rule has been exercised.
