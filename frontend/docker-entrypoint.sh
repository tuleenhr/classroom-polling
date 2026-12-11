#!/bin/sh
set -eu

LOCKFILE_HASH_PATH="node_modules/.package-lock.hash"

get_lockfile_hash() {
  sha256sum package-lock.json | awk '{print $1}'
}

needs_install=false

if [ ! -d "node_modules" ]; then
  echo "Installing frontend dependencies (missing node_modules)..."
  needs_install=true
fi

if [ "$needs_install" = false ] && [ ! -f "$LOCKFILE_HASH_PATH" ]; then
  echo "Installing frontend dependencies (missing lockfile hash)..."
  needs_install=true
fi

if [ "$needs_install" = false ]; then
  current_hash="$(get_lockfile_hash)"
  cached_hash="$(cat "$LOCKFILE_HASH_PATH")"

  if [ "$current_hash" != "$cached_hash" ]; then
    echo "Installing frontend dependencies (lockfile changed)..."
    needs_install=true
  fi
fi

if [ "$needs_install" = false ] && \
  [ ! -d "node_modules/@rollup/rollup-linux-arm64-musl" ] && \
  [ ! -d "node_modules/@rollup/rollup-linux-x64-musl" ]; then
  echo "Installing frontend dependencies (missing Rollup native bindings)..."
  needs_install=true
fi

if [ "$needs_install" = true ]; then
  npm install --legacy-peer-deps
  mkdir -p node_modules
  get_lockfile_hash > "$LOCKFILE_HASH_PATH"
fi

exec npm run dev -- --host 0.0.0.0
