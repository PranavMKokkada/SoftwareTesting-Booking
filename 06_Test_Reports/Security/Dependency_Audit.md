# Dependency Audit Report

## Latest captured run

The latest audits ran on 2026-11-18 (IST), with raw JSON saved directly from each command. Environment: pnpm 11.25.0, Node.js v26.8.2.

| Command | Exit code | Findings |
| --- | ---: | --- |
| `pnpm audit --prod --json` | 0 | 0 vulnerabilities. Raw output: [`audit-prod-2026-11-18.json`](audit-prod-2026-11-18.json), captured 00:19:43 IST. |
| `pnpm audit --json` | 1 | 1 high, 0 moderate, 0 critical; zero info/low. The finding is `picomatch` through development-tool dependency paths. Raw output: [`audit-full-2026-11-18.json`](audit-full-2026-11-18.json), captured 00:19:49 IST. |

The full audit's only advisory is [GHSA-fc5q-39xc-vjpf / CVE-2026-112366](https://github.com/advisories/GHSA-fc5q-39xc-vjpf), a high-severity ReDoS issue affecting picomatch versions through 4.0.7. The upstream advisory currently lists **no patched versions**. The audit JSON marks all reported dependency paths as development dependencies. Production-only audit is clean; the full audit remains non-zero because of this development-tool finding.

The 2026-11-17 audit is retained as historical evidence in [`audit-prod-2026-11-17.json`](audit-prod-2026-11-17.json) and [`audit-full-2026-11-17.json`](audit-full-2026-11-17.json); the results were unchanged.

## Resolved earlier finding

The orchestrator reported that an earlier `pnpm audit --prod` found a high-severity `deepmerge-ts` version below 8. The workspace now pins the compatible major through [`pnpm-workspace.yaml`](../../pnpm-workspace.yaml) (`deepmerge-ts: ^8.0.2`), and the lockfile resolves `deepmerge-ts@8.0.2`.

The historical deepmerge-ts audit JSON, exact timestamp, and original command output were not retained. Do not treat this paragraph as a newly captured raw finding. Current production audit output is retained above. Prisma Client generation was independently re-run after the override:

```sh
pnpm --filter @hotel/api db:generate
```

**Result:** PASS, Prisma Client v6.19.3 generated from `prisma/schema.prisma`. The command completed immediately before the UTC clock check at `2026-11-17T18:30:54Z`; no schema migration was run by this command.

## Follow-up

Reassess the full-audit picomatch finding when the upstream advisory lists a patched version or its development-tool dependency paths change. This package audit does not replace application security tests or change their status.
