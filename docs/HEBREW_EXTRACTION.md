# Palma 3.2b — local extraction worker

This increment adds an offline Python reference worker, not a production queue consumer. On Linux, install Python 3, ClamAV with current signatures, Poppler utilities, Tesseract with heb+eng models. Run only inside a dedicated no-network, non-root sandbox with read-only input and bounded scratch space. Do not process real client data.

```sh
python3 workers/documents/extract.py synthetic.pdf result.json
```

The CLI has no scan bypass. It makes a private bounded snapshot, checks file signature, calls ClamAV (fails closed on error or positive result), extracts PDF text by page with OCR fallback on text-empty pages, OCRs images, or parses DOCX main-body paragraph text without unpacking files. Output contains SHA-256, byte count, MIME, page or paragraph locator, extraction method and review flag. The output file is exclusive and mode 0600. It is sensitive; never commit it or log text.

Limits: 25 MiB input, 20 PDF pages, 2 MiB extracted text, bounded ZIP entries/expanded size, process CPU/memory/file caps and timeouts. These limits are defense-in-depth, not a sandbox. The worker must be isolated from network, secrets and other tenant files. The PDF fallback will miss image-only text on pages with some embedded text; DOCX extraction does not reconstruct tracked changes, footnotes, headers, embedded content or full layout. OCR has no legal accuracy guarantee. No geometry/confidence, source bounding boxes or comparison yet.

Tests exercise synthetic DOCX and provenance, fail-closed scanner adapter via mocks, input limits, real Hebrew Tesseract smoke test. The scanner itself is not validated in CI; no ClamAV database or malware sample is needed. Before real use: pin versions and review licenses (including distribution implications), verify fresh scanner signatures and scanner size/depth settings, add real safe scanner integration tests, sandbox and queue worker, real PDF and Storage API tests, immutable artifact persistence with per-version access, audited service identity, cleanup, concurrency/retry and revocation. Never call the privileged scan RPC on a mocked result. The reference worker does not call that RPC or store files in Supabase.
