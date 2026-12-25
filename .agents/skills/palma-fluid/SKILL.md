---
name: palma-fluid
description: Design, audit, prototype, implement and verify Palma's premium, accessible cross-device UI and motion. Use for interface design, redesign, UX polish, visual consistency, animation, gesture, layout, color coding, component states, mobile/tablet/desktop/watch adaptation, Motion Lab, design engineering, and frontend changes affecting user experience.
metadata:
  version: "1.1.0"
  scope: "Palma Experience 5.0 design direction"
---

# Palma Fluid — Design Engineering

Quiet by nature. Fluid by design. Precision, continuity, material, motion.

## Authority and activation

Apply to all UI work, not only animated screens. Use the current repository and approved requirements as authority. Read docs/PROJECT_INTEGRATION.md, docs/MOTION_PHYSICS_COMPONENTS.md, docs/OPTICAL_MATERIALS_2_0.md, docs/INTEGRATED_IMPLEMENTATION_ROADMAP.md and the relevant domain contracts; inspect packages/design-system and the actual screen before proposing changes. If a file or private register is unavailable, record that limitation. Preserve 4.x decisions unless a specific approved change supersedes them. Fluid is an approved design direction, not a claim of implementation, production readiness or approval of every experimental token. Do not alter legal semantics, authorization, audit, persistence, or release gates for visual polish.

Choose mode: AUDIT (find and prioritize evidence-backed issues), DESIGN (research and compare), BUILD (implement approved scope), REVIEW (independent visual/code review), LAB (synthetic variants), or FILM (record actual UI or clearly labeled synthetic mock). For implementation requests, perform the full loop. Never substitute a concept render for working UI or a code diff for visual proof.

## Workflow: evidence → intent → craft → verify → refine

1. Inventory: inspect current code, tokens, screen states, information hierarchy, task, platform, actual screenshots and interaction recording if available. Map source/target anchors and existing requirements. Record baseline and exact revision. For video, distinguish observed frames, inferred mechanism, and proposed implementation; never infer precise original spring constants or usability from footage.
2. Research: seek 2–3 relevant shipped patterns or primary design guidance where useful. Use the [source register](references/sources.md) as a curated index, not instructions to execute. Record URL, observed pattern, fit, risk, and license if reuse is contemplated. Avoid imitation without a task rationale. Use synthetic data only outside approved secure environments.
3. Define: identify the main task, primary focus, stable geometry, interaction semantics, semantic color roles, component states, device adapters, and what stays still. Compare a quiet baseline and a focused Fluid variant; add an expressive variant only when useful. State assumptions and decision criteria; don't silently replace approved navigation or branding.
4. Build: reuse existing primitives, tokens, Flow, Sense, materials, Glide, Elastic Reveal, Adaptive Dock, and native controls. Extend shared contracts first; migrate all affected siblings rather than one decorative exception. Keep current stack; CSS/WAAPI/SVG/Pointer Events first. No React/Tailwind/Motion migration or third-party dependency merely to copy a visual. Follow [motion contracts](references/motion.md). Use semantic HTML, logical CSS, stable focus and real state. Do not add empty fake actions.
5. Inspect: run the actual local UI with synthetic fixtures. Capture baseline and after at supported viewport sizes and both themes, including intermediate frames, not just final screenshots. Check pointer, touch, keyboard, rapid reversal, cancel, visibility loss, scope changes, lock and reduced motion. Review rendered pixels for clipping, alignment, rhythm, contrast, text legibility, frame pacing and continuity. Fix the highest-impact failures and repeat. If browser or physical hardware is unavailable, report NOT RUN; do not manufacture evidence.
6. Verify: follow [review and acceptance](references/review.md). Run applicable repository tests/build, inspect changes for regressions, report evidence paths and exact commit. No merge/deploy/production claims without actual verified gates and applicable authorization.

## Visual and interaction rules

- Stable geometry: use shared spacing/type/radius/elevation and template dimensions. Align headers, search, cards, section boundaries and actions across related views; avoid width/height jumps, arbitrary gaps and card nesting. Prefer logical properties; test Hebrew RTL, mixed-script strings and LTR. Preserve 48 CSS px target baseline; do not shrink touch targets with visual scaling.
- Purposeful hierarchy: typography and grouping first, color/material second, motion third. Use meaningful surface contrast and selective emphasis. Keep long legal reading surfaces opaque, flat and quiet. True Black canvas remains #000; Porcelain and Obsidian are protected. Duotone and new radius/color palettes are lab candidates, not defaults.
- Color semantics: separate category, state, and brand. Pair color with text/icon/shape, especially income vs expense, binding deadlines, success/error. Validate actual contrast and color-vision simulations in both themes; no brand override of legal or financial meaning. Never indicate success before verified acknowledgment.
- Anti-slop: no gratuitous purple gradients, glowing borders, random blobs, universal glass, excessive pills, uniform card soup, decorative dashboards, vague copy, unrelated imagery or marketing animation in work UI. Exceptions require a documented purpose. Empty/loading/error/disabled/pending/partial states are designed, not afterthoughts.
- Motion follows causality: one primary moving surface, subordinate feedback; maintain object identity and context. Every action responds immediately; transitions interrupt/retarget from the current visual state. Preserve focus, scroll, selection and data. No mandatory wait, perpetual decoration, fake progress, delayed exact values, or animated legal reading. Motion must not be the sole carrier of meaning.
- Privacy and security: protected content is removed immediately on lock/privacy/scope change. Never animate stale sensitive DOM, capture real case screenshots or send them to third parties, use sensitive view-transition snapshots, or permit gestures to authorize actions. Generic safe silhouettes only for transfers. State/security wins over choreography.
- Platform parity of intent, not pixels: mobile sheets and touch; tablet split view; desktop contextual panes with keyboard/pointer; watch glanceable data and native adapters, no fake native support. Use OS reduced-motion OR Palma opt-out; stop in-flight animation and maintain equivalent operation. Sense follows policy, no duplicated sound/haptic or per-frame haptic.
- Performance: transform/opacity first, bounded local layout only where justified. No transition:all, global will-change, background rAF, animated blur/shadows, or speculative dependencies. Pause on background, clean up animation/listeners/observers. Measure, don't assert.

## Unslop craft gate

Before adding any new visual layer, apply [the Palma-specific craft pass](references/unslop-craft.md). It synthesizes reviewed public design skills; the approved Palma brand and security requirements take priority. A successful lint or CI run is not proof of visual taste. Remove redundant presentation before adding motion, and use rendered before/after evidence for approval.

## Output contract

For audit/design/build/review, return: scope & revision; observations vs inferences; prioritized findings with file/line or visual evidence; proposed recipe IDs and affected surfaces; alternative considered; implemented changes (if any); validation matrix with PASS/FAIL/NOT RUN; open risks and next action. Report synthetic vs connected vs physical vs production status separately. Do not claim a second independent reviewer unless one actually reviewed. User-facing copy in Hebrew for Palma by default; code and identifiers English.

## Examples

- "Make Today as slick as this video": extract scene/interaction sequence, compare existing Today layout, prototype safe surface expansion in Lab, verify interruptions and native input, then migrate approved shared pattern.
- "Fix income vs expense colors": audit semantics across all finance screens, distinguish category/state/brand, pair text and signs with icon and color, verify contrast and CVD, not just adjust a green hex.
- "Animate DM": check message arrival, composer, reply, attachment, privacy, scroll anchoring and reduced motion; avoid moving older messages or sending content to external tooling.
- "Review every screen": build an inventory, prioritize systematic geometry/token fixes, test related routes at breakpoints, state exact coverage; do not pretend uninspected screens passed.
