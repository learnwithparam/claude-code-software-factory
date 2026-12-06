# Checkpoint walk

Written by `bun run walk`. Each tag's check must fail on the tag before it and pass on its own tag.

| Tag | Fails on the tag before | Passes on its own tag |
|---|---|---|
| checkpoint/00-start | yes | yes |
| checkpoint/01-blueprint | yes | yes |
| checkpoint/02-memory | yes | yes |
| checkpoint/03-specs | yes | yes |
| checkpoint/04-skills | yes | yes |
| checkpoint/05-boundaries | yes | yes |
| checkpoint/06-subagents | yes | yes |
| checkpoint/07-gates | yes | yes |
| checkpoint/08-capstone | yes | yes |

9/9 tags: fails-before, passes-at
