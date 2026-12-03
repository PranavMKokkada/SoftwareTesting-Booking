# Mutation Report — API Core Domain

## Final run

**Result:** 202 mutants were killed; 18 survived. There were no timeouts, no uncovered mutants, and no errors. The mutation score was 91.82% (91.82% covered by the tool's report).

| Measure | Final result |
| --- | ---: |
| Mutants generated | 220 |
| Killed | 202 |
| Survived | 18 |
| Timed out | 0 |
| No coverage | 0 |
| Errors | 0 |
| Mutation score | 91.82% |

The scope is [`apps/api/src/domain.ts`](../../apps/api/src/domain.ts) only. The final command log records a successful 22-test API domain dry run. The separate API typecheck also passed, as recorded in [`root-typecheck.log`](../../tests/test-results/evidence/2026-11-18-root-typecheck.log).

## Command and retained evidence

The final command was:

```sh
TZ=UTC pnpm --filter @hotel/api test:mutation
```

The retained Stryker log shows clock times `19:07:10` through `19:07:18` under the command's `TZ=UTC` setting. It does not record a calendar date, host OS, or runtime version, so none are inferred here.

- [`final/command.log`](final/command.log) — mutation run output and summary.
- [`final/mutation.html`](final/mutation.html) — detailed Stryker report.
- [`final/domain.test.ts`](final/domain.test.ts) — domain test suite used for the final run.
- [`root-typecheck.log`](../../tests/test-results/evidence/2026-11-18-root-typecheck.log) — contracts, API, web and tests package TypeScript checks completed without errors.

## Survivors and interpretation

The 18 survivors are concentrated in error-message string literals and changes that are equivalent for the current assertions, alongside a small number of conditional/regex/optional-chaining mutations. They are mutation-testing observations, not reproduced production defects. Review surviving behavior if requirements demand exact error messages or additional input distinctions.

The report is scoped to `domain.ts`; it is not a whole-application mutation score. No production source code changed as part of this final mutation run; the final artifacts preserve the test suite and Stryker output.

## Earlier run

The [`initial/`](initial/) report records an earlier 57.27% mutation score with 126 killed, 61 survived, 33 no-coverage, 0 timeout, and 0 errors. It predates the final 22-test run and must not be used as the final score.
