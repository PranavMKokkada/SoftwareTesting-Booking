# Pairwise Test Design

Pairwise coverage is planned across browser, viewport, role and simulated payment outcome. The full combination set contains repeated interactions; a covering array can reduce runs while ensuring every value pair is represented.

| Factor | Values |
|---|---|
| Browser | Chromium, Firefox, WebKit |
| Viewport | Desktop, mobile 390 px |
| Role | Visitor, customer, administrator |
| Payment outcome | SUCCESS, DECLINE, TIMEOUT |

The nine generated combinations and pair-coverage check are recorded in [Pairwise_Combinations.csv](Pairwise_Combinations.csv). A visitor or administrator payment attempt is an authorization-negative case; only an authenticated customer can reach the simulated gateway. Combination rows remain `NOT RUN` until a browser/API runner executes them. Pairwise coverage complements the focused risk cases; it does not replace the 120-case catalog or the 20-request concurrency oracle.
