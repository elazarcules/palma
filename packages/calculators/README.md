# Palma calculators

One calculation engine for the web product and any other Palma runtime. Pure functions, no screen, network, storage or database access. See [scope and requirements](../../docs/CALCULATORS.md).

- `allocation.mjs`: splits an amount by parts, percentages or fixed amounts. The parts always add up to the source.
- `days.mjs`: counts days between two dates. It does not compute a legal deadline.
- `interest.mjs`: shekel interest, late fees and partial payments under the law in force from 1 January 2025. Not approved for real legal use.
- `golden/interest-v1.json`: shared interest cases. `golden/interest_reference.py` is a separate day-by-day calculation that produced them.
- `golden/v1.json`: shared cases with expected values. Another engine, such as palma-rust, must give the same results.

Rules for this package:

- Money is whole agorot. Weights are whole numbers. No floating point reaches a result.
- Invalid input returns `ok:false` with a reason and never a partial amount.
- Expected values never come from this engine. Change a golden case only with an independent source.

Run `node --test packages/calculators/*.test.mjs` (Node 22).
