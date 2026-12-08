#!/usr/bin/env bash
# Drives one screencast: tmux on its own socket, typed by a scene file, recorded by asciinema.
# Do not run this by hand. `bun run record <name>` checks the tools, makes the lesson's tree,
# runs this, then turns the raw cast into docs/recordings/<name>.cast and <name>.gif.
# Usage: bash scripts/record/record.sh <scene file> <work folder> <raw cast out> <marks out>
set -euo pipefail

scene_file=${1:?scene file}
WORKDIR=${2:?work folder}
raw_cast=${3:?raw cast path}
marks=${4:?marks path}

SOCKET="cast-$$"
SIZE=70x22
TARGET=rec

tx() { tmux -L "$SOCKET" "$@"; }
# The wall clock, in seconds. Bun's own process clock restarts with each process, so it cannot
# line marks up with asciinema. Keep the machine awake while it records.
now() { bun -e 'console.log((Date.now() / 1000).toFixed(3))'; }
screen() { tx capture-pane -p -t "$TARGET"; }

type() {
  local text=$1 i letter
  for ((i = 0; i < ${#text}; i++)); do
    letter=${text:i:1}
    # tmux reads a lone ";" as its command separator and drops it. "\;" is the literal.
    [[ $letter == ";" ]] && letter='\;'
    tx send-keys -t "$TARGET" -l -- "$letter"
    sleep 0.03
  done
}
run() {
  type "$1"
  sleep 0.3
  tx send-keys -t "$TARGET" Enter
}
key() { tx send-keys -t "$TARGET" "$@"; }
pause() { sleep "$1"; }

wait_for() {
  local pattern=$1 limit=${2:-60} waited=0
  until screen | grep -Eq -- "$pattern"; do
    sleep 0.25
    waited=$((waited + 1))
    if ((waited > limit * 4)); then
      echo "timed out after ${limit}s waiting for /$pattern/. Screen:" >&2
      screen >&2
      exit 1
    fi
  done
}

# The shell prompt is the last line that is not empty, and it ends in "$".
wait_prompt() {
  local limit=${1:-60} waited=0
  until screen | sed '/^[[:space:]]*$/d' | tail -1 | grep -Eq '\$ ?$'; do
    sleep 0.25
    waited=$((waited + 1))
    if ((waited > limit * 4)); then
      echo "timed out waiting for the shell prompt. Screen:" >&2
      screen >&2
      exit 1
    fi
  done
}

# Claude keeps only its latest "· done 3:28 PM" line on screen.
# A turn is over when that line changes and the spinner is gone.
last_turn() { tx capture-pane -p -t "$TARGET" -S -5000 | grep '· done' | tail -1 || true; }
claude_idle() { ! screen | grep -q 'esc to interrupt'; }
# shellcheck source=scripts/record/approve.sh
source "$(dirname "${BASH_SOURCE[0]}")/approve.sh"
approve_questions() {
  local shown
  shown=$(screen)
  case $(permission_answer "$shown") in
  none) ;;
  yes)
    sleep 1.5
    tx send-keys -t "$TARGET" Enter
    ;;
  *)
    echo "Claude asked for something the recording does not allow. Screen:" >&2
    printf '%s\n' "$shown" >&2
    exit 4
    ;;
  esac
}
wait_turn() {
  local limit=${1:-300} before=${2:-} waited=0
  until [[ "$(last_turn)" != "$before" ]] && claude_idle; do
    sleep 0.5
    approve_questions
    waited=$((waited + 1))
    if ((waited > limit * 2)); then
      echo "Claude was still busy after ${limit}s. Screen:" >&2
      screen >&2
      exit 1
    fi
    if screen | grep -Eiq 'usage limit|limit reached|out of (extra )?usage'; then
      echo "Claude says the plan is near its usage limit. Stopping." >&2
      exit 3
    fi
  done
}
# Sends the prompt that is typed in Claude's box and waits until the turn is over.
submit() {
  local before
  before=$(last_turn)
  tx send-keys -t "$TARGET" Enter
  wait_turn "${1:-300}" "$before"
}
ask() {
  type "$1"
  sleep 0.5
  submit "${2:-300}"
}

mark() {
  sleep 0.5
  printf '%s\t%s\n' "$(now)" "$1" >>"$marks"
  sleep 0.3
}
# The part between these two is sped up, so a long wait takes about a second to watch.
skip_from() { mark '>>'; }
skip_to() { mark '<<'; }

cleanup() { tx kill-server 2>/dev/null || true; }
trap cleanup EXIT

# shellcheck source=/dev/null
source "$scene_file"
columns=${SIZE%x*}
rows=${SIZE#*x}

# A clean shell with no rc files and a short prompt. It keeps the environment, so Claude finds
# its login, but drops this session's CLAUDE* settings so the recorded Claude starts fresh.
# Auto memory stays off: it holds notes from the recorder's own sessions, not the lesson's.
drop=""
for name in $(compgen -e | grep '^CLAUDE' || true); do drop="$drop -u $name"; done
prompt='\[\e[1;32m\]\W\[\e[0m\] \$ '
shell="env $drop -u TMUX TERM=xterm-256color PAGER=cat GIT_PAGER=cat"
shell="$shell CLAUDE_CODE_DISABLE_AUTO_MEMORY=1 DISABLE_AUTOUPDATER=1"
shell="$shell BASH_SILENCE_DEPRECATION_WARNING=1 PS1='$prompt' bash --norc --noprofile"
tx -f /dev/null new-session -d -s rec -x "$columns" -y "$rows" -c "$WORKDIR" "$shell"
tx set -g status off
tx set -g default-terminal xterm-256color

printf '%s\tstart\n' "$(now)" >"$marks"
asciinema rec --headless --overwrite -f asciicast-v2 --window-size "$SIZE" \
  -c "tmux -L $SOCKET attach -t rec" "$raw_cast" &
recorder=$!
sleep 1.5
wait_prompt
# The first frame is a bare prompt, not what tmux or the shell printed on the way up.
key C-l
sleep 0.3
mark opening

scene

# Nothing after this mark is kept, so the last frame is the scene's, not tmux closing.
mark end
tx kill-server
wait "$recorder" || true
