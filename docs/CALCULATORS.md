# Legal calculators: engine and rate log

Status: third increment, 2026-12-30. Reference engine, rate log, local rate intake and official rate history. No screen, public API, saved calculation, document or hosted fetch is included. Not approved for real legal use.

Requirement IDs are provisional until they are reconciled with the private register.

## Requirements in this increment

| ID | Requirement (EARS) | Evidence |
|---|---|---|
| CALC-12 | The system shall split an amount so that the parts equal the source exactly, and shall show who received each leftover agora. | `packages/calculators/allocation.mjs`, `calculators.test.mjs` |
| CALC-35 | When a user counts days between two dates, the system shall require a choice whether the first and last days count, and shall show each skipped day and its reason. | `packages/calculators/days.mjs`, `calculators.test.mjs` |
| CALC-05, CALC-17 | While the rate of the current quarter is not published, the system shall use the last published rate for that quarter only, mark it provisional and block a final result. If any other rate is missing, then the system shall block a final result and show the period. | `calc_quarterly_segments`, `calc_can_finalize`, `tests/calculator-rate-log.sql` |
| CALC-14, CALC-15 | While a value waits for review, the system shall not use it. When a source changes a value, the system shall add a row and keep the earlier row. | `calc_rate_log`, `tests/calculator-rate-log.sql` |
| CALC-20 | If a rule expired and no approved rule replaces it, then the system shall return no rule. | `calc_rule_at`, `tests/calculator-rate-log.sql` |
| CALC-13 | When a fetch returns a new value that passes the checks, the system shall add it to the log as active. | `palma_calc_rates_ingest`, `workers/rates/`, `tests/calculator-rate-ingest.sql`, `tests/rates-http.mjs` |
| CALC-14 | If a new value is outside its range or changes too much, then the system shall keep it for review and shall not use it. | `calc_series`, `tests/calculator-rate-ingest.sql` |
| CALC-16 | If every fetch attempt fails, then the system shall record the failure and the last successful fetch. The alert to a manager is open. | `palma_calc_rates_health`, `tests/rates-http.mjs` |
| CALC-36 | When a result uses a rate from a publication with a registered fault, the system shall provide the fault, the decision and the source with the result. | `calc_source_notes`, `tests/calculator-source-issues.sql` |
| CALC-37 | If a publication has a registered fault and no decision to use it, then the system shall not use its values. | `calc_source_issues`, `calc_source_decisions`, `tests/calculator-source-issues.sql` |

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

  Scenario: CALC-13 new published value
    Given an official source with a new value inside its checked range
    When the fetch runs
    Then the value is active in the log
    And the same fetch again adds nothing

  Scenario: CALC-14 value in review
    Given a new value that waits for review
    When the period is read
    Then the value is not used

  Scenario: CALC-16 source that does not answer
    Given an official source that does not answer
    When every fetch attempt fails
    Then no value changes
    And the failure and the last successful fetch are recorded

  Scenario: CALC-15 corrected value
    Given a published value that a later row corrects
    When the period is read as it was known before the correction
    Then the earlier value is returned

  Scenario: CALC-20 expired rule
    Given a rule whose last day is 10 February 2027
    When the rule for 11 February 2027 is read
    Then no rule is returned

  Scenario: CALC-36 note with the result
    Given a notice that prints the wrong period and a decision that names the correct quarter
    When a result uses a rate from that notice
    Then the result includes the printed period, the decided quarter and the address of the notice

  Scenario: CALC-37 fault without a decision
    Given a registered fault without a decision to use it
    When a value from that publication is added as active
    Then the value is refused
