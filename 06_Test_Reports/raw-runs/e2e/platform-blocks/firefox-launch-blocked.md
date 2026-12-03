# Firefox E2E launch block

- Command: `pnpm --filter @hotel/tests exec playwright test --config playwright.config.ts src/e2e/reservation-flow.spec.ts -g 'U-10' --project=firefox --workers=1`
- Result: exit 1 before the selected test body ran.
- Browser: Playwright Firefox Nightly `firefox-1572` on macOS.
- Launch error: `browserType.launch: Failed to launch the browser process`; Firefox exited with code 1 and logged `Could not find profile folder.` for the generated Playwright profile path.
- Classification: `BLOCKED` by the local browser runtime. No Firefox application assertions executed, and no product defect is inferred.
