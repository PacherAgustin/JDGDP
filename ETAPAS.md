# Etapas

## Estado actual

- Etapa 0: terminada. La página se vio en el iPhone.
- **Etapa 1: terminada. El prototipo por turnos se descartó: no resultó divertido.** Sus archivos de datos y su balance sirven como punto de partida.
- **Puerta 1: no aprobada.** El prototipo no mostraba lo que importa: ver vivir la aldea en tiempo real. Sigue sin saberse si las decisiones con los materiales son interesantes.
- **Etapa 2: terminada.** La escena viva funciona bien en el iPhone: los peores momentos dan 41 cuadros por segundo de cerca, 39 a media distancia y 32 de lejos.
- **Pedidos guardados:** al empezar cada etapa, leer los suyos en `PEDIDOS.md` y hacerlos.
- **Etapa 3a: terminada**, cerrada por pedido de la persona dueña del proyecto. En el iPhone 14 Plus, los gráficos medios dan 54 cuadros por segundo. Quedaron cosas sin confirmar a mano: están en "Sin confirmar al cerrar la 3a".
- **CAMBIO DE RUMBO PEDIDO:** la persona dueña no está conforme con el juego y quiere un survival con un solo personaje (pedido J en `PEDIDOS.md`). La lista de etapas y la segunda mitad de la 3b quedan frenadas hasta que apruebe un plan nuevo. Los arreglos de la fogata, el vaivén y los peces están hechos, sin publicar.
- **Etapa 3b: frenada.** Está hecha la primera mitad, el invierno, y falta que se pruebe en el iPhone. La segunda (cuerpo nuevo, movimientos y gestos sociales) empieza recién cuando la persona dueña apruebe el invierno. Ver "Detalle de la etapa 3b".

## Plan nuevo: survival (PROPUESTA, sin aprobar)

Un solo personaje, manejado con joystick y botones, en un mundo realista sin monstruos. Mismos gráficos y vista en diagonal desde arriba. Cuando se apruebe, reemplaza a la lista de abajo, y hay que actualizar `DISENO.md` y `CLAUDE.md` (dicen "gestión de aldeas" y tienen reglas sobre aldeanos).

| Etapa | Contenido |
|---|---|
| S1a | **Caminar por un mundo sin fin.** Un personaje con joystick y botones, y el mundo que se genera por zonas a medida que camina, igual cada vez que se vuelve (pedido K). Medir en el iPhone que no se trabe |
| S1b | **Prueba corta de survival.** Mochila, juntar ramas, piedras, fibras y bayas, tomar agua del río, hambre, sed y frío, hacha simple, fogata y refugio. Modo normal y modo muerte permanente. Guardado aparte del de la aldea |
| **PUERTA A** | **Tras jugar unos días: ¿querés jugar otra vez?** Si no, se cambia antes de seguir |
| S2 | Cuerpo nuevo con codos, rodillas y pies, movimientos naturales y gestos con cada herramienta |
| S3 | Fabricar: herramientas, ropa y puestos de trabajo que empiezan provisorios y se mejoran. Guardar en el suelo o bajo techo, con madera que se humedece y comida que se pudre. Pesca con caña |
| S4 | La casa: pisos, paredes, puertas y techos puestos uno por uno donde se quiera, y muebles |
| S5 | Explorar: biomas distintos, lagos, materiales que solo están lejos y mapa que se va descubriendo |
| S6 | Lluvia, tormenta y nieve, heridas y cómo curarlas, e invierno completo |
| S7 | Animales reales: caza, cuero y carne, y algunos peligrosos, como lobos |
| S8 | Cultivos y animales de granja |
| **PUERTA B** | **La prueban al menos 3 personas que no conocen el juego** |

**Límites para avisar siempre:** el mundo no tiene fin, pero el terreno no se rompe bloque por bloque ni hay túneles. Las zonas van en la S1a y no más adelante, porque cambiarlas después obligaría a rehacer el mapa, el dibujo y las partidas guardadas.

**Se aprovecha:** escena, luz, estaciones, mapa, obras por piezas, fuego, frío, salud, guardado y registro. **Se rehace:** controles, paneles y equilibrio. **Se deja:** aldeanos, trabajos asignados, velocidades, viajeros, familias y caminos obligatorios. La aldea sigue en el historial del repositorio.

## Lista de etapas

Es la del juego de aldeas, frenada. Queda como referencia hasta que se apruebe el plan nuevo.

