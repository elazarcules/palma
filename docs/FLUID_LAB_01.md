# FL-P0/P1 — initial source audit and synthetic Motion Lab

2026-12-23. Scope: current main at branch creation, tokens.css, semantic.mjs, demo style.css/app.mjs/experience-44.mjs, build-demo.mjs. This is source-level inspection, not a rendered audit or full route inventory.

| Area | Existing evidence | Decision / open evidence |
|---|---|---|
| Shared geometry | tokens.css spacing, panel, tile, row, shell widths; style.css route width rules and template grid | Reuse tokens; measure actual sibling alignment and narrow/zoom geometry before new values |
| Semantic color | tokens.css distinct blue inflow/orange outflow, temporal roles; semantic.mjs shape+label | Preserve these instead of earlier green/orange candidate; verify finance and calendar rendered contrast, forced colors and CVD |
| Motion | shared 90/140/180/240/280/360ms aliases; Flow/Glide, tool entrances | Keep existing durations; compare local choreography before changing defaults |
| Today/time | existing worktime component and browser acceptance | No new clock; FL-04 surface experiment only |
| DM/Sheilta | experience-44.mjs mounts synthetic log/composer and chat | Audit scroll anchoring, states and stable geometry separately |
| Finance | existing synthetic preview and semantic roles | FL-11 graphical demonstration is synthetic, not actual financial values |
| Navigation | tools mount, mobile/desktop navigation | One lab link in Tools, no permanent tab, no changes to protected routes |

## Lab 01
Three paired synthetic experiments: FL-03/04 surface expansion, FL-02 selection, FL-11 data marks. Same content and end states, A has no transition; B uses shared motion tokens. A is a static control, NOT a capture of the live product. Theme, RTL/LTR, simulated width, normal/slow diagnostic timing, reduced motion, reset/reverse. No transport, storage, real legal information, dependencies or changes to production. Uses CSS bounded local geometry and transform; no sensitive snapshots. Hebrew-only lab UI; future catalog integration before normal product adoption. No native device emulation claim.

Entry: motion-lab.html (included in immutable static demo build), Tools link. Existing browser runner extended for both variants, reverse, exact data, dark, layout widths, OS/app reduced motion and no external requests. Tests written, not executed in this review. Full rendered audit, physical devices, accessibility review, true baseline captures, scrub/gesture experiments and measurement remain open. No claim of deployment. Skill PR #93 is separate and must be reconciled before baseline adoption.
