#!/usr/bin/env bash
# Decides how the recorder answers a permission question on the recorded Claude's screen.
# It prints "none" (no question), "yes", or "stop". Shell commands are never approved here:
# the ones a scene needs are allowed by the tree's own .claude/settings.json, so Claude Code
# itself decides. The only yes is an edit to a plain relative path inside the throwaway tree.
# Dot folders are refused, except .ai-sdlc where the factory keeps its run files.

plain_path() {
  local path=$1
  [[ $path =~ ^[A-Za-z0-9._/-]+$ ]] || return 1
  [[ $path != /* && $path != *..* ]] || return 1
  [[ $path == .ai-sdlc/* || ${path:0:1} != "." ]]
}

permission_answer() {
  local question path
  question=$(grep -E 'Do you want to (proceed|make this edit|create|allow)' <<<"$1" | tail -n 1)
  if [[ -z $question ]]; then
    echo none
    return
  fi
  path=$(sed -nE 's/.*Do you want to (make this edit to|create) ([^ ?]+)\?.*/\2/p' <<<"$question")
  if [[ -n $path ]] && plain_path "$path"; then
    echo yes
    return
  fi
  echo stop
}

if [[ ${BASH_SOURCE[0]} == "$0" ]]; then permission_answer "$(cat)"; fi