| Etapa | Contenido | Estado |
|---|---|---|
| 0 | Documentos y reglas. Página de prueba en GitHub Pages | Terminada |
| 1 | Prototipo con botones, sin 3D | Terminada; los turnos se descartaron |
| 2 | Primera escena viva, en horizontal y tiempo real: paisaje realista, cámara que se mueve y se acerca, 2 aldeanos que caminan, juntan de a 1, llevan y hacen una fogata. Simulación con ticks y semilla. Medir en el iPhone | Terminada |
| 3a | Día y noche, comer y dormir, colocación táctil de edificios, refugio, almacén, obras por fases, HUD nuevo y guardado. Un material de prueba agregado solo con datos. Sin peligro real todavía | Terminada |
| 3b | Frío, salud y muerte, invierno, comida para el invierno, movimientos más naturales y 100 partidas automáticas de un año sin errores | En curso: invierno hecho, sin probar en el iPhone |
| **PUERTA 1** | **Prueba personal del primer año en tiempo real** | Pendiente |
| 4 | Leñador, caminos de tierra que hay que tener para usar los edificios, carga a mano completa y avisos. Medir 50 aldeanos en el iPhone y el ritmo de decisiones. Ver "Detalle de la etapa 4" | Pendiente |
| 5 | Resto de los materiales del MVP, taller, caza, huertas, ahumado, suelo y efecto gradual de las estaciones en los cultivos (el paisaje ya cambia de a poco desde la 3a). Arbustos que se propagan: las bayas que nadie junta caen y nacen arbustos nuevos al lado | Pendiente |
| 6 | Crecimiento: viajeros, embarazos, niños, vejez, niveles de casa y carretilla sin ruedas | Pendiente |
| 7 | Legibilidad, tutorial y balance. Dificultades tranquila y dura | Pendiente |
| **PUERTA 2** | **MVP aprobado por la persona dueña del proyecto, tras probarlo al menos 3 personas que no conocen el juego** | Pendiente |
| 8 | Rotación de 90° y oclusión (ver a los aldeanos detrás de los edificios) | Pendiente |
| 9 | Investigación, rueda, ladrillos, aserradero (los troncos talados van primero ahí y salen tablas), cocina, tintes completos, mercado sin moneda y puesto de construcción con constructores fijos | Pendiente |
| 10 | Metal, desgaste y 3 o 4 máquinas | Pendiente |
| 11 | Elección de mapa, como desierto o invierno infinito | Pendiente |
| 12a | Trueque con otras aldeas | Pendiente |
| 12b | Moneda e ingresos por cada casa | Pendiente |
| 13 | Electricidad. Sin detalle; se decide después de la puerta 2 | Pendiente |
| 14 | Guerra y conquista, opcional: se puede apagar al crear la partida. Sin detalle; se decide después de la puerta 2 | Pendiente |

**Detalle de la 12a:** dentro de la partida aparece temprano, cuando hay excedentes. Lo escaso o elaborado vale más, el otro pueblo cobra un margen y tiene stock limitado, y vender mucho de lo mismo baja su valor por un tiempo.

**Detalle de la 12b:** los aldeanos no pagan. No hay ricos ni pobres.

## Detalle de la etapa 2

Objetivo: ver algo vivo que dé gusto mirar, y saber si el iPhone 14 Plus aguanta el estilo realista.

### Qué incluye
- Horizontal. Si el teléfono está en vertical, un aviso pide girarlo.
- Paisaje visto en diagonal desde arriba: río, árboles, pasto, piedras y sombras. Referencias en `IDEAS.md`.
- Mover la cámara con un dedo y acercar o alejar con dos. Sin giro para el jugador; un botón interno de prueba la gira 90°.
- Hombre y mujer caminan esquivando obstáculos, juntan madera y piedra de a 1 y la llevan a un lugar de acopio. Con más habilidad, cada unidad tarda menos.
- Construyen una fogata a la vista.
- Pausa y velocidades x1 a x5.
- Muestra de las cuatro estaciones con un botón de prueba.

### Qué no incluye
Hambre, frío, muerte, otros edificios ni guardado. Eso es la etapa 3.

### Cómo se hace
- La simulación nueva va con ticks, celdas y semilla, y se prueba sin gráficos. De la etapa 1 se aprovechan los datos, no la lógica por turnos.
- Primero una escena chica y quieta para aprobar el estilo en el iPhone. Recién después, aldeanos y trabajo.
- Los modelos y texturas de terceros tienen que ser de uso libre. Anotar de dónde sale cada uno.

### Decidido al empezar
- Gráficos en 3D, no imágenes ya hechas. Empezó con materiales realistas; se cambió a píxeles finos.
- Órdenes de las dos formas: un trabajo que siguen solos y, además, tocar un árbol o una piedra puntual para que empiecen por ahí.
- Cada unidad se suma al dejarla en el acopio.

