#!/usr/bin/env bash
# verify/dependency.sh <ILI-id>: the gates for a dependency ticket, from .ai-sdlc/gates.json.
# A dependency bump has no hidden tests: the fast tests and the pull request gate decide.
set -euo pipefail
exec bun "$(dirname "$0")/gates.ts" dependency "$1"
