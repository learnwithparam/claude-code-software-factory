#!/usr/bin/env bash
# verify/dependency.sh <ILI-id>: the gates for a dependency ticket, as .ai-sdlc/gates.json lists them.
# A dependency bump has no hidden tests: the fast tests and the pull request gate decide.
set -euo pipefail
exec bun "$(dirname "$0")/gates.ts" dependency "$1"
