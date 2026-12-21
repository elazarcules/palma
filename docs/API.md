# RPC contracts (development)

Use an authenticated Supabase session with confirmed email. Read public tables through RLS; never use service_role in clients.

| RPC | Parameters | Result |
|---|---|---|
| palma_bootstrap_personal | none | workspace UUID |
| palma_create_workspace | p_name, p_kind (firm/project) | UUID |
| palma_create_matter | p_workspace, p_title | UUID |
| palma_create_resource | p_workspace, p_matter, p_kind, p_title, p_assignee optional | UUID |
| palma_invite_object | p_workspace, p_resource, p_email, p_action, p_days | grant_id, invitation_token (sensitive) |
| palma_accept_invite | p_token | resource UUID |
| palma_revoke_grant | p_grant | void |
| palma_complete_task | p_workspace, p_resource | boolean (changed) |

All input IDs are untrusted. No client-supplied actor. Workspace IDs scope every object operation. Errors with SQLSTATE 42501 indicate authorization denial; do not expose internal errors verbatim to end users. Mutation confirmation, retry and rate limiting are still application-layer work.

## 4.3.1 local connected partial reads
POST /api/workspace-core {workspace}: authorized workspace metadata, matters, resources. POST /api/workspace-versions {workspace}: authorized ready version metadata. Each independently authenticates and checks workspace visibility using the same user-token RLS, bounded responses and no-store. Neither mutates data. The original combined /api/workspace remains available. Parallel responses are not a transactional snapshot; version selection and any execution still require existing server checks. No persistent cache or production rollout.

## 4.3.2a local task compensation reference
POST /api/task-action {workspace,task,operation,command,revision,parent?} calls palma_task_action. command is complete, undo or redo. A fresh UUID identifies each intended command; reuse only identical parameters when reconciling uncertain delivery. complete has no parent; undo references a committed complete/redo, redo references a committed undo. Returns state committed with operation, resulting revision/status and replayed boolean, or state conflict. A replay is a historical receipt, not current state. Read the core again before further actions. Current assigned participant only; server-derived actor and current authority required even on replay. POST /api/task-history {workspace} returns up to 50 own authorized committed receipts and current revision-match flag. Both use no-store and local user-token RPC; no private journal direct grants. Existing complete-task remains unchanged and is not automatically retroactively reversible. All resource updates advance revision. No server scheduling, connected UI wiring or production deployment in this slice.
