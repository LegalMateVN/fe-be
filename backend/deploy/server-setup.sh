#!/usr/bin/env bash
# One-time preparation of a fresh Ubuntu server for LegalMate (deploy.md §7).
# Run with sudo from the user who will deploy:
#
#   sudo bash fe-be/backend/deploy/server-setup.sh
#
# Safe to run again: every step checks whether it is already done.
set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "Run with sudo." >&2
  exit 1
fi
DEPLOY_USER=${SUDO_USER:-$USER}

echo "== Docker"
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sh
fi
usermod -aG docker "$DEPLOY_USER"

echo "== Swap (4 GB): room for image builds next to the running stack"
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 4G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >>/etc/fstab
fi

echo "== Kernel settings for Elasticsearch"
echo 'vm.max_map_count=262144' >/etc/sysctl.d/99-legalmate.conf
sysctl --quiet --system

echo "== Firewall: SSH, HTTP, HTTPS only"
ufw allow OpenSSH >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443 >/dev/null
ufw --force enable >/dev/null
ufw status

echo "== Folder for the Vertex AI key"
install -d -m 750 -o "$DEPLOY_USER" -g "$DEPLOY_USER" /etc/legalmate

echo
echo "Done. Log out and back in so '$DEPLOY_USER' can use docker without sudo."
