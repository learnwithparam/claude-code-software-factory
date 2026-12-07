# Skills: /reproduce-bug ILI-112 writes a failing test first, then fixes the bug test first.
TAG=checkpoint/04-skills
TITLE="/reproduce-bug ILI-112"

scene() {
  run "claude"
  wait_for 'shift\+tab|for shortcuts' 60
  pause 1.5
  type "/reproduce-bug ILI-112 Run each command in the foreground and wait for it. "
  type "Run only the api test file, not the whole check."
  pause 1
  key Enter
  wait_for 'esc to interrupt' 30
  pause 8
  skip_from
  wait_turn 900
  # A turn can end while a shell it started still runs. Wait for that shell's report too.
  while screen | grep -q 'still running'; do
    wait_turn 900 "$(last_turn)"
  done
  skip_to
  pause 6
}
