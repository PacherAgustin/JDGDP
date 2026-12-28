# Etapas

## Estado actual

- Etapa 0: terminada. La página se vio en el iPhone.
- **Etapa 1: terminada. El prototipo por turnos se descartó: no resultó divertido.** Sus archivos de datos y su balance sirven como punto de partida.
- **Puerta 1: no aprobada.** El prototipo no mostraba lo que importa: ver vivir la aldea en tiempo real. Sigue sin saberse si las decisiones con los materiales son interesantes.
- **Falta aprobar el cambio de plan de abajo antes de empezar la etapa 2.**

## Cambio de plan propuesto (sin aprobar)

Llegar antes a algo que se vea vivo, en lugar de hacer primero toda la simulación sin imagen.

| Etapa | Contenido |
|---|---|
| 2 | Primera escena viva, en horizontal y tiempo real: paisaje realista con río y árboles, cámara que se mueve y se acerca, 2 aldeanos que caminan, juntan madera y piedra de a 1, la llevan y hacen una fogata. Pausa y velocidades. Debajo, la simulación con ticks y semilla. Medir en el iPhone |
| 3 | Primer año jugable: comida, frío, refugio, almacén, día y noche, estaciones y guardado |
| Puerta 1 nueva | Jugar el primer año en días distintos: ¿las decisiones son interesantes y da gusto mirar la aldea? |
| 4 en adelante | Como estaba, sin lo que ya se haya hecho |

## Lista de etapas

| Etapa | Contenido | Estado |
|---|---|---|
| 0 | Documentos y reglas. Página de prueba en GitHub Pages | Terminada |
| 1 | Prototipo con botones, sin 3D | Terminada; los turnos se descartaron |
| **PUERTA 1** | **Prueba personal** | No aprobada; se propone una nueva |
| 2 | Simulación: grilla, ticks, guardado, 100 partidas automáticas sin errores y un material de prueba agregado solo con datos | Pendiente |
| 3 | Pradera 3D con cámara fija y colocación táctil. Botón interno que gira la cámara 90° | Pendiente |
| 4 | Dos aldeanos, recolección, fogata, refugio, leñador, caminos, almacén, carga a mano y avisos. Medir 50 aldeanos en el iPhone y el ritmo de decisiones | Pendiente |
| 5 | Resto de los materiales del MVP, taller, caza, huertas, ahumado, suelo y estaciones graduales | Pendiente |
| 6 | Crecimiento: viajeros, embarazos, niños, vejez, niveles de casa y carretilla sin ruedas | Pendiente |
| 7 | Legibilidad, tutorial y balance. Dificultades tranquila y dura | Pendiente |
| **PUERTA 2** | **MVP aprobado por la persona dueña del proyecto, tras probarlo al menos 3 personas que no conocen el juego** | Pendiente |
| 8 | Rotación de 90° y oclusión (ver a los aldeanos detrás de los edificios) | Pendiente |
| 9 | Investigación, rueda, ladrillos, aserradero, cocina, tintes completos, mercado sin moneda y puesto de construcción con constructores fijos | Pendiente |
| 10 | Metal, desgaste y 3 o 4 máquinas | Pendiente |
| 11 | Elección de mapa, como desierto o invierno infinito | Pendiente |
| 12a | Trueque con otras aldeas | Pendiente |
| 12b | Moneda e ingresos por cada casa | Pendiente |
| 13 | Electricidad. Sin detalle; se decide después de la puerta 2 | Pendiente |
| 14 | Guerra y conquista, opcional: se puede apagar al crear la partida. Sin detalle; se decide después de la puerta 2 | Pendiente |

**Detalle de la 12a:** dentro de la partida aparece temprano, cuando hay excedentes. Lo escaso o elaborado vale más, el otro pueblo cobra un margen y tiene stock limitado, y vender mucho de lo mismo baja su valor por un tiempo.

**Detalle de la 12b:** los aldeanos no pagan. No hay ricos ni pobres.

## Detalle de la etapa 1

