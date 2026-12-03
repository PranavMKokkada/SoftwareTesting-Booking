import { PrismaClient } from "@prisma/client";
import { assertTestDatabaseUrl } from "./test-database-url.js";

export function createTestDatabase(): PrismaClient {
  return new PrismaClient({ datasources: { db: { url: assertTestDatabaseUrl() } } });
}
