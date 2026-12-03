import type { APIRequestContext } from "@playwright/test";
import { expect, test } from "../support/api-fixture.js";
import { registerCustomer } from "../support/api.js";
import { createRoomFixture, removeRoomFixture, type RoomFixture } from "../support/inventory-fixture.js";
import { createVersionedApiContext } from "../support/versioned-api-context.js";

async function createCustomer(api: APIRequestContext): Promise<string> {
  const registration = await registerCustomer(api);
  expect(registration.response.status()).toBe(201);
  return registration.email.toLowerCase();
}

async function adminContext(apiBaseURL: string): Promise<APIRequestContext> {
  const email = process.env.DEMO_ADMIN_EMAIL;
  const password = process.env.DEMO_ADMIN_PASSWORD;
  test.skip(!email || !password, "Demo administrator credentials are not configured.");
  const admin = await createVersionedApiContext(apiBaseURL, { origin: process.env.APP_ORIGIN ?? "http://localhost:3000" });
  const login = await admin.post("/auth/login", { data: { email, password } });
  expect(login.status()).toBe(200);
  return admin;
}

test("I-14/D-06 admin cannot reduce inventory below a confirmed commitment", async ({ api, apiBaseURL, prisma }) => {
  let customerEmail: string | undefined;
  let fixture: RoomFixture | undefined;
  let admin: APIRequestContext | undefined;
  try {
    customerEmail = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 1, 2);
    const hold = await api.post("/bookings/holds", {
      headers: { "Idempotency-Key": "i14-held-before-admin-update" },
      data: { roomTypeId: fixture.roomTypeId, checkIn: fixture.checkIn, checkOut: fixture.checkOut, rooms: 1, guests: 1 }
    });
    expect(hold.status()).toBe(201);
    const booking = (await hold.json()).booking;
    const payment = await api.post(`/bookings/${booking.id}/pay`, {
      headers: { "Idempotency-Key": "i14-confirm-before-admin-update" },
      data: { outcome: "SUCCESS" }
    });
    expect(payment.status()).toBe(200);
    const before = await prisma.inventoryNight.findUniqueOrThrow({ where: { roomTypeId_night: { roomTypeId: fixture.roomTypeId, night: fixture.nights[0]! } } });
    const auditCount = await prisma.auditLog.count({ where: { action: "INVENTORY_UPDATED", entityId: `${fixture.roomTypeId}:${fixture.checkIn}` } });
    admin = await adminContext(apiBaseURL);
    const response = await admin.patch(`/admin/inventory/${fixture.roomTypeId}/${fixture.checkIn}`, { data: { totalUnits: 0 } });
    expect(response.status()).toBe(409);
    expect((await response.json()).error.code).toBe("CAPACITY_BELOW_COMMITMENTS");
    const after = await prisma.inventoryNight.findUniqueOrThrow({ where: { roomTypeId_night: { roomTypeId: fixture.roomTypeId, night: fixture.nights[0]! } } });
    expect(after).toMatchObject({ totalUnits: before.totalUnits, heldUnits: before.heldUnits, soldUnits: before.soldUnits });
    expect(await prisma.auditLog.count({ where: { action: "INVENTORY_UPDATED", entityId: `${fixture.roomTypeId}:${fixture.checkIn}` } })).toBe(auditCount);
  } finally {
    await admin?.dispose();
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (customerEmail) await prisma.user.deleteMany({ where: { normalizedEmail: customerEmail } });
  }
});

