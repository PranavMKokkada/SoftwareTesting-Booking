# Architecture

## Decisions

- Strict TypeScript pnpm workspace: `apps/web` is Next.js; `apps/api` is Fastify; `packages/contracts` owns shared Zod input schemas and DTO types; `tests` owns cross-service tests.
- Browser calls `/api/v1`; Next.js rewrites that path to Fastify. Same-origin cookies simplify local session and CSRF controls.
- PostgreSQL is the source of truth. Prisma owns schema/migrations. Hold creation locks/updates all nightly rows in ascending date order inside a serializable transaction with bounded conflict retry. Persisted inventory assertions are mandatory after load.
- Prices and inventory are integer values. Booking quote rows snapshot the nightly rate per date; changing hotel rates cannot rewrite existing receipts.
- Auth is an opaque random token with only its hash persisted. Payment is a deterministic simulator and never handles actual credentials.
- A test clock is injected into domain operations, not inferred from browser clocks. Seed dates/accounts are deterministic and synthetic.

## Data model outline

`User`, `Session`, `Hotel`, `RoomType`, `InventoryNight`, `Booking`, `BookingNight`, `MockPayment`, `IdempotencyRecord`, and `AuditLog`. `InventoryNight` has the composite key `(roomTypeId, night)` and a database check for `heldUnits + soldUnits <= totalUnits`; each `BookingNight` stores the units and nightly paise rate allocated for that stay.

## Request flow

```mermaid
flowchart LR
  Browser -->|same-origin /api/v1| Next[Next.js]
  Next -->|rewrite| API[Fastify + Zod]
  API --> Domain[Booking and Auth services]
  Domain -->|Prisma transaction| DB[(PostgreSQL)]
  Domain --> Fake[Deterministic fake payment]
  API -->|request ID + safe DTO| Next
  Next --> Browser
```

## State model

```mermaid
stateDiagram-v2
  [*] --> HELD
  HELD --> CONFIRMED: fake payment SUCCESS
  HELD --> EXPIRED: hold deadline reached
  CONFIRMED --> CANCELLED: owner cancellation
```

The business rules and endpoint details live in `docs/Requirements.md` and `docs/API.md`. Features outside the blueprint (real payment, hotel providers, user messaging, production deployment) are intentionally omitted.