### Avance de la etapa 2
- [x] Mapa con semilla y celdas, sin gráficos (`src/sim/mapa.ts`), con pruebas automáticas.
- [x] Escena quieta: río con reflejos, bosque, pasto, piedras, sombras y las cuatro estaciones. Código en `src/vista/`; origen y licencia de cada recurso en `herramientas/LEEME.md`.
- [x] Cámara con uno y dos dedos, botones de prueba para girar y cambiar de estación, y aviso para girar el teléfono.
- [x] Botón "Medir": 21 segundos (32 desde la 3a) con la cámara sola, de cerca, a media distancia y de lejos.
- [x] Primera medición en el iPhone, versión realista: promedio 43 cerca, 49 media y 40 lejos; peores momentos 26, 23 y 20. No cumple "estables": al rehacer las sombras, un solo cuadro llega a 5,8 millones de triángulos.
- [x] Estilo elegido entre cuatro muestras: píxel fino con los colores vivos de la muestra ilustrada. La paleta de 72 colores está en `src/datos/paleta.json`.
- [x] Alivianado: sombras y reflejos con menos detalle, y solo se dibuja lo que cae en la pantalla. El cuadro más pesado bajó de 5,8 a 2,1 millones de triángulos.
- [x] Botón para copiar el resultado de "Medir" como texto.
- [x] Estilo aprobado en el iPhone. Medición: promedio 55 cerca, 55 media y 40 lejos; peores momentos 36, 38 y 26. De lejos todavía no llega a 30.
- [x] Alivianado de la vista lejana: las sombras se dibujaban dos veces e incluían árboles fuera de la pantalla. El cuadro más pesado bajó de 2,1 a 0,9 millones de triángulos sin cambiar la imagen.
- [x] Aldeanos que caminan esquivando obstáculos, órdenes de las dos formas, recolección de a 1, acopio, habilidad, fogata, pausa y velocidades. Reglas en `src/sim/aldea.ts` y números en `src/datos/aldea.json`.
- [x] Detrás de un árbol, el aldeano se ve como una silueta tramada.
- [x] Registro para copiar (menú "Prueba" o al terminar de medir): aparato, tirones y su causa, errores, estado de la aldea y órdenes. Con la semilla y las órdenes se repite la partida. Si la página se cierra de golpe, el registro anterior aparece la vez siguiente.
- [x] Aldeanos probados en el iPhone, con registro. Medición: promedio 55 cerca, 57 media y 42 lejos; peores momentos 39, 41 y 27. Al repetir la partida con el registro dio exactamente lo mismo, sin errores.
- [x] Segundo alivianado de la vista lejana. Lo que frena de lejos es la cantidad de piezas, no los píxeles pintados. Ahora los árboles lejanos usan la mitad de hojas, elegidas entre las que más se ven, y el reflejo del río se renueva solo cuando la vista se sale de su margen. En el recorrido de "Medir", el promedio por cuadro bajó de 945 a 553 mil triángulos, menos que a media distancia.
- [x] Lo que se dibuja por primera vez se prepara durante la carga: antes trababa hasta 0,35 segundos al acercar la cámara o encender la fogata.
- [x] La tierra pisada de los edificios se pinta en el mismo suelo, con textura y borde irregular. Antes quedaban triángulos de otro color, y en otoño parecían fuego.
- [x] La fogata muestra sus llamas claras: antes las tapaba la de afuera y se veía un triángulo liso.
- [x] Última medición en el iPhone: promedio 58 cerca, 56 media y 49 lejos; peores momentos 41, 39 y 32. Cumple. El peor tirón bajó de 350 a 47 milisegundos. Si más adelante la vista de lejos baja de 30, lo siguiente es reemplazar los árboles lejanos por imágenes hechas al cargar: sin perspectiva, se verían casi iguales.
- [x] La persona dueña lo notó bien. De 11 toques en el mapa, 2 no dieron con nada. Falta su opinión sobre el ritmo a x1.
- [x] La fogata muestra las piedras que se llevaron: 6, las que pide. Antes dibujaba siempre 10. Se prefirió a subir el pedido, que retrasaba unos 40 segundos el comienzo.
- [x] Herramientas para comprobar el juego sin el iPhone: repetir una partida desde el registro, probar los toques y contar el trabajo de dibujo. Están en `herramientas/LEEME.md`.

### Queda lista cuando
- Se ve y se maneja bien en Safari del iPhone, en horizontal.
- Se midieron los cuadros por segundo en el iPhone. Objetivo: 30 o más, estables.
- La persona dueña aprueba el estilo.

## Detalle de la etapa 3a

Objetivo: vivir los días de la aldea y construir donde uno quiera. El peligro llega en la 3b.

