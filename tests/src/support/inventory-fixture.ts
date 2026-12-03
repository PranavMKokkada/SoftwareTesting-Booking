import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { expect } from "@playwright/test";
import { searchDates } from "./api.js";

export type RoomFixture = {
  hotelId: string;
  hotelName: string;
  roomTypeId: string;
  checkIn: string;
  checkOut: string;
  nights: Date[];
};

export async function createRoomFixture(
  prisma: PrismaClient,
  capacity: number,
  stayLength: number
): Promise<RoomFixture> {
  const { checkIn, checkOut } = searchDates(3, stayLength);
  const first = new Date(`${checkIn}T00:00:00.000Z`);
  const nights = Array.from({ length: stayLength }, (_, index) => new Date(first.getTime() + index * 86_400_000));
  const hotelName = `API fixture ${randomUUID()}`;
  const hotel = await prisma.hotel.create({
    data: {
      name: hotelName,
      city: "Bengaluru",
      timezone: "Asia/Kolkata",
      addressText: "Local test fixture",
      description: "Synthetic test fixture",
      ratingDisplay: "5.0",
      amenities: [],
      roomTypes: {
        create: {
          name: "Test Room",
          maxGuests: 2,
          nightlyRatePaise: 320000,
          initialInventoryUnits: capacity,
          amenities: [],
          inventoryNights: {
            create: nights.map((night) => ({ night, totalUnits: capacity, heldUnits: 0, soldUnits: 0 }))
          }
        }
      }
    },
    include: { roomTypes: { select: { id: true } } }
  });
  const roomType = hotel.roomTypes[0];
  if (!roomType) throw new Error("Test fixture did not create a room type.");
  return { hotelId: hotel.id, hotelName, roomTypeId: roomType.id, checkIn, checkOut, nights };
}

export async function removeRoomFixture(prisma: PrismaClient, fixture: RoomFixture): Promise<void> {
  const bookings = await prisma.booking.findMany({ where: { roomTypeId: fixture.roomTypeId }, select: { id: true } });
  const bookingIds = bookings.map(({ id }) => id);
  if (bookingIds.length) {
    await prisma.mockPayment.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.booking.deleteMany({ where: { id: { in: bookingIds } } });
  }
  await prisma.inventoryNight.deleteMany({ where: { roomTypeId: fixture.roomTypeId } });
  await prisma.roomType.delete({ where: { id: fixture.roomTypeId } });
  await prisma.hotel.delete({ where: { id: fixture.hotelId } });
}

export async function assertPersistedCapacity(
  prisma: PrismaClient,
  fixture: RoomFixture,
  expectedHeld: number,
  expectedSold = 0
): Promise<void> {
  const rows = await prisma.inventoryNight.findMany({
    where: { roomTypeId: fixture.roomTypeId, night: { in: fixture.nights } },
    orderBy: { night: "asc" }
  });
  expect(rows).toHaveLength(fixture.nights.length);
  for (const row of rows) {
    expect(row.heldUnits).toBeGreaterThanOrEqual(0);
    expect(row.soldUnits).toBeGreaterThanOrEqual(0);
    expect(row.heldUnits + row.soldUnits).toBeLessThanOrEqual(row.totalUnits);
    expect(row.heldUnits).toBe(expectedHeld);
    expect(row.soldUnits).toBe(expectedSold);
  }
}
