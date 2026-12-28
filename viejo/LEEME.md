# Código guardado para más adelante

Nada de esta carpeta entra en el juego ni se compila. Son partes del prototipo anterior que sirven para etapas que todavía no llegaron. Al usar una, se adapta, se pasa a `src/` y se borra de acá.

| Archivo | Para qué | Etapa |
|---|---|---|
| `aldea.ts`, `aldea.json`, `frio` en `src/sim/frio.ts` | Cuentas y números de hambre, frío, salud, fogata y cuánto da cada cosa. Ojo: contaban 10 ticks por segundo y ahora son 30 | S1b |
| `obras.ts`, `edificios.ts`, `pisadas.ts`, `receta.test.ts` | Obras pieza por pieza, cómo se dibujan, tierra pisada alrededor, y la prueba de que lo que se ve es lo que cuesta | S1b y S4 |
| `gente.ts` | Posturas de juntar, talar, pescar, comer, dormir y cavar. El cuerpo ya está en `src/vista/personaje.ts` | S1b a S3 |
| `peces.ts` | Peces en el río | S3 |
| `minimapa.ts` | Mapa girado como la vista | S5 |

El árbol que se vuelca al talarlo está en `caer()`, en la versión anterior de `plantas.ts`: `git show 0026427:src/vista/plantas.ts`.
