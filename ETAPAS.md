# Etapas

## Estado actual

- **Plan aprobado.** Sigue la **etapa S1a**: caminar por un mundo sin fin. Todavía no se empezó.
- Los documentos ya describen solo este juego. **El código todavía no:** el juego publicado y `src/` son de un prototipo anterior. Limpiarlo es lo primero de la S1a; ver "Punto de partida del código".
- **Pedidos guardados:** al empezar cada etapa, leer los suyos en `PEDIDOS.md` y hacerlos.

## Lista de etapas

| Etapa | Contenido | Estado |
|---|---|---|
| S1a | **Caminar por un mundo sin fin.** Un personaje con joystick y botones, y el mundo que se genera por zonas a medida que camina, igual cada vez que se vuelve. Medir en el iPhone que no se trabe | Sigue |
| S1b | **Prueba corta de survival.** Mochila, juntar ramas, piedras, fibras y bayas, tomar agua del río, hambre, sed y frío, hacha simple, fogata y refugio. Modo normal y modo muerte permanente | Pendiente |
| **PUERTA A** | **Tras jugar unos días: ¿querés jugar otra vez?** Si no, se cambia antes de seguir | Pendiente |
| S2 | Cuerpo nuevo con codos, rodillas y pies, movimientos naturales y gestos con cada herramienta | Pendiente |
| S3 | Fabricar: herramientas, ropa y puestos de trabajo que empiezan provisorios y se mejoran. Guardar en el suelo o bajo techo, con madera que se humedece y comida que se pudre. Pesca con caña. Árboles que caen y se cortan en el suelo | Pendiente |
| S4 | La casa: pisos, paredes, puertas y techos puestos uno por uno donde se quiera, y muebles | Pendiente |
| S5 | Explorar: biomas distintos, lagos, relieve, materiales que solo están lejos y mapa que se va descubriendo | Pendiente |
| S6 | Clima: lluvia, tormenta y nieve. Heridas y cómo curarlas. Invierno completo | Pendiente |
| S7 | Animales reales: caza, cuero y carne, y algunos peligrosos, como lobos | Pendiente |
| S8 | Cultivos y animales de granja | Pendiente |
| **PUERTA B** | **La prueban al menos 3 personas que no conocen el juego** | Pendiente |

**Límites para avisar siempre:** el mundo no tiene fin, pero el terreno no se rompe bloque por bloque ni hay túneles.

## Detalle de la etapa S1a

Objetivo: que dé gusto recorrer el mundo y que el iPhone no se trabe al crear zonas nuevas. Es el mayor riesgo del plan, por eso va primero.

### Qué incluye
- Sacar del código lo que no es de este juego.
- Un personaje, con el cuerpo que ya existe, que camina con joystick. La cámara lo sigue.
- Mundo por zonas, sin borde: suelo, pasto, árboles, arbustos, piedras y agua que sigue de una zona a la otra.
- Volver a un lugar y encontrarlo exactamente igual.
- Día y noche y estaciones, como ya funcionan.
- Guardar solo la semilla, el lugar, la fecha y lo que cambió.
- "Medir" y el registro para copiar, adaptados: que anoten cuánto tarda cada zona nueva y los tirones al caminar.

### Qué no incluye
Mochila, juntar, hambre, sed, frío, fabricar ni construir: son de la S1b.

### Cómo se hace
- La zona se define por semilla y posición, sin gráficos, y se prueba primero: misma zona en cualquier orden, bordes que coinciden (un árbol, una piedra o el río no se cortan ni se repiten entre dos zonas) y posiciones negativas.
- Después el dibujo: preparar zonas de a poco y soltar las que quedan lejos, sin que la memoria crezca al caminar mucho.
- Choques del personaje con árboles, piedras y agua, sin quedar trabado en las esquinas.
- Probar una caminata automática larga, de varios kilómetros, midiendo memoria y tirones.

### Hay que decidir al empezar
- Si el personaje se elige hombre o mujer al empezar (recomendada: los dos cuerpos ya existen) o es uno fijo.
- Joystick siempre en el mismo lugar, o que aparezca donde se apoya el dedo (recomendada).
- Si se puede correr desde ahora (recomendada: hace falta para recorrer) o recién con el cansancio, en la S1b.

### Queda lista cuando
- Se camina varios minutos en línea recta en el iPhone sin tirones que molesten. Objetivo: 30 cuadros por segundo o más, estables, en gráficos medios.
- Al volver, el lugar es el mismo.
- La persona dueña dice que da gusto moverse.

