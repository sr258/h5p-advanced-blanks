#!/bin/sh
# Prepares a fresh checkout or git worktree for development and testing. Does
# nothing if that is already done, so it can run at the start of every session.
set -e
cd "$(dirname "$0")/.."

# Check for npm's install marker instead of the directory: tools like vitest
# create node_modules/.vite in a fresh worktree, which would fake an install.
if [ ! -f node_modules/.package-lock.json ]; then
    npm ci
fi
