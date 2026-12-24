# SSE-06 acceptance — Palma Fluid, PR 102
Scope: synthetic demo, not live authentication, payments, documents or connected release.
Baseline 7abed55432858567bf324be9a4ee2b83d0970b80: 7/7 CI passed. Baseline screenshot artifact 17799598903 (run 51663208138). Reviewed 8 real Finance working/expanded screenshots at 320/390/768/1440; desktop panes were bounded but too tall for short draft.
Revision 017ee1513f6996b517415e06ff8122fc80b732cf: browser run 51663654139 passed, artifact 17799996515; actual 1440 dark intermediate screenshot reviewed. Text/form stable; outline faded early. Six of seven workflows passed at last observation; DB in progress. Current candidate adds compact auto-height desktop working, full-height expanded, outline opacity hold, three actual seeked screenshot phases and separate real-time rAF observations.
## Gates
- [ ] Exact candidate all seven CI workflows successful; no waivers.
- [ ] Inspect current artifact at 320/390/768/1440 (working/expanded, both themes across test matrix), three actual morph frames. Previous baseline is not signoff.
- [ ] Check short desktop form uses content height; long content scrolls; expanded height and focus return.
- [ ] Real-time CI timing JSON reviewed, median/p95 intervals and >33ms counts descriptive only; no INP/FPS claims.
- [ ] Physical Android/iOS: keyboard, orientation, drag, tap, interruption, visual viewport, touch and safe areas. Native adapters not implemented by this branch.
- [ ] Keyboard and assistive tech: labels, focus trap, Escape, reduced motion, forced colors, contrast (including actual physical/CVD validation), no inaccessible content.
- [ ] User visual approval of Welcome mark and action morph; quiet legal text; no repeated logo animation or fake progress.
- [ ] Scope/permission/security gates; no live billing/OAuth/OTP/data changes; synthetic fixtures only.
- [ ] Explicit merge authorization and separate deployment verification after acceptance.
## Manual preview
From a local checkout of the candidate branch: node scripts/build-demo.mjs; python3 -m http.server 4173 --bind 127.0.0.1 --directory dist. Use http://127.0.0.1:4173/ and /welcome.html; use another port if occupied. This builds synthetic demo only. No credentials. GitHub CI artifacts are reproducible evidence, not a deployed preview. No merge or deployment performed by this stage.

## SSE-07 superseding decision
The previous compact desktop acceptance criterion is superseded by user-approved Focus Execute architecture. SSE-06a d4f72ffbd62df4fe83e52f2eea61e8e359a202bc passed all seven CI after rerun; old screenshot/timing evidence remains baseline only. Re-evaluate new revision full desktop height, fixed dock, short viewport fallback, A/B/C lab and physical keyboard/AT. See docs/PALMA_FOCUS.md. No production signoff.
