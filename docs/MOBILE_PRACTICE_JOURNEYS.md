# Mobile practice journeys: customer, matter, action

Status: design proposal following physical-device feedback, 2026-12-26. Navigation preference slice is an implemented synthetic demo candidate. Creation, finance, signing, sharing and full entity search are NOT implemented by this document. Do not use real client information in the public preview.

## 1. Navigation intent and information architecture

Organize around the lawyer's task, not the department that owns a feature.

- Proposed mobile default, right-to-left: Today, Clients, Matters, Finance, Tools. Retain current defaults until owner approval; Clients is a proposed client-filtered People destination, not a second contacts database. Inbox remains reachable from Tools and contextual alerts. Today is the exception and follow-up queue.
- Sheilta is the persistent search and action entry, visually prominent above the destination bar. It is one contextual interaction system with compact discovery, full workspace, and a single conversation history. Search and suggestions are not automatically executed actions. Keep keyboard navigation, clear context, direct record opening, and a handoff that does not overwrite a nonempty draft.
- A single context-aware Create entry (not a fake destination tab) offers Client, Matter, Financial document, and other actually supported actions. A creation flow never requires leaving to another module to create a missing linked entity.
- Five configurable destination slots, with Tools reachable at all times; other destinations can be selected and reordered. Shortcuts and catalog order are separate personal preferences. Settings, keyboard-accessible move controls, defaults and recovery remain available. Only allowlisted route identifiers are persisted locally; no records or queries. No analytics-driven reordering without consent. RTL order is logical start-to-end.

## 2. One relationship model, not duplicate contacts

The current demo uses people[].matter and matter.person display strings and supports creating an unlinked generic matter only. This is not a sufficient durable relationship model. Proposed domain model:
- Party/Person/Organization: stable workspace-scoped ID, display identity and role.
- Client: an explicit party role with engagement and authorization status; a prospective contact is not automatically a client.
- Matter: stable ID, case type, owner, status and optional link(s).
- MatterParty: workspace-scoped many-to-many relationship with role (client, opposing party, representative, contact, etc.), lifecycle, uniqueness, authority and audit. A party can have multiple matters and a matter can have multiple parties. Do not infer role from a person's name.
- Use a single create/link draft with explicit commit. Server transaction validates authorization, identity, revision and duplicates, creates all requested entities and relationships atomically, and returns the resulting IDs. Do not create a placeholder customer just to satisfy a required field. Cancel without partial writes; conflict/duplicate candidates presented for review, not silently merged. Idempotency and retry must not create duplicates.

### Acceptance matrix

| Start | User intent | Expected result |
| --- | --- | --- |
| Create | New client only | Client created, no matter |
| Create | New matter only | Matter created, no client |
| Client | Create client + matter inline | Both created, linked in one review |
| Matter | Create matter + client inline | Both created, linked in one review |
| Existing client | New matter | Client preselected; matter created and linked |
| Existing matter | New client | Matter preselected; client created and linked |
| Existing client | Link existing matter | Authorized search, explicit relationship review |
| Existing matter | Link existing client | Authorized search, explicit relationship review |
| Any creation/link | Cancel or conflict | No unintended writes; retain safe draft within allowed context |
| Existing client/matter | Find documents/recent activity | Scoped results, clear entity and time provenance |

In the synthetic prototype, only generated fixture entities are permitted; before connected implementation, map to approved schema and security requirements and add cross-workspace, concurrent creation, duplicate, revocation, and audit tests. Do not ship a client relationship UI that silently overwrites an existing party.

## 3. Mobile client and matter workspace

Client screen: identity, linked matters, last authorized activity, documents and financial work. Matter screen: identity and client relationship, recent activity, documents, next steps and context-aware finance. Both have explicit shortcuts for find/search, creation/link and billing. Preserve the selected context in navigation return trails. The recent-activity view draws from a scoped, ordered projection with source/type/time/actor; no inferred or fabricated events. Empty states distinguish no results, access denied and unsupported scope without leaking record existence. Search results show identity, entity type and context; deterministic suggestions can be available without an AI model.

## 4. Finance at the point of service

From a selected client or matter (or a general action followed by an explicit selection), the quick action opens one mobile composer with context prefilled. Separate document intents:
- Payment request.
- Transaction invoice.
- Tax invoice.
- Receipt.
- Combined tax invoice/receipt when permitted for the selected issuer and actual payment status.

The existing demo only reviews a synthetic amount for two intents; it cannot issue, sign or send a financial document. Never claim success until the authoritative system confirms it. Exact document types, issuance conditions, tax/numbering rules, signature requirements and provider support require current Israeli legal/accounting validation before implementation.

Flow: intent -> issuer/client/matter, lines, currency, tax and payment details as required -> validation and document review -> explicit approval -> authoritative issue/sign operation -> verified document ID, signature status and immutable version -> recipient/channel preview -> user confirms share via email or WhatsApp. No sharing before authorized issuance/signature confirmation; retry unknown outcomes only after provider reconciliation, never duplicate issuance. A payment request is not evidence of a payment. Do not silently send through an external provider, expose an unrestricted public link, or copy confidential text into a third-party URL. Provide secure document transfer/approved native share when supported. Handle failures and revocations independently for issuance and delivery. No credentials or real attachments in the public demo.

## 5. Sheilta entry and retrieval

One compact search/action field on all primary screens, full Sheilta available directly. Modes: find existing, go to destination, prepare action, conversation. Label context and source; route direct deterministic matches without an unnecessary conversation step. Query against only authorized parties, matters, documents, activities and actions. Return from a result to the exact previous list anchor. Context changes cancel stale requests and clear protected results. Avoid browser persistence of query, result, draft or document contents. In the demo, use only fixture records. AI-generated suggestions never bypass review or authorization.

## 6. Mobile acceptance gate

Physical Android and iOS tests with native keyboard open/closed, browser bar collapse, visual viewport offset, rotation, native pinch zoom and scroll. Native accessibility zoom stays enabled; a separate optional temporary component magnification may snap back on release, but never forcibly reset browser zoom. No pull-to-refresh or navigation gesture during native pinch/pan. Test 320/390/768/1440 CSS-pixel layouts, RTL/LTR, day/night, forced colors, reduced motion, and 200% browser zoom. Text contrast at least 4.5:1 for ordinary text, and meaningful non-text state contrast at least 3:1 against adjacent background. Action is visible/hit-testable above keyboard, field remains reachable, focus survives and draft does not disappear. Treat browser automation viewport proxies and physical-device acceptance as separate evidence. No real customer deployment without applicable release gates.

## 7. Delivery sequence

P0: fix geometry, keyboard, zoom/gesture arbitration, and contrast; validate actual devices.
P1a: device-only navigation customization and prominent Sheilta entry (candidate in this branch).
P1b: relationship model + synthetic creation/link flows and client/matter workspace.
P1c: scoped lookup/recent activity in Sheilta.
P1d: contextual synthetic finance composer expanded to all document intents, before any provider integration.
P2: validated connected issuance/signing/delivery contracts with security, privacy, accounting and legal approval; no live issuance in public preview.