### Decidido
- La etapa 3 se partió en dos.
- De noche, cuando todos duermen, el tiempo corre a x10 y vuelve solo al despertar o con un aviso importante.
- Los edificios se colocan en cualquier punto, no en cuadros. Se arrastran, se giran de a cuartos de vuelta y se confirman. Después se pueden derribar (vuelve la mitad), pero no mover. Si hay árboles en el lugar, quien construye los tala antes.
- Las obras avanzan por fases y pieza por pieza, siempre con alguien poniéndola.
- HUD al estilo de Anno 1800, oscuro. La primera versión, de madera, se descartó al verla. En Opciones se puede pasar a pergamino.
- Lo guardado va en grupos (materias primas y alimentos), cada uno con su medallón y una lista que se arrastra. Los nombres de la gente salen al tocar el retrato con la población.
- No se muestra la hora: se nota por la luz. La estación se ve en un arco con una flecha que avanza.
- Velocidades: pausa y 1, 3, 5 y 7, dibujadas con flechas. Todo sigue la velocidad: gente, hojas, agua y fuego.
- Una orden dada en la hora de descanso se cumple igual, aunque duerma. Trabaja hasta terminar la obra, hasta que se le diga "Que descanse" o hasta que amanezca. Si no durmió, al otro día rinde 70%.
- Quien está por terminar una obra (1 hora de trabajo o menos, con los materiales puestos) la termina antes de descansar.
- Sin carteles: todo se dice dentro de los paneles y con los íconos del costado. Solo queda uno, para una partida dañada.
- Una sola lista de gráficos (`src/datos/graficos.json`): muy bajo, bajo, medio, alto y ultra. Los tres primeros son de píxeles, cada vez más finos; alto y ultra se ven sin píxeles y con texturas en todo. Al empezar, bajo, que es el aspecto de siempre. Si el teléfono va lento y nadie eligió, se alivia el trabajo sin cambiar el aspecto.
- El paisaje cambia de estación de a poco: cada una llega a su máximo a los 2 días y medio y empieza a irse al comenzar el día 5. Son números de `calendario.json` (`plena`). El primer año arranca con la primavera ya entrada.
- Con hambre, comer va primero: se corta la caminata al trabajo, se come y después se sigue.
- El panel de una persona muestra solo quién es, qué hace y qué trabajo tiene. Si alguien tiene hambre sale un ícono a la izquierda (rojo si además no hay nada para comer); al tocarlo, la cámara va hasta esa persona, y si hay varias, cada toque muestra a la siguiente. Los avisos de la izquierda van agrupados: un solo ícono por cada cosa, con la cantidad (por ejemplo, 2 personas libres).
- Al elegir a alguien de la lista, la cámara va hasta ahí, se acerca y lo acompaña hasta que se arrastre el mapa o se cierre su panel.
- El mapa se abre con un botón, ocupa la pantalla y se cierra al elegir un lugar.

### Hecho
- [x] Reglas en `src/sim/`: `aldea.ts` (gente y trabajo), `obras.ts` (lugar, orientación, fases y piezas), `reloj.ts` (fecha y hora) y `partida.ts` (guardar, con versión y migraciones). Números en `src/datos/aldea.json` y `calendario.json`.
- [x] Fases de cada obra en `src/datos/aldea.json`: nombre, qué se dice, gesto, en qué parte del piso, costo, piezas y segundos. El almacén tiene 7: suelo, cimientos, postes, piso, paredes, vigas y techo.
- [x] Cada constructor sabe qué pieza pone, dónde va y con qué gesto (`accion.pieza`, `accion.gesto` y `lugarDePieza`). De ahí se toman los movimientos detallados de más adelante.
- [x] Luz según la hora (`src/datos/luz.json`), sombras que giran con el sol y fuego que alumbra de noche.
- [x] Guardado solo en el teléfono, con copia de respaldo. Con `?semilla=7` en el enlace se prueba un mapa sin tocar la partida.
- [x] El registro guarda todas las órdenes. Una partida de 3 días repetida desde el registro terminó igual.
- [x] 98 pruebas automáticas, prueba de toques y 24 partidas automáticas de 2 días sin errores. La fogata sale a los 5 minutos, el refugio a los 10 y el almacén a los 22 (a x1).
- [x] El trabajo de dibujo casi no cambió: de 578 a 585 mil triángulos por cuadro de cerca, de 675 a 694 a media distancia y de 553 a 583 de lejos.

### Correcciones tras la primera prueba en el iPhone
- [x] No se podía abrir la lista de la gente: el retrato se corría al apoyar el dedo. La prueba de toques ahora imita el borde del iPhone y lo revisa.
- [x] El sol y las sombras saltaban cada 12 segundos. Primero se probó con dos soles que se fundían; no gustó, porque se veía aparecer una sombra y desaparecer la otra. Ver las correcciones de la segunda prueba.
- [x] Quien construye termina una parte antes de pasar a otra (`zonas`, `anillo` y `seguidas` en `src/datos/aldea.json`). Una persona sola camina 132 metros para hacer el almacén, contra 567 de antes.
- [x] Botones más chicos.
- Primera medición, antes de estas correcciones: promedio y peores momentos de 52/33 cerca, 57/40 media y 45/30 lejos. En partida, de 54 a 60 cuadros por segundo. Colocar con el dedo anduvo bien. Su partida, repetida desde el registro, terminó igual; la espera más larga sin decidir fue de 4,8 minutos.

