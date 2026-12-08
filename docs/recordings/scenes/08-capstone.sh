# Capstone: the factory runs ILI-107 live. It stops for plan approval, then a human approves
# and it builds, checks and reviews the change until a draft pull request is ready.
TAG=checkpoint/08-capstone
TITLE="bun run factory ILI-107"

scene() {
  run "bun run factory ILI-107 --offline"
  pause 6
  skip_from
  wait_for 'stopped at|reached|needs_human' 1800
  wait_prompt 60
  skip_to
  pause 5
  key C-l
  run "bun run factory ILI-107 --offline --approve plan"
  pause 6
  skip_from
  wait_for 'reached draft_pr|stopped at|needs_human|parked' 3600
  wait_prompt 60
  skip_to
  pause 6
}
