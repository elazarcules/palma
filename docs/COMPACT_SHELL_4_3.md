# Palma 4.3 — Compact Shell and Contextual Identity
Approved user feedback 2026-12-20; synthetic preview scope.
## CX-01 Compact header
One row on mobile (target 57 CSS px), 61 desktop, touch controls 48 px. Brand button, current workspace selector, search and settings icons. No visible workspace heading; accessible label retained. Remove duplicate mobile rail, persistent day/night/lock/privacy buttons. Personal circle/person versus firm rounded-square/building, plus explicit name; no color-only identification. Protected mode substitutes generic icon and text, disables selector and business navigation. Future tenant marks must be validated, legible and not expose confidential identity when protected.
## CX-02 Protection and feedback
Unify discovery under privacy/security, not semantics: privacy hides content without ending session, lock means authenticated re-entry in production. Demo both are simulated. Immediate removal of old sensitive DOM, Omni review, query, recovery and pending local Grace; no exit snapshot. Disable blocked business navigation rather than simulate success. Safe brand/settings/resume controls retain selection haptics, optional motion; protected placeholder may animate only after old content removed. Generic preferences accessible while protected, no model reads. Unlock demo is not real authentication. If lock entered from privacy, unlocking retains privacy until explicitly exited. No sound or haptic from hidden/background work. Never enable a protected action merely for motion.
## CX-03 Appearance
Default system via prefers-color-scheme; changes follow system live. Explicit day/night preference stored locally, system option restores automatic. True black maintained. No top-level theme toggle. No sensitive preference persistence. Manual override first-paint behavior still requires device verification.
## CX-04 Brand reveal
No splash screen or artificial delay. On full visible page load and explicit brand press, show Hebrew wordmark briefly (1350ms including entry/exit) with clean translation toward/from palm, stable header geometry; label placed immediately below palm to avoid obscuring workspace or resizing controls on narrow screens. Cancel/restart previous animation; reduced motion static brief reveal, accessible brand name always present. No automatic repeat on navigation or polling. English localization uses Palma when available. No physical device or user study yet.
## Acceptance
Browser checks: 320/390/768/1440, no horizontal overflow, header <=65px, optical mark 24/32, workspace identity, lock/privacy hides information, disabled business controls, protected settings and brand accessible, replay, live OS theme changes, true black. Device haptics and subjective polish require real hardware. Changes limited to synthetic demo; connected UI and real lock/re-authentication separately gated.
## References
- https://developer.apple.com/design/human-interface-guidelines/launching
- https://developer.apple.com/design/human-interface-guidelines/branding
- https://www.nngroup.com/articles/visibility-system-status/
- https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions
- https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html
