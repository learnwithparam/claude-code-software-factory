# Gates: Claude stops with a failing test, the Stop gate sends it back, and it fixes the bug.
# ILI-102 is fixed at this tag, so the scene uses ILI-112, which is still open here.
TAG=checkpoint/07-gates
TITLE="The Stop gate blocks, then Claude passes"

scene() {
  run "claude"
  wait_for 'shift\+tab|for shortcuts' 60
  pause 1.5
  type "Fix ILI-112 (see backlog/ILI-112.md). First add a test that fails today, then stop "
  type "before the fix, so I see the Stop gate. Never change a test that is already there. "
  type "Run commands in the foreground."
  pause 0.5
  key Enter
  wait_for 'esc to interrupt' 30
  skip_from
  wait_for 'Stop hook|stop-gate|tests fail' 900
  skip_to
  pause 6
  skip_from
  wait_turn 900
  while screen | grep -q 'still running'; do
    wait_turn 900 "$(last_turn)"
  done
  skip_to
  pause 6
}
