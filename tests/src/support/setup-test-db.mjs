import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

export default async function setupTestDatabase() {
  const environmentFile = resolve(process.cwd(), "../.env");
  if (existsSync(environmentFile)) process.loadEnvFile(environmentFile);

  const connectionString = process.env.TEST_DATABASE_URL;
  if (!connectionString) throw new Error("TEST_DATABASE_URL is required before preparing test data.");
  const connection = new URL(connectionString);
  const databaseName = connection.pathname.split("/").filter(Boolean)[0]?.split("?")[0];
  if (!databaseName?.endsWith("_test") || !["localhost", "127.0.0.1", "db"].includes(connection.hostname)) {
    throw new Error("Refusing migration or seed: TEST_DATABASE_URL must target a local database ending in _test.");
  }

  const commands = [
    ...(!process.env.CI ? [["db:ensure-test"]] : []),
    ["exec", "prisma", "migrate", "reset", "--force", "--skip-seed", "--schema", "prisma/schema.prisma"],
    ["--filter", "@hotel/api", "db:generate"],
    ["--filter", "@hotel/api", "db:seed"]
  ];
  for (const args of commands) {
    const result = spawnSync("pnpm", args, {
      cwd: resolve(process.cwd(), ".."),
      env: { ...process.env, DATABASE_URL: connectionString },
      stdio: "inherit"
    });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`Test database preparation failed: pnpm ${args.join(" ")}`);
  }
}

if (process.argv[1]?.endsWith("setup-test-db.mjs")) await setupTestDatabase();
