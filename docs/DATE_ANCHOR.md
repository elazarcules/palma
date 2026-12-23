# Palma Time — Date Anchor (CT extension)
2026-12-23 · UX/architecture proposal, not deployed · extends CT-01–07, Matter Blueprint, Calendar Core, Temporal Engine and Palma Time. IDs below are provisional until reconciled with the private register.

## DA-01: a date is a typed field, not decorative text
Every user-facing application date should use a shared DateField/DateChip presentation with accessible "details" and, when authorized and meaningful, "show in calendar / pin to calendar / link to matter or client". This includes custom intake fields, factual dates, document dates and deadlines. A date extracted from free text is only a candidate; preserve original text and require explicit confirmation before creating a typed record. Immutable audit timestamps and protected system metadata cannot be rewritten or exported merely because they are dates. System-internal timestamps do not need a user calendar action.

## DA-02: one source, multiple projections
A stable source_ref identifies workspace, entity type/id, field ID (not a translated label), temporal type and version. Each source retains its own canonical semantics and authorization. Calendar pins reference that source; they do not create independent events or copy sensitive titles. A single source can appear in the permitted personal/office calendar, matter chronology, client view and Today. Duplicate pin requests are idempotent per target and source. Unpinning removes the projection, never the original record. A calendar edit routes to the authorized source editor; read-only/factual/deadline pins cannot be silently dragged to new dates. If deliberately creating an independent reminder or meeting, show its own semantics, link to source, and save via the existing canonical command.

## DA-03: typed intent and precision
Reuse CT intent types: appointment, work target, binding deadline, factual event, authority event; personal/admin milestone as a non-busy informational date in a permitted calendar layer. Date-only is a civil Gregorian DATE (YYYY-MM-DD); a timed event stores UTC instant and original IANA zone; date ranges use explicit inclusive UI/exclusive end for all-day interchange. Partial dates (year/month), uncertain and approximate factual ranges preserve precision, cannot be exported as fabricated exact times. Historical facts and informational pins never reserve time; deadlines indicate obligation, not occupancy; appointments/work blocks reserve only on explicit policy-controlled action. Source literals, timezone and evidence remain available. Reject invalid dates and DST gaps; disambiguate DST folds. No auto-shifting legal dates for holidays.

## DA-04: consistent three-language presentation
Legal/audit/identifier views use DD.MM.YYYY and ASCII digits in an isolated LTR segment across he/en/ar. General date display uses Intl/CLDR with locale, calendar=gregory when showing Gregorian civil date, explicit timezone for instant, optional local numeral preference; no ambiguous US-style dates in legal contexts. Text such as weekday and relative date is supplementary; never replace the full exact deadline with "tomorrow". Use he-IL/ar-IL/en-IL as initial Israel profiles, region/timezone separately configurable. RTL reverses layout/navigation where appropriate, not the numeric legal date. Optional Hebrew/Hijri secondary calendars display independently; not alternative legal storage. Hebrew/English first release, Arabic prepared and gated.

Examples (same civil date 2026-12-23): legal 23.12.2026 in all three languages; friendly Hebrew 23 בדצמבר 2026, English 23 Dec 2026, Arabic ٢٣ ديسمبر ٢٠٢٦ (localized digit option). Compact chip may show day/month with year revealed in detail; exact year remains visible in legal-critical context.

## DA-05: interaction
Default compact inline date chip shows exact value, optional semantic label and calendar icon; activate the chip for context popover/bottom sheet. Show source, type, scope and current projection state. Actions: choose/edit exact date if authorized, pin/unpin, open calendar on that day, copy exact date, create linked reminder/appointment via explicit review. Keyboard access (Enter/Space; Escape closes; restore focus), accessible name including full date and semantic type; exact segmented entry plus accessible month grid for nearby dates; direct year/month selection for historical values. Long press/drag is optional shortcut only. In a dense table do not place multiple persistent controls in every cell: chip opens actions; 48px touch target on mobile. Show no dead buttons. Mark unavailable and missing values explicitly. Calendar layout may filter by layer and source field.

## DA-06: ACL, privacy, storage and notification
Resolve source read ACL and target calendar membership independently at every read/write. Intersection controls visibility of pin, counts, preview and export; no sensitive cross-tenant metadata, client timeline is a projection of authorized sources, not an unrestricted global dossier. In shared office calendar choose explicit scope; busy-only consent does not grant source content. Source revocation/deletion invalidates derived views, no orphan titles. No persistent legal data in browser storage; any future offline mode separately approved. Reminders are opt-in or office-policy governed where appropriate, distinct from pinning. External ICS calendar export uses explicit authorized scope, privacy preview, stable UID and RFC 5545 DATE/DATE-TIME semantics; a calendar pin does not send invites or sync automatically.

## DA-07: acceptance scenarios
- Given a factual date in a matter, when an authorized user pins it, then matter, client (when authorized) and calendar show the same canonical source; availability unchanged.
- Given a user edits the source date, then all authorized projections reflect the new version; old provenance preserved.
- Given a duplicate pin request, then one pin exists for the target/source.
- Given a verified binding deadline, when drag is attempted, then no date changes without authorized correction/review.
- Given a user loses source access, then no pin title, count, search result or client projection discloses the date.
- Given a date-only field in any timezone, then 2026-12-23 displays as 23.12.2026 in legal views; no midnight UTC shift.
- Given an ambiguous local timed instant at DST fold, then the user explicitly chooses the intended occurrence before commit.
- Given a partial factual date, then no exact date or appointment is fabricated.
- Given the user unpins a date, then source remains unchanged.
- Given source date 2026-12-23, when UI language changes, then stored value, linked ID, source and revision are identical.
- Given a typed date entry or picker, then keyboard and assistive technologies expose equivalent actions and selected date; validate he/en/ar and 320px, zoom and reduced motion.

## Delivery
1. Shared DateChip/DateField and semantic intent/format adapters using packages/language and contextual picker; synthetic examples, accessibility and pure tests.
2. Canonical source registry and scoped pin projection through server APIs, version/idempotency/ACL tests; integrate matter/client/custom fields and calendar without a competing temporal engine.
3. Reminders and authorized ICS interoperability via existing Connect; no external sync or legal calculation activation without independent gates.

References: W3C APG Date Picker Combobox https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-datepicker/ (implementation requires AT testing); Unicode CLDR date patterns https://www.unicode.org/reports/tr35/tr35-dates.html ; RFC 5545 https://www.rfc-editor.org/rfc/rfc5545.html ; Notion calendar projection from date properties https://www.notion.com/help/calendars (product pattern, not evidence of legal ACL or measured usability).
