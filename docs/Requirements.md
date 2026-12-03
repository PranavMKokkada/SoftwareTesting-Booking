# Requirements and traceability

The IDs below are the blueprint's functional requirements. `02_Test_Case_Design/RTM.csv` lists the supplied cases mapped to each requirement. A requirement is not considered verified because a test is merely designed; consult `03_Test_Execution/Execution_Log.csv` for actual run status.

| ID | Requirement |
|---|---|
| FR-01 | Register, normalize email, log in/out, guard role-based routes, and enforce deterministic server-side session expiry. |
| FR-02 | Browse hotel list/detail, image/amenity/room data, pagination and not-found state. |
| FR-03 | Search city and availability by valid stay dates, guests, rooms, price and sort; show only stays available for every night. |
| FR-04 | Show the per-night quote, subtotal, optional SAVE10 discount and 5% demonstration service fee using integer paise and half-up rounding. |
| FR-05 | Create a ten-minute owner-only hold and reserve units for every included night atomically. |
| FR-06 | Simulate SUCCESS, DECLINE and TIMEOUT; make payment commands and callbacks idempotent. |
| FR-07 | Confirm a successful booking and show its code, state, confirmation time and immutable receipt snapshot. |
| FR-08 | List and view only the customer's own bookings and expose only valid actions. |
| FR-09 | Apply the published 24-hour refund policy, release sold inventory once, and record a mock refund and cancellation reason. |
| FR-10 | Let an administrator create/update/deactivate hotels and room types and manage rates. |
| FR-11 | Let an administrator adjust future nightly capacity only when it remains at least held plus sold; audit each mutation. |
| FR-12 | Let an administrator inspect booking records without impersonating a customer. |
| FR-13 | Hash passwords, secure and rotate sessions, validate inputs, throttle abuse, protect cookie-authenticated mutations and enforce server-side authorization. |
| FR-14 | Provide request IDs, structured logs, liveness/readiness and safe error responses. |
| FR-15 | Support keyboard operation, labels, visible focus, contrast and announced validation/error states. |
| FR-16 | Keep traceable test cases, truthful execution records, authentic defect reports, reports, automation and evidence. |

## Cross-cutting business rules

- Dates are Asia/Kolkata calendar dates; check-in is inclusive and checkout exclusive. Check-in is 1–180 days ahead; the stay is 1–14 nights.
- A booking reserves 1–3 rooms; guests are at least 1 and no more than `rooms * maxGuests`.
- Inventory is per room type and local night. `0 <= heldUnits + soldUnits <= totalUnits` must always hold.
- Valid booking transitions are `HELD -> CONFIRMED`, `HELD -> EXPIRED`, and `CONFIRMED -> CANCELLED` only.
- Store paise as integers, take rate snapshots on hold, apply SAVE10 to subtotal and the 5% demonstration fee to the discounted subtotal.
- Exactly 24 hours before local 15:00 check-in remains eligible for a full simulated refund; any later cancellation receives zero refund.
- Same idempotency key and payload replays one result; same key with a different payload conflicts.

The canonical route/status contract is in [API.md](API.md); the source distinction is in [reference/Source_Interpretation.md](reference/Source_Interpretation.md).