test("D-07 customer cannot change inventory and the denied mutation leaves persistence unchanged", async ({ api, prisma }) => {
  let customerEmail: string | undefined;
  let fixture: RoomFixture | undefined;
  try {
    customerEmail = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 1, 2);
    const before = await prisma.inventoryNight.findUniqueOrThrow({ where: { roomTypeId_night: { roomTypeId: fixture.roomTypeId, night: fixture.nights[0]! } } });
    const auditCount = await prisma.auditLog.count({ where: { action: "INVENTORY_UPDATED", entityId: `${fixture.roomTypeId}:${fixture.checkIn}` } });
    const response = await api.patch(`/admin/inventory/${fixture.roomTypeId}/${fixture.checkIn}`, { data: { totalUnits: 2 } });
    expect(response.status()).toBe(403);
    const after = await prisma.inventoryNight.findUniqueOrThrow({ where: { roomTypeId_night: { roomTypeId: fixture.roomTypeId, night: fixture.nights[0]! } } });
    expect(after).toMatchObject({ totalUnits: before.totalUnits, heldUnits: before.heldUnits, soldUnits: before.soldUnits });
    expect(await prisma.auditLog.count({ where: { action: "INVENTORY_UPDATED", entityId: `${fixture.roomTypeId}:${fixture.checkIn}` } })).toBe(auditCount);
  } finally {
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (customerEmail) await prisma.user.deleteMany({ where: { normalizedEmail: customerEmail } });
  }
});

test("D-10 admin cannot create a room type under a room UUID and changes no entities", async ({ apiBaseURL, prisma }) => {
  let fixture: RoomFixture | undefined;
  let admin: APIRequestContext | undefined;
  try {
    fixture = await createRoomFixture(prisma, 1, 2);
    admin = await adminContext(apiBaseURL);
    const roomTypeCount = await prisma.roomType.count();
    const auditCount = await prisma.auditLog.count({ where: { action: "ROOM_TYPE_CREATED" } });
    const response = await admin.post("/admin/room-types", {
      data: {
        hotelId: fixture.roomTypeId,
        name: "Mismatched entity fixture",
        maxGuests: 2,
        nightlyRatePaise: 320000,
        amenities: [],
        initialInventoryUnits: 1
      }
    });
    expect(response.status()).toBe(404);
    expect((await response.json()).error.code).toBe("HOTEL_NOT_FOUND");
    expect(await prisma.roomType.count()).toBe(roomTypeCount);
    expect(await prisma.auditLog.count({ where: { action: "ROOM_TYPE_CREATED" } })).toBe(auditCount);
    expect(await prisma.roomType.findUniqueOrThrow({ where: { id: fixture.roomTypeId } })).toMatchObject({ hotelId: fixture.hotelId });
  } finally {
    await admin?.dispose();
    if (fixture) await removeRoomFixture(prisma, fixture);
  }
});

test("admin bookings endpoint returns the dashboard DTO with date-only values", async ({ api, apiBaseURL, prisma }) => {
  let customerEmail: string | undefined;
  let fixture: RoomFixture | undefined;
  let admin: APIRequestContext | undefined;
  try {
    customerEmail = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 1, 1);
    const hold = await api.post("/bookings/holds", {
      headers: { "Idempotency-Key": "admin-bookings-dto-hold" },
      data: { roomTypeId: fixture.roomTypeId, checkIn: fixture.checkIn, checkOut: fixture.checkOut, rooms: 1, guests: 1 }
    });
    expect(hold.status()).toBe(201);
    const bookingId = (await hold.json()).booking.id as string;
    const payment = await api.post(`/bookings/${bookingId}/pay`, {
      headers: { "Idempotency-Key": "admin-bookings-dto-payment" },
      data: { outcome: "SUCCESS" }
    });
    expect(payment.status()).toBe(200);

    admin = await adminContext(apiBaseURL);
    const response = await admin.get("/admin/bookings");
    expect(response.status()).toBe(200);
    const bookings = (await response.json()).bookings as Array<Record<string, unknown>>;
    const booking = bookings.find((item) => item.id === bookingId);
    expect(booking).toMatchObject({
      id: bookingId,
      status: "CONFIRMED",
      hotelName: fixture.hotelName,
      roomTypeName: "Test Room",
      checkIn: fixture.checkIn,
      checkOut: fixture.checkOut,
      quote: expect.objectContaining({ totalPaise: expect.any(Number) })
    });
    expect(booking).not.toHaveProperty("user");
    expect(booking).not.toHaveProperty("quoteSnapshot");
  } finally {
    await admin?.dispose();
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (customerEmail) await prisma.user.deleteMany({ where: { normalizedEmail: customerEmail } });
  }
});
