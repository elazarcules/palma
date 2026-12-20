# Crypto agility 3.2b.1 — integrity first

Policy palma.integrity.v1: SHA-256 for interoperability, SHA-512 and SHA3-512 for independent family coverage. Verify all required digests on exact bytes. No strength addition or claim of quantum-proof security. Hashes alone do not establish signer identity, timestamp or confidentiality. Record algorithm and policy per digest; old rows remain legacy.sha256. No automatic historical re-attestation. Migration of existing evidence requires independently trusted originals and verification before upgrade. Future policy versions need reviewed schema and verifier changes, not user-selectable algorithms.

Worker uses Python hashlib, output schema palma.extraction.v2. Database service-only scan RPC v2 requires all three digests for new ready versions and atomically stores them. The legacy service RPC is revoked. The worker is still offline; no trusted storage/scan bridge exists. Synthetic database tests do not prove byte authenticity. Privileged callers remain a trust boundary. Protect manifests with authenticated evidence and external timestamps/signatures in a later release.

Broader PQ migration gates:
- Inventory TLS, identity/session tokens, encryption at rest, backups, exports, integrations, certificates and signing.
- AES-256-GCM for new application envelope encryption where appropriate, unique nonces per key, authenticated context, managed keys, rotation and recovery. Do not improvise cryptography.
- Test supported hybrid TLS key establishment (e.g. X25519MLKEM768) across clients, edge, origin and provider links. Verify negotiated groups; define no silent downgrade for required profiles. ML-KEM is key establishment, not file encryption. Select parameter sets using threat model and supported standards, not maximum size by default.
- Evaluate ML-DSA and SLH-DSA for evidence signatures using established implementations; interoperable signed manifests, trusted timestamps and long-term validation. No claim of legally recognized electronic signature without jurisdiction-specific review.
- Vendor capability and key lifecycle review, independent security review, restore tests, compliance, and end-to-end verification before any post-quantum security claim.

References: NIST FIPS 203/204/205, NIST CSWP 39 update 1, OpenSSL 3.5 documentation.
https://csrc.nist.gov/projects/post-quantum-cryptography
https://csrc.nist.gov/pubs/cswp/39/upd1/considerations-for-achieving-crypto-agility/final
https://docs.openssl.org/3.5/man3/SSL_CONF_cmd/

No live data, PQ TLS, KMS, encryption or signatures are deployed by this change.
