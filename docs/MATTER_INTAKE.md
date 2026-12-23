# Connected client intake (4.0c.1 candidate)

Local synthetic development only. Intake creates a matter and its client display name in one transaction. The name is scoped to the matter; no global client search/deduplication, contact directory, identity verification, conflict check, engagement agreement, client portal or legal onboarding completion is claimed. Existing matter creation without intake remains available. Only a current owner/admin/lawyer can create an intake. Existing participant/deny rules protect reads, including against nonparticipant administrators and object-only guests. No client-side service identity. Audit events record IDs and actions, not names.

The same actor/workspace/request UUID and same normalized payload return the existing matter. Reusing a request with different input fails. The local browser retains one request in memory for retry with the same details during its session; reload, logout or changed input can lose that retry reference. No persistence or automatic retry. This is not business-level deduplication. In-flight writes cannot be recalled. Workspace response remains bounded and may omit entries; no claim of complete list. No client names are added to OmniSurface search in this increment.

Test paths: tests/matter-intake.sql (rollback fixtures), tests/intake-http.mjs (disposable real Auth and gateway), plus existing core tests. CI is required; no production approval. Independent of the document-upload increment; reconcile the gateway when merging parallel branches. No DNS, production or public demo changes.

## Proposed configurable intake extension
See [Matter Blueprint](MATTER_BLUEPRINT.md) and [Palma Fields](ADVANCED_FIELDS.md). No change to existing local intake RPC or ACL. Template/version/draft/recipe contracts proposed; no runtime yet.
