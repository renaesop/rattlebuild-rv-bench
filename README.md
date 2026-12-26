# Rattlebuild · RISC-V benchmark

This harness measures a 65-module TypeScript / JSX project. The timing job requests a [RISE physical RISC-V runner](https://riscv-runners.riseproject.dev/). Check [the workflow](https://github.com/renaesop/rattlebuild-rv-bench/actions) for actual results. A queued job or a run on another architecture is not hardware evidence.

| Test | Public source | What is timed |
|---|---|---|
| Baseline | [6ec8560](https://github.com/renaesop/rattlebuild/commit/6ec85609ca27d3a7b74593d7dd002e84aca1a498) | Single browser IIFE, JS + Wasm |
| Optimized | [1eaae02](https://github.com/renaesop/rattlebuild/commit/1eaae0261e406a7140d4656b39f94fb28483a0fc) | Same IIFE, inputs and options |
| MoonBit ESM | [c5810a1](https://github.com/renaesop/rattlebuild/tree/c5810a1dabb62f60e6b84609803226f170e9636a/moonbit) | Fresh vs reused linker context, both producing 65 native ES modules |

## Reproduce

Run `bash run.sh` in a fresh checkout with Bash, Git, tar and recent Node.js (tested on Node 24). No npm installation is needed for the two IIFE tests. The script fetches the public commits and checks their file hashes. To include the ESM case, first run `bash prepare.sh` on Linux x64. Copy its three generated `linker/*.mjs` files to the same paths on the measurement host. The manual workflow does this automatically. If preparation fails the two independent IIFE tests can still run. The summary then has no MoonBit measurement.

The x64 preparation step builds the unmodified public MoonBit module as JavaScript and brings in the locked es-module-lexer 3.0.6 JS backend. Toolchain downloads are pinned by SHA-256. If the upstream latest release changes, preparation fails closed. The harness uses a separate [test adapter](adapter.mjs) to supply the fixture's custom JSX factory and ES2019 target to the optimized transform. This test does not exercise the stock Node CLI. The MoonBit module itself imports only the standard library. The adapter uses one external lexer.

## Read the numbers

* Seven independent Node processes per path. Prior and optimized order alternates. Each process includes an initial build with module import, two warm-ups, five unchanged builds, one edit, all files edited and a restoration. The input is the same [fixture](https://github.com/renaesop/rattlebuild/blob/1eaae0261e406a7140d4656b39f94fb28483a0fc/benchmark/frontend.mjs) on every path.
* Every build executes after timing. Values must match 44988, 44991, 47292 and 44988 as the graph changes. Output hashes must agree with the checked fixture. No browser rendering, disk emission or Node process startup is timed.
* A separate paired test alternates fresh and reused contexts on identical ESM inputs. After warm-up each case has 70 pairs. Each output is checked against a reference. The ratio divides the two medians. Compare ESM with ESM and IIFE with IIFE.
* The workflow runs only on manual dispatch. It uses read-only source access and no project secrets. The Linux RISC-V step checks the architecture and prints the CPU, Node and V8 details. Measurements describe that host and workload only.

Prepared with OpenAI Codex. Rattlebuild sources stay in the upstream repository.
