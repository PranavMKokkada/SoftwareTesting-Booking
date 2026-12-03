# Security Test Report

The final local application security suite passed 12/12; API security and authorization cases are included in the 29/29 API report. Dependency audits are documented in [Dependency_Audit.md](Dependency_Audit.md), with raw pnpm JSON results beside this index. The production-only audit is clean; the full audit has one high-severity development-only `picomatch` advisory with no patched version listed upstream. Do not treat dependency audit results as a substitute for application security tests.