### Correcciones tras la segunda prueba en el iPhone
- [x] Una sola sombra, que se mueve con el sol: se dibuja de nuevo cada 0,09 grados a x1, unas dos veces por segundo, en el mismo cuadro en que se mueven las hojas.
- [x] Las estaciones ya no cambian en un segundo: la mezcla sale de la fecha (`mezclaDe` en `reloj.ts`).
- [x] Al derribar, lo guardado y la mitad de los materiales caen al suelo en pilas de 12 como mucho, cada una en su lugar.
- [x] Con hambre van derecho a la comida, aunque sea del suelo o la que llevan en las manos.
- [x] Los materiales ya no se apilan como una torre: base ancha y capas cada vez más chicas. En el almacén, cada uno tiene su lugar y todo queda bajo el techo, que ahora cubre el edificio entero.
- [x] El fondo del refugio es un triángulo de hojas que cierra debajo del techo. Los techos de hojas y de paja se hacen con hojas y briznas sueltas, no con paños cuadrados; tampoco se ven cuadrados durante la obra.
- [x] Una sola lista de gráficos, con cinco opciones.
- [x] El cartel y el árbol de arriba muestran siempre la estación que se ve, también con el botón de prueba "Ver". Al tocarlos se agrega el día.
- [x] Fuera del panel de la gente la alimentación, cómo durmió y las habilidades. Ícono de hambre y cámara que va hasta la persona.

### Gráficos altos y edificios con su costo a la vista
Pedidos directos, hechos después de la segunda prueba. Todo lo de imagen se ve en **alto** y **ultra**; los otros tres conservan su aspecto y su costo.
- [x] Río con olas chicas que se mueven, reflejo, fondo que se pierde con la profundidad, espuma y luz en el lecho (`agua.ts`, `olas.ts`).
- [x] Árboles con racimos de hojas, corteza con relieve, luz que atraviesa las hojas y viento; raíces, matas de pasto, hojas caídas y musgo al pie (`plantas.ts`, `pies.ts`).
- [x] Sombras nítidas donde algo toca el suelo y suaves a lo lejos, y rincones más oscuros (`sombras.ts`). No usa cascadas: la cámara no tiene perspectiva y una sola sombra alcanza para toda la pantalla.
- [x] Cuatro plantas de bayas según especies reales: frambuesa, mora, arándano y grosella (`bayas.ts`). Para las reglas siguen siendo un solo alimento.
- [x] Sol con recorrido real según la hora, la estación y una latitud de 45°, en todos los gráficos. En los altos, además, ámbar al salir y al ponerse, blanco al mediodía y sombra azul (`luz.json`, `ambiente.ts`).
- [x] Madera, piedra y paja recién trabajadas, con relieve (`piezas-finas.ts`).
- [x] Diez variantes de cada edificio, en todos los gráficos. Dependen del número del edificio, así que no cambian al volver a abrir la partida. Al colocarlo se ve la que va a salir.
- [x] **Lo que se ve es lo que cuesta:** cada pieza es una unidad de la receta, en las diez variantes. Los costos y el tiempo de obra no cambiaron; cambiaron los modelos. El almacén dibujaba unas 70 maderas y cuesta 24: por eso ahora es un galpón abierto con troncos gruesos. Lo cuida `pruebas/receta.test.ts`.
- [x] Las partidas pasan a la versión 3: las obras a medio hacer conservan lo avanzado.
- [x] Rendimiento: menos detalle a la distancia, cambiando de a pocas plantas; solo se dibuja lo que se ve; las fotos que usan solo los altos se bajan al elegirlos; y si el teléfono no llega, baja un poco la nitidez en lugar de trabarse (`Alivio` en `graficos.ts`). En esta máquina, un cuadro en alto con 20 edificios pasó de 770 a 390 milisegundos de cerca, de 1.300 a 660 a media distancia y de 1.300 a 970 de lejos; en bajo, de 290 a 230. **No dice cuánto rinde el iPhone**: acá se dibuja sin placa gráfica. En alto cuesta unas tres veces más que en bajo.
- Dos cosas pedidas no convienen en Safari: que la placa arme sola la lista de lo que dibuja ("indirect draw", no existe ahí) y descartar lo tapado preguntándole a la placa (llega tarde y titila). En su lugar se dibuja por grupos y de adelante hacia atrás.

