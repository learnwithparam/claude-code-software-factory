#!/usr/bin/env bash
# verify/security.sh <ILI-id>: the gates for a security ticket, as .ai-sdlc/gates.json lists them.
# A security fix may add tests but never edit old ones, and the hidden tests must pass.
set -euo pipefail
exec bun "$(dirname "$0")/gates.ts" security "$1"
