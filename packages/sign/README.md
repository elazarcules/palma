# Palma Sign reference domain
Private engineering increment; see docs/PALMA_SIGN_PRIVATE.md.
Run node --test packages/sign/*.test.mjs (Node 22).
Policy and envelope modules are pure server-side reference code with synthetic fixtures. They do not authenticate, authorize real operations, persist state, verify PDF signatures, send invitations, consume proofs, or perform actual signing. Use server-derived trusted inputs only; never expose these modules as public endpoints. Real policy, RLS, transaction, independent PDF verification and counsel gates remain open.
