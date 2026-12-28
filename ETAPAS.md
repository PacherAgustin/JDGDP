# Etapas

## Estado actual

- **Etapa S1a hecha, falta que la persona dueña la pruebe en el iPhone** y apruebe los resultados. Hasta entonces no se empieza la S1b.
- Publicada el 28/12/2026, con su aprobación, en lugar del prototipo. La probó el mismo día en Ultra y pidió cambios de movimiento, vista y pasto, después que los árboles se abran para ver al personaje y que los pies no patinen: están hechos (ver `PEDIDOS.md`) y publicados, también con su aprobación.
- Tercera tanda, del mismo día: pasto parejo, arbustos y piedras chicas que se atraviesan, y agua en la que se camina y se nada. Publicada con su aprobación. La probó y pidió arreglar los arbustos, que se deformaban al cruzarlos. Arreglado y publicado con su aprobación. Lo probó: **"está todo bien"**, salvo que los troncos caídos no se podían pasar por arriba. Arreglado en la rama de trabajo; **falta su aprobación para publicarlo**, y con eso se cierra la etapa.
- **Pedidos guardados:** al empezar cada etapa, leer los suyos en `PEDIDOS.md` y hacerlos.

## Lista de etapas

| Etapa | Contenido | Estado |
|---|---|---|
| S1a | **Caminar por un mundo sin fin.** Un personaje con joystick y botones, y el mundo que se genera por zonas a medida que camina, igual cada vez que se vuelve. Medir en el iPhone que no se trabe | Hecha, falta probarla en el iPhone |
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

### Lo que se decidió
- Se elige hombre o mujer al empezar.
- El joystick aparece donde se apoya el dedo, en la parte izquierda, y su base queda fija ahí.
- Se corre desde ahora, sin límite. El límite llega con el cansancio, en la S1b.
- El joystick derecho, fijo, asoma la vista. Lo de usar herramientas, el botón de la mano y el inventario van en la S1b.
- El río se cruza nadando por cualquier lado, o caminando por los vados para mojarse solo las botas.
- El sonido va todo junto después de la PUERTA A.

### Queda lista cuando
- Se camina varios minutos en línea recta en el iPhone sin tirones que molesten. Objetivo: 30 cuadros por segundo o más, estables, en gráficos medios.
- Al volver, el lugar es el mismo.
- La persona dueña dice que da gusto moverse.

### Qué se comprobó acá
- Misma zona en cualquier orden, bordes que coinciden, posiciones negativas y lejanas (60 km), y misma partida con las mismas órdenes.
- Al ir lejos y volver, el lugar se ve igual. Al cerrar y abrir, se sigue en el mismo lugar.
- Caminata de 8,9 km en el navegador: 1563 zonas nuevas, ninguna llegó tarde y la memoria no creció.
- Ocho partidas automáticas de 15 minutos: entre 5,7 y 6 km cada una, y nunca más de 5 segundos trabado contra algo, caminando a ciegas.
- El río se cruza nadando y por los vados sin nadar, y los arbustos se atraviesan: lo cuida `pruebas/juego.test.ts`. El mundo no cambió de lugar y las partidas guardadas se abren.
- El pasto nuevo y el agua que se mueve cuestan acá lo mismo que la versión anterior, dentro de lo que varía la medición.
- El pie apoyado no se corre: menos de 1 milímetro caminando o corriendo, y menos de 5 al pivotar en un giro en seco. Lo cuida `pruebas/pasos.test.ts`.
- Los árboles que se abren cuestan algo más de dibujar en el bosque (entre 10 y 20 % acá). Hay que mirarlo en el iPhone, donde el bosque cerrado ya era lo más lento.
- Joysticks, dos dedos, opciones, "Medir", registro y los cinco niveles de gráficos, con toques simulados.

