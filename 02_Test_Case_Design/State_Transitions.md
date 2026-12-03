# State Transition Design

## Booking state machine

```mermaid
stateDiagram-v2
  [*] --> HELD: hold created
  HELD --> CONFIRMED: valid fake payment SUCCESS
  HELD --> EXPIRED: expiry deadline reached
  CONFIRMED --> CANCELLED: owner cancellation
```

No other transition is allowed. Payment decline and timeout leave a valid hold in `HELD`. Expiry and cancellation release inventory once. `CANCELLED` and `EXPIRED` bookings cannot be confirmed or cancelled again.

| From | Action | To | Valid? | Cases |
|---|---|---|---:|---|
| HELD | Payment SUCCESS before expiry | CONFIRMED | Yes | P-01 |
| HELD | Hold expiry | EXPIRED | Yes | I-12, I-13 |
| CONFIRMED | Owner cancellation | CANCELLED | Yes | C-04 |
| HELD | Cancellation | CANCELLED | No | C-05 |
| EXPIRED | Payment SUCCESS | CONFIRMED | No | P-07 |
| CANCELLED | Payment SUCCESS | CONFIRMED | No | P-08 |
| CONFIRMED | Expiry job | EXPIRED | No | I-13 |
| EXPIRED | Cancellation | CANCELLED | No | C-06 |
| CANCELLED | Cancellation replay | CANCELLED | No new effect | C-07, C-08 |

## Session transition checks

| Session state | Action | Expected state/result | Cases |
|---|---|---|---|
| No session | Valid login | New rotated session | A-05, A-14 |
| Authenticated | Logout | Session revoked; old cookie rejected | A-08, X-07 |
| Authenticated before idle/absolute TTL | Protected request | Allowed | A-09, A-10 |
| Idle or absolute TTL expired | Protected request | 401 | A-09, A-10 |
| Customer | Admin API request | 403 and no mutation | A-13, D-07, X-02 |

For each transition, assert response, persisted state, inventory or session effect, and idempotent replay behavior. The table is a design artifact until a matching execution row is updated.
