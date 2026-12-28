# Preparación de modelos y texturas

Los archivos de `src/recursos/` ya están listos. Esto se usa solo para rehacerlos.

En una carpeta de trabajo aparte (`BASE`):
1. `npm i three@0.188.0 @dgreenheck/ez-tree@1.1.0 @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer`
2. Bajar de Poly Haven, en 1K:
   - modelos glTF a `BASE/src/<nombre>/`: `rock_moss_set_02`, `dead_tree_trunk`, `tree_stump_01`
   - color y relieve (`nor_gl`) en JPG a `BASE/src/tex/<nombre>.jpg` y `<nombre>_n.jpg`: `leafy_grass`, `forrest_ground_01`, `forest_leaves_02`, `ganges_river_pebbles`, `bark_brown_02`
3. `node herramientas/preparar-modelos.mjs BASE src/recursos/modelos.glb`
4. `python3 herramientas/preparar-texturas.py BASE src/recursos` (necesita Pillow y NumPy)

5. Si cambió `modelos.glb` o `hojas.webp`, elegir de nuevo las hojas de la vista de lejos (si no, el juego avisa al abrir que no coinciden):
   - `python3 -c "from PIL import Image; open('BASE/alfa.raw','wb').write(Image.open('src/recursos/hojas.webp').convert('RGBA').getchannel('A').tobytes())"`
   - `node herramientas/elegir-hojas.mjs BASE BASE/alfa.raw src/recursos/modelos.glb src/recursos/hojas-fondo.json`

Las fotos de las construcciones en los gráficos altos salen de `herramientas/preparar-obra.py`; al principio del archivo dice qué bajar y cómo usarlo.

## Los cuerpos

