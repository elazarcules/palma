# Manual deadline foundation — 4.4a candidate

Local synthetic development only. This is the first connected slice of the time architecture. A matter participant with an active owner/admin/lawyer role can record a date-only candidate with a title and a source reference. Role does not establish legal qualification. No deadline is calculated, inferred, shifted, completed or filed by the system. There is no time-of-day or time-zone inference. A manual verification is a user attestation to having reviewed the displayed source and date, not a certification of legal accuracy or proof of filing. The same authorized actor may record and verify; independent approval is not implemented.

Dates and source references are immutable in the exposed API; verification is a one-time audited transition. No correction/supersession, extension handling, owner assignment, risk status, internal work target, evidence attachment, reminder, Pulse, calendar export or external integration in this increment. Do not rely on this prototype for actual deadlines. Future correction must preserve history and invalidate derived planning, never overwrite a binding date through drag/drop or task Rewind.

Reads are matter-scoped, not workspace-wide. Explicit denies and live session checks apply. Direct table access is denied. Recording uses an actor/workspace/request UUID and exact normalized payload for retries. UI retry reference is ephemeral; closing/reloading may lose it. Keyset pages show up to 50 entries with an explicit next cursor; not a cross-page snapshot. Reads are canceled on close/context change and late results suppressed. In-flight mutations cannot be recalled. No new public demo, production or DNS changes.

Test paths: tests/matter-deadlines.sql, tests/deadlines-http.mjs. Run disposable local only. Browser/device tests and independent legal/security review remain gates.

## Future date-entry and scheduling context
[Contextual Time Picker](CONTEXTUAL_TIME_PICKER.md) defines future calendar-aware entry. The existing date-only record stays unchanged; holiday, recess and availability hints are advisory for source-recorded obligations. No new legal computation or migration in this documentation change.
