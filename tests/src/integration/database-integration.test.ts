import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../../../apps/api/src/app.js";
import { createRoomFixture, removeRoomFixture, type RoomFixture } from "../support/inventory-fixture.js";
import { createTestDatabase } from "../support/test-database.js";

const prisma = createTestDatabase();
const origin = process.env.APP_ORIGIN ?? "http://localhost:3000";
const password = "IntegrationTestPass123!";
const now = process.env.HOTEL_TEST_NOW ? new Date(process.env.HOTEL_TEST_NOW) : new Date();
const app = buildApp({
  prisma,
  now: () => now,
  appOrigin: origin,
  cookieSecure: false,
  logger: false
});

function cookieFrom(response: { headers: Record<string, unknown> }): string {
  const value = response.headers["set-cookie"];
  const header = typeof value === "string" ? value : Array.isArray(value) ? value.find((entry): entry is string => typeof entry === "string") : undefined;
  const cookie = header?.split(";")[0];
  if (!cookie) throw new Error("Registration did not issue a session cookie.");
  return cookie;
}

async function register(email: string): Promise<string> {
  const response = await app.inject({
    method: "POST",
    url: "/api/v1/auth/register",
    headers: { origin },
    payload: { name: "Integration Guest", email, password }
  });
  expect(response.statusCode).toBe(201);
  return cookieFrom(response);
}

function cookieHeaders(cookie: string): Record<string, string> {
  return { origin, cookie };
}

describe("Fastify boundary with real PostgreSQL", () => {
  beforeAll(async () => {
    await prisma.$connect();
    const readiness = await app.inject({ method: "GET", url: "/health/ready" });
    expect(readiness.statusCode).toBe(200);
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it("creates, confirms, cancels and protects the persisted booking", async () => {
    const email = `vitest-${randomUUID()}@example.test`;
    const foreignEmail = `foreign-${randomUUID()}@example.test`;
    let fixture: RoomFixture | undefined;
    try {
      const ownerCookie = await register(email);
      const foreignCookie = await register(foreignEmail);
      fixture = await createRoomFixture(prisma, 1, 2);
      const hold = await app.inject({
        method: "POST",
        url: "/api/v1/bookings/holds",
        headers: { ...cookieHeaders(ownerCookie), "idempotency-key": `vitest-hold-${randomUUID()}` },
        payload: { roomTypeId: fixture.roomTypeId, checkIn: fixture.checkIn, checkOut: fixture.checkOut, rooms: 1, guests: 1 }
      });
      expect(hold.statusCode).toBe(201);
      const bookingId = hold.json<{ booking: { id: string; quote: { totalPaise: number } } }>().booking.id;

      const unauthorized = await app.inject({ method: "GET", url: `/api/v1/bookings/${bookingId}`, headers: cookieHeaders(foreignCookie) });
      expect(unauthorized.statusCode).toBe(404);

      const payment = await app.inject({
        method: "POST",
        url: `/api/v1/bookings/${bookingId}/pay`,
        headers: { ...cookieHeaders(ownerCookie), "idempotency-key": `vitest-pay-${randomUUID()}` },
        payload: { outcome: "SUCCESS" }
      });
      expect(payment.statusCode).toBe(200);
      expect(payment.json<{ booking: { status: string } }>().booking.status).toBe("CONFIRMED");

      const cancelled = await app.inject({
        method: "POST",
        url: `/api/v1/bookings/${bookingId}/cancel`,
        headers: { ...cookieHeaders(ownerCookie), "idempotency-key": `vitest-cancel-${randomUUID()}` },
        payload: { reason: "Vitest integration" }
      });
      expect(cancelled.statusCode).toBe(200);
      const cancellationBody = cancelled.json<{ booking: { status: string }; refund: { amountPaise: number } }>();
      expect(cancellationBody.booking.status).toBe("CANCELLED");
      expect(cancellationBody.refund.amountPaise).toBe(672000);

      const persistedBooking = await prisma.booking.findUnique({ where: { id: bookingId } });
      expect(persistedBooking?.status).toBe("CANCELLED");
      expect(persistedBooking?.quoteSnapshot).toMatchObject({ totalPaise: 672000 });
      const inventory = await prisma.inventoryNight.findMany({ where: { roomTypeId: fixture.roomTypeId }, orderBy: { night: "asc" } });
      expect(inventory).toHaveLength(2);
      expect(inventory.every((night) => night.heldUnits === 0 && night.soldUnits === 0)).toBe(true);
      expect(inventory.every((night) => night.heldUnits + night.soldUnits <= night.totalUnits)).toBe(true);
    } finally {
      if (fixture) await removeRoomFixture(prisma, fixture);
      await prisma.user.deleteMany({ where: { normalizedEmail: { in: [email, foreignEmail] } } });
    }
  });

  it("rolls back all nights when one requested night has no capacity", async () => {
    const email = `rollback-${randomUUID()}@example.test`;
    let fixture: RoomFixture | undefined;
    try {
      const cookie = await register(email);
      fixture = await createRoomFixture(prisma, 1, 3);
      await prisma.inventoryNight.update({
        where: { roomTypeId_night: { roomTypeId: fixture.roomTypeId, night: fixture.nights[1]! } },
        data: { totalUnits: 0 }
      });
      const response = await app.inject({
        method: "POST",
        url: "/api/v1/bookings/holds",
        headers: { ...cookieHeaders(cookie), "idempotency-key": `rollback-${randomUUID()}` },
        payload: { roomTypeId: fixture.roomTypeId, checkIn: fixture.checkIn, checkOut: fixture.checkOut, rooms: 1, guests: 1 }
      });
      expect(response.statusCode).toBe(409);
      expect(await prisma.booking.count({ where: { roomTypeId: fixture.roomTypeId } })).toBe(0);
      const rows = await prisma.inventoryNight.findMany({ where: { roomTypeId: fixture.roomTypeId } });
      expect(rows.map(({ heldUnits }) => heldUnits)).toEqual([0, 0, 0]);
    } finally {
      if (fixture) await removeRoomFixture(prisma, fixture);
      await prisma.user.deleteMany({ where: { normalizedEmail: email } });
    }
  });
});
