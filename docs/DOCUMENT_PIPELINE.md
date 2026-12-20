# Document Intelligence 3.2a — storage and version foundation

Development only. This is not a functioning OCR, malware scanning or document comparison service.

1. Create a document resource via the 3.1 RPC.
2. A participant with can_share reserves a version (PDF, DOCX, PNG, JPEG; max 25 MiB; 15 minutes). The server allocates a unique immutable path and sequential version number.
3. Upload once to the private palma-documents bucket (upsert=false) using the user's session. No direct updates/deletes; no signed URLs issued by the application.
4. Finalize the reservation. Size/type metadata is checked; bytes remain quarantined. A scan job is queued.
5. A future isolated trusted worker reads the bytes, verifies file format, size and digest, scans malware and calls palma_record_scan as service_role. Only then is the version ready, and an extraction job is queued. Failed scans leave the file rejected and inaccessible to users.
6. A future extraction worker will create source-linked text/OCR artifacts, followed by comparison.

## Limits / review gates
- RLS tests operate on storage.objects metadata, with a synthetic privileged scan result; they do not upload/download real bytes or exercise Storage HTTP. Verify actual HTTP operations, signed-URL behavior and revocation before pilot. Never distribute long-lived signed URLs.
- Document bytes and version metadata are limited to active, non-denied matter participants. External read grants remain metadata-only in this increment. Introduce an explicit download permission and version scope before allowing external document review.
- The service-role scanner contract is a privileged attestation interface, not proof of a scan. No worker, OCR, comparison, queue dispatcher, orphan cleanup, scanner credentials, malware sandbox, timeout or worker audit trail has been implemented. Do not connect real data. Service-role keys must stay server-only.
- No client app, real Auth HTTP tests, production deployment or version deletion/retention workflow yet. Before production, implement retry/idempotency for reservation, quotas, expiry cleanup, content scanning, immutable worker access, concurrent revocation tests and auditable retention.
- File names are generated IDs; the content type supplied by the client is not trusted. Never render unscanned data.
- Existing grant lifecycle and membership administration limitations from 3.1 still apply.
