# Software-Testing-Portfolio — StayWise

## Project identity

| Field | Value |
|---|---|
| Subject | Software Testing |
| Application | Hotel Reservation and Booking System |
| Repository name | `Software-Testing-Portfolio` |
| Team member | Pranav Sreeharsha — 1MS23IS093 |
| Team member | Pranav M K — 1MS23IS092 |

## Objective

Build a locally runnable reservation system and use it to demonstrate the software testing lifecycle: requirements, risk analysis, equivalence partitioning, boundary analysis, decision tables, state transitions, automated execution, real defect handling, and traceable evidence. StayWise is a fictional demonstration brand with synthetic hotel and user data.

The application uses Next.js, Fastify, Zod, PostgreSQL and Prisma. It supports hotel discovery, date and occupancy checks, integer-paise quotes, temporary booking holds, deterministic simulated payment, confirmation, customer booking history and cancellation, and server-authorized administrator catalog/inventory/audit workflows.

No real card, bank, UPI or payment credentials are collected. The fee is a demonstration service fee, not a tax. Seed data and accounts are fictional.

For a faculty-facing explanation of the repository, architecture, software testing concepts, executed suites, evidence, and limitations, see [Software Testing Project Guide](SOFTWARE_TESTING_PROJECT_GUIDE.md). For the applied black-box and white-box methods plus a source-by-source test inventory, see [Test Inventory and Applied Methods](TEST_INVENTORY_AND_METHODS.md) or [its PDF copy](output/pdf/StayWise_All_Tests_Inventory.pdf).

## Status and evidence integrity

The integrated application builds and runs locally. The supplied 120-case inventory is preserved at [02_Test_Case_Design/Test_Case_Catalog_Initial.csv](02_Test_Case_Design/Test_Case_Catalog_Initial.csv); the final ledger records 71 `PASS`, 2 `BLOCKED`, 47 `NOT RUN`, and no `FAIL` or `SKIPPED` cases. Browser and database evidence is retained under `06_Test_Reports/` and `07_Screenshots/`. See [06_Test_Reports/Summary.md](06_Test_Reports/Summary.md) for executed commands, measured results, and limitations.

The local faculty demo is usable. The project is not a production security release: a development-only high-severity `picomatch` advisory remains unpatched upstream, Firefox could not launch in this environment, and 47 catalogue cases remain unexecuted. No Git remote is configured, so the included GitHub Actions workflow has not run on GitHub.

The design blueprint is included under `docs/reference/`. It is a specification, not proof of working features, test results, defects or screenshots. Read [docs/reference/Source_Interpretation.md](docs/reference/Source_Interpretation.md) for source precedence and [AGENTS.md](AGENTS.md) for the engineering contract.

## Run locally

Prerequisites: Node.js 22 or newer, pnpm 11, Docker Engine, and Docker Compose. The local bootstrap uses only a PostgreSQL container and synthetic seed accounts.

```bash
bash scripts/bootstrap.sh
pnpm dev
```

Open `http://localhost:3000`. Local demo credentials are in `.env.example`; the bootstrap copies that file to ignored `.env` only if `.env` does not already exist. Do not use these demo credentials outside the local demonstration.

Useful database commands:

```bash
pnpm db:up
pnpm db:migrate
pnpm db:seed
pnpm db:down
```

## Test commands

Run commands against the local app and isolated database. Database-backed tests require `TEST_DATABASE_URL` to point to a local database whose name ends in `_test`; the harness refuses other targets.

```bash
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm test:integration
pnpm test:api
pnpm test:e2e
pnpm test:accessibility
pnpm test:concurrency
pnpm test:security
pnpm test:performance
pnpm test:mutation
pnpm test:coverage
pnpm reports:generate
```

These are the supported command names. See [05_Test_Automation/Automation_Guide.md](05_Test_Automation/Automation_Guide.md) for suite purpose, prerequisites and evidence locations. A command is not evidence until it has actually run and produced a report.

## Portfolio map

| Folder | Contents |
|---|---|
| [01_Test_Plan/](01_Test_Plan/) | Scope, test plan, risk register and environment |
| [02_Test_Case_Design/](02_Test_Case_Design/) | Initial 120-case catalog, expanded matrix, RTM and design techniques |
| [03_Test_Execution/](03_Test_Execution/) | Per-case execution log, metadata and raw run artifacts |
| [04_Defect_Reports/](04_Defect_Reports/) | Defect register and authentic defect template |
| [05_Test_Automation/](05_Test_Automation/) | Automation guide and commands |
| [06_Test_Reports/](06_Test_Reports/) | Execution summary, coverage, mutation, security and performance reports |
| [07_Screenshots/](07_Screenshots/) | Screenshots captured from the running app and test reports |

Architecture and interface details: [docs/Architecture.md](docs/Architecture.md), [docs/API.md](docs/API.md), and [docs/Requirements.md](docs/Requirements.md). Demonstration and viva: [docs/Demo_Runbook.md](docs/Demo_Runbook.md) and [docs/Viva.md](docs/Viva.md). Final assessment: [Conclusion.md](Conclusion.md).
