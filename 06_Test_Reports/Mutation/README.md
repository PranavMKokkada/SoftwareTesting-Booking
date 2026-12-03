# Mutation Testing

The final scoped Stryker run is documented in [Mutation_Report.md](Mutation_Report.md). It measured `apps/api/src/domain.ts` at 91.82% (202 killed of 220; 18 survived; no timeout, no-coverage, or error mutants). Detailed output is in [final/](final/); the earlier 57.27% run is retained in [initial/](initial/) as historical comparison. Mutants are controlled test-sensitivity probes, not authentic product defects.
