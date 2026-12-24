# Fluid resilience 03 — motion follows state

Baseline: merged #98, 300cc869d0d70f21d0a94e9afcd69746deff3f48. Scope: synthetic demo, not the connected product. Preserve Palma's quiet magic, Porcelain/Obsidian, True Black, native controls, existing semantic colors and approved optical budget. No new branding, external animation engine, screenshots of real legal data or manufactured financial figures.

## Journey recipes
- FL-02/09 Finance: one stable navigation node, Glide marker tracks the selected tab, new body enters only after content is committed. Text/selected border also identifies state. No delayed values or simulated financial transaction.
- FL-02 Calendar: month arrows change the visible month without changing the selected source date; bounded 180 ms directional transition (RTL aware). Native date field and keyboard remain the fallback. Invalid initial date leaves the input empty; the synthetic month remains browsable. Incomplete availability is not a free slot.
- FL-07/10 Sheilta: preserve prior message DOM; append new question and actual deterministic response; animate the latest response only. Existing history is retained by scope, in memory only. No fake AI streaming or success.
- FL-04/06 Magic Box/dock: visual effects are best effort; final logical state is immediate. A rejected or missing WAAPI operation returns null; the dock releases temporary height/overflow constraints or closes synchronously.

## Fallback contract
| Scenario | Handling in this slice |
|---|---|
| Missing or throwing WAAPI | animateVisual returns null; visible final state remains |
| Missing/throwing animation enumeration | cancellation is best effort and does not throw |
| Invalid/zero geometry | no morph, native final surface remains |
| Reduced motion, background, protected or detached nodes | no new visual motion; existing shell cancellation applies |
| Rapid finance/month navigation | cancel previous local animation; latest state wins |
| Resize | existing global resize handler recomputes finance marker; no persistent duplicate navigation |
| Empty/malformed availability | invalid date blocks preview; missing context is unknown; malformed busy/hour ranges not displayed as facts |
| No financial records | em dash and explicit synthetic notice; no zero or invented graph |
| Chat rejection/limit | input stays editable; status explains failure; no message fabricated |
| Optional chat animation throws | committed message stays visible |
| Workspace switch or protection | existing synchronous DOM disposal and scoped stores; no sensitive snapshots |
| High contrast | visible selected outline; remove decorative finance marker |
| Pointer unavailable | native buttons remain keyboard operable |

Not addressed comprehensively: offline/server retry, authenticated persistent chat, partial remote responses, unsupported native device adapters, full performance budgeting, screen-reader and physical-device acceptance. Those require separate connected implementation and testing. Do not claim that all failure paths in the product are closed.

## Evidence
Pure Flow unit tests exercise missing/throwing API, invalid geometry, hidden, protected, disconnected and reduced-motion nodes. Browser geometry suite adds an end-to-end intentionally throwing Element.animate test across finance, time and chat. Existing CI remains fail-closed, including DB. Verify exact PR revision; no manual visual acceptance claimed from tests alone.
