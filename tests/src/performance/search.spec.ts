import { cpus, totalmem, platform, release, arch } from "node:os";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { performance } from "node:perf_hooks";
import { expect, test } from "../support/api-fixture.js";
import { searchDates, searchHotels } from "../support/api.js";

function percentile(values: number[], quantile: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.ceil(quantile * sorted.length) - 1] ?? 0;
}

test("PERF-01 50 concurrent clients search for two minutes against the isolated database", async ({ api, prisma }, testInfo) => {
  test.setTimeout(145_000);
  const startedAt = new Date().toISOString();
  const start = performance.now();
  const deadline = start + 120_000;
  const dates = searchDates(3, 2);
  const latencies: number[] = [];
  const errors: Array<{ status?: number; message?: string }> = [];

  await Promise.all(Array.from({ length: 50 }, async () => {
    while (performance.now() < deadline) {
      const requestStart = performance.now();
      try {
        const response = await searchHotels(api, { city: "Bengaluru", ...dates, guests: 2, rooms: 1 });
        const duration = performance.now() - requestStart;
        latencies.push(duration);
        if (response.status() !== 200) {
          errors.push({ status: response.status(), message: (await response.text()).slice(0, 300) });
        } else {
          await response.json();
        }
      } catch (error) {
        latencies.push(performance.now() - requestStart);
        errors.push({ message: error instanceof Error ? error.message : String(error) });
      }
    }
  }));

  const elapsedMs = performance.now() - start;
  const serverVersion = await prisma.$queryRaw<Array<{ version: string }>>`SELECT current_setting('server_version') AS version`;
  const [seededHotelCount, seededRoomTypeCount, packageMetadata, rootPackageMetadata] = await Promise.all([
    prisma.hotel.count(),
    prisma.roomType.count(),
    readFile(new URL("../../package.json", import.meta.url), "utf8").then((contents) => JSON.parse(contents) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> }),
    readFile(new URL("../../../package.json", import.meta.url), "utf8").then((contents) => JSON.parse(contents) as { packageManager?: string })
  ]);
  const report = {
    testId: "PERF-01",
    startedAt,
    completedAt: new Date().toISOString(),
    exactCommand: "pnpm test:performance",
    outputPath: testInfo.outputPath("search-load.json"),
    environment: {
      node: process.version,
      pnpm: rootPackageMetadata.packageManager ?? "unknown",
      operatingSystem: `${platform()} ${release()} ${arch()}`,
      cpuModel: [...new Set(cpus().map((cpu) => cpu.model))],
      logicalCpuCount: cpus().length,
      totalMemoryBytes: totalmem(),
      postgresVersion: serverVersion[0]?.version ?? "unknown",
      prismaClientVersion: packageMetadata.dependencies?.["@prisma/client"] ?? "unknown",
      playwrightVersion: packageMetadata.devDependencies?.["@playwright/test"] ?? "unknown"
    },
    workload: {
      version: "search-load-v1",
      seed: { source: "apps/api/src/seed.ts", hotels: seededHotelCount, roomTypes: seededRoomTypeCount },
      endpoint: "GET /api/v1/hotels",
      query: { city: "Bengaluru", ...dates, guests: 2, rooms: 1 },
      concurrentClients: 50,
      targetDurationMs: 120_000,
      actualDurationMs: Math.round(elapsedMs),
      totalRequests: latencies.length
    },
    results: {
      successfulRequests: latencies.length - errors.length,
      errors: errors.length,
      errorRate: latencies.length === 0 ? 0 : errors.length / latencies.length,
      requestsPerSecond: latencies.length / (elapsedMs / 1000),
      p50Ms: Number(percentile(latencies, 0.5).toFixed(2)),
      p95Ms: Number(percentile(latencies, 0.95).toFixed(2)),
      p99Ms: Number(percentile(latencies, 0.99).toFixed(2)),
      proposedP95BudgetMs: 800,
      withinProposedP95Budget: percentile(latencies, 0.95) < 800,
      errorSamples: errors.slice(0, 10)
    }
  };
  const path = testInfo.outputPath("search-load.json");
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(report, null, 2)}\n`);
  await testInfo.attach("search-load.json", { path, contentType: "application/json" });
  console.log(JSON.stringify(report));
  expect(errors, `${errors.length} failed search requests; report: ${path}`).toHaveLength(0);
});
