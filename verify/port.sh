#!/usr/bin/env bash
# verify/port.sh <ILI-id>: the gates for a port ticket, as .ai-sdlc/gates.json lists them.
# A port must match the Rust engine: its hidden tests compare the two.
set -euo pipefail
exec bun "$(dirname "$0")/gates.ts" port "$1"
