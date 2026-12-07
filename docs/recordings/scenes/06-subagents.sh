# Sub-agents: the planner plans ILI-106a, b and c, then three builders start in the same turn.
TAG=checkpoint/06-subagents
TITLE="Three builder sub-agents at once"

scene() {
  run "claude"
  wait_for 'shift\+tab|for shortcuts' 60
  pause 1.5
  type "Use the planner sub-agent to plan ILI-106a, ILI-106b and ILI-106c (see backlog/). "
  type "Then start one builder sub-agent per ticket, all in the same turn so they run at once. "
  type "When they finish, give me one line per ticket with its branch and whether checks pass."
  pause 0.5
  key Enter
  wait_for 'planner' 120
  skip_from
  wait_for 'builder.*builder.*builder|3 (background )?(agents|tasks)|Running 3' 900
  skip_to
  pause 6
  skip_from
  wait_turn 2400
  skip_to
  pause 6
}
