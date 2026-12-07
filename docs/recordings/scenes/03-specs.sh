# Specs: Claude writes the ILI-105 spec, runs the spec check on it and fixes what it names.
TAG=checkpoint/03-specs
TITLE="Claude writes the ILI-105 spec"

scene() {
  run "claude"
  wait_for 'shift\+tab|for shortcuts' 60
  pause 1.5
  type "Write the spec for ticket ILI-105 in .ai-sdlc/runs/ILI-105/spec.md, with ## Acceptance, "
  type "## Non-goals, ## Assumptions and a short ## Plan. End each AC with 'Test: <path>.test.ts'. "
  type "Keep it under 60 lines. Then run bun run check-spec on it, fix every problem, and "
  type "finish with a 3 line summary."
  pause 0.5
  key Enter
  wait_for 'esc to interrupt' 30
  pause 8
  skip_from
  wait_turn 600
  skip_to
  pause 6
}
