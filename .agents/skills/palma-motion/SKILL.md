---
name: palma-motion
description: Design, animate, implement, and review Palma's canonical line-art hand gestures, logo motion, split/rejoin, and semantic motion feedback.
---

# Palma Character & Motion Engineering

Read packages/design-system/mark-24.svg and the current brand/motion docs before changing geometry. Project rules override third-party guidance. The mark is five open rounded strokes, not a filled anatomical hand. Rest and end must exactly restore the canonical path and width. Never replace it with AI raster frames.

## Direction
- Four finger rays share a knuckle region in an open-hand pose; the thumb has a lower distinct pivot. Preserve finger order, lengths, spacing and coordinated movement. Fold the appropriate digits, never accidentally expose the middle finger alone. Treat forearm gestures as temporary extensions of the same lines.
- Build pose-to-pose with cubic Bézier paths, common group transforms, attached joints, explicit key poses and deterministic clocks. Subdivide mathematically to match topology. Avoid random tip movement, disconnected rays, unintended self-crossing and uniform smoothing at every intermediate key. Use anticipation, fast action, hold and recovery; vary spacing, arc, and follow-through.
- Split organically into two mirrored hands and recombine. New strokes emerge from existing connected geometry, never teleport; keep contact intentional. Thank-you is upright joined palms, fingers upward (🙏), not a downward bow. Heart hands close both lobes and the lower point. Clapping shows two palms contacting; handshake shows a clasp, not merely two palms approaching.
- Design target poses first in flat monochrome, then in Satin and optional restrained Luminous. Light and dark use separate semantic colors; glow belongs to special brand moments, not routine interface or critical errors. No sound/haptics by default. Keep true black background where used.
- Gesture set: thanks, heart, thumbs-up, strength, wave, raised hand, finger heart (crossed index/thumb), victory, point left/right/up, call me (thumb and pinky), handshake, applause, point at viewer. Directional gestures mean physical direction; don't auto-mirror them for RTL.
- One-shot, no blocking or automatic repetitive playback. Reduced motion / disabled motion must immediately settle to canonical mark; semantic text/actions remain available. Pause offscreen; cancel on hidden/protected state. No motion-dependent meaning or confidential content in errors. Standalone fallback must not need a runtime.
- Work in isolated preview first. Show pose contact sheets at 32/48 and larger sizes, light/dark, then inspect in real time and slow motion. Check continuity, intentional contacts, bounding boxes, exact endpoints, responsive layout, interruption, and reduced motion. No claim of human recognition without blind user testing. Do not merge or deploy before visual acceptance.

## Reference methods (consult, do not execute third-party code blindly)
- https://github.com/molauu/svg-character-animator/blob/main/SKILL.md — topology and shared groups; transform vs path morph.
- https://github.com/rossark0/rossark-motion-skill/blob/main/SKILL.md — arcs, pivots, overlap, continuous acting tracks, contact sheets, offscreen clocks.
- https://github.com/emilkowalski/skills/tree/main/skills/animate — purpose, timing, interruptions, reduced motion.
- https://github.com/willyanfx/SVG-SKILLS — vector path and rendering technique.
- https://github.com/PHANTOMTONYT/motion-design-skills — cartoon acting vocabulary, not a required runtime.
- https://github.com/joepUI/motion-ref-skill and https://github.com/remotion-dev/skills — optional motion references and deterministic frame review.
- Tex Avery-inspired squash/stretch, contrasting timing and split/rejoin are Palma-specific creative direction, not a mandate for constant exaggeration.

## Acceptance
A clear peak pose is necessary, not sufficient: inspect all intermediate frames. Confirm independent human recognition before promoting any gesture to production. Preserve existing header geometry, brand reveal, privacy behavior and app responsiveness. Label exploratory assets as such.
