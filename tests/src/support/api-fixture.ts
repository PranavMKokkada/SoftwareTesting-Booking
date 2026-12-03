import { request as playwrightRequest, test as base, expect } from "@playwright/test";
import type { APIRequestContext } from "@playwright/test";
import type { PrismaClient } from "@prisma/client";
import { buildApp } from "../../../apps/api/src/app.js";
import { createTestDatabase } from "./test-database.js";
import { createVersionedApiContext } from "./versioned-api-context.js";

type TestClock = { now: () => Date; advance: (milliseconds: number) => void; set: (at: Date) => void };
type ApiFixture = {
  api: APIRequestContext;
  apiBaseURL: string;
  prisma: PrismaClient;
  clock: TestClock;
};

let activeApiBaseURL = "";

export const test = base.extend<ApiFixture>({
  api: async ({ clock }, use) => {
    const prisma = createTestDatabase();
    const app = buildApp({ prisma, now: clock.now, appOrigin: process.env.APP_ORIGIN ?? "http://localhost:3000", cookieSecure: false, logger: process.env.TEST_API_LOG === "true" });
    await prisma.$connect();
    let api: APIRequestContext | undefined;
    try {
      await app.listen({ host: "127.0.0.1", port: 0 });
      const address = app.server.address();
      if (!address || typeof address === "string") throw new Error("Fastify did not bind a TCP address for API tests.");
      const serviceURL = `http://127.0.0.1:${address.port}`;
      const readiness = await playwrightRequest.newContext({ baseURL: serviceURL });
      try {
        const response = await readiness.get("/health/ready");
        if (response.status() !== 200) throw new Error(`API readiness check failed with ${response.status()}.`);
      } finally {
        await readiness.dispose();
      }
      activeApiBaseURL = `${serviceURL}/api/v1/`;
      api = await createVersionedApiContext(activeApiBaseURL, { origin: process.env.APP_ORIGIN ?? "http://localhost:3000" });
      await use(api);
    } finally {
      await api?.dispose();
      if (app.server.listening) await app.close();
      await prisma.$disconnect();
    }
  },
  apiBaseURL: async ({ api }, use) => {
    await use(activeApiBaseURL);
  },
  prisma: async ({}, use) => {
    const prisma = createTestDatabase();
    await prisma.$connect();
    try {
      await use(prisma);
    } finally {
      await prisma.$disconnect();
    }
  },
  clock: async ({}, use) => {
    let currentTime = process.env.HOTEL_TEST_NOW ? Date.parse(process.env.HOTEL_TEST_NOW) : Date.now();
    if (!Number.isFinite(currentTime)) throw new Error("HOTEL_TEST_NOW must be a valid ISO timestamp.");
    await use({
      now: () => new Date(currentTime),
      advance: (milliseconds) => { currentTime += milliseconds; },
      set: (at: Date) => { currentTime = at.getTime(); }
    });
  }
});

export { expect };
