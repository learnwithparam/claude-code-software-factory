---
name: triage
description: Sorts a backlog ticket before any work starts. Names its change type and its risk tier from .ai-sdlc/governance.json. Lists the files it will touch and the questions a person must answer, then writes triage.json. Use whenever a ticket is picked up, or someone asks what a ticket needs, how risky it is or where to start.
argument-hint: "<ticket id, for example ILI-105>"
allowed-tools:
  - Read
  - Grep
  - Glob
  - Write
  - Bash(cat backlog/*)
  - Bash(bun run risk *)
---

# Triage $ARGUMENTS

The ticket:

!`cat backlog/$ARGUMENTS.md`

1. Read the ticket and the code it names. Do not change any code.
2. Pick the change type: security, bug, feature, dependency, port or epic. An epic is any ticket too big to ship and test alone.
3. List the files the change will most likely touch. Run `bun run risk <file>` for each one. The ticket's risk tier is the highest tier any file gets.
4. List each choice the ticket leaves open as a question for a person. Do not answer them yourself.
5. Write `.ai-sdlc/runs/$ARGUMENTS/triage.json`:

```json
{
  "id": "$ARGUMENTS",
  "type": "bug",
  "risk": "medium",
  "files": ["services/api/src/issues.ts"],
  "questions": ["Should a stale save get 409 or silently retry?"]
}
```

If the type is epic, say so first. The factory never builds an epic: it needs the decompose-epic skill.
