#!/bin/sh
# Todas las formas de jugar a la vez, una por proceso.
cd "$(dirname "$0")/.." || exit 1
npx esbuild pruebas/balance.ts --bundle --platform=node --format=esm --outfile=node_modules/.cache/balance.mjs --log-level=error || exit 1
echo "Un año                         2 vivos 1 vivo pierde caídas salvados  espera más larga por estación (min)"
seq 0 9 | xargs -P "$(nproc)" -I{} sh -c "node node_modules/.cache/balance.mjs ${1:-8} {} ${2:-28} > node_modules/.cache/b{}.txt 2>&1"
for i in $(seq 0 9); do cat node_modules/.cache/b$i.txt; done
