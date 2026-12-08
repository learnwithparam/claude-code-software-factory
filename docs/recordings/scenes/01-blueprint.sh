# Blueprint: the factory reads the new workflow and stops where its first skill is missing.
# Then the risk command reads governance.json and calls the secrets file high risk.
TAG=checkpoint/01-blueprint
TITLE="bun run factory ILI-101 and bun run risk"
SIZE=70x16

scene() {
  run "bun run factory ILI-101"
  wait_for 'stopped at' 120
  wait_prompt
  pause 4
  run "bun run risk services/api/src/secrets/index.ts"
  wait_for '^high' 60
  wait_prompt
  pause 5
}
