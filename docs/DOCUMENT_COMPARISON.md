# Palma 3.2c — deterministic document comparison reference

Development only. Stacked on credential lifecycle 3.2b.4; no prior security changes are removed.

Run on two local extraction v2 JSON artifacts created from synthetic documents:
```sh
python3 workers/documents/compare.py old.json new.json comparison.json
```

The comparison validates schema, all three versioned digest formats, consistent source length and block locators. It does NOT verify original bytes or authenticate the artifact. The canonical artifact SHA-256 is a correlation identifier, not a signature. Before persistence or use in an AI workflow, bind both artifacts to trusted immutable version IDs, verify all required original-byte digests through the trusted worker path and authorize both sources on each read. No server access, worker bridge or client UI is introduced here.

Exact Unicode token sequence comparison retains whitespace, punctuation, direction controls, combining marks and block boundaries. Common edges are trimmed, and SequenceMatcher runs without autojunk over the bounded remaining region. Diff spans contain original extracted text, zero-based Unicode code-point offsets, block indices, original page or paragraph locators and extraction method. Insert/delete empty ranges are valid. Output is deterministic; alignment is not necessarily the shortest edit script and moved text may be represented as insert/delete. Source blocks with identical token sequences can still differ in location, method, formatting, original bytes, hidden text or OCR quality.

Flags: digit sequences, punctuation, direction controls and whitespace/boundary-only edits. These are signals to prioritize human review, not determination of changes to a particular legal obligation, amount, date or party. Never present an empty diff as proof that originals are identical. No visual-layout diff, tracked-change reconstruction, clause alignment or legal AI interpretation in this increment.

Resource limits: 6 MiB per input JSON, 2 MiB extracted text, 10,000 blocks, 24,000 tokens and 8 million product of unmatched token counts. These are conservative reference limits, not a security sandbox. Large comparisons fail closed instead of silently truncating; use smaller authorized sections. Run with OS isolation, time/memory limits and no network. Output contains confidential snippets and is created exclusively with mode 0600; failed writes may leave a partial output, which must never be treated as successful.

## Next
1. Durable extraction artifacts tied to verified original versions, isolated scanner and processing queue.
2. Authorized comparison jobs and result storage; re-evaluate both source permissions before retrieval, search, AI, export and guest review.
3. Real mixed Hebrew/English PDF and DOCX benchmark, tables and OCR confidence/geometry; no original-format fidelity claim.
4. Clause matching, structured legal-entity change hints, visual accessible diff (RTL and mixed bidi), source jump, human review and explicit AI handoff.
5. Storage HTTP, real authentication, concurrency, worker lifecycle, quotas, deletion and production security review remain open.

Tests use synthetic text, reconstruction, source offsets, exact digits, Unicode and bidi, block boundaries, integrity-schema rejection, work bounds and exclusive output. They do not validate extraction accuracy or actual original-file comparison.