### Segunda pasada de rendimiento, con el registro del iPhone 14 Plus
Con la versión anterior, "Medir" dio en cuadros por segundo (promedio/peores momentos, de cerca, a media distancia y de lejos): **alto 41/28, 38/32 y 36/29** y **ultra 25/17, 18/15 y 19/17**, los dos ya con la nitidez al mínimo. El tiempo subía junto con la cantidad de puntos pintados: frenaba la tarjeta gráfica, no el procesador.
- [x] El último paso (color, sombra de contacto, bruma) se calculaba en los 3,5 millones de puntos de la pantalla, fuera cual fuera el dibujo. En alto y ultra ahora se hace en el tamaño del dibujo y lo agranda el navegador (`ajustar` en `main.ts`).
- [x] Pasto: fijo en el mapa, y las matas que no crecen ya no se mandan a dibujar. La sombra se busca en cada punta de la hojita y no en cada punto de la imagen (`terreno.ts`, `SOMBRA_EN_PUNTAS`).
- [x] Sombras suaves con menos lecturas; las hojas usan una versión corta. Ultra pasa de un mapa de 3072 a 2048.
- [x] Copas ordenadas de afuera hacia adentro: lo tapado no se calcula. Bayas y troncos más simples a la distancia.
- [x] Las manchas del suelo y del agua salen de una tabla en vez de calcularse (RUIDO en `ambiente.ts`).
- [x] La nitidez se ajusta en uno o dos pasos y no en cinco, y arranca de nuevo al cambiar de gráficos: antes, lo que se bajaba en ultra quedaba pegado en alto.
- [x] "Medir" suma unos 10 segundos: con la cámara quieta apaga de a una parte y anota cuánto pesa cada una.

En esta máquina, contra la versión publicada (imagen / sombras): alto baja 23% de cerca, 33% a media distancia y 35% de lejos; ultra, la mitad a media distancia y 60% de lejos, y sus sombras, entre la mitad y un tercio. Acá dibuja el procesador y no una tarjeta gráfica: **no dice cuántos cuadros va a dar el iPhone.** Titila igual o menos que antes.

**Resultado en el iPhone 14 Plus:** ultra pasó a 31/23, 33/25 y 31/24, y se ve más nítido. Alto no mejoró: 39/23, 31/22 y 35/23, apenas más nítido. Por partes, en alto lo que más pesa son los árboles: 31 ms por cuadro con ellos y 18 sin ellos. La pantalla va a 60: lo que no llega a tiempo espera al siguiente y el promedio cae cerca de 30. No se les pone un tope de 30 porque alto y ultra son para equipos mejores (ver `DISENO.md`).
- [x] Las sombras de media distancia se hacen con 40% menos de trabajo y se rehacen menos veces al mover el mapa: eran la causa más anotada de los tirones.

**Medio en el iPhone 14 Plus, jugando 30 segundos (sin "Medir"):** 54 cuadros por segundo, el peor tardó 36 ms y hubo un solo cuadro lento, incluso a x7.
- [x] Frenazo de 340 ms al acercar la cámara después de cambiar de gráficos: lo que se dibujaba por primera vez se preparaba solo al abrir la página. Ahora también al cambiar de gráficos (`cambiar` en `main.ts`); la espera queda en el momento del cambio, con el menú abierto.

### Sin confirmar al cerrar la 3a
No se sabe que fallen: nadie avisó que las haya probado en el iPhone. Se piden de nuevo con la primera prueba de la 3b.
- [ ] "Medir" en bajo y en medio con las tres distancias. Medio ya fue bien jugando; bajo no quedó medido aparte.
- [ ] Alto o ultra en un teléfono más potente o en una computadora. Con mouse y pantalla grande no se probó nunca a mano.
- [ ] Que una obra a medio hacer siga igual al cerrar y volver a abrir. (La partida común ya abrió bien, también al cambiar de versión.)
- [ ] Ver pasar un final de estación.
- [ ] Tocar a alguien en la lista y tocar el ícono de hambre: que la cámara llegue bien y no moleste que lo siga.
- [ ] Abrir la lista de la gente, el mapa y las flechas de velocidad.
- [ ] Que el atardecer y el amanecer se vean graduales.
- [ ] Darle trabajo de noche a alguien que duerme.
- [ ] Que la noche no quede ni muy oscura ni muy larga.
- [x] Cerrar Safari, volver a abrir y encontrar la aldea igual. Lo muestran los registros: la misma partida siguió en tres versiones.
- [ ] Qué se siente con el ritmo a x1.

### Lo que se sabe que falta
- **Ritmo:** en los primeros dos días, la espera más larga sin nada para decidir va de 2,2 a 8,6 minutos; en 3 de 24 mapas pasa de 5. El almacén sale antes que en la primera versión, así que lo que hay para hacer también se termina antes. Con los tres edificios hechos ya no queda casi nada para decidir, y llega a 14 minutos. En la partida del iPhone llegó a 7,1 minutos el tercer día. Es una falla de la regla de los 5 minutos: la 3b tiene que resolverla con el frío y la reserva para el invierno.
- Los techos no juntan nieve.
- Safari puede borrar lo guardado si pasan 7 días sin abrir la página. Agregarla a la pantalla de inicio lo evita, pero esa versión guarda aparte: conviene hacerlo antes de una partida larga.

## Detalle de la etapa 3b

