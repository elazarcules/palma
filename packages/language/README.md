# Language foundation (initial slice)

Shared pure runtime for future connected and synthetic adapters. Hebrew and English are the initial release targets; Arabic has metadata only and is deliberately not selectable. The sample catalog is not a fully translated UI or a reviewed legal glossary. All existing screens remain unchanged by this slice.

- Use stable keys, textContent (not innerHTML), explicit direction metadata and isolated parameters.
- Account preference first, then office preference, then pre-login device hint; no legal content in browser storage.
- Civil legal dates use DD.MM.YYYY and ASCII digits without timezone conversion. General instants require a timezone and locale.
- Fallback reports only language/key (never content or parameters). Missing/invalid keys fail explicitly.
- Further work: typed catalog generation, complete plural/placeholder validation for every added message, catalog migration, language preference API, first-paint localization, approved legal terminology, accessibility and real-device tests. No production release of an incomplete catalog.

Run: `node --test packages/language/runtime.test.mjs`.
