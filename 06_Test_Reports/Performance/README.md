# Performance and Load

PERF-01 and N-02 are measured in [PERF-01-Search-Load.md](PERF-01-Search-Load.md). The final 50-client hotel-search run met its proposed 800 ms p95 budget, and the 20-request last-room case recorded latency while checking inventory correctness. Other planned performance cases, including booking-write load and sustained-browse memory observations, remain `NOT RUN`. The command log, JUnit, HTML report and measurement JSON are retained under `../raw-runs/performance/` and in this folder.
