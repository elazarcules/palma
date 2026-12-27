<!-- @palma-gap telemetry.product-aggregate -->
# Optional lifecycle event contract

A transport-independent, versioned schema for optional integrations. The product does not depend on an event receiver. No network transport or telemetry is enabled by this package. Self-hosted installations must remain functional with no external connection.

Only explicitly authorized integrations may emit these events, after verifying purpose, data minimization and applicable permissions. Account references are opaque UUIDs scoped to the intended receiver; they are not user identifiers. No arbitrary payload or legal matter content is permitted. Validators must enforce UUID and date-time formats, UTC timestamps and additionalProperties=false. Production implementations need authenticated transport, replay protection and retention controls. Receipt of any lifecycle event does not authorize advertising or outreach.

This is a proposed interface, not a claim that any listed feature is implemented.
