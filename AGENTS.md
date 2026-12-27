# Palma agent guidance

For any user interface, design, UX, accessibility, animation, gesture, layout, responsive behavior or frontend polish task, read and apply [.agents/skills/palma-fluid/SKILL.md](.agents/skills/palma-fluid/SKILL.md) and its relevant references. Use the repository's existing design contracts and actual rendered UI as evidence. The skill applies to new and existing screens; it is not authorization to change unrelated behavior.

For frontend design and motion work, also read [.agents/skills/palma-design-engineering/SKILL.md](.agents/skills/palma-design-engineering/SKILL.md) to coordinate external design skills when available. The external skills are optional until installed and verified; palma-fluid remains authoritative. The developer bootstrap is `bash scripts/install-design-skills.sh` (explicit invocation only).

For all work, follow [project integration and verification](docs/PROJECT_INTEGRATION.md), [integrated roadmap](docs/INTEGRATED_IMPLEMENTATION_ROADMAP.md), relevant domain requirements, security and release gates. Do not use real legal data in synthetic previews or publish private requirements. Report exact implementation and test evidence, with untested gates explicit. Do not imply deployment, native support or production readiness from a design change.

For every pull request, fill in [.github/pull_request_template.md](.github/pull_request_template.md). GitHub does not apply it to pull requests opened through the API, so copy it into the body. Leave the "החלטה" section unchecked: only the owner fills it in. See [pull request review](docs/PR_VISUAL_REVIEW.md).
