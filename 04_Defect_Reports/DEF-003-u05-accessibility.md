# DEF-003 — U-05 found search-card accessibility violations

- **Status:** Fixed; U-05 passed in Chromium and WebKit in the final rerun. One separate WebKit U-03 keyboard-focus case remains blocked.
- **Severity / priority:** Medium / P1.
- **Related requirement:** FR-15 (accessibility and responsive UI).
- **Related test:** U-05.
- **Environment:** Local web/API application with isolated PostgreSQL test data; Chromium and WebKit. Retained log filenames are dated 2026-11-18. The logs do not record a precise UTC start time or browser build numbers.
- **Fix reference:** Current [`globals.css`](../apps/web/src/app/globals.css), [`HotelCard.tsx`](../apps/web/src/components/HotelCard.tsx), and [`HotelIllustration.tsx`](../apps/web/src/components/HotelIllustration.tsx); no commit SHA is recorded.

## Reproduction and expected result

Run U-05 against the seeded search page in Chromium and WebKit. The accessibility scan must return no critical or serious axe violations, including WCAG AA color contrast and accessible-name checks.

## Observed findings

The retained focused pre-fix log records the latest search-card findings:

| Finding | Retained observation |
| --- | --- |
| Search inventory note contrast | 4.47:1 foreground/background ratio against a 4.5:1 expected minimum. The affected text was `1 room left` / `2 rooms left` in `.inventory-note`; axe marked it serious. |
| Artwork link accessible name | Axe reported `label-content-name-mismatch` on `.hotel-card-art-link`: text associated with the artwork link was not included in its accessible name. Axe marked it serious. |

The original focused run failed U-05 in both Chromium and WebKit. The log footer records the Playwright invocation:

```sh
playwright test --config playwright.config.ts src/e2e/reservation-flow.spec.ts --grep 'U-03|@a11y' '--project=chromium' '--project=webkit' '--workers=1'
```

The exact retained pre-fix evidence is [`2026-11-18-focused-a11y-pre-fix.log`](evidence/2026-11-18-focused-a11y-pre-fix.log), which records the 4.47:1 readings, the mismatch rule, the link markup, and both failing browser cases.

The orchestrator also reports earlier teal-text and demo-note contrast findings during the same accessibility work. Their reported ratios were 4.42:1 and 3.76:1, respectively, but neither value appears in the retained evidence files. Their raw logs are unavailable, so these earlier observations are listed as reported history only and are not treated as independently verified measurements in this report. They were reported fixed before the later focused search-card run.

## Fix and regression evidence

The current stylesheet uses the darker `--muted` text color for `.inventory-note` and `.demo-note`. The current hotel-card artwork link's accessible label includes the illustration caption text, `A stay, well considered`, so the authored label includes the visible content. These source changes are consistent with the reported fixes; no commit SHA or screenshot is claimed.

The retained final full E2E log records U-05 passing in both browsers. The test is defined in [`reservation-flow.spec.ts`](../tests/src/e2e/reservation-flow.spec.ts):

- Chromium: U-05 passed in 3.2 seconds.
- WebKit: U-05 passed in 4.4 seconds.

See [`e2e/command.log`](../06_Test_Reports/raw-runs/e2e/command.log). The final full E2E run had 22 tests: 21 passed and one skipped (U-03 WebKit platform block). The separate axe run passed 2/2 across Chromium and WebKit; see [`accessibility/`](../06_Test_Reports/raw-runs/accessibility/).

The retained focused pre-fix log shows U-05 failing in both browsers; the final E2E log shows U-05 passing in both browsers after the search-card fixes. No commit SHA is recorded for these working-tree changes.
