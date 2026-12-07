#!/usr/bin/env bash
# Decides how the recorder answers a permission question on the recorded Claude's screen.
# It prints "none" (no question), "yes", or "stop". Only two things get a yes: an edit to a
# file inside the throwaway tree, and a shell command that starts with a safe word and has no
# chaining, redirect, push, force or delete. Anything else stops the recording.

SAFE_WORDS='bun|bunx|cargo|ls|cat|head|wc|grep|mkdir'
SAFE_GIT='git (add|commit|status|diff|log|show|switch|checkout|branch|worktree|rev-parse|merge)'
UNSAFE='[;&|`$<>]|push|--force|(^| )rm( |$)'

permission_answer() {
  local shown=$1 command
  if ! grep -Eq 'Do you want to (proceed|make this edit|create|allow)' <<<"$shown"; then
    echo none
    return
  fi
  if grep -Eq 'Do you want to (make this edit to|create) [^/]' <<<"$shown"; then
    echo yes
    return
  fi
  command=$(awk '/Bash command/ { found = 1; next } found && NF { print; exit }' <<<"$shown")
  command=${command#"${command%%[![:space:]]*}"}
  if grep -Eq 'Do you want to proceed' <<<"$shown" &&
    grep -Eq "^($SAFE_WORDS|$SAFE_GIT)( |$)" <<<"$command" &&
    ! grep -Eq "$UNSAFE" <<<"$command"; then
    echo yes
    return
  fi
  echo stop
}

if [[ ${BASH_SOURCE[0]} == "$0" ]]; then permission_answer "$(cat)"; fi
