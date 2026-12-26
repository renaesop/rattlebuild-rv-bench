#!/usr/bin/env bash
# Create a test input from public, pinned source. Use a fresh Linux x64 workspace.
set -euo pipefail
here="$PWD"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export MOON_HOME="$tmp/tools"
export PATH="$MOON_HOME/bin:$PATH"
mkdir -p "$MOON_HOME/lib" "$here/linker"
cd "$tmp"
get() {
  curl -qfsSL --retry 3 --max-time 180 --proto '=https' --proto-redir '=https' "https://cli.moonbitlang.com/$1" -o "$2"
  printf '%s  %s\n' "$3" "$2" | sha256sum -c -
}
get binaries/latest/moonbit-linux-x86_64.tar.gz tools.tgz 578dae6dfa7abb5d2a3e7c5072457daeacfeb0ae025623a987a576d43cc10e74
get cores/core-latest.tar.gz core.tgz 29b5deb23d0deee17dfac59f71a68e74df41d5c6fc3a94a8029a50404c88c5e8
tar xzf tools.tgz -C "$MOON_HOME"
tar xzf core.tgz -C "$MOON_HOME/lib"
chmod u+x "$MOON_HOME"/bin/* "$MOON_HOME"/bin/internal/*
moon version --all
(cd "$MOON_HOME/lib/core" && moon bundle --target js)
rev=c5810a1dabb62f60e6b84609803226f170e9636a
git init -q project
git -C project fetch -q --no-tags --depth=1 https://github.com/renaesop/rattlebuild.git "$rev"
test "$(git -C project rev-parse FETCH_HEAD:moonbit)" = c4cc91bb378138dfa898221da58afd8bcbdfefe0
git -C project archive "$rev" moonbit | tar -xf -
cd moonbit
moon build --target js --release
npm ci --ignore-scripts --no-fund --no-audit
cp _build/js/release/build/rattlebuild-moon.js "$here/linker/linker.mjs"
cp frontend.mjs "$here/linker/frontend.mjs"
cp node_modules/es-module-lexer/dist/lexer.asm.js "$here/linker/lexer.mjs"
cd "$here"
sha256sum linker/*.mjs
