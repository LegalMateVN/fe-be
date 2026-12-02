#!/usr/bin/env bash
# The only thing GitHub Actions can run on the server (deploy.md §7.9): the
# forced command of its SSH key. Installed outside the checkout, so a push
# can't change what that key runs:
#
#   install -m 755 fe-be/backend/deploy/ci-deploy.sh ~/bin/legalmate-ci-deploy
#
# and in ~/.ssh/authorized_keys, on the key's line:
#
#   restrict,command="/home/legalmate/bin/legalmate-ci-deploy" ssh-ed25519 AAAA… github-actions-deploy
#
# Pulls fe-be first and only then starts deploy.sh, so the deploy script
# that runs is the new one (deploy.sh pulls both repos again — a no-op for
# fe-be). One deploy at a time: a release of fe-be and one of ai merged
# together both trigger, and the second waits for the first.
#
# The whole body is a function, read by bash before it runs a line of it.
set -euo pipefail

main() {
  local root=$HOME/legalmate
  local branch=main
  local logs=$HOME/deploy-logs
  mkdir -p "$logs"
  local log
  log=$logs/ci-$(date +%F-%H%M%S).log

  exec 9>/tmp/legalmate-deploy.lock
  if ! flock -n 9; then
    echo "Another deploy is running — waiting for it (up to 1 hour)."
    flock -w 3600 9 || {
      echo "ERROR: still locked after 1 hour." >&2
      exit 1
    }
  fi

  {
    echo "== Deploy started $(date -Is) from GitHub Actions"
    git -C "$root/fe-be" fetch origin
    git -C "$root/fe-be" checkout "$branch"
    git -C "$root/fe-be" pull --ff-only origin "$branch"
    BRANCH=$branch bash "$root/fe-be/backend/deploy/deploy.sh"
    # Every build leaves the image it replaced behind, untagged; on a 40 GB
    # disk they add up within a few deploys.
    echo
    echo "== Removing replaced images"
    docker image prune -f
    df -h / | tail -n 1
    echo "== Deploy finished $(date -Is)"
  } 2>&1 | tee "$log"
}

main