`cuerpos.glb`, `piel_*.webp`, `pelo.webp`, `lino*.webp` y `src/datos/cuerpo.json` se rehacen así, con NumPy y Pillow:
1. Armar una carpeta `FUENTES` con estas adentro:
   - `mpfb2`: la carpeta `anny/data/mpfb2` del paquete de Python `anny` 0.6.2 (`pip download --no-deps anny==0.6.2`, y descomprimirlo). Trae la malla, las formas y el esqueleto de MakeHuman.
   - `sistema`, `hair01`, `cejas`, `skins02`: los paquetes [makehuman_system_assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html), [hair01](https://static.makehumancommunity.org/assets/assetpacks/hair01.html), eyebrows01 y skins02, descomprimidos.
   - `tela`: color y relieve de [rough_linen](https://polyhaven.com/a/rough_linen), en JPG 1K.
2. `python3 -I herramientas/preparar-cuerpos.py FUENTES TRABAJO src/recursos src/datos/cuerpo.json` (con `mallas` al final no rehace las fotos).
3. `node herramientas/empaquetar-cuerpos.mjs BASE TRABAJO src/recursos/cuerpos.glb`

`preparar-paleta.py` rehace `src/datos/paleta.json` a partir de capturas del juego sin paleta en las cuatro estaciones.

## De dónde sale cada cosa

| Archivo | Origen | Licencia |
|---|---|---|
| Árboles y arbustos (`modelos.glb`) | Generados con [ez-tree](https://github.com/dgreenheck/ez-tree), de Daniel Greenheck | MIT |
| `hojas.webp` | Imágenes de hojas incluidas en ez-tree, recoloreadas | MIT |
| Piedras: `roca*`, modelos `roca0` a `roca6` | Poly Haven, [rock_moss_set_02](https://polyhaven.com/a/rock_moss_set_02) | CC0 |
| Tronco caído: `caido*` | Poly Haven, [dead_tree_trunk](https://polyhaven.com/a/dead_tree_trunk) | CC0 |
| Tocón: `tocon*` | Poly Haven, [tree_stump_01](https://polyhaven.com/a/tree_stump_01) | CC0 |
| `pasto.webp` | Poly Haven, [leafy_grass](https://polyhaven.com/a/leafy_grass) | CC0 |
| `bosque.webp` | Poly Haven, [forest_leaves_02](https://polyhaven.com/a/forest_leaves_02) | CC0 |
| `suelo_n.webp` | Poly Haven, [forrest_ground_01](https://polyhaven.com/a/forrest_ground_01) | CC0 |
| `guijarros*.webp` | Poly Haven, [ganges_river_pebbles](https://polyhaven.com/a/ganges_river_pebbles) | CC0 |
| `corteza*.webp` | Poly Haven, [bark_brown_02](https://polyhaven.com/a/bark_brown_02) | CC0 |
| `paja*.webp` | Poly Haven, [thatch_roof_angled](https://polyhaven.com/a/thatch_roof_angled) | CC0 |
| `veta.webp` | Poly Haven, [white_oak_veneer](https://polyhaven.com/a/white_oak_veneer) | CC0 |
| `piedra*.webp` | Poly Haven, [rock_01](https://polyhaven.com/a/rock_01) | CC0 |
| Plantas de bayas, pie de los árboles y piezas de construcciones, peces y caña de pescar | Hechos por código (`bayas.ts`, `personaje.ts`, `pies.ts`, `piezas.ts`, `piezas-finas.ts` y, en `viejo/`, `peces.ts` y `gente.ts`) | Propia |
| Cuerpos, ojos, pestañas y esqueleto (`cuerpos.glb`), `piel_hombre.webp`, `piel_mujer.webp` | [MakeHuman](https://static.makehumancommunity.org/about/license.html): malla base y recursos del sistema | CC0 |
| Pelo (`cuerpos.glb`, `pelo.webp`) | MakeHuman, paquete hair01: `sonntag78_junglebook_hair` (ella) y `culturalibre_hair_02` (él) | CC0, ver abajo |
| Cejas y relieve de la piel (`piel_*.webp`, `piel_n.webp`) | MakeHuman, paquetes eyebrows01 y skins02 | CC0 |
| `lino.webp`, `lino_n.webp` | Poly Haven, [rough_linen](https://polyhaven.com/a/rough_linen) | CC0 |
| Prendas mínimas, soga y movimientos | Hechos por código (`preparar-cuerpos.py`, `posturas.ts`, `gestos.ts`) | Propia |
| `ondas_n.webp` | Hecha por `preparar-texturas.py` | Propia |

**Sobre los peinados:** la página y la ficha del paquete dicen CC0, pero dentro de los archivos `.mhclo` de esos dos queda una línea vieja que dice "AGPL3", que la pone sola la herramienta que los exporta. Por las dudas ese archivo no se usa: de cada peinado se toman solo la forma (`.obj`) y la foto.

CC0 permite usar todo sin condiciones. MIT pide conservar este aviso: *ez-tree, Copyright (c) 2024 Daniel Greenheck, MIT License*, cuyo texto completo está en `herramientas/LICENCIA-ez-tree.txt`.

## Comprobar el juego sin el iPhone

- `npx tsx herramientas/repetir-registro.ts registro.txt`: repite la partida de un registro pegado y dice si termina igual.

Las demás usan un navegador (Playwright) y el juego servido con `npm run build && npx vite preview --port 4173`:
- `node herramientas/probar-toques.cjs`: usa el juego con toques, como en un teléfono, y avisa si algo no responde. Con `PARTE=1` a `4` delante hace solo una parte; las cuatro pueden correr a la vez.
- `node herramientas/caminata.cjs http://localhost:4173/ "semilla=7&graficos=bajo"`: camina sola varios kilómetros y muestra si crece la memoria, si alguna zona llegó tarde y cuánto trabajo da cada cuadro.
- `node herramientas/medir-recorrido.cjs [dirección] [gráficos]`: cuenta cuánto se dibuja a cada distancia, para comparar antes y después de un cambio.
- `node herramientas/comparar-versiones.cjs [gráficos] [distancias]`: cuánto tarda cada cuadro en la versión publicada, servida en el puerto 4199, contra la nueva. Sirve para comparar, no para saber cuánto rinde un teléfono.

Para mirar al personaje y los árboles de cerca, con `npx vite --port 4310` andando (no se publican):
- `node herramientas/ver-posturas.cjs lista.json salida.png`: una hoja de fotos con las posturas que se pidan. Qué se puede pedir está en `banco.ts`.
- `http://127.0.0.1:4310/herramientas/arboles.html`: los árboles de perfil junto a una persona de 1,75 metros.

Para probar, la dirección acepta `?semilla=7&sexo=mujer&graficos=medio&modo=permanente&lugar=este,sur`. Con `modo=paseo` no hay hambre ni sed. Con `semilla` no se toca la partida guardada.
