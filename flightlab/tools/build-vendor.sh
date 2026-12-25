#!/usr/bin/env bash
# Rebuilds the two third-party files in ../vendor. Only needed to upgrade them;
# the game itself has no build step.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
cp "$here/codemirror-entry.js" "$work/entry.js"
cd "$work"
npm init -y >/dev/null
npm install --no-audit --no-fund \
  @micropython/micropython-webassembly-pyscript@1.29.0-6 \
  codemirror@6.0.2 @codemirror/lang-python@6.2.1 @codemirror/state@6.7.6 \
  @codemirror/view@6.44.5 @codemirror/commands@6.11.2 @codemirror/language@6.13.1 \
  @codemirror/autocomplete@6.20.4 @lezer/highlight@1.2.5 three@0.188.0 esbuild
npx esbuild entry.js --bundle --format=esm --minify --target=es2020 --outfile="$here/../vendor/codemirror.js"
npx esbuild node_modules/three/build/three.module.js --bundle --format=esm --minify --target=es2020 --outfile="$here/../vendor/three.js"
cp node_modules/@micropython/micropython-webassembly-pyscript/micropython.{mjs,wasm} "$here/../vendor/"
echo "vendor/ rebuilt"
