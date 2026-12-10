#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
TASK_ROOT="$PWD"
export CARGO_HOME="$TASK_ROOT/.toolchain/cargo"
export RUSTUP_HOME="$TASK_ROOT/.toolchain/rustup"
export PATH="$CARGO_HOME/bin:$TASK_ROOT/.toolchain/linux/sysroot/usr/bin:$PATH"
export LD_LIBRARY_PATH="$TASK_ROOT/.toolchain/linux/sysroot/usr/lib/x86_64-linux-gnu:$TASK_ROOT/.toolchain/linux/sysroot/usr/lib:${LD_LIBRARY_PATH:-}"
export PKG_CONFIG_PATH="$TASK_ROOT/.toolchain/linux/sysroot/usr/lib/x86_64-linux-gnu/pkgconfig:$TASK_ROOT/.toolchain/linux/sysroot/usr/share/pkgconfig"
export LIBRARY_PATH="$TASK_ROOT/.toolchain/linux/sysroot/usr/lib/x86_64-linux-gnu:${LIBRARY_PATH:-}"
export APPIMAGE_EXTRACT_AND_RUN=1
export CARGO_BUILD_JOBS=2
export CARGO_TARGET_DIR="$TASK_ROOT/.toolchain/target-linux"
export XDG_CACHE_HOME="$TASK_ROOT/.toolchain/desktop-cache"
node scripts/upstream/check.mjs
node scripts/build-native-web.mjs
cd platforms/desktop
../../node_modules/.bin/tauri build --bundles deb
unset PKG_CONFIG_PATH LD_LIBRARY_PATH LIBRARY_PATH
../../node_modules/.bin/tauri bundle --bundles appimage --verbose