Las respuestas del comienzo están en `PEDIDOS.md`. Orden elegido: primero el invierno, se prueba, y después el cuerpo y los movimientos.

### Primera mitad, el invierno: hecha, sin probar en el iPhone
- [x] Frío según la estación y la hora (`src/sim/frio.ts`, `calendario.json`). Abrigan el fuego y el refugio. Quien tiene frío va solo a abrigarse y después sigue con su trabajo.
- [x] Salud: la bajan el hambre y el frío. En cero por una sola causa, la persona cae y se la puede salvar durante un día, eligiendo quién va. Por las dos, muere.
- [x] La fogata arde hasta que se le acaba la leña, haya o no alguien cerca. A la noche la cargan para que dure hasta la mañana; apagada, se prende llevándole leña.
- [x] Pesca: seis lugares del río con peces a la vista; en invierno rinden menos.
- [x] Sin comida guardada, quien ya pierde salud come del arbusto.
- [x] Final de la partida con el resumen: cuánto duró, de qué murió cada uno y qué construyeron.
- [x] Avisos con íconos: frío, salud, alguien caído y falta de leña. Quien cae detrás de un árbol se ve en rojo a través de las hojas.
- [x] "Probar el invierno", en Opciones: una aldea aparte que arranca en otoño con fogata, refugio y almacén. La partida propia no se toca.
- [x] La gente camina 20% más rápido; las horas no cambiaron.
- [x] Partidas en versión 4. Se abrieron 42 partidas hechas con la versión publicada y siguieron sin errores.
- [x] Se borró la simulación por turnos. Quedan en `src/datos/` sus archivos `materiales`, `recetas`, `edificios`, `trabajos`, `clima` y `reglas`: nada los usa, sirven de referencia para la etapa 5.
- [x] 102 pruebas automáticas, prueba de toques con una parte nueva para el invierno, y **100 partidas automáticas de un año sin errores** (diez formas de jugar, diez mapas; `npm run balance -- 10`).
- [x] Dibujar cuesta lo mismo que antes: 1.000 triángulos más por cuadro sobre 500 mil.

**Lo que dieron las 100 partidas:** con comida juntada en otoño viven los dos, aun sin refugio o sin almacén. Sin fogata u olvidando la leña caen unas diez veces en el año y se salvan todas. Se pierde siempre si no se junta comida o si se deja la aldea sola desde el otoño. Son jugadores automáticos que siempre socorren a tiempo: una persona puede pasarla peor.

### Correcciones tras la primera prueba en el iPhone
- [x] Un aldeano iba y venía toda la noche con leña en las manos, sin dormir. En la aldea de prueba, el refugio quedaba esperando que alguien saliera de adentro y todos se apartaban de él. Las aldeas de prueba ya guardadas se arreglan solas al abrirlas (versión 5). Lo cuidan pruebas con tres mapas: de noche los dos duermen adentro y nadie camina.
- [x] La fogata parecía tener un sensor: se prendía al llegar y se apagaba al irse. Ahora arde de corrido.
- [x] Fuera los círculos donde hay peces.
- [x] Otras 100 partidas de un año con estos cambios: sin errores y con el mismo resultado.

### Falla conocida: el ritmo
La regla de los 5 minutos **sigue sin cumplirse**. En las partidas automáticas, la espera más larga sin nada para decidir es de 10 a 17 minutos a x1 en cada estación (en invierno, de 9 a 13). El frío y la leña no alcanzan: con tres edificios no hay qué más construir. Se arregla con lo que traen las etapas 4 y 5; si en la prueba se siente aburrido, conviene hablarlo antes de la puerta 1.

### Para probar en el iPhone
- [ ] Con "Probar el invierno": que se entienda que hay que juntar leña y pescado, y que el frío avise con tiempo.
- [ ] Mandar a alguien a ayudar a quien se cayó.
- [ ] Mandar a pescar.
- [ ] Volver a la aldea propia y encontrarla igual.
- [ ] Qué se siente con la velocidad x1 ahora que caminan más rápido.
- [ ] La lista "Sin confirmar al cerrar la 3a".

### Segunda mitad, después de aprobar el invierno
- [ ] Cuerpo nuevo con esqueleto: codos, rodillas, pies, cara simple y ropa en piezas sueltas.
- [ ] Arrancar y frenar de a poco, giros suaves, gestos que se funden y pies apoyados en el terreno. Que se vea bien en bajo y en alto.
- [ ] Gestos propios para cada tipo de pieza al construir.
- [ ] Saludos al cruzarse, pausas junto al fuego y mirar una obra. Solo para mirar: no cambian el trabajo ni la salud.
- [ ] Menos detalle de lejos, y medir de nuevo.

## Detalle de la etapa 4

Pedido directo, hecho al probar la 3a.

