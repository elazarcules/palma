# Fluid motion and spatial contracts

Extends MOT-01–24, CX-09–12, existing Flow and Sense contracts. IDs below are proposed extension identifiers; reconcile with the private register before baseline publication. Keep the existing tokens and approved timing exceptions. Values are test candidates, not measured optimums.

| ID | Family | Starting timing | Contract |
|---|---|---|---|
| FL-01 | Press / Acknowledge | 90/140ms | Immediate semantic state, local feedback; success only on verified receipt |
| FL-02 | Select / Glide | 180–240ms | Stable marker, logical axis, focus/selection immediately correct |
| FL-03 | Expand / Collapse | 240–280ms | Anchor to source, preserve identity, no layout bounce in surrounding work |
| FL-04 | Morph | 280–360ms | One bounded surface; stable origin/destination, cancel/reverse from current geometry |
| FL-05 | Reveal / Curved reveal | 240–360ms | Local mask for safe content; rare signature up to 500ms only after review |
| FL-06 | Lift / Snap / Settle | direct + 180–280ms | Pointer-following, bounded resistance, optional decorative recoil, keyboard alternative |
| FL-07 | Transfer / Insert | 180–280ms | Safe generic silhouette, receipt-gated target confirmation; stable list scroll |
| FL-08 | Dismiss | 140–240ms | Immediate logical close and focus restore; visual layer noninteractive |
| FL-09 | Reflow / Stagger | 20–40ms offset, 180–240ms base | Max 4 noncritical items by default; overlap; no delay of essential content |
| FL-10 | Resolve | 140–240ms | Skeleton geometry aligns with actual content, no artificial loading |
| FL-11 | Data motion | 180–240ms | Animate graphical marks only; accurate numbers, axes, units and accessible table immediately |
| FL-12 | Breathe | existing MOT-24 lab only | Finite, noncritical, no recurring attention hook or default activation |
| FL-13 | Theme / material | 140–240ms local | Semantic colors remain stable; never animate full-screen luminance or protected content |
| FL-14 | Depth | 240–280ms | Canvas / content / context / modal, focus/inert immediate; opaque safe fallback |

Use existing ease-out cubic-bezier(.2,.8,.2,1), state cubic-bezier(.2,0,0,1), bounded critically damped settling for gestures. No forced animation duration for direct manipulation. Maintain safe final state even when animations fail or are canceled. A single small geometry owner can use bounded layout animation after measurement; FLIP or WAAPI can animate a safe local representation. View Transitions only after privacy review: no sensitive snapshots. Do not copy gesture thresholds or curves blindly from references.

## Recipe record (one per interaction)

ID; user intent; source/target; semantic state commit point; visual layers; property list; timing/easing; gesture threshold and cancellation; focus/keyboard; reduced motion; RTL; platform adapter; privacy classification; lifecycle cleanup; expected performance; test cases; source and evidence grade.

## Journey choreography

- Today: stable shell, task/agenda source expands to contextual surface; no KPI-card flood or loss of primary next task.
- Calendar: stable dates and deadlines; Glide selection, optional bounded noncritical insertion; no implied date movement.
- Time: compact dial expands to instrument with unchanged timer truth, no per-frame haptic or faux progress; separate attendance/activity/billing.
- DM: preserve scroll anchor, real delivery status, attachment authorization; avoid animating sensitive previews or auto-scroll during reading.
- Matters/Docs: stable legal text and selections; safe contextual surface or generic transfer; receipts and error states immediate.
- Sheilta: expand OmniSurface or artifact context without moving editor text; actual stream only, source/permission checks.
- Finance/BI: graphical interpolation of comparable series; labels and values immediate, no false intermediate balances.
- Brand: retain canonical palm geometry, bounded approved growth/wordmark reveal; expressive hand gestures are optional and noncritical.
- Watch: glanceable accurate values, native interaction and always-on policy; no browser prototype treated as native implementation.

## Cross-device mapping

| Intent | Phone | Tablet | Desktop | Watch |
|---|---|---|---|---|
| Context expansion | anchored bottom sheet | side pane/split | adjacent panel/popover | concise detail |
| Navigation | dock + stable content | adaptive rail | rail + keyboard | native routes |
| Direct manipulation | touch + accessible alternative | touch/stylus + keyboard | pointer/keyboard | native input |
| Time | compact dial → detail | split instrument | contextual panel | glance and explicit controls |
| DM | list/thread | split inbox | multi-pane | notification/short action, privacy gated |

Never enforce a mobile animation on desktop simply for consistency. Keep semantic intent and state contract shared.
