# MOT-10 — Palma Growth

Branded loading state for unknown destination geometry (startup, authentication handoff, first workspace bootstrap). Keep skeletons for known document/card/list geometry and inline controls for local operations. Initial integration: demo startup only; connected preview retains its existing local skeletons. Do not replace local busy states indiscriminately.

- Canonical geometry: mark-32.svg; split into the five existing path segments, exact 32×32 viewBox, 3.6 round strokes. 88 CSS px; accent token, canvas token, muted 14px Hebrew status; True Black supported.
- Waiting: 700ms trunk from bottom to top; lower branches start at 400ms, upper at 500ms, 650ms growth. Crown remains intentionally incomplete. This is an indeterminate state, not a measured percentage. No fake percentages or repeated reset loop.
- Ready: immediately release application content and hide semantic status. If visible for at least 120ms, resolve the actual in-flight stroke state within 180ms in a decorative, pointer-transparent overlay; fade 120ms; interaction dismisses it immediately. Fast paths, failed/recovered boots, background tabs and reduced motion skip completion.
- Reduced motion: static incomplete crown and accessible status; no exit. Forced colors use CanvasText. No sound/haptics, external assets, animation libraries or sensitive content snapshots.
- Recovery: after 6s announce continued loading once, after 15s show the existing reload action; error is never portrayed as success.
- Browser acceptance: gated module graph, incomplete waiting crown, true-black canvas, ready content immediately available, no persistent overlay, reduced-motion static state; existing atomic-release and startup error/retry tests remain.
- Future reusable usage: mount the same five-path SVG and CSS classes; only resolve on a trusted readiness event. If a workflow has real progress, specify an explicit mapping in a separate integration; do not interpret waiting animation duration as progress.