### Qué se pidió
- Caminos de tierra, por ahora los únicos. Se trazan como cualquier otra construcción y los hacen los aldeanos.
- Un edificio que no está conectado a un camino no se puede usar hasta conectarlo. No lo necesitan la fogata ni el refugio de hojas.
- Si el edificio queda cerca de un camino, se crea solo el tramo desde su entrada hasta la parte más cercana. Lejos, lo traza quien juega.
- Los aldeanos usan los caminos. Por ahí van a velocidad normal; fuera de ellos, más lento.
- Una búsqueda de recorridos completa: elige lo más rápido, no lo más corto.

### Propuesta para aprobar al empezar
- Trazar: se elige "Camino de tierra", se arrastra el dedo de una punta a la otra y se confirma. El juego esquiva agua y edificios. Hace falta también una forma de borrar.
- Conectado quiere decir que el camino de la entrada llega hasta un depósito en uso. Si no, alcanzaría con un pedacito suelto en la puerta.
- El acopio del principio trae un pedazo de camino ya hecho: si no, no se podría guardar nada.
- El tramo automático lo hace quien construye el edificio. El juego no le da el trabajo a nadie más.
- El recorrido tiene en cuenta el suelo (camino, pasto, orilla, bosque, cuesta), esquiva a quien está parado y se vuelve a calcular si aparece un edificio o un camino.
- A las partidas empezadas se les agregan los caminos que falten, ya hechos.

### Además de los caminos, también pedido
- **Talar de verdad (leñador):** el árbol cae al suelo de forma creíble, y recién ahí lo cortan en trozos y se llevan la madera. Sirve para leña o para construir. Hoy cae con un giro simple, desaparece y la madera se suma enseguida.
- **Arbustos en manchones:** hoy salen repartidos por todo el prado; tienen que estar juntos.
- **Piedras sueltas y en grupos, de distintos tamaños.** Hoy ya hay grupos y una piedra grande ya da más que una chica; falta más diferencia de tamaño y que se note.
- Los arbustos y las piedras cambian el mapa, y con eso las partidas empezadas necesitan guardar cuál mapa usan. Conviene hacerlo una sola vez, junto con la decisión del mapa más grande.

### Cuidado
- Andar más lento por el pasto alarga todo el comienzo, cuando todavía no hay caminos. Hay que volver a medir el ritmo.
- Con caminos obligatorios, un camino borrado puede dejar a la aldea sin comida guardada: tiene que avisarse.

## Puerta 1

Se juega el primer año en tiempo real, en días distintos, cuando esté terminada toda la 3b. Criterio elegido por la persona dueña:

- [ ] **Quiere jugar otra vez.**
- [ ] El comienzo con 2 personas no se hace lento.

Un año dura 11 h 12 min a x1 y 1 h 36 min a x7. No se acorta: para llegar rápido al frío está "Probar el invierno" en Opciones.

## Etapa 1, terminada

Prototipo por turnos para medir si las decisiones eran interesantes. Se descartó: el formato no resultó divertido y no mostraba la aldea viva. No se llegó a saber si las decisiones con los materiales interesan. El detalle está en el historial de cambios del repositorio.

### Balance medido
200 partidas automáticas de 5 años por estrategia, con la simulación por turnos, que ya se borró. `npm run balance` mide ahora el juego en tiempo real.

| Estrategia | Llega a la meta | Se pierde |
|---|---|---|
| Refugios baratos | 85% | 0% |
| Equilibrada | 72% | 0% |
| Cuero para bolsas | 72% | 0% |
| Sin puestos ni herramientas | 72% | 17% |
| Huerta y ahumado | 68% | 0% |
| Cazadores | 30% | 5% |
| Familias, con pocos viajeros | 27% | 0% |
| Un turno por año sin decidir | 27% | 5% |
| Viajeros, sin hijos | 15% | 1% |
| Descuidada: no guarda nada | 0% | 87% |
| Descuidada: solo junta comida, y al azar | 0% | 100% |

Son jugadores automáticos, no personas: sirven para comparar estrategias, no para saber si divierte ni qué porcentaje va a ganar una persona.

## Historial

- **Etapa 0:** tres rondas de preguntas, documentos y página de prueba.
- **Etapa 1:** cuatro decisiones, prototipo con botones, 26 pruebas automáticas y balance por estrategia.
- **Cambio de plan:** se descartaron los turnos, el juego pasa a ser horizontal y la escena viva se adelanta a la etapa 2.
- **Etapa 2:** escena 3D con píxeles finos, dos aldeanos que juntan, llevan y construyen, y registro para copiar. En cuatro mediciones en el iPhone, los peores momentos de lejos pasaron de 20 a 32 cuadros por segundo.
- **Etapa 3a:** días y noches, comida, sueño, tres edificios que se construyen pieza por pieza donde uno quiera, HUD al estilo de Anno 1800 y partida guardada. Cinco niveles de gráficos, con río, árboles, sombras y edificios detallados en los dos más altos.
