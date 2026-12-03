import argon2 from "argon2";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const DAY_MS = 86_400_000;

const hotels = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    name: "Malgudi House Bengaluru",
    city: "Bengaluru",
    addressText: "14, Cubbon Road, Bengaluru",
    description: "A calm, fictional city stay close to Bengaluru's central gardens.",
    ratingDisplay: "4.8",
    amenities: ["Breakfast", "Wi-Fi", "Garden"],
    rooms: [
      { id: "00000000-0000-4000-8000-000000000101", name: "Deluxe Room", maxGuests: 2, nightlyRatePaise: 320_000, initialInventoryUnits: 2, amenities: ["Queen bed", "City view"] },
      { id: "00000000-0000-4000-8000-000000000102", name: "Family Suite", maxGuests: 4, nightlyRatePaise: 500_000, initialInventoryUnits: 1, amenities: ["King bed", "Sitting area"] }
    ]
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    name: "Blue Banyan Mysuru",
    city: "Mysuru",
    addressText: "28, Chamundi Hill Road, Mysuru",
    description: "A fictional heritage-inspired retreat with a quiet courtyard.",
    ratingDisplay: "4.7",
    amenities: ["Breakfast", "Courtyard", "Wi-Fi"],
    rooms: [
      { id: "00000000-0000-4000-8000-000000000201", name: "Courtyard Room", maxGuests: 2, nightlyRatePaise: 245_000, initialInventoryUnits: 3, amenities: ["Courtyard view", "Queen bed"] },
      { id: "00000000-0000-4000-8000-000000000202", name: "Maharaja Suite", maxGuests: 4, nightlyRatePaise: 460_000, initialInventoryUnits: 1, amenities: ["Living room", "King bed"] }
    ]
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    name: "Monsoon Cove Goa",
    city: "Goa",
    addressText: "6, Palm Walk, Goa",
    description: "A fictional coastal hideaway with shaded terraces and sea air.",
    ratingDisplay: "4.6",
    amenities: ["Pool", "Wi-Fi", "Breakfast"],
    rooms: [
      { id: "00000000-0000-4000-8000-000000000301", name: "Palm Room", maxGuests: 2, nightlyRatePaise: 410_000, initialInventoryUnits: 2, amenities: ["Balcony", "Queen bed"] },
      { id: "00000000-0000-4000-8000-000000000302", name: "Coastal Suite", maxGuests: 4, nightlyRatePaise: 720_000, initialInventoryUnits: 2, amenities: ["Sea view", "Living room"] }
    ]
  }
];

function hotelToday(now: Date): Date {
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now);
  return new Date(`${date}T00:00:00.000Z`);
}

async function main() {
  const customerEmail = process.env.DEMO_CUSTOMER_EMAIL?.trim().toLowerCase();
  const customerPassword = process.env.DEMO_CUSTOMER_PASSWORD;
  const adminEmail = process.env.DEMO_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.DEMO_ADMIN_PASSWORD;
  if (!customerEmail || !customerPassword || !adminEmail || !adminPassword) {
    throw new Error("Set the four DEMO_* variables from the repository .env.example before seeding.");
  }
  if (customerEmail === adminEmail) throw new Error("Demo customer and administrator emails must differ.");

  const [customerHash, adminHash] = await Promise.all([
    argon2.hash(customerPassword, { type: argon2.argon2id }),
    argon2.hash(adminPassword, { type: argon2.argon2id })
  ]);
  await prisma.user.upsert({
    where: { normalizedEmail: customerEmail },
    create: { id: "00000000-0000-4000-8000-000000000011", name: "Demo Guest", normalizedEmail: customerEmail, passwordHash: customerHash, role: "CUSTOMER" },
    update: { name: "Demo Guest", passwordHash: customerHash, role: "CUSTOMER" }
  });
  await prisma.user.upsert({
    where: { normalizedEmail: adminEmail },
    create: { id: "00000000-0000-4000-8000-000000000012", name: "Demo Admin", normalizedEmail: adminEmail, passwordHash: adminHash, role: "ADMIN" },
    update: { name: "Demo Admin", passwordHash: adminHash, role: "ADMIN" }
  });

  const today = hotelToday(new Date());
  const nights = Array.from({ length: 194 }, (_, index) => new Date(today.getTime() + index * DAY_MS));
  for (const hotelSeed of hotels) {
    const { rooms, ...hotelFields } = hotelSeed;
    await prisma.hotel.upsert({ where: { id: hotelSeed.id }, create: hotelFields, update: hotelFields });
    for (const roomSeed of rooms) {
      const { id, ...roomFields } = roomSeed;
      await prisma.roomType.upsert({
        where: { id },
        create: { id, hotelId: hotelSeed.id, ...roomFields },
        update: { hotelId: hotelSeed.id, ...roomFields }
      });
      await prisma.inventoryNight.createMany({
        data: nights.map((night) => ({ roomTypeId: id, night, totalUnits: roomSeed.initialInventoryUnits })),
        skipDuplicates: true
      });
    }
  }
  console.log(`Seeded ${hotels.length} fictional hotels and ${hotels.reduce((sum, hotel) => sum + hotel.rooms.length, 0)} room types.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
