# Test Environment

## Observed authoring host

| Component | Observed value |
|---|---|
| OS | macOS 27.2.1, build 26B131 |
| Architecture | arm64 |
| Memory | 16 GiB |
| Node.js | v26.8.2 |
| pnpm | 11.25.0 |
| Docker CLI | 29.9.3, build 5457199aa5 |
| Docker Compose | 5.8.0 |
| Docker context | `colima-drone-ci` |

These values describe the host observed during setup, not the runtime values of every test. Each report must record its actual tool/database/browser versions and timestamp. The host was macOS ARM64; CI is an Ubuntu runner and is a separate environment.

## Services and data

- Web: `http://localhost:3000`.
- API: `http://localhost:4000/api/v1`.
- PostgreSQL: local Docker Compose service, port 5432.
- Development DB: `hotel_reservations`.
- Test DB: `hotel_reservations_test`; tests must refuse non-local hosts and database names without the `_test` suffix.
- All hotel fixture dates use Asia/Kolkata local calendar dates; test cases should use the injected clock rather than wall-clock assumptions.
- User emails are synthetic `example.test` addresses. Demo passwords come from ignored `.env`, copied from `.env.example` only if no `.env` exists.
- Payment outcomes are deterministic simulated values only; no external provider is configured.

## Browser and instrumentation

Playwright is configured for Chromium, Firefox and WebKit. CI or local run setup must install the browser binaries before execution. Use traces/screenshots on failure, JUnit/HTML reports, and axe-core on tagged accessibility tests. Record viewport, browser/version, app URL, API URL, seed and run ID for each E2E run.

## Safety boundary

All tests target the local application and isolated local `_test` database. Do not point security or concurrency tests at a public service, production database or real hotel system. Do not store real customer personal data or payment credentials in fixtures or artifacts.
