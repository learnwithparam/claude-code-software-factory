#!/usr/bin/env bash
# verify/bug.sh <ILI-id>: the gates for a bug ticket, from .ai-sdlc/gates.json.
# A bug fix may add tests but never edit old ones, and the hidden tests must pass.
set -euo pipefail
exec bun "$(dirname "$0")/gates.ts" bug "$1"
