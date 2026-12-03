# Viva Preparation

| Question | Answer |
|---|---|
| What is equivalence partitioning? | Divide inputs into behaviorally similar valid and invalid classes, then test representatives from each class. |
| What is boundary-value analysis? | Test just below, on and just above limits where defects commonly occur. |
| What is a decision table? | A table of condition combinations and the required action for each rule. |
| What is state-transition testing? | Check legal and illegal state changes, including retries and repeated actions. |
| Unit test vs integration test? | Unit tests isolate a function; integration tests verify interacting components such as API, database and transaction behavior. |
| Black-box vs white-box testing? | Black-box testing checks externally observable behavior; white-box testing uses internal logic and coverage to guide checks. |
| What is regression testing? | Re-run relevant checks after a change to catch behavior that previously worked. |
| What is mutation testing? | Make controlled code changes and see whether tests detect them; this measures test sensitivity, not product defect count. |
| Why test bookings against a real database? | A status-code assertion alone cannot prove persisted inventory stays within capacity under concurrent transactions. |
| What does idempotency mean here? | Repeating the same logical command with the same key and payload has one effect; a changed payload with that key is rejected. |
| What is a test oracle? | The expected result used to compare with observed application behavior. |
| Why use integer paise? | Integer arithmetic avoids floating-point drift for rates, discounts, fees and refunds. |
| Why is checkout exclusive? | A booking occupies each night starting at check-in and ending before checkout; adjacent stays can share the checkout/check-in date without overlap. |
| What is traceability? | Linking each requirement to designed cases, executions, evidence and defects. |
| Severity vs priority? | Severity describes impact; priority describes urgency/order of work. |
| Does full coverage prove no bugs? | No. Coverage shows execution, not the correctness of assertions or exhaustive input behavior. |
| What qualifies as an authentic defect report? | A reproducible unexpected application result with environment, steps, expected/actual, evidence, root cause, fix and regression run. |
| Is the payment module production-ready? | No. It is a deterministic local simulator and accepts no real credentials or funds. |

## Team preparation

Each member should be ready to explain the architecture, one business invariant, one test-design technique, one executed test with its evidence, and the remaining limitations. Describe only contributions actually completed.
