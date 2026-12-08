#!/usr/bin/env bash
# verify/feature.sh <ILI-id>: the gates for a feature ticket, from .ai-sdlc/gates.json.
# A feature brings its own tests, and the hidden tests must pass.
set -euo pipefail
exec bun "$(dirname "$0")/gates.ts" feature "$1"
