import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { test as base } from "@playwright/test";
import type { RoomFixture } from "./inventory-fixture.js";
import { createRoomFixture, removeRoomFixture } from "./inventory-fixture.js";
import { createTestDatabase } from "./test-database.js";

type BrowserFixtures = {
  prisma: PrismaClient;
  customerEmail: string;
  roomFixture: RoomFixture;
};

export const test = base.extend<BrowserFixtures>({
  prisma: async ({}, use) => {
    const prisma = createTestDatabase();
    await prisma.$connect();
    try {
      await use(prisma);
    } finally {
      await prisma.$disconnect();
    }
  },
  customerEmail: async ({ prisma }, use) => {
    const email = `browser-${randomUUID()}@example.test`;
    try {
      await use(email);
    } finally {
      await prisma.user.deleteMany({ where: { normalizedEmail: email.toLowerCase() } });
    }
  },
  roomFixture: async ({ prisma, customerEmail }, use) => {
    void customerEmail;
    const fixture = await createRoomFixture(prisma, 1, 2);
    try {
      await use(fixture);
    } finally {
      await removeRoomFixture(prisma, fixture);
    }
  }
});

export { expect } from "@playwright/test";
