# Execution Log Schema

`Execution_Log.csv` contains one row for each of the 120 supplied case IDs. `PASS` and `BLOCKED` require an observed run result. A `NOT RUN` row retains explicit non-execution metadata instead of a blank outcome; it does not claim an attempted run.

| Field | Meaning |
|---|---|
| `test_id` | Stable ID from the supplied case catalog |
| `requirement_id` | Linked FR requirement ID(s) |
| `input_preconditions` | Synthetic fixture, role, clock and scenario input |
| `procedure` | Operation and observation steps; record exact request/UI inputs when executed |
| `expected_result` | Test oracle from the initial catalog or approved requirement |
| `actual_result` | Observed result; do not infer from test design |
| `status` | `PASS`, `FAIL`, `BLOCKED`, `SKIPPED` or `NOT RUN` |
| `execution_timestamp_utc` | UTC execution/attempt time for an executed or blocked case; for `NOT RUN`, explicit `N/A` plus the status-reconciliation time |
| `environment_id` | Actual DB/browser/OS/tool/seed details for an execution; explicit `N/A` when not run |
| `run_id` | Run identifier linked to raw output; explicit `N/A` when not run |
| `report_or_screenshot_path` | Repository-relative actual artifact; for `NOT RUN`, the source catalog and ledger row, with no-run status stated |
| `defect_id` | Authentic `DEF-nnn` only if an application failure was reproduced |

## Status rules

- `PASS`: executed, observed actual result matches oracle, evidence is saved.
- `FAIL`: executed and mismatched; actual output and evidence are saved, with defect link only if it is an application defect.
- `BLOCKED`: execution could not start or finish due to an external/environmental blocker; state the exact blocker in actual result.
- `SKIPPED`: deliberately omitted under an explicit test-plan reason; do not use as a synonym for not run.
- `NOT RUN`: no execution evidence exists; metadata must state that no run occurred and must not invent an execution time, environment, or result.

The final reconciliation is stored in `2026-11-18-final-evidence-reconciliation.json` under `03_Test_Execution/`. `pnpm reports:generate` reads JSON records in that directory; it does not turn absent outcomes into passes.
