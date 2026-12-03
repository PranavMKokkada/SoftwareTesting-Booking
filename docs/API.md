# API contract

Base path: `/api/v1`. Web requests use this path and the Next.js server proxies it to Fastify. JSON errors are `{ "error": { "code", "message", "requestId", "fieldErrors?" } }`. Authentication is a server-side opaque session cookie; browser requests include credentials and unsafe methods require same-origin/CSRF protection. DTOs and request schemas are in `packages/contracts/src/index.ts`.

## Public and customer routes

| Method and route | Access | Contract |
|---|---|---|
| `POST /auth/register` | Public | `RegisterBody`; `201 { user }`, session cookie; `400` validation, `409` email exists, `429` throttled |
| `POST /auth/login` | Public | `LoginBody`; `200 { user }`, rotated session cookie; `401` generic credentials, `429` throttled |
| `POST /auth/logout` | Session | `200`; revoke server session and expire cookie |
| `GET /auth/me` | Session | `200 { user: UserDto }` |
| `GET /hotels` | Public | `SearchQuery`; `200 { results: HotelSearchResultDto[], page, pageSize, total }` |
| `GET /hotels/:id` | Public | `200 { hotel: HotelDetailDto }`, `404` missing |
| `GET /availability?roomTypeId&checkIn&checkOut&rooms` | Public | `200 { available, nights: [{ date, totalUnits, heldUnits, soldUnits, availableUnits }] }`; validates the full stay |
| `POST /bookings/holds` | Customer | `CreateHoldBody` plus `Idempotency-Key`; `201 { booking: BookingDto }`; `409` unavailable or key conflict |
| `POST /bookings/:id/pay` | Booking owner | `PayBody` plus `Idempotency-Key`; `200 { booking }` success, `402 { booking, error }` decline, `504 { booking, error }` simulated timeout (hold remains retryable), `409` expired/invalid state |
| `GET /bookings` | Customer | `200 { bookings: BookingDto[] }`, only own bookings |
| `GET /bookings/:id` | Booking owner | `200 { booking }`; return indistinguishable `404` for foreign/missing IDs |
| `POST /bookings/:id/cancel` | Booking owner | optional `{ reason }` plus `Idempotency-Key`; `200 { booking, refund: { amountPaise } }`; `409` invalid state |
| `GET /health/live` | Public | `200 { status: "ok" }` while API process is live |
| `GET /health/ready` | Public | `200 { status: "ready" }` only when PostgreSQL responds; otherwise safe `503` |

## Administrator routes

All require the database-backed `ADMIN` role. Customer-supplied role fields are ignored/rejected. Successful mutations and their audit rows commit atomically.

| Method and route | Contract |
|---|---|
| `GET /admin/hotels` | `200 { hotels }`, including their room types and active state |
| `POST /admin/hotels` | `CreateHotelBody` (`name`, `city`, `timezone`, `addressText`, `description`, `ratingDisplay`, `amenities`); `201 { hotel }` |
| `PATCH /admin/hotels/:id` | Partial `UpdateHotelBody`; `200 { hotel }`; `404` missing |
| `POST /admin/room-types` | `CreateRoomTypeBody` (`hotelId`, `name`, `maxGuests`, `nightlyRatePaise`, `amenities`, `initialInventoryUnits`); `201 { roomType }`. Baseline inventory is created per night for the next 180 days. |
| `PATCH /admin/room-types/:id` | Partial `UpdateRoomTypeBody`; prior booking snapshots remain unchanged |
| `PATCH /admin/inventory/:roomTypeId/:date` | `UpdateInventoryBody` (`totalUnits`); `409` below held+sold or past date; otherwise `200 { inventory }` |
| `GET /admin/bookings` | `200 { bookings }` for admin visibility only; no impersonation actions |
| `GET /admin/audit` | `200 { entries }`, newest first |

## Domain invariants

- Dates are strict valid `YYYY-MM-DD` hotel-local calendar dates. Check-in is inclusive; checkout exclusive. Check-in horizon: 1–180 days; stay: 1–14 nights.
- Rooms: 1–3; guests: 1 through `rooms * maxGuests`. No implicit numeric coercion for JSON booking bodies.
- Inventory is per `(roomTypeId, night)` and always satisfies `0 <= heldUnits + soldUnits <= totalUnits`.
- Hold, confirmation, expiry and cancellation update booking and every night in one database transaction. Same idempotency key and payload replays; changed payload returns `409`.
- Payment outcomes are deterministic demo values only: `SUCCESS`, `DECLINE`, `TIMEOUT`. No card/payment credentials are accepted.
- Prices are integer paise. Quote is snapshotted on hold creation; 10% `SAVE10` discount rounds half-up, then 5% demonstration fee on discounted subtotal rounds half-up.
- Legal transitions: `HELD -> CONFIRMED`, `HELD -> EXPIRED`, `CONFIRMED -> CANCELLED`.
- Cancellation cutoff is 24 hours before the hotel-local 15:00 check-in time. At the boundary the mock refund is full; inside the 24-hour window it is zero.
