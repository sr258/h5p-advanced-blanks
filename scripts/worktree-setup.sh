#!/bin/sh
# Prepares a fresh checkout or git worktree for development and testing. Does
# nothing if that is already done, so it can run at the start of every session.
set -e
cd "$(dirname "$0")/.."

# Check for npm's install marker instead of the directory: tools like vitest
# create node_modules/.vite in a fresh worktree, which would fake an install.
# A lock file that is newer than the marker means the dependencies have changed.
marker=node_modules/.package-lock.json
if [ ! -f "$marker" ] || [ package-lock.json -nt "$marker" ]; then
    npm ci
fi
