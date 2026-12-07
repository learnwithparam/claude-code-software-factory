# Setup: the doctor says the machine is ready, then the lint and test checks pass, with no model call.
TAG=checkpoint/00-start
TITLE="bun run doctor and bun run check"
SIZE=70x20

scene() {
  run "bun run doctor"
  wait_for 'doctor: ' 120
  wait_prompt
  pause 5
  key C-l
  run "bun run check lint"
  wait_for 'check: ' 300
  wait_prompt
  pause 2
  run "bun run check tests"
  skip_from
  wait_for 'check: .*(passed|failed)' 900
  wait_prompt
  skip_to
  pause 5
}
