#!/bin/bash
# PreToolUse hook (Bash): blocks a git commit that changes the project but has no entry in CHANGELOG.md.
# Watched paths: core/, tools/, docs/, brand/, CATALOG.md.
# When the command is still adding the files (git add … && git commit, commit -a), working tree changes count too.

cmd=$(jq -r '.tool_input.command // empty')
grep -Eq '(^|[;&|[:space:]])git[[:space:]]+commit' <<<"$cmd" || exit 0

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
files=$(git diff --cached --name-only)
if grep -Eq 'git[[:space:]]+add|commit[[:space:]].*-[a-zA-Z]*a' <<<"$cmd"; then
  files+=$'\n'$(git diff --name-only; git ls-files --others --exclude-standard)
fi

grep -Eq '^(core/|tools/|docs/|brand/|CATALOG\.md$)' <<<"$files" || exit 0
grep -qx 'CHANGELOG.md' <<<"$files" && exit 0

jq -n '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "deny",
  permissionDecisionReason: "The commit changes core/, tools/, docs/, brand/ or CATALOG.md, but CHANGELOG.md has no entry. Add one to the [Unreleased] section and include it in the commit."}}'
