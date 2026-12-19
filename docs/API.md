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
