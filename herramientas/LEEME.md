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
| `lino.webp` | Poly Haven, [rough_linen](https://polyhaven.com/a/rough_linen) | CC0 |
| Cuerpos, pelo, ropa interior y movimientos | Hechos por código (`escultura.ts`, `muneco.ts`, `posturas.ts`, `gestos.ts`, `pasos.ts`) | Propia |
| `ondas_n.webp` | Hecha por `preparar-texturas.py` | Propia |

CC0 permite usar todo sin condiciones. MIT pide conservar este aviso: *ez-tree, Copyright (c) 2024 Daniel Greenheck, MIT License*, cuyo texto completo está en `herramientas/LICENCIA-ez-tree.txt`.

## Comprobar el juego sin el iPhone

- `npx tsx herramientas/revisar-movimientos.ts [cuántas] [parte] [partes] [tipo]`: arma cientos de situaciones al azar (caminar, girar, saltar, treparse, construir…) a distintas velocidades y pendientes, y busca en cada cuadro lo que se vería mal: pies que patinan o se hunden, brazos o piernas que no llegan, partes que se atraviesan y tirones. No usa navegador. `DETALLE=número` muestra una sola, cuadro por cuadro; `TANDA=número` arma otras situaciones, para no revisar siempre las mismas; `ESTRICTO=1` marca también lo que casi no se ve; `SEGUNDA=1` cambia a la segunda tanda, con mezclas de movimientos al azar (caminar, saltar, fabricar, talar, tomar agua y echar leña, cortados a la mitad); `BOLSAS=1` les pone bolsa o mochila a todas, y no solo a 4 de cada 10. Lo que marca hay que mirarlo: no todo se nota. Con `ABRE=1` delante, además se saca y se pone la mochila en cualquier momento.
- `node herramientas/mochila-al-azar.cjs [semilla] [cuántas]`, con `npx vite --port 4310` andando: usa la mochila con el dedo, al azar: arrastra, gira con otro dedo, cierra o cambia de pestaña a mitad de camino. Después de cada cosa revisa que no se pierda, se duplique ni se encime nada, y que se vea lo que hay. No hay que cambiar el código mientras corre: la página se recarga.
- `npx tsx herramientas/repetir-registro.ts registro.txt`: repite la partida de un registro pegado y dice si termina igual.

Las demás usan un navegador (Playwright) y el juego servido con `npm run build && npx vite preview --port 4173`:
- `node herramientas/probar-toques.cjs`: usa el juego con toques, como en un teléfono, y avisa si algo no responde. Con `PARTE=1` a `16` delante hace solo una parte; se pueden correr de a dos o tres a la vez.
- `node herramientas/caminata.cjs http://localhost:4173/ "semilla=7&graficos=bajo"`: camina sola varios kilómetros y muestra si crece la memoria, si alguna zona llegó tarde y cuánto trabajo da cada cuadro.
- `node herramientas/medir-recorrido.cjs [dirección] [gráficos]`: cuenta cuánto se dibuja a cada distancia, para comparar antes y después de un cambio.
- `node herramientas/comparar-versiones.cjs [gráficos] [distancias]`: cuánto tarda cada cuadro en la versión publicada, servida en el puerto 4199, contra la nueva. Sirve para comparar, no para saber cuánto rinde un teléfono.

Para mirar al personaje y los árboles de cerca, con `npx vite --port 4310` andando (no se publican):
- `node herramientas/ver-posturas.cjs lista.json salida.png`: una hoja de fotos con las posturas que se pidan. Qué se puede pedir está en `banco.ts`: por ejemplo, `pista` pone troncos y piedras en el camino, y `rumbo` lo hace ir de costado o para atrás. `puestas` le cuelga bolsas, y `abre` y `cierra` dicen en qué segundo se saca y se pone la mochila.
- `node herramientas/medir-piedras.cjs src/datos/piedras.json`: mide la altura de cada modelo de piedra, que es donde se apoyan los pies al treparse. Rehacerlo si cambian los modelos, y revisar que quede el mismo formato.
- `http://127.0.0.1:4310/herramientas/arboles.html`: los árboles de perfil junto a una persona de 1,75 metros.

Para probar, la dirección acepta `?semilla=7&sexo=mujer&graficos=medio&modo=permanente&lugar=este,sur`. Con `modo=paseo` no hay hambre ni sed. Con `semilla` no se toca la partida guardada.
