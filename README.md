# Claude Code Software Factory

Build a software factory with Claude Code. It takes a ticket and turns it into a checked pull request, and you decide at each gate.

The example app is iLinear, a small issue tracker. It ships with real faults, such as a leaked secret and a webhook sent twice. For example, ticket ILI-102 is a webhook that two workers both send.

## Start here

```bash
bun install
bun run doctor
bun run check
```

The doctor tells you what is missing. You need Claude Code signed in to your Claude plan.
