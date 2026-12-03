export function assertTestDatabaseUrl(): string {
  const connectionString = process.env.TEST_DATABASE_URL;
  if (!connectionString) throw new Error("TEST_DATABASE_URL is required for database-backed tests.");

  const connection = new URL(connectionString);
  const databaseName = connection.pathname.split("/").filter(Boolean)[0]?.split("?")[0];
  if (!databaseName?.endsWith("_test")) {
    throw new Error("Refusing database-backed tests: TEST_DATABASE_URL database name must end in _test.");
  }
  if (!(connection.hostname === "localhost" || connection.hostname === "127.0.0.1" || connection.hostname === "db")) {
    throw new Error("Refusing database-backed tests: TEST_DATABASE_URL must target the local Compose database.");
  }
  return connectionString;
}
