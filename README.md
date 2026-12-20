# Palma — Hi, Palma

Legal workspace development project. **Intended application entry point: https://hi.palma.co.il/**. Custom-domain activation requires DNS and GitHub Pages settings; see [domain rollout](docs/DOMAIN_ROLLOUT.md).

## Public preview
[GitHub Pages synthetic demo](https://elazarcules.github.io/palma/). Static, no real accounts or legal data. Build with Node 22:
```sh
node --test packages/omnisurface/engine.test.mjs packages/omnisurface/context.test.mjs apps/demo/model.test.mjs
node scripts/build-demo.mjs
```
Serve dist locally. Only the allowlisted static build is published by the Pages workflow.

## Connected local preview
See [Connected MVP](docs/CONNECTED_MVP.md). Run only on a disposable local Supabase stack with synthetic accounts. Never link the development stack to production. The local server is not the public Pages application.

## Backend and security
PostgreSQL RLS, document versioning, integrity digests, WebAuthn references, step-up, credential lifecycle, recovery, document pipeline and OmniSurface are under development. See [security](docs/SECURITY.md), [recovery](docs/SECURE_RECOVERY.md) and [release notes](docs/RELEASE_3_4_1.md). Passing fixture tests is not production certification. No real legal data, secrets, or service-role credentials may be published.

## Project integration
[Implementation and verification map](docs/PROJECT_INTEGRATION.md) separates the planning baseline, synthetic demo, local connected MVP and production release gates. The connected preview is 4.0a; no production readiness is implied.

## Experience and recovery roadmap
[Palma Experience 4.2–4.5](docs/EXPERIENCE_4_2.md): approved Flow, Touch/Sense, Rewind and opt-in Grace, plus phased PWA and native integration. The first slice is synthetic task Undo/Redo and local delay, persistent navigation and connected loading UI. It is not durable server scheduling or production PWA.
