# Hotel Reservation Software Testing Portfolio

## Mission and ownership

Build the runnable hotel reservation system and its evidence-backed software testing portfolio described in `docs/reference/Hotel_Reservation_Software_Testing_Codex_Build_Blueprint.pdf`. Treat the PDF and catalog as specifications, not as evidence that any test or feature has run. Never fabricate results, defects, screenshots, commits, or metrics.

- Agent 0 (lead): owns architecture, shared contracts, root tooling, CI, integration, final review and reports.
- Agent 1 (backend): owns `apps/api/` and `prisma/`, including the schema, migrations and seed; use the shared contracts and API in `docs/API.md`.
- Agent 2 (frontend): owns `apps/web/`; call the real API and follow the shared contracts.
- Agent 3 (test engineering): owns `tests/`; test the real API and database without production-only shortcuts.
- Agent 4 (portfolio): owns `01_Test_Plan/` through `07_Screenshots/`, `Conclusion.md` and portfolio documentation.

Agent 0 owns shared root files (`package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `docker-compose.yml`, `.env.example`, `.github/`) and `packages/contracts/`. Agent 1 is the sole owner of `prisma/`. Coordinate contract changes through Agent 0; do not edit shared root files or contracts concurrently.

## Frozen engineering contract

- Monorepo: strict TypeScript, pnpm workspaces, Next.js App Router, Fastify, Zod, PostgreSQL, Prisma, Vitest, Playwright and axe-core.
- Web calls `/api/v1`; Next.js proxies that path to Fastify on port 4000. Web runs on port 3000.
- All seed hotels use `Asia/Kolkata`. Dates are strict `YYYY-MM-DD` local calendar dates, check-in inclusive and checkout exclusive. Check-in is 1–180 days ahead, stay is 1–14 nights, rooms 1–3, guests at least 1 and at most `rooms * maxGuests`.
- Inventory key is `(roomTypeId, night)` with `totalUnits`, `heldUnits`, `soldUnits`; always preserve `0 <= heldUnits + soldUnits <= totalUnits`. Acquire every night in ascending order in one PostgreSQL transaction; retries must be bounded and idempotent.
- Booking states are `HELD -> CONFIRMED`, `HELD -> EXPIRED`, and `CONFIRMED -> CANCELLED` only. Holds expire after 10 minutes. Release inventory once on expiry or cancellation.
- Monetary values are integer paise. Snapshot nightly rates at hold creation; round half-up using integer arithmetic. `SAVE10` is 10% off subtotal; the 5% demonstration fee applies to the discounted subtotal. This is not a tax.
- Cancellation uses hotel-local 15:00 check-in. At or before 24 hours before that time: full simulated refund; after: zero refund. Never process real payments or collect payment credentials.
- Sessions are opaque, random, stored hashed server-side, rotated on login, HttpOnly, SameSite=Lax, Secure in production, 30-minute idle and 24-hour absolute expiry. Enforce authorization on the server and protect unsafe cookie-authenticated requests against CSRF.
- Every state-changing booking/payment/cancellation command requires `Idempotency-Key`; same key+payload replays the stored result; a changed payload returns 409.
- Public booking routes are owner-only. Admin APIs derive role from the database session and write audit entries for mutations. Never trust client role or price fields.
- Every API error uses `{ error: { code, message, requestId, fieldErrors? } }`; never return stack traces or sensitive fields.
- Fake hotels, users and data only. No outside hotel service, external secrets, or production targets in tests.

## API and DTO ownership

`packages/contracts/src/index.ts` is the canonical runtime schema/type source. `docs/API.md` describes the routes and response DTOs. Do not silently change a route, field, status, enum, or invariant; ask Agent 0 to update the contract and coordinate both callers.

## Quality and evidence

- Keep production logic behind real validation and database transactions. No browser-only booking implementation.
- Add focused tests for non-trivial domain behavior and realistic failures.
- Record actual command, timestamp, environment, result, and artifact. Leave unexecuted cases `NOT RUN` and blocked cases `BLOCKED` with the exact blocker.
- Concurrency claims require persisted database assertions after concurrent requests.
- Keep test-injected faults separate from authentic defects. A defect needs a real reproduction, before/after evidence and regression run.
- Preserve user changes; keep generated evidence and dependencies out of git unless explicitly required.
- Each agent reports changed paths, commands, outcomes and unresolved blockers. Agent 0 reviews and runs final integration checks.
