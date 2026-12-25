# Palma 4.1 — First integration slice
The shared web design package is now used by the synthetic demo and the loopback-only connected preview. This is not a production deployment.
- `packages/design-system/tokens.css`: semantic colors, geometry and motion; web CSS authority (ported from the 4.0 package).
- `components.css`: shared control/focus/motion styles and responsive optical palm mask.
- 24/32 px optical assets from 3.6/4.0; 16 px favicon variant preserves all five fronds. No persistent wordmark in demo chrome; accessible brand name retained.
- Today removes KPI cards, prioritizes the next open task, retains links to all pending tasks and inbox/matters. No computed legal deadlines in this synthetic demo.
- OmniSurface closed by default, opens on explicit request or review action; lock/privacy close it and disable its trigger. Existing context/authorization paths unchanged.
- Obsidian canvas #000000, neutral surfaces, accessible accent text; follows system scheme until explicit override for current session.
- Static build copies allowlisted assets; connected gateway serves only named design assets, without changing CSP, credentials, authorization or database.
## Verification
Existing browser test extended with asset/identity, dark mode and OmniSurface assertions. CI must pass before merge. Local 4.0 core tests are not evidence of browser integration. No physical devices or screen readers tested here.
## Remaining
Full 4.0 JSON-to-CSS generation, other optical sizes as reusable UI API, Studio integration, complete component registry, native sound/haptics, server-authorized brand settings and broader device/accessibility testing. This PR is an incremental web integration, not full 4.1 production readiness.

## Successor
[Experience 4.2–4.5](EXPERIENCE_4_2.md) is the approved extension: preserve identity, add Flow, Touch/Sense and Rewind/Grace; subsequent stages cover intelligent loading, PWA and native integration.

## Geometry and semantic color
See [Palma Geometry & Semantic Color](GEOMETRY_AND_SEMANTIC_COLOR.md) for shared page, tile and row templates, semantic role palette, redundant encoding and pilot adoption. No global geometry replacement.
