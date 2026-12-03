# Automated test harness

Database-backed suites require the local Compose PostgreSQL service and `TEST_DATABASE_URL` from the root `.env`. The setup script rejects hosts outside the local Compose network and database names that do not end in `_test`; only then does it reset and reseed that dedicated test database. It never reads `DATABASE_URL` as a migration target and never resets the demo database.

Run database-backed commands serially because each Playwright global setup resets the shared test database:

```bash
pnpm db:up
pnpm test:unit
pnpm test:integration
pnpm test:api
pnpm test:security
pnpm test:concurrency
pnpm test:e2e
pnpm test:accessibility
pnpm test:performance
```

`test:integration` runs the Vitest Fastify `app.inject` suite against PostgreSQL, followed by the Playwright API lifecycle suite. Playwright screenshots, traces, JUnit, HTML reports, and the performance JSON are written under `tests/test-results/` and `tests/playwright-report/`.
