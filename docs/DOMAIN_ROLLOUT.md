# Hi, Palma — domain decision and rollout

Decision: hi.palma.co.il is the intended user-facing application entry point, replacing the proposed app.palma.co.il. Palma remains the product name; Hi, Palma is the welcoming entry experience. The public GitHub Pages deployment is a synthetic preview only, not the connected application.

## Activate the static preview on the chosen hostname
1. Confirm control of palma.co.il and verify the domain in the GitHub account's Pages settings. Keep the TXT verification record provided by GitHub. Do not use wildcard DNS.
2. In https://github.com/elazarcules/palma/settings/pages keep GitHub Actions as the publishing source and set Custom domain to hi.palma.co.il. Check any existing record or site binding before changes.
3. At the authoritative DNS provider set CNAME host hi (hi.palma.co.il) to elazarcules.github.io. No scheme, repository path, or wildcard. Do not touch apex, MX, mail or other subdomains. If hi already has conflicting records, review rather than blindly replace.
4. When DNS checks and certificate issuance succeed, enable Enforce HTTPS. Verify the expected certificate and both HTTPS and HTTP-to-HTTPS behavior. Test the UI on the new origin, including all relative assets. Preserve the old public preview until the new host is verified. GitHub Pages handles default-domain redirects after a custom domain is configured.
5. app.palma.co.il was a proposed name; no existing redirect is assumed. If it is actually in use, plan an explicit HTTPS redirect with its own certificate at the hosting/DNS redirect service. DNS CNAME alone is not an HTTP redirect.

GitHub Actions custom publishing ignores CNAME files in source/build output. This repository intentionally does not create one or claim that the external domain configuration has been applied.

## Production cutover (not this release)
Public demo uses no real accounts, cookies or API. Connected local preview is loopback-only. Before real use, deploy a separate hardened application origin, review WebAuthn RP ID (prefer exact hi.palma.co.il unless deliberate subdomain credential sharing is required), allowed origin and Auth callbacks, host-only Secure/HttpOnly cookies, CSRF/CORS, TLS, key management, provider and tenant isolation. Credentials enrolled against another RP ID cannot be silently migrated by renaming a hostname. Do not weaken origin validation or use a broad .palma.co.il session cookie. If GitHub Pages is serving hi, cut over deliberately to the production host after validation, without leaving dangling DNS. No live client data on Pages.

External steps require authorized GitHub settings and DNS access. Do not commit verification secrets, DNS API tokens or production configuration. 
References: https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site
https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages
