# Palma craft gate — design, not decoration

Reviewed 2026-12-24. Public reference projects (guidance only, not installed or executed):
- Damir Sokolovsky, Unslop: https://github.com/heydamir/unslop — ordered critique passes and product-specific direction.
- Peter Bakaus, Impeccable: https://github.com/pbakaus/impeccable — critique, distill, responsive/accessibility audit and polish.
- Emil Kowalski, design engineering / animation review: https://github.com/emilkowalski/skills — interruptible feedback, actual geometry, fast meaningful interactions.
- Leonxlnx, Taste Skill: https://github.com/Leonxlnx/taste-skill — consistent art direction and browser evidence.

This is an original Palma-specific synthesis, not a verbatim import of third-party skill files, preset or executable. No external runtime dependency or automatic installer. Review licensing and source integrity before any future vendoring.

## Ordered screen passes
1. Task and hierarchy: name the task, the immediate next action, and secondary choices. One focal action per work region; no promotional hero in a work view.
2. Spacing and alignment: shared anchors, intentional grouping, flexible wrapping, no arbitrary extra containers. Use the existing Surface System.
3. Color and material: reserve accent for meaningful action/selection, keep reading surfaces quiet and opaque. Never remove semantic state cues just to reduce color.
4. Icons and copy: remove decoration without information; keep familiar icons where they improve recognition. Use factual counts and context, not slogans or repeated labels. Retain accessible names.
5. Type and layout: hierarchy through size/weight/spacing; avoid gratuitous cards and repeated badges; keep 48px controls and Hebrew RTL.
6. Details: check disabled, empty, error, long text, selection, focus and high contrast. Secondary actions must remain discoverable and keyboard operable.
7. Motion: animate cause and effect, not generic entrance on every element; prefer the actual live node or a single non-sensitive geometry carrier. Retarget rapid choices from current displayed geometry. No scaling legal text, no fake progress, no decorative spring on repetitive actions.
8. Verification: inspect rendered before/after, both themes, narrow and wide layouts, interrupted interaction, keyboard, reduced motion and forced colors. Use existing CI and record NOT RUN where appropriate. Never present a static score as evidence of quality.

## Palma-specific exceptions
Keep approved Palma Elastic on direct gestures, signature brand motion where context warrants it, Porcelain/Obsidian, True Black and selective satin action surfaces. Reject landing-page-specific recipes, stock photos, arbitrary typeface swaps, accent presets, imported CSS frameworks and sweeping motion bans. Native controls and privacy win over stylistic fashion.

## First application
Today: task and matter context are the focal hierarchy; remove generic subtitle and redundant kicker icon; counts live near the work queue; secondary disclosure is quieter. Continuous list: no decorative icon tiles or unnecessary elevation; maintain semantic icons and focus. Glide: same marker follows changing selection geometry. No claim of full visual audit or final user acceptance.
