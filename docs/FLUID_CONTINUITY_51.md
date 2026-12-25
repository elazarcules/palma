# Fluid 5.1 — Continuity, first integration

Baseline: main a0883a94d2ab5eb6db0c6b3e009ed40efaeff806 (#99). This slice implements the first approved Continuity journeys in the synthetic web demo; not native or connected production.

## Shared recipe contract
- Unfold (280ms): a geometry-only, noninteractive accent outline bridges a visible list row and the destination heading.
- Bloom (280ms): the compact Magic Box source geometry connects to the existing Sheilta composer. The unsent question is transferred using the existing scoped handoff, never automatically submitted.
- Settle (240ms): a return transition to the originating row when it still exists. Restore focus and the prior scroll position, clamped by the browser. No persistence of return points or old DOM.
- Glide and Elastic retain their existing Flow and gesture contracts. These recipes use the existing ease-out curve and theme/semantic tokens; no change to the logo, palette, True Black canvas, or legal reading material.

Commit destination state synchronously; render actual content immediately. A single decorative cue is built from four clipped numerical geometry values, contains no copied pixels, text, identifiers, or old elements, cannot receive pointer or keyboard input, and is aria-hidden. Destination remains stationary while subordinate route surfaces use the existing bounded route rhythm. This is a geometry continuity cue, not a snapshot-based shared-element transition or a complete morph of legal content.

## Integration
Matter list → matter → list, recent comparison → review → documents, confirmed comparison → review → documents, and compact Magic Box → expanded Sheilta. A single in-memory return anchor is tied to current workspace, source/destination route and entity; unrelated navigation discards it. Return focus uses the existing native button, without reselecting documents or authorizing an action.

## Fallbacks
- Missing/offscreen/clipped-to-zero/invalid geometry, unsupported or throwing WAAPI, forced colors or reduced motion: no cue; ordinary navigation and static destination.
- Fast navigation, rerender, pointer interaction, wheel, viewport resize, background, protection, workspace change: cancel and remove the cue. Animation finish, cancel or a bounded timeout also removes it.
- Missing return row: keep main focus, native scroll clamp; no attempt to restore a stale resource. No return anchor across workspace switch or protection. Backgrounding clears the return anchor.
- Keyboard and touch use the existing controls; no gesture is required. No delayed content or focus, no ghost copies of sensitive UI.

## Evidence and boundaries
Unit tests for viewport geometry, immutable bounded recipes and invalid anchors; browser tests for immediate destination, empty inert cue, return focus, draft transfer and reduced motion. CI, rendered motion review, physical device measurements and cross-browser/AT acceptance remain separate gates. The remaining 5.1 journeys, 5.2 Craft, 5.3 Intelligence and 5.4 Release Candidate are not completed by this change.


## Polish and nested journeys

The continuity layer now interpolates physical contour coordinates (left, top, width, height and corner radius) on a single inert decorative surface. It does not scale text, icons or the border. The contour retains its opacity through 84% of the motion and disappears only after reaching the target. The live destination is available immediately, and the existing route score excludes its anchor. The surface uses existing accent tokens; no brand or palette change.

The bounded in-memory return trail holds at most four exact, scoped route edges. It restores focus and scroll through nested journeys (list → matter → Sheilta or worktime → matter → list), and is cleared on unrelated navigation, protection, workspace change, reset and backgrounding. Time opened from Today, a matter or Calendar returns to its original control. Direct entry with no valid parent returns to Calendar. Matter context uses Unfold/Settle and immediate native disclosure semantics; the old context DOM is never copied.

Magic Box transfers a question into the existing Sheilta composer without remounting it when the user is already there. A different existing unsent draft is preserved; the new question remains in Magic Box with visible feedback. No automatic submission. The draft and route history remain local demo state only.

Additional gates: contour geometry without transform scaling, bounded nested return identity, focus restoration across multiple routes, draft conflict, original time entry focus, viewport resize cancellation, and reduced motion. The source is a geometry-only carrier, not a screenshot or a full shared-element morph. Actual visual quality, device frame timing, the remaining Craft/Intelligence journeys and production persistence still require their own acceptance.


## Craft expansion — 2026-12-25

Applies the Palma Craft Gate beyond Today: shared pageSection in Surface System emits labeled sections, one list profile and an explicit empty-list helper. Inbox, matters, tasks, people, document versions, recent comparisons and time categories use the same list grammar. Comparison changes group exact before/after text into individual reading articles, without changing source or review semantics. DM preserves existing message nodes and invokes optional Flow only for a newly committed local message. Sheilta's suggested questions cannot overwrite a different unsent draft. Reading answers, conversation history and secondary tool icons use quieter materials and shared spacing. Existing approval, authorization, branding and demo notices remain intact.

Browser coverage checks section labels, draft protection and retained message identity. This is a code/behavior craft pass, not a completed pixel-by-pixel audit of all 17 routes. Connected persistence, device performance and user visual acceptance remain separate gates.
