#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ "$(uname -s)" != Darwin ]]; then
  echo 'macOS .app/.dmg must be built on a Mac with Xcode Command Line Tools and Rust. No artifact was built.' >&2
  exit 2
fi
node scripts/upstream/check.mjs
node scripts/build-native-web.mjs
cd platforms/desktop
../../node_modules/.bin/tauri build --bundles app,dmg "$@"
