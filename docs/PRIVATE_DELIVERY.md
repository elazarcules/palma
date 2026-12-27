# Private repository delivery
27.12.2026. Operational remediation proposal. Repository visibility verified private. Pages was disabled at review (has_pages=false); no claim of active public deployment. Do not expose the connected gateway or turn the repository public to recover a demo.

## Build and review
- The historical "Palma public synthetic demo" workflow now builds an authenticated Actions artifact named palma-static-demo on each main push, even documentation-only changes. Only the explicitly assembled synthetic dist is uploaded. Do not download or publish a source archive. Artifacts expire after 14 days. Keep the old workflow name for existing tooling.
- Browser and RLS on the exact build SHA are independent gates. A green build alone is not approval or deployment. The demo and the connected local environment remain separate.
- PR visual review uses an authenticated artifact and local report.html; no raw URLs or new custom screenshot refs. Previously published screenshots and git history cannot be assumed recalled by making the repository private.
- The private signing architecture remains under docs/, not in dist. Real legal data, credentials and server-side code must never be included in a preview.

## Private staging (existing loopback service)
Use the Actions run ID of a successful main/testing push or workflow_dispatch build, not a PR build. Check that browser and DB workflows passed on that same branch and SHA. From the owner's authenticated desktop/terminal:
```sh
gh auth status
bash infra/deploy-staging.sh USER@HOST BUILD_RUN_ID
ssh -N -L 4180:127.0.0.1:4180 USER@HOST
```
Open http://127.0.0.1:4180/ while the tunnel is active. Use a dedicated non-root SSH account on the approved staging host. Script validates artifact contents, digest, exact revision, and loopback health; retains previous release for rollback. It now accepts the two text-file basenames produced by the demo (robots.txt and RUBIK-OFL-LICENSE.txt). Never supply a production host. No SSH access, host selection or actual deployment is implied by this change.

## Optional Pages
Off by default, independent of private build. Owner must explicitly authorize publication of synthetic preview and configure GitHub Pages, source GitHub Actions, supported plan/visibility, and repo variable PALMA_ENABLE_PAGES=true. Public Pages can be publicly readable even from a private repository depending on configuration; no confidential material. The public live verifier only runs when opt-in is enabled. Its default URL is the prior GitHub Pages origin; a separate reviewed configuration change is needed for another host or a private authenticated site. Check actual deployed revision and assets; domain DNS/TLS are independent gates. Marketing production publishing still requires editorial approval. Do not claim deployment from a skipped job.

## Repository governance
Main was reported unprotected at review. Configure required checks/branch rules and owner review in GitHub settings; review path-filtered checks before making them required, and consider a consolidated always-running gate. The connected GitHub tools do not provide settings administration. Owner-authored PRs cannot receive a formal approval from their own account; owner consent and merge evidence are distinct from independent review. No change to branch protection or external infrastructure was performed.
