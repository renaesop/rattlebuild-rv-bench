#!/usr/bin/env bash
# Usage: bash run.sh [--rise] from a fresh checkout. Exits on the first wrong output.
set -euo pipefail
here="$PWD"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
if [[ "$#" -gt 0 ]]; then
  [[ "$1" = --rise && "$(uname -m)" = riscv64 && "$(uname -s)" = Linux ]]
  uname -smr
  LC_ALL=C lscpu | grep -Ei 'Architecture:|Vendor ID:|Model name:|Hypervisor vendor:|CPU\(s\):' || true
  grep -E '^(isa|uarch|mmu|mvendorid|marchid|model name)[[:space:]]*:' /proc/cpuinfo | head -n 6 || true
  if grep -Eiq 'qemu|tcg' /proc/cpuinfo; then echo "Emulation detected"; exit 1; fi
  node -e 'require("node:assert/strict").equal(process.arch,"riscv64")'
fi
node -p 'JSON.stringify({arch:process.arch,node:process.version,platform:process.platform})'
unset WARM PAIRS
prior=6ec85609ca27d3a7b74593d7dd002e84aca1a498
main=1eaae0261e406a7140d4656b39f94fb28483a0fc
git init -q "$tmp/source"
for attempt in 1 2 3; do
  if git -C "$tmp/source" fetch -q --depth=1 --no-tags https://github.com/renaesop/rattlebuild.git "$main" "$prior"; then break; fi
  sleep 3
done
for kind in prior main; do
  dir="$tmp/$kind"
  mkdir -p "$dir"
  git -C "$tmp/source" archive "${!kind}" index.mjs dist/rattlebuild.wasm | tar -C "$dir" -xf -
  git -C "$tmp/source" archive "$main" benchmark/frontend.mjs | tar -C "$dir" -xf -
  cp bench-arch.mjs "$dir/"
done
if [[ -f linker/linker.mjs ]]; then
  mkdir -p "$tmp/main/moonbit"
  cp linker/{frontend,linker,lexer}.mjs "$tmp/main/moonbit/"
  cp adapter.mjs "$tmp/main/moonbit/build.mjs"
  cp hot-loop.mjs "$tmp/main/"
  sha256sum linker/*.mjs
fi
node "$here/measure.mjs" "$tmp"
