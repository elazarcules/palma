# CX-12 — Attention & Shell conformance, 2026-12-22
Reviewed public product contracts APPLICATION_SHELL, COMPACT_SHELL_4_3, ADAPTIVE_DOCK_2_0, WELCOME_PEOPLE_MESSAGES, EXPERIENCE_4_3, MOTION_PHYSICS_COMPONENTS, OPTICAL_MATERIALS_2_0, PROJECT_INTEGRATION and current demo implementation. User requested mobile settings relocation, distinct notifications/DM and conformance. This is a targeted public-repository review, not certification of the full private product register or native implementation.
 
## Decisions
- Keep five stable navigation anchors: Today, intake, matters, people, tools. Header holds recognizable bell (professional events), conversation bubble (unread threads), workspace and brand. No sixth tab. Desktop preserves central command and existing settings access. Mobile Settings moves to labeled contextual shortcuts + existing Tools. Protected mode exception retains settings for recovery/preferences; hide both attention controls, clear counts and dialog DOM immediately. No real identity/auth claim.
- In-app notification read and task completion are different operations. Opening a list does not mark everything read. Individual mark-read or opening the related authorized route updates only the corresponding event. DM count = unread conversations, not messages. Opening a thread marks that fixture read. No duplicate bell count for DM, no count for intake. Neutral/accent quiet badge, cap display 99+, empty zero, accessible name includes exact count; status also in list, no color-only indication. No automatic popover, animation, sound or vibration on arrival. Existing Sense optional on explicit open only. Native push, badges, legal deadlines, invitation and security urgency separately policy-gated. No sensitive lock-screen payloads.
- In this WPM-A0 slice, scoped synthetic fixtures only; dialog/sheet native modal and close/Escape, clear on render, protection, visibility and responsive transition. No fake composer or send, presence, realtime, notification permission, persistence or actual delivery. DM entry from People too. No commercial data. Do not ship fake counts in production.
- Material recipe: opaque surface, accent only on active/read indicators, 48px controls, reduced motion, 320/390/768/desktop RTL; preserve brand reveal and desktop command. No new dependency.
 
## Conformance / evidence
| Contract | Current status | Remediation / remaining gate |
|---|---|---|
| Application Shell 4.2 settings under Tools vs CX-01 top settings | Divergent | Mobile moved to labeled shortcuts; Tools remains; desktop retained and protection exception documented |
| WPM-16–23 People/DM & 5 tabs | Partial | Synthetic separated entry, no actual DM/identity/ACL yet; W1–W7 required |
| Intake vs communications | Clarified | Intake remains documents, bell events, DM separate; no duplicate counts |
| Optical/Sense/Flow and CX-09/10 geometry | Partial | shared recipes and existing motionEnter; regression tests, physical/AT validation pending |
| CX privacy and lock | Synthetic | hide counts and clear content; actual auth, ACL and session revocation required |
| Time & motion | Demo | MOT-11.1 compact & pull ladder merged; no production cache wipe; PT-B connected and native gates separate |
| Connected UI and private register | Not verified | port same shell contract after Auth, scope and delivery gates; reconcile private requirements separately |
| MOT identifier collision | Found | Feature-specific labels TIME-DIAL / PULL-LADDER used as aliases; preexisting MOT-10–12 generic contracts remain intact; do not renumber historical references |
 
## Future architecture gates
Canonical event ID + actor/tenant/object ACL + recipient read cursor; event type and urgency separate; deduplicate deliveries, batch low priority, quiet hours and mute, explicit channels/opt-in; notification read != task/legal acknowledgement; no deadline dismissal or irreversible action via notification. DM actor/conversation cursor and revocation, safe opaque routing with reauthorization, generic native push, no content on lock screen. Keep Palma Time Live separate from unread counts; a live timer is state, not a new notification each second. Real implementation needs outbox, push/realtime reconciliation, bounded pagination, cross-device read receipts, accessibility and threat review. Test discovery of settings, bell vs DM interpretation, unread state and missed critical events with 8–12 exploratory legal users; compare single bell with tabs vs two controls; target first-attempt success >=90% in prototype tasks (hypothesis, not measured). Measure no horizontal overflow, 48px targets, search usability, error/attention cost. 
Research: https://developer.android.com/develop/ui/views/components/appbar/actions ; https://developer.apple.com/design/human-interface-guidelines/notifications/ ; https://www.nngroup.com/articles/icon-usability/ ; https://www.nngroup.com/articles/push-notification/ ; https://www.w3.org/WAI/WCAG21/Understanding/status-messages . 
Tests: packages/design-system/attention.test.mjs, apps/demo/attention.browser.test.mjs, existing browser suite. Actual devices and AT pending. 

## CX-13 compact Rewind and demo status
See [CX-13](COMPACT_REWIND_STATUS.md). Conditional quick Undo/Redo next to attention controls, narrow fallback in status line; Grace remains separate. Compact demo disclosure, mobile explicit refresh in shortcuts.