### Qué no se pudo comprobar
- Cuántos cuadros por segundo da el iPhone y si se sienten tirones. A media distancia se dibuja más que en el prototipo: hay que mirar "medio".
- En su último registro de Ultra dio 47 a 49 cuadros por segundo jugando y 32 a 37 al medir. Con la mitad de los puntos no mejoró: ahí el freno no es la nitidez; puede ser la cantidad de triángulos o el teléfono caliente.
- En su registro anterior de Ultra (40 a 42 cuadros por segundo) los tirones más largos, de 60 a 97 ms, fueron casi todos al mandar a dibujar y mientras medía. Sospecha sin confirmar: la subida de datos a la placa cuando llega una zona.
- Si los joysticks quedan cómodos en la mano y si da gusto moverse.

### Para tener en cuenta en la S1b
- Yendo siempre para el mismo lado, corriendo, se puede pasar más de 8 minutos sin ver el río. Con sed, hace falta que el agua esté más a mano o que se note para dónde queda.
- Correr sin límite cruza una zona cada 5 segundos.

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

## Cómo está armado el código

| Parte | Archivos |
|---|---|
| Mundo y personaje, sin gráficos | `src/sim/mundo.ts` (cada zona de 32 metros sale de la semilla y su posición), `src/sim/juego.ts` (moverse, choques, órdenes por tick), `src/sim/partida.ts` (guardado con versión), `src/datos/mundo.json` y `juego.json` (números) |
| Preparar y soltar zonas de a poco | `src/vista/zonas.ts`; la altura y los colores del suelo alrededor, en `campo.ts` |
| Dibujo | `terreno.ts`, `agua.ts`, `plantas.ts`, `pies.ts`, `bayas.ts`, `despeje.ts` (borra lo que tapa al personaje), `personaje.ts`, `pasos.ts` (dónde pisa cada pie), `ambiente.ts`, `pixeles.ts`, `sombras.ts` |
| Manejo | `controles.ts` (joysticks y paneles), `camara.ts`, `main.ts` |
| Guardado para otras etapas, sin usar | `viejo/`, con su propia explicación. También `src/sim/frio.ts`, `src/vista/piezas-finas.ts` y los íconos de hambre, frío, salud y fuego, para la S1b |

Si cambia una cuenta del mundo, los lugares cambian de sitio en las partidas guardadas: subir `GENERADOR` en `mundo.ts`. Lo cuida una prueba que compara dos zonas conocidas.

## Lo que ya se aprendió

- **S1a en el iPhone 14 Plus, en Ultra** (promedio/peores momentos de cerca, a media distancia y de lejos): 48/24, 49/21 y 53/27 en zona abierta; 46/22, 35/16 y 35/17 en bosque cerrado. Ninguna zona llegó tarde. Hubo unos 50 tirones de 50 a 100 milisegundos marcados como "procesador": el registro ahora separa cuánto de eso es mandar a dibujar, para encontrar la causa. En Medio no se midió.
- **Cuadros por segundo en el iPhone 14 Plus** (promedio/peores momentos de cerca, a media distancia y de lejos): alto 39/23, 31/22 y 35/23; ultra 31/23, 33/25 y 31/24. Medio, jugando: 54, con el peor cuadro en 36 milisegundos. Lo que más pesa son los árboles.
- **Lo que se dibuja por primera vez traba el juego** si no se preparó antes. Con zonas nuevas a cada rato, es el punto a cuidar.
- Acá no hay tarjeta gráfica: medir en esta máquina sirve para comparar versiones, no para saber cuánto rinde el iPhone.
- Safari puede borrar lo guardado si pasan 7 días sin abrir la página. Agregarla a la pantalla de inicio lo evita, pero esa versión guarda aparte: conviene hacerlo antes de una partida larga.
- Las pruebas de solo números no ven todo: una vez alguien quedó yendo y viniendo toda una noche y lo mostró un video. Mirar también cómo se mueve.
- Los carteles que aparecen solos molestan. Lo que hay que saber se muestra con íconos y en paneles.
