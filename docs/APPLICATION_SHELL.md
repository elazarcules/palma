# Palma Application Shell 3.4 — synthetic interactive preview

No server, live authentication, file upload, real legal data or network calls. The browser stores synthetic fixtures only in memory, with two separate demo workspaces. Refresh resets state. The preview uses the actual OmniSurface capability and context modules and the reviewed execution adapter with a synthetic RPC transport. The local comparison aligns fixture clause IDs, not original documents or the Python comparison worker. No sharing, OCR, AI, deadline calculation or legal interpretation is performed.

Screens: Today, Inbox, Matters, Matter detail, Create synthetic matter, Documents, Comparison, Tasks, People, Time, Tools and Help. Five mobile destinations; other surfaces accessible via Tools and OmniSurface. Responsive RTL, true-black dark canvas, keyboard focus, reduced motion, text labels and synthetic privacy/lock states. No claim of WCAG conformance, real authentication, server privacy or full multi-device continuity.

Run the static demo build and serve dist over HTTP. Eight model tests use the existing reviewed action adapter. Browser E2E coverage is introduced separately in CI. GitHub Pages must be enabled using GitHub Actions in repository settings; no custom domain configured. Existing backend, storage/scanner and Auth integration remain production gates. Never connect this preview to live data.
