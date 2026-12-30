# Legal calculators: engine and rate log

Status: first increment, 2026-12-30. Reference engine and database foundation only. No screen, API, saved calculation, document, rate fetch or published rate is included. Not approved for real legal use.

Requirement IDs are provisional until they are reconciled with the private register.

## Requirements in this increment

| ID | Requirement (EARS) | Evidence |
|---|---|---|
| CALC-12 | The system shall split an amount so that the parts equal the source exactly, and shall show who received each leftover agora. | `packages/calculators/allocation.mjs`, `calculators.test.mjs` |
| CALC-35 | When a user counts days between two dates, the system shall require a choice whether the first and last days count, and shall show each skipped day and its reason. | `packages/calculators/days.mjs`, `calculators.test.mjs` |
| CALC-05, CALC-17 | While the rate of the current quarter is not published, the system shall use the last published rate for that quarter only, mark it provisional and block a final result. If any other rate is missing, then the system shall block a final result and show the period. | `calc_quarterly_segments`, `calc_can_finalize`, `tests/calculator-rate-log.sql` |
| CALC-14, CALC-15 | While a value waits for review, the system shall not use it. When a source changes a value, the system shall add a row and keep the earlier row. | `calc_rate_log`, `tests/calculator-rate-log.sql` |
| CALC-20 | If a rule expired and no approved rule replaces it, then the system shall return no rule. | `calc_rule_at`, `tests/calculator-rate-log.sql` |

These rows cover the data and calculation part only. Every user-facing part, such as messages, alerts and buttons, remains open.

```gherkin
Feature: Calculator engine and rate log

  Scenario: CALC-12 leftover agora
    Given an amount of 100.00 shekels and three people with equal parts
    When the amount is split
    Then the parts are 33.34, 33.33 and 33.33 shekels
    And the result names the person who received the extra agora

  Scenario: CALC-35 day count
    Given the dates 1 December 2026 and 31 December 2026
    When the first day does not count and the last day counts
    Then the result is 30 days
    And the result states that it is not a legal deadline

  Scenario: CALC-05 missing rate
    Given a past quarter without a rate in the log
    When a final result is requested for that quarter
    Then the final result is blocked

  Scenario: CALC-17 start of a quarter
    Given a quarter that started on 1 January 2027 without a published rate
    When the period from 1 December 2026 to 3 January 2027 is read on 3 January 2027
    Then the days until 31 December 2026 are published
    And the days from 1 January 2027 use the previous rate and are provisional

  Scenario: CALC-14 value in review
    Given a new value that waits for review
    When the period is read
    Then the value is not used

  Scenario: CALC-15 corrected value
    Given a published value that a later row corrects
    When the period is read as it was known before the correction
    Then the earlier value is returned

  Scenario: CALC-20 expired rule
    Given a rule whose last day is 10 February 2027
    When the rule for 11 February 2027 is read
    Then no rule is returned
```

## Decisions in the code

- **Leftover agorot follow the listed order.** This keeps the result reproducible. A different legal rule needs its own named mode.
- **The day count takes skipped dates from the caller.** It holds no holiday, recess or court rule. [Manual deadlines](MATTER_DEADLINES.md) and MI-06 in [Matter Blueprint](MATTER_BLUEPRINT.md) still apply unchanged.
- **The log answers "what was known then".** Reads take a point in time, so an old calculation can be explained after a correction.
- **A quarter starts at midnight in Israel**, not in UTC.
- **The overdue alert starts after ten days.** This is an operating choice, not a legal rule.

## Open before use

1. Legal review of every rule and rate, with an expert who signs the test cases.
2. The fetch job, its range check and a review screen. Until then no application role can read or write the log.
3. Saved calculations with server recalculation, permissions and versions.
4. Accessible screens in three languages, and documents on office stationery.
