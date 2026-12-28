#!/bin/sh
# Todas las estrategias a la vez, una por proceso.
cd "$(dirname "$0")/.." || exit 1
npx esbuild pruebas/balance.ts --bundle --platform=node --format=esm --outfile=node_modules/.cache/balance.mjs --log-level=error
echo "Estrategia                       Meta  Perdidas  Turno meta  Gente al final  Muertes  Inv.1"
seq 0 11 | xargs -P "$(nproc)" -I{} sh -c "node node_modules/.cache/balance.mjs ${1:-200} {} ${2:-40} > node_modules/.cache/b{}.txt"
for i in $(seq 0 11); do cat node_modules/.cache/b$i.txt; done
