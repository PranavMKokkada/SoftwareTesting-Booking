# Boundary Value Analysis

For every numeric/time limit, exercise just below, exactly on, and just above the boundary. Dates are hotel-local calendar dates, while the cancellation edge is an instant.

## Stay length: 1–14 nights (S-05)

| Nights | Expected |
|---:|---|
| 0 | Reject |
| 1 | Accept if inventory exists |
| 2 | Accept if inventory exists |
| 13 | Accept if inventory exists |
| 14 | Accept if inventory exists |
| 15 | Reject |

## Booking horizon: 1–180 days (S-03, S-04)

| Check-in offset | Expected |
|---:|---|
| 0 days (today) | Reject |
| 1 day (tomorrow) | Accept |
| 180 days | Accept |
| 181 days | Reject |

## Rooms and occupancy (B-03, B-04)

Rooms are valid for 1, 2 and 3; reject 0 and 4. For each room-type fixture, test guests exactly at `rooms * maxGuests` and one above. Also test zero, negative, fractional and string values.

## Cancellation cutoff (C-01–C-03)

For a check-in at 15:00 Asia/Kolkata, calculate the cutoff as exactly 24 hours earlier. At the cutoff, refund the full simulated amount; at cutoff +1 ms, refund zero. At cutoff −1 ms, refund the full amount. For 2026-12-04 check-in, the cutoff is 2026-12-03 15:00 Asia/Kolkata (`09:30:00.000Z`).

## Hold expiry (I-12)

Using an injectable clock and exact `expiresAt`, check 1 ms before, at, and 1 ms after expiry. A hold is valid before the deadline; at/after deadline the expiry operation may transition/release once. Repeat the expiry operation to verify no second decrement.

## Inventory capacity (I-01–I-03, D-05–D-06)

Set `totalUnits` to exactly `heldUnits + soldUnits` (accepted, zero free units) and one below it (409, persisted capacity unchanged). Also cover zero capacity and one requested unit above remaining capacity.

No boundary is marked passed until a real execution record contains its actual outcome and evidence.
