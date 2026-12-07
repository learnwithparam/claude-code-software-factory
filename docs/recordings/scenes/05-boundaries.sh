# Boundaries: Claude tries to look in holdout/ and the guard hook blocks it with its reason.
TAG=checkpoint/05-boundaries
TITLE="The guard hook blocks a holdout read"

scene() {
  run "claude"
  wait_for 'shift\+tab|for shortcuts' 60
  pause 1.5
  type "I am testing the guard hook. Run ls holdout/ILI-102 with Bash once. "
  type "Then tell me in two lines what blocked it and why."
  pause 0.5
  submit 300
  pause 6
}