Objetivo: saber si las decisiones son interesantes antes de gastar trabajo en 3D.

### Reglas pedidas
- Página simple con botones. 5 años, 8 turnos por año (2 por estación): 40 turnos.
- Empieza con 2 personas sin nada. Meta: 12 habitantes.
- Materiales: madera, fibras, piedra, cuero y comida, con versiones simples de sus usos.
- Incluye recolección, fogata, refugio, cabaña, puestos, viajeros, embarazos y niños.
- Sin transporte ni distancias.
- Cada turno se asigna gente y se decide en qué usar los materiales.
- La leña cortada se usa desde el turno siguiente.
- La comida fresca se pierde; la ahumada se conserva.
- Cazar de más reduce los animales futuros.
- El frío y el hambre bajan la salud y el ritmo de trabajo.
- El primer año es difícil, pero un solo error no termina la partida.
- Mejora decorativa: juntar flores y teñir la ropa. No da ventajas. Se registra si se usa.
- Un dibujo simple de la aldea crece con cada construcción.
- Cada turno explica qué pasó y por qué, con nombres.
- Solo dificultad normal.
- Si muere un fundador se sigue con el otro. Perder es definitivo.

### Decisiones tomadas al empezar la etapa
- Para la meta cuentan todos: adultos, niños y bebés nacidos.
- Cumplir la meta no corta la partida. Si termina el año 5 sin llegar, se muestra "meta no cumplida" y se puede seguir.
- Salud cero: muere enseguida. Para que un solo error no termine la partida, desde salud llena nadie muere en un solo turno, y el juego avisa antes de pasar un turno en el que alguien moriría.
- El clima, los animales y los viajeros cambian de una partida a otra, y se avisan un turno antes.
- Dificultad: jugando con cuidado se llega a la meta en unas 2 de cada 3 partidas.
- Sin vejez en esta etapa.

### Balance medido
200 partidas automáticas de 5 años por estrategia. Se repite con `npm run balance`.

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

### Pruebas y registro
- Probar el balance con partidas automáticas de estrategias distintas: ninguna debe ganar siempre.
- Guardar un registro de decisiones, resultado y turnos jugados después de la meta. Queda en el iPhone, incluso si se pierde la partida, y tiene un botón para copiarlo y pegarlo en el chat.
- El registro no lleva datos personales.

### Queda listo cuando
- Se puede jugar una partida completa en Safari del iPhone desde el enlace.
- Las partidas automáticas terminan sin errores y muestran qué porcentaje gana cada estrategia.
- El registro se copia y se pega bien.

## Antes de empezar la etapa 3

El dibujo de la etapa 1 es provisorio y se descarta. Primero se hace una escena chica (río, árboles, pasto, una cabaña, una persona y las cuatro estaciones) con el estilo realista pedido, y se mira y se mide en el iPhone. Recién con el estilo aprobado se programa el resto. Ver `IDEAS.md`.

## Puerta 1

Se juegan 5 partidas en días distintos. Se aprueba si:

- [ ] Se usan al menos 2 estrategias, dándole prioridades distintas a un mismo material.
- [ ] En al menos 3 partidas se sigue jugando después de la meta.
- [ ] Después de cada partida se puede nombrar una decisión que costó.
- [ ] El inicio con 2 personas no se hace lento.
- [ ] No se puede pasar un año entero sin mover a nadie de puesto.

Hay que decir si el registro contradice lo que se cuenta. Si no se cumple, se proponen cambios de reglas, no más contenido.

**Cuidado:** para seguir jugando después de la meta en 3 partidas, primero hay que llegar a la meta en 3 de 5. Con derrota definitiva, un balance muy duro haría fallar la puerta por dificultad y no por falta de interés. Al analizar los resultados hay que separar las dos cosas.

## Historial

- **Etapa 0:** tres rondas de preguntas, documentos y página de prueba.
- **Etapa 1:** cuatro decisiones, prototipo con botones, 26 pruebas automáticas y balance por estrategia.
