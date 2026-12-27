#!/usr/bin/env bash
set -euo pipefail
# Explicit developer bootstrap; never run automatically in production or CI.
cd "$(git rev-parse --show-toplevel)"
mode="$(printf '%s' "${1:-both}")"
case "$mode" in both|codex|claude-code) ;; *) echo 'Usage: bash scripts/install-design-skills.sh [both|codex|claude-code]' >&2; exit 2;; esac
command -v npx >/dev/null || { echo 'Install Node.js >=22.20 first.' >&2; exit 1; }
node -e 'const [a,b]=process.versions.node.split(".").map(Number); if(a<22 || (a===22 && b<20)){console.error("Node.js >=22.20 is required");process.exit(1)}'
if [[ "$mode" != codex ]]; then command -v claude >/dev/null || { echo 'Claude Code is missing. Install it or choose codex mode.' >&2; exit 1; }; fi
agents=()
if [[ "$mode" != claude-code ]]; then agents+=(codex); fi
if [[ "$mode" != codex ]]; then agents+=(claude-code); fi
verify_skill() {
  local name="$1" path
  path=".agents/skills/$name/SKILL.md"
  [[ -s "$path" ]] || { echo "Missing $path" >&2; return 1; }
  grep -Eq "^name:[[:space:]]*$name[[:space:]]*$" "$path" || { echo "Skill name mismatch: $path" >&2; return 1; }
  if [[ "$mode" != codex && "$name" != frontend-design && "$name" != palma-design-engineering ]]; then
    [[ -s ".claude/skills/$name/SKILL.md" ]] || { echo "Claude skill path missing: $name" >&2; return 1; }
  fi
  echo "PASS file/name: $name"
}
echo '[1/4] Taste Skill'
npx skills add https://github.com/Leonxlnx/taste-skill --skill design-taste-frontend -a "${agents[@]}" -y
verify_skill design-taste-frontend
echo '[2/4] Anthropic Frontend Design'
if [[ "$mode" != codex ]]; then
  claude plugin install frontend-design@claude-plugins-official --scope project || {
    echo 'Check the official marketplace: claude plugin marketplace add anthropics/claude-plugins-official; then rerun.' >&2
    exit 1
  }
  plugin_list="$(claude plugin list)"
  printf '%s\n' "$plugin_list"
  grep -Fq 'frontend-design@claude-plugins-official' <<<"$plugin_list" || { echo 'Plugin not listed' >&2; exit 1; }
  echo 'PASS plugin listed; confirm enabled status and /frontend-design:frontend-design in a fresh Claude session.'
fi
if [[ "$mode" != claude-code ]]; then
  npx skills add https://github.com/anthropics/claude-plugins-official/tree/main/plugins/frontend-design/skills/frontend-design --skill frontend-design -a codex -y
  verify_skill frontend-design
fi
echo '[3/4] Emil Kowalski'
emil=(apple-design emil-design-eng animate review-animations improve-animations choreograph animation-performance gestures mobile-native fix-layout-shift interrupt-ui find-animation-opportunities remove-animations ui-research break-ui)
for name in "${emil[@]}"; do
  npx skills add emilkowalski/skills --skill "$name" -a "${agents[@]}" -y
  verify_skill "$name"
done
echo '[4/4] Palma design engineering'
verify_skill palma-design-engineering
if [[ "$mode" != codex ]]; then
  # Keep one canonical source; do not overwrite an existing user file.
  mkdir -p .claude/skills
  if [[ ! -e .claude/skills/palma-design-engineering && ! -L .claude/skills/palma-design-engineering ]]; then
    ln -s ../../.agents/skills/palma-design-engineering .claude/skills/palma-design-engineering
  fi
  cmp .agents/skills/palma-design-engineering/SKILL.md .claude/skills/palma-design-engineering/SKILL.md
fi
npx skills list
echo 'File checks complete. Start a new agent session and confirm skill discovery; no runtime activation is inferred from files alone.'
