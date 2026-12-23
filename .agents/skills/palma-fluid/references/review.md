# Review, Motion Lab and release evidence

## Audit rubric

Score each inspected journey 0 (fails), 1 (partial), 2 (passes), N/R (not relevant), or N/T (not tested). A score is a diagnostic, not certification. Any critical safety/accessibility/data error blocks acceptance regardless of total.

| Axis | Questions |
|---|---|
| Task clarity | Is the primary action obvious? Is hierarchy clear without motion? |
| Geometry | Do sibling screens share anchors, spacing, widths, heights and rhythm? |
| Typography | Legible Hebrew/LTR/bidi, stable numerals, sensible wrap at zoom? |
| Semantics | Color + text/icon/shape, real status, exact data and permissions? |
| Motion | Cause/effect, stable identity, one focal surface, interrupt/reverse, no delay? |
| Material | Solid where reading, consistent depth, restrained accent, True Black? |
| Interaction | All idle/hover/focus/pressed/drag/selected/disabled/pending/error/success/empty/loading states? |
| Accessibility | Keyboard, focus restoration, native semantics, reduced motion, forced colors, contrast? |
| Performance | Measured trace, stable layout, no unnecessary listeners/loops or long tasks? |
| Device fit | Real viewport/layout/input, no false native claims? |

## Motion Lab

Build a local, synthetic-only comparison harness before broad adoption. Baseline A = existing implementation, B = focused Fluid proposal, C = expressive alternative only where useful. Same data and task, same shell and viewport. Controls: replay, scrub if technically safe, speed diagnostic, reduced motion, RTL/LTR, theme, viewport, state fixtures, rapid toggle, cancel, keyboard. Clearly label lab variants and never expose real records. No fake business transactions. Keep snapshots private and avoid external services for legal data.

Pilot order: geometry/color and shared recipe registry; Today/agenda; navigation; tasks; calendar; time; overlays; then matters, docs, DM, Sheilta, finance and BI. Adopt approved recipes across sibling components. Mark each route as baseline, planned, prototype, implemented, verified synthetic, verified connected, verified physical, production-approved.

## Acceptance matrix

- Viewports 320/390/768/1024/1440 CSS px, landscape and zoom 200%; check intermediate widths, text enlargement, RTL/LTR and long mixed labels.
- Porcelain/Obsidian, forced colors and reduced motion (OS or Palma); new Duotone remains lab until accepted. Color not sole signal. WCAG 2.2 AA contrast 4.5:1 normal, 3:1 large and essential nontext as applicable; honor Palma stricter existing targets. Check CVD with text/shape redundancies.
- Native keyboard and focus, screen readers on applicable platform, gestures with single-pointer alternatives, touch target 48 CSS px baseline. Input, dirty state, scroll and focus survive animation.
- Test start/end/intermediate geometry, reversal mid-flight, fast repeated input, canceled async operations, visibility change, resize, lock/privacy and workspace switch, cleanup and no stale sensitive frame.
- Run available repository unit/browser/build/CI checks; test Chromium/WebKit/Firefox where supported. Physical Android/iOS/tablet/desktop/watch and AT are separate gates.
- Targets: p75 INP <=200ms (stretch 150), LCP <=2.5s, CLS <=0.1 (stretch <=0.05); local no unintended shifts. 60Hz frame budget 16.7ms, 120Hz 8.3ms; measure dropped frames/long tasks on target hardware. Lab trace is not field p75. Report device, browser, sample and exact metric, never infer from recording FPS.
- Run exploratory comparison with 8–12 representative users when feasible: randomized task order, completion, errors, time, perceived responsiveness, distraction, trust and accessibility. Target >=90% core task success and zero unauthorized/silent loss; small sample is formative, not statistical proof.
- Before merge: review diff, requirement IDs, actual screenshots/recording and test logs; identify unresolved gates. Before deployment: follow existing release/security requirements. Never bypass them for a design change.

## Evidence template

Revision/branch; route/component; baseline image or description; issue severity and observation; reference URL and observed pattern; alternatives and decision; recipe/requirement ID; changed paths; viewport/theme/input; checks and result (PASS/FAIL/NOT RUN); privacy/AT/performance evidence; unresolved gaps; status. Do not fabricate screenshots, peer approval, license checks or actual timings.