## Detalle de la etapa S1b

- Se arranca sin nada: ni construcciones ni herramientas.
- Ramas bajo los árboles, piedras sueltas, fibras y bayas se juntan a mano. Con eso, un hacha simple, una fogata y un refugio.
- Hambre, sed y frío, que avisan con tiempo antes de hacer daño.
- Al empezar se elige modo normal o muerte permanente.
- Partidas automáticas de varios días para comprobar que se puede sobrevivir y que descuidarse tiene consecuencias.

**Hay que decidir al empezar:** si lo que se pierde al morir en modo normal queda tirado en ese lugar y se puede ir a buscar, o desaparece.

## Puertas

**Puerta A:** la persona dueña juega varios días del juego, en momentos distintos, y quiere jugar otra vez. También: que el comienzo no se haga lento y que haya habido un momento de apuro que se resolvió por una buena decisión.

**Puerta B:** la prueban 3 personas que no conocen el juego, sin explicarles nada.

## Punto de partida del código

`src/` viene de un prototipo anterior. Antes de borrar un archivo, sacar de él lo que sirve.

| Qué hacer | Archivos |
|---|---|
| **Sirve** casi como está | Luz, sol y estaciones (`ambiente.ts`, `luz.json`, `calendario.json`, `estaciones-vista.json`), estilo de píxel y sombras (`pixeles.ts`, `sombras.ts`), niveles de gráficos (`graficos.ts`), modelos y texturas (`src/recursos/`, `plantas.ts`, `bayas.ts`, `piezas.ts`, `piezas-finas.ts`, `peces.ts`), azar y ruido (`azar.ts`), fecha y hora (`reloj.ts`), frío por estación y hora (`frio.ts`) |
| **Adaptar** a un mundo por zonas | `mapa.ts` (la altura y el bosque ya salen de una cuenta por punto; los árboles, arbustos y piedras salen de un azar en fila para todo el mapa; el río es uno solo), `terreno.ts`, `plantas.ts`, `agua.ts`, `pies.ts`, `minimapa.ts` |
| **Adaptar** a un solo personaje | `gente.ts` (el cuerpo), `camara.ts`, `controles.ts` y `estilo.css` (paneles), `guardado.ts` y `partida.ts` (clave de guardado nueva), `registro.ts`, `medidor.ts`, `main.ts` |
| **Aprovechar en la S1b** las reglas de hambre, frío, salud, fogata y obras pieza por pieza | `aldea.ts`, `obras.ts`, `aldea.json`: tomar de ahí las cuentas y los números, y después borrarlos |
| **Borrar** | Reparto de trabajos, varias personas, velocidades, el botón de probar el invierno, las pruebas y las partidas automáticas de esas reglas, y los datos `materiales`, `recetas`, `edificios`, `trabajos`, `clima`, `reglas` y `nombres` si nada los usa |

También cambiar el nombre en `package.json`, el título de `index.html`, y `herramientas/probar-toques.cjs`, `repetir-registro.ts` y `pruebas/`, que prueban lo que se borra.

La versión publicada sigue siendo la del prototipo hasta que la S1a esté lista y la persona dueña apruebe reemplazarla. La partida nueva usa una clave de guardado distinta.

## Lo que ya se aprendió

- **Cuadros por segundo en el iPhone 14 Plus** (promedio/peores momentos de cerca, a media distancia y de lejos): alto 39/23, 31/22 y 35/23; ultra 31/23, 33/25 y 31/24. Medio, jugando: 54, con el peor cuadro en 36 milisegundos. Lo que más pesa son los árboles.
- **Lo que se dibuja por primera vez traba el juego** si no se preparó antes. Con zonas nuevas a cada rato, es el punto a cuidar.
- Acá no hay tarjeta gráfica: medir en esta máquina sirve para comparar versiones, no para saber cuánto rinde el iPhone.
- Safari puede borrar lo guardado si pasan 7 días sin abrir la página. Agregarla a la pantalla de inicio lo evita, pero esa versión guarda aparte: conviene hacerlo antes de una partida larga.
- Las pruebas de solo números no ven todo: una vez alguien quedó yendo y viniendo toda una noche y lo mostró un video. Mirar también cómo se mueve.
- Los carteles que aparecen solos molestan. Lo que hay que saber se muestra con íconos y en paneles.
