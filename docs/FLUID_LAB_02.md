# FL-P1 / Motion Lab 02 — Living surfaces and identity

2026-12-24 · Owner authorized starting the staged implementation. Source baseline a0883a94d2ab5eb6db0c6b3e009ed40efaeff806. Synthetic lab only; no new runtime defaults, financial or identity backend, dependency, license acquisition, native implementation or production claims. Reference: https://slapps.tech/ and owner-provided Nod design clip (not redistributed). The film depicts a design concept, not tested financial workflows. AliExpress is not part of the requested reference scope.

## Decisions

Extend Palma Fluid / FL-01–14, Surface System, Flow, Sense, Rewind, existing 48px target, approved mark and Porcelain/Obsidian. Do not add React or third-party motion dependencies. For this first comparison, use bounded local CSS geometry rather than Flow's existing FLIP (which scales a node); evaluate actual intermediate frames before deciding a shared engine. A is static control, not a screenshot of current Palma. B changes the persistent surface's geometry; no fading, no snapshots. Motion intensity L0 silent legal reading, L1 precise controls, L2 fluid surfaces, L3 expressive identity, L4 rare signature only by review. Neighbor geometry is fixed initially; coordinated reflow is a future experiment. Do not change canonical palm paths; whole-mark stretch is a limited prototype, not the approved growth animation.

| Recipe / journey | Intent | Lab behavior | Pending |
|---|---|---|---|
| FL-04 / Identity | continuity from entry to work | same mark, stretch and settle, synthetic auth outcomes | real WebAuthn/provider, exact growth choreography, rail handoff |
| FL-03/04 / Card | context before action | persistent card, expand, review, result | real card schema, sibling reflow, gestures, focus policy |
| FL-03/06/14 / Invoice | contextual form | amount draft, review, synthetic outcome | real draft schema, tax rules, server authorization, accounting |
| FL-03/14 / Payment | contextual review | amount, review, explicit unknown/failure/cancel | provider integration, idempotency, reconciliation, audit |
| FL-04/07 / Sheilta | suggested action to form | shared amount fixture, explicit step | OmniSurface registry, source provenance, authorization, real chat |

No gestures in this slice: keyboard-accessible stage controls serve as the initial comparison. No haptics, no arbitrary progress, no simulated issuance IDs, no success before the selected synthetic outcome. Preserve amount on forward/back within a journey, reset on explicit reset/journey change. No persistence or network. Unknown result is not a retry invitation. OS/app reduced motion, direction, appearance and slow diagnostic are inherited from Lab 01. Desktop panel is a candidate only where the local container has space. Preview with synthetic data only.

## Gate and next slices

1. Run unit, build and existing browser CI; inspect actual rendered A/B at 320/390/768/1024/1440 and intermediate frames, zoom and both directions/themes. Record exact commit and screenshots; no fabricated measurements.
2. Add true anchor-linked morph and neighbor choreography, drag detents, cancellation, interruption, focus/scroll and dirty-state policy in Lab; use Flow and existing gesture utilities, reconcile with existing motion contracts.
3. Extract shared surface lifecycle only after visual approval; migrate sibling cards and shell adapters, keep mobile sheets vs desktop contextual pane.
4. Integrate identity under the existing provider-linking, recovery and session gates; finance under PF-01–18 and server-side amount, idempotency and audit constraints; Sheilta under OmniSurface and human-led authorization. Separate connected and physical/AT/production acceptance. Private register not inspected; reconcile before baseline approval.

Test evidence: unit and browser assertions added; actual local build/render, physical device, performance, AT, CVD and user study not run at authoring. No independent review. Do not merge until visual and CI review.

## Batch 02.1 — detents and local choreography
Continues PR #102 after the initial revision's seven CI workflows passed. Adds the existing Flow bindSurfaceDrag to both comparison stages; direct visual preview only in B and only when motion is enabled. 72px release threshold and bounded resistance come from Flow (not inferred from Slapps). Handle has a 48px minimum target and native click/keyboard alternative. Detent state is independent of the journey state; neither drag nor keyboard expansion can authorize, advance, erase or issue a financial action. Invalid/horizontal/canceled gestures do not commit; resize, visibility, recipe and preference changes cancel active gestures. Same DOM, no snapshots. The card's synthetic surrounding context moves locally by 6–12px with the shared timing; identity uses the existing mark with a bounded settle curve, not path-level growth. Wide finance panels change height locally instead of a mobile-only overlay. No actual authentication/sales/AI. Added browser checks for geometry, keyboard, drag, horizontal cancellation and draft preservation; CI screenshot capture for five journeys at 390/1440 and both themes (20 files if completed). This is not evidence until the new workflow succeeds and the images are inspected. Remaining: actual anchor transfer, richer real-content reflow, full shared controller, native/AT/performance review; no runtime/default or release changes.

## Batch 02.2 — shared-element anchor continuity
A real source slot participates in normal layout and has measured logical insets, including block-end; a single live surface moves between its source rectangle and the existing working detents, including a wide-layout side pane. No cloned content, snapshot, text scaling, or fade. CSS transitions retarget from current computed geometry. The docked flag is independent of business step: explicit return/open and Escape retain the draft, outcome and DOM identity; Escape restores focus to the return control. A and B share source geometry; A is static, B transitions. ResizeObserver and direction/width changes remeasure; missing observer falls back to initial measurement plus resize and state changes. Source slot is decorative and hidden behind the docked surface. The first slice's independent expansion gesture remains available; no gesture submits work. Browser assertions cover source alignment, node identity, retained data, keyboard focus, RTL/LTR and rapid reversal with reduced-motion cancellation. This is a synthetic implementation, not a product route, actual source screenshot or production authorization. Remaining: visual inspection, richer card-specific source layouts and header transfer, performance measurement, extract shared controller after acceptance.

## SSE-01
Shared behavior and controller extracted into design-system; Lab 02 consumes it. See [Shared Surface Engine](SHARED_SURFACE_ENGINE.md). Existing product routes unchanged; new CI and visual gates pending.
