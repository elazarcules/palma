# 3.4.1 Integration candidate

Main contains the interactive synthetic 3.4 shell, OmniSurface, document comparison and pipeline, credential lifecycle and prior security foundations. This change ports recovery from the divergent branch, preserves migration 006 (document pipeline) and 007 (search), and adds 008. Test fixtures are updated to actual session rows. Worker source reads are denied during full quarantine. This is an integration candidate until CI passes.

Deployment scope: only static synthetic demo built by scripts/build-demo.mjs. Pages must be enabled with GitHub Actions as source; automatic workflow cannot enable repository administration. No production database or live Auth, file upload, OCR worker, service keys, real user data, or DNS configured. Never deploy the synthetic demo as a commercial legal service. See component docs for production gates. No claim of full security or accessibility certification.