```

## Decisions in the code

- **Leftover agorot follow the listed order.** This keeps the result reproducible. A different legal rule needs its own named mode.
- **The day count takes skipped dates from the caller.** It holds no holiday, recess or court rule. [Manual deadlines](MATTER_DEADLINES.md) and MI-06 in [Matter Blueprint](MATTER_BLUEPRINT.md) still apply unchanged.
- **The log answers "what was known then".** Reads take a point in time, so an old calculation can be explained after a correction.
- **A quarter starts at midnight in Israel**, not in UTC.
- **The overdue alert starts after ten days.** This is an operating choice, not a legal rule.

## Rate sources

| Feed | Official source | Values | Checked live |
|---|---|---|---|
| `boi-usd`, `boi-eur` | Bank of Israel SDMX API | Representative exchange rates, last 21 days | 2026-12-30 |
| `boi-interest` | Bank of Israel SDMX API | Bank of Israel interest rate, daily | 2026-12-30 |
| `cbs-cpi` | Central Bureau of Statistics index API | Consumer price index, last 6 months, with its base year | 2026-12-30 |
| `accountant-general` | data.gov.il, Accountant General dataset | Shekel interest, linked interest and late fee for the current quarter | 2026-12-30 |

- Each parser accepts one exact shape. A changed source stops that feed only.
- The index base year is part of the series name. When the Bureau moves to a new base, the feed stops until a person registers the new series and its link coefficient.
- The Accountant General dataset holds current values only. Earlier quarters come from the rate history below.
- The limits in `calc_series` are operating checks chosen for this increment. They are not legal limits.
- `rate-sources.yml` reads the live sources every day and stores nothing. A failed run means that a source changed or did not answer.
- `node workers/rates/run.mjs` stores to the disposable local stack only. The service key never leaves the loopback address.

## Rate history

Each quarter the Accountant General publishes a notice in Yalkut HaPirsumim, the official gazette. The Ministry of Justice serves the booklets through a public API. `workers/rates/history/quarterly.json` holds what 53 notices say, with the booklet number, publication date, address and SHA-256 of each file.

| Period | State |
|---|---|
| October 2005 to December 2024, 51 quarters | Loaded as active from gazette notices: shekel, linked and arrears interest under the 2003 regulations |
| July 2003 to September 2005, and 21 later quarters up to March 2018 | Loaded as active from the Enforcement and Collection Authority table of 13 June 2018 |
| April to September 2025, 2 quarters | Loaded as active: shekel and linked interest. These notices do not state the late fee |
| April to June 2024 | Loaded as active by a recorded decision. Booklet 12290 prints the wrong period |
| January to March 2021, October to December 2022, April to June 2023, October to December 2023 | **Missing.** No notice was found in the gazette |
| January to March 2025, and October 2025 to September 2026 | **Not loaded.** Private websites agree, but no official copy was read |

- The two official sources agree in 89 of 90 shared values. The register below holds the one difference.
- Before 2009 the table starts each rate up to 15 days after the quarter. The quarter start is used, as the gazette notices state.
- A missing quarter blocks a final result (CALC-05). The system never fills it.
- The two laws use separate series. `ag.2003.*` ends on 31 December 2024 (CALC-33).
- Each notice before 2025 was checked against regulation 5 of the 2003 regulations: arrears equal the linked rate plus 6.5 points. The arrears rates were also compared with a private table, and all agreed.
- The shekel rate has no such internal check. Up to April 2018 it was compared with the second official source. After that it comes from one official file.
- `python3 gazette.py` reads the archive again. `python3 build.py` writes the migration. Neither changes a database.

The Accountant General website holds the full list, but it refuses automated access. Do not work around that. A person can open it and copy the missing quarters.

## Faults in official publications

`palma_private.calc_source_issues` is the permanent place for a fault in an official publication, such as a wrong period or two official sources that disagree. `palma_private.calc_source_decisions` holds what was decided, by whom or by which rule, and why. Both are append-only.

- While an issue has no decision to use it, its values cannot be active (CALC-37). Registering a fault also withdraws values that are already in use.
- A decision names the quarter that the values apply to. The printed period stays in the record.
- A new decision replaces the earlier one. If it no longer allows a value, the value is withdrawn, and earlier results can still be explained.
- `calc_source_notes` returns the note for each rate that a result used (CALC-36). No screen shows it yet.

| Issue | Fault | Decision |
|---|---|---|
| `gazette-12290-period` | The notice signed on 2 April 2024 prints January to March 2024 | Use for April to June 2024. Decided by the product owner on 30 December 2026. No second source was found for its shekel rate |
| `gazette-6197-shekel-2011` | The gazette prints 4.4 percent and the Enforcement Authority table shows 4.2 percent | Use the gazette, by the standing rule that the gazette comes first |

To add a fault, add it to `issues` in `quarterly.json` before the first release of the history migration, and to a new migration after that.

## Open before use

1. Legal review of every rule and rate, with an expert who signs the test cases.
2. A hosted schedule for the intake, an alert to a manager, a review screen, and the missing quarters in the rate history.
3. Saved calculations with server recalculation, permissions and versions.
4. Accessible screens in three languages, and documents on office stationery.
