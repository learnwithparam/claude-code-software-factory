# Troubleshooting

Find the line you see in the left column. Do what the right column says.

## Setup

| What you see | What to do |
| --- | --- |
| `bun: command not found` | Install Bun from bun.sh, then open a new shell. |
| `FAIL  packages installed` | Run `bun install` in the repo folder. |
| `FAIL  Claude Code not found` | Install Claude Code with the line the doctor prints. |
| `FAIL  Claude Code not signed in` | Run `claude`, type `/login`, and sign in with your plan. |
| An `info` line that `ANTHROPIC_API_KEY` is set | Headless runs will use that key. Any Claude Code login works, so nothing needs to change. |
| `--    Rust cargo not found` | Fine for most of the day. Install Rust with rustup before the port tickets. |
| `platform win32` | Work inside WSL. The hooks and paths need a Unix shell. |

## Checks

| What you see | What to do |
| --- | --- |
| `FAIL lint` | Run `bunx biome check --write .` and look at what is left. |
| `FAIL typecheck` | Run `bun run typecheck` and fix the first error it names. |
| `FAIL tests` | Run `bun test` and read the first failing test. |
| `FAIL plain-english` | Split the long sentence, or swap the hard word it names. |
| `FAIL readable` | Rename the short name, or split the long line it names. |
| `FAIL 50-e2e`, and it says the host system is missing dependencies | Run `bunx playwright install --with-deps chromium`. Linux needs the browser's system libraries. |

For example, a long sentence in a page fails like this. Split it into two sentences.

```text
docs/learner/03-specs.md: 31-word sentence "When you write a spec you should..."; split it
```

## Claude Code

| What you see | What to do |
| --- | --- |
| Claude asks before every command | That is the safe default. Say yes when the command is one you expect. |
| A hook blocks a command | Read the reason it prints. The hook is doing its job. |
| Claude edits a file you did not expect | Press Escape, then ask it to undo that change. |
| A usage limit message | Wait for the limit to reset, or switch to a smaller model with `/model`. |

When Claude seems lost, ask it to stop and say what it knows.

```prompt
Stop. Tell me what you changed so far, what is left, and what you are not sure about.
```

## Git and checkpoints

| What you see | What to do |
| --- | --- |
| `pathspec 'checkpoint/...' did not match` | Run `git fetch --tags`, then try again. |
| Local changes block a checkout | Save them on a branch: `git switch -c my-work`, then `git commit -am "my work"`. Then check out the tag. |
