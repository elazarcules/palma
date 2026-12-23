# Palma Finance — F1 placement preview
User requested an early visible UI before implementation of the financial engine. Synthetic static demo only. Related proposed architecture PR #69; this independent placement slice does not adopt its pending database/provider decisions.
- Desktop rail: כספים; mobile: כלים → כספים · תצוגת דוגמה, existing five bottom navigation items unchanged.
- Matter view: contextual placement for financial summary, explicitly not linked to a real or synthetic case balance; opens common Finance view.
- Four navigable views: סקירה, הכנסות וגבייה, הוצאות, דוחות ותקופות. Overview metric slots use —, never an invented zero or amount. Review queue shows categories, not fabricated counts or pending work.
- Document intent composer opens a read-only preview of fields; no input, financial writes, storage, tax numbers, invoice issuance, payment, upload, OCR, provider calls or external navigation. Trust is informational only, not an available capability. Protected shell removes finance content in privacy/locked modes; demo is not authorization evidence.
- Shared design tokens and true-black support, RTL, responsive 320px, keyboard navigation, no persistent animation. Browser smoke assertions added for navigation, absence of inputs, placeholder values, lock and mobile layout.
- Next F1 iteration: user visual review; then synthetic typed money model and source-linked draft with tests, after finance architecture review. No production approval or change to existing accounting/time data.

Reconciled 2026-12-23 with merged PF architecture and DX-03a: retain scoped matter contextual disclosure and Time/Capture; finance placeholder remains read-only and separate from actual matter financial data.
