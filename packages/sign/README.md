# Palma Sign reference domain
Private engineering increment; see docs/PALMA_SIGN_PRIVATE.md.
Run node --test packages/sign/*.test.mjs (Node 22).
Policy and envelope modules are pure server-side reference code with synthetic fixtures. They do not authenticate, authorize real operations, persist state, verify PDF signatures, send invitations, consume proofs, or perform actual signing. Use server-derived trusted inputs only; never expose these modules as public endpoints. Real policy, RLS, transaction, independent PDF verification and counsel gates remain open.

## Central trust integration (v2)
The reference signing policy now calls packages/trust for step-up, assurance and proof lifetime. It checks signer principal, canonical envelope snapshot SHA-256, document and intent SHA-256, policy revision and policy-required minimum PAdES profile first. The trust operation is bound to the hash of the exact versioned domain binding, and to the provider and credential for personal cryptographic profiles. No old v1 proof is accepted by v2; neither version has a deployed proof store. A verified PAdES result below the pinned minimum is not completion. The trusted server must resolve those inputs, verify the actual proof, atomically consume it and recheck state; this module does not perform those steps. External signers, issuer seals and durable signing remain outside this increment.
