# Memory: Claude answers from the CLAUDE.md files it loaded, with no file read for it.
TAG=checkpoint/02-memory
TITLE="Claude answers from project memory"

scene() {
  run "claude"
  wait_for 'shift\+tab|for shortcuts' 60
  pause 1.5
  type "Do not read any file. From the CLAUDE.md you loaded: how do I run one test file, "
  ask "and which folder must you never read?" 180
  pause 6
}
