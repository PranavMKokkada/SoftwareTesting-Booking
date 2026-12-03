# PERF-01 — 50-client hotel search load

## Result

**PASS.** The final 50-client search run completed 47,461 of 47,461 requests successfully, with zero errors. Its measured p95 latency was 225.47 ms, below the proposed 800 ms budget. The same `pnpm test:performance` command also executed P0 case N-02, with one last-room success and 19 conflicts and a recorded latency distribution.

| Metric | Measured result |
| --- | ---: |
| Concurrent clients | 50 |
| Actual duration | 120.021 s |
| Requests | 47,461 total; 47,461 successful |
| Errors / error rate | 0 / 0% |
| Throughput | 395.44 requests/s |
| p50 latency | 74.30 ms |
| p95 latency | 225.47 ms |
| p99 latency | 262.69 ms |
| Proposed p95 budget | 800 ms — met |

## N-02 — concurrent last-room hold

The same final command also passed N-02: 20 simultaneous hold requests against one available unit produced one `201` and 19 `409` responses, with persisted capacity checked after the requests. The measured response latency was p50 170.62 ms, p95 176.20 ms, and p99 177.15 ms. This case records latency but asserts no performance threshold.

## Workload and environment

- **Exact command:** `pnpm test:performance`.
- **Recorded search run interval:** `2026-11-17T19:54:49.793Z` to `2026-11-17T19:56:49.841Z`.
- **Endpoint:** `GET /api/v1/hotels`.
- **Query:** Bengaluru; check-in `2026-11-21`; checkout `2026-11-23`; 2 guests; 1 room.
- **Seed:** `apps/api/src/seed.ts`; 3 fictional hotels and 6 room types in the isolated test database.
- **Environment:** macOS `darwin 27.2.0 arm64`, Apple M1, 8 logical CPUs, 16 GiB memory; Node.js v26.8.2; pnpm 11.25.0; PostgreSQL 17.12; Prisma Client 6.19.3; Playwright 1.65.1.

## Evidence

- Primary command log: [`2026-11-18-performance-final.log`](../../tests/test-results/evidence/2026-11-18-performance-final.log). It records the command, database reset and seed, one passing PERF-01 test, and the emitted JSON measurement record.
- JSON record in this report folder: [`PERF-01-search-load.json`](PERF-01-search-load.json).

The PERF-01 JSON is copied from the file emitted by the final run. N-02's structured measurement is extracted from the Playwright JUnit property and `system-out`; the JUnit XML is its primary evidence.

## Scope limits

These are local runs against a small deterministic seed on an Apple M1 development machine. PERF-01 measures the hotel-search endpoint for this workload only; it does not establish production capacity or sustained-load behavior. N-02 measures one concurrent booking workload without a performance threshold; it is not a booking-write load profile.
