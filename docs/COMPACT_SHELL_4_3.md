# Palma 4.3 — Compact Shell and Contextual Identity
Approved user feedback 2026-12-20; synthetic preview scope.
## CX-01 Compact header
One row on mobile (target 57 CSS px), 61 desktop, touch controls 48 px. Brand button, current workspace selector, search and settings icons. No visible workspace heading; accessible label retained. Remove duplicate mobile rail, persistent day/night/lock/privacy buttons. Personal circle/person versus firm rounded-square/building, plus explicit name; no color-only identification. Protected mode substitutes generic icon and text, disables selector and business navigation. Future tenant marks must be validated, legible and not expose confidential identity when protected.
## CX-02 Protection and feedback
Unify discovery under privacy/security, not semantics: privacy hides content without ending session, lock means authenticated re-entry in production. Demo both are simulated. Immediate removal of old sensitive DOM, Omni review, query, recovery and pending local Grace; no exit snapshot. Disable blocked business navigation rather than simulate success. Safe brand/settings/resume controls retain selection haptics, optional motion; protected placeholder may animate only after old content removed. Generic preferences accessible while protected, no model reads. Unlock demo is not real authentication. If lock entered from privacy, unlocking retains privacy until explicitly exited. No sound or haptic from hidden/background work. Never enable a protected action merely for motion.
## CX-03 Appearance
Default system via prefers-color-scheme; changes follow system live. Explicit day/night preference stored locally, system option restores automatic. True black maintained. No top-level theme toggle. No sensitive preference persistence. Manual override first-paint behavior still requires device verification.
## CX-04 Brand reveal
No splash screen or artificial delay. On full visible page load and explicit brand press, show Hebrew wordmark briefly (1350ms including entry/exit) with clean translation toward/from palm, stable header geometry; replaced by bounded inline bilingual vector reveal (see approved brand refinement below). Cancel/restart previous animation; reduced motion static brief reveal, accessible brand name always present. No automatic repeat on navigation or polling. English localization uses Palma when available. No physical device or user study yet.
## Acceptance
Browser checks: 320/390/768/1440, no horizontal overflow, header <=65px, optical mark 24/32, workspace identity, lock/privacy hides information, disabled business controls, protected settings and brand accessible, replay, live OS theme changes, true black. Device haptics and subjective polish require real hardware. Changes limited to synthetic demo; connected UI and real lock/re-authentication separately gated.
## References
- https://developer.apple.com/design/human-interface-guidelines/launching
- https://developer.apple.com/design/human-interface-guidelines/branding
- https://www.nngroup.com/articles/visibility-system-status/
- https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions
- https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html

## CX-05 OmniDock and Rhythm refinement
Approved direction: labeled OmniDock, magnifier plus two horizontal action/result strokes (no AI sparkles). Mobile trigger above bottom navigation, desktop visible labeled field, existing action review remains authoritative. Short landscape icon-only fallback. Local time presentation only: morning 05–10 sunrise (no arrow), day 11–16 sun, evening 17–21 and night 22–04 lunar contour. Stable today route, unchanged work data, no automatic haptic/audio or theme change. Eight outline phases: illuminated region boundary, dashed ring for new moon, solid ring full moon, right/left crescent, half and gibbous. Direction is symbolic, not local sky orientation. Mean synodic month approximation anchored to NASA 2000-01-06 18:14 UTC (https://eclipse.gsfc.nasa.gov/phase/phases1901.html), decorative only; precise phase boundaries need ephemeris validation. No location or network required. Full workspace-name scrolling is implemented in CX-07 below. Verify mobile keyboard/dock overlap and physical icon legibility before release.

## Celestial optical detail — approved
Lunar icons add fixed, stylized crater rings exclusively within the illuminated outline. No fill, shadow, texture or crater animation. Nav 20–24px: at most one ring; under 20px none. Display 24–47px: up to two rings; 48px+: up to three, always limited by geometric clearance. New moon has no craters. Shared rhythm.mjs defines the same topography and filters by illuminated region; the home heading uses a 32px display icon and both navs use simplified icons. Crater placement is decorative, not an accurate map of named lunar features. Unit checks verify all phases and sampled containment; physical optical legibility and browser CI remain required.

## Approved Optical Materials 2.0 and Privacy Mosaic
See [Optical Materials 2.0](OPTICAL_MATERIALS_2_0.md) for approved selective opaque recipes, optical budget, experimental gates and CX-06. Privacy replaces content with synthetic fixed geometry; lock remains separate. Never blur or capture original protected content. Synthetic preview only; real authentication and server security gates unchanged.

## Brand and appearance refinement
See [Brand and Appearance 4.3](BRAND_APPEARANCE_4_3.md) for the default opaque materials, user-visible display settings, custom bilingual SVG wordmarks and contained reveal.

## CX-07 Full workspace identity
Replace truncating native select with a 48px identity/picker button, single-line locally scrollable current name and native accessible dialog. No ellipsis, wrapping or looping marquee; long names may be partially visible until scrolled. The dialog provides larger full-name scroll regions and explicit selection buttons. Header and logo geometry stay stable. Personal circle/person and firm square/building preserved. Use synthetic long firm name to verify narrow layouts. Protected state clears name and dialog content, closes chooser, disables picker and reset; no names in hidden dialog. Browser assertions cover keyboard Escape, full string, scroll reachability at 320px, no page overflow, privacy clearing and workspace isolation. This is a demo implementation, no live tenant directory.

## CX-08 Physical-device feedback — 2026-12-21
Reference-derived filled bilingual wordmarks and thicker optical palm. Brand slot returns to 48px when wordmark hides; workspace flexes into freed width. No below-header popup; no main-content reflow. Unified workspace surface. Confirmation review appears above generic suggestions, which are hidden during confirmation; focus the heading without jumping to the action, reset panel scroll, remove obsolete recovery notice. Selective opaque optical polish in display settings and navigation; no ambient glow or real blur. Browser tests assert reclaim, containment, RTL and mobile review scroll/focus. Physical device approval still required.
