# Factory recordings

This folder holds real factory runs, saved so you can watch one again with no model and no cost.

`bun run factory ILI-107 --replay` plays a run back from here. It works in a scratch copy of the repo, so your own files never change.

## What a recording is

A recording is a copy of one live run folder, `.ai-sdlc/runs/<ID>/`:

- one `<stage>.jsonl` per agent stage: the stream Claude Code printed for that stage
- the file each stage wrote, such as `spec.md` or `review.md`
- `<stage>.patch` when a stage changed code
- later rounds in `round2/`, `round3/` and so on

## How a replay knows it is real

A replay checks every file before it uses it:

1. The first line of each `.jsonl` file must be the init event Claude Code prints. It holds `claude_code_version`, `session_id`, and `apiKeySource`.
2. `apiKeySource` must be `none`. That means the run used a signed-in Claude plan, not an API key.
3. The file's sha256 must match its line in `manifest.json`.

A file someone wrote by hand has no line in the manifest. A file someone edited no longer matches its hash. Either one stops the replay with a plain message.

## How to add one

Never write a recording by hand. Make a real run, then save it:

```bash
bun run factory ILI-107 --approve plan
bun run save-session --run ILI-107
```

`save-session --run` copies the run folder here and writes each file's hash into `manifest.json`.

`manifest.json` starts as an empty list. Until it lists a run, a replay of that ticket stops at its first agent stage and says no recording was found.
