# Pedidos guardados para más adelante

Textos de la persona dueña del proyecto, tal como los escribió, puestos en la etapa que les toca. **Al empezar una etapa, los de esa etapa se activan solos: ya están aprobados.** Hay que:

1. Leer los de esa etapa y los que valen para todas.
2. Preguntar solo lo que figura en "Hay que decidir".
3. Hacerlos y, al terminar, marcarlos como hechos acá, con la fecha.

Si un pedido abarca varias etapas, el texto está una sola vez y cada etapa dice qué parte le toca. "Cómo entenderlo" es una nota de trabajo, no parte del pedido.

## Valen para todas las etapas

Ya están aplicados a lo que existe. Cada edificio, planta o material nuevo tiene que cumplirlos.

> Variaciones modulares de cada estructura (máximo 10 variantes distintas por tipo) usando exactamente el mismo tipo de madera y acabado PBR, pero con geometría y disposición de piezas diferentes en cada variante: distintas longitudes, grosores y curvaturas de troncos/vigas, cambios en el ángulo del techo, distribución asimétrica de aberturas, apoyos o escalones, y pequeñas diferencias de silueta y volumen entre cada ejemplar.

> Consistencia estricta de materiales y correspondencia visual con el costo en todas las estructuras: reutilizar exactamente el mismo conjunto de materiales, texturas PBR y acabados en cada construcción, variando libremente la forma, distribución, altura, proporción y silueta de cada ejemplar, pero asegurando que el conteo visual de piezas/elementos en el modelo 3D refleje fielmente la cantidad exacta de recursos que exige su receta (sin ocultar ni inflar piezas respecto al costo requerido).

Lo cuida `pruebas/receta.test.ts`: un edificio nuevo que no cumpla hace fallar la prueba.

> Generación de modelos 3D y assets fieles a la realidad a partir de referencias fotográficas y botánicas reales, adaptados a la perspectiva cenital y dirección artística del juego: recrear objetos, estructuras y recursos (incluyendo bayas comestibles como frambuesas, moras, arándanos y grosellas) basados en especies biológicas y objetos reales documentados, replicando con precisión botánica su morfología, proporciones, hojas, racimos y madurez. Integrar cada elemento manteniendo de forma estricta las texturas PBR, resolución, iluminación ambiental cálida y nivel de detalle visual del entorno actual del juego, asegurando total coherencia gráfica sin desentonar con el estilo 3D existente.

> Optimización máxima de rendimiento 3D manteniendo la fidelidad visual: instancing por GPU (indirect draw) para estructuras, variantes y follaje, LOD escalonados con transiciones suaves, culling agresivo (frustum, oclusión y distancia), streaming asíncrono de assets, compresión de texturas y atlas/trim sheets, reducción de overdraw en transparencias, batching de materiales y shaders ligeros con presupuesto de CPU/GPU estable.

## Pedido A: comportamiento de los aldeanos y huellas

> Sistema avanzado de IA y comportamiento realista de aldeanos en 3D (inspirado en Age of Empires, Anno 1800 y juegos de gestión de ciudades): asignar roles dinámicos, prioridades de necesidades (descanso, alimentación, refugio, trabajo), cadenas de recolección-transporte-almacenamiento-construcción, rutinas horarias (día/noche y clima) y pequeñas interacciones sociales espontáneas (saludos, pausas junto al fuego, observación de obras). Implementar pathfinding fluido con navmesh dinámico y evitación local de obstáculos y multitudes (RVO/steering) sin atascos ni giros bruscos, locomoción suave con interpolación de aceleración/frenado, transiciones naturales entre animaciones (caminar, cargar peso, talar, construir, descansar) e IK básico en pies para adaptarse al terreno.
>
> Además, añadir un sistema de huellas y pisadas dinámicas en el terreno gestionado mediante un caché eficiente (render target persistente o pool circular de decals con límite de memoria): marcar pisadas según el tipo de superficie (barro, tierra, hierba aplastada, nieve) e intensidad del tránsito para formar senderos naturales. El rastro debe desvanecerse de forma realista con el paso del tiempo, acelerarse con la lluvia, viento o nueva nevada, y limpiarse por completo al recargar la partida si se desea ahorrar memoria.

## Pedido B: luz y clima

> Sistema dinámico de iluminación solar realista en 3D con trayectoria física según hora, latitud y estación (amanecer, cenit, ocaso, acimut y elevación), temperatura de color variable (ámbar cálido en horizontes, blanco neutro al mediodía, azul frío en crepúsculo) y adaptación automática de luz directa, luz ambiental del cielo, niebla atmosférica y contraste según el clima (soleado, parcialmente nublado, nublado denso, lluvia, tormenta y nevada), manteniendo transiciones suaves sin saltos bruscos.

El sol y sus colores ya están (etapa 3a). Falta el clima.

## Pedido C: mundos

> Generación procedural de mundos aleatorios con semilla variable en cada partida (sin división por chunks): relieve multicapa (Perlin/Simplex), ríos y costas variables, biomas distintos en cada mapa y distribución orgánica de árboles con claros amplios, praderas vacías y zonas despejadas naturales para construir, excluyendo agua, pendientes pronunciadas y bordes de río.

## Pedido D: caminos

> Las estructuras (que no sean fogatas o el refugio improvisado) se tienen que poder usar solamente si están conectados con caminos de tierra (de momento de tierra) si no están conectados directamente o están muy lejos de un camino, la estructura queda inutilizable hasta conectarlo, se tienen que poder crear como cualquier otra estructura, los aldeanos tienen que poder hacer los caminos; si una estructura está cerca de un camino, se crea un camino automáticamente desde la entrada hasta la parte del camino más cercano. Los aldeanos tienen que usar los caminos, se mueven a velocidad normal por ahí mientras que si caminan por donde no hay camino, caminan más lento, crea un sistema de pathfinding complejo y súper completo para los aldeanos.

## Pedido E: bayas, piedras y árboles

> Los spawns de los materiales como las piedras, bayas y eso no tiene que ser muy aleatorio; si hay bayas en una parte, lo normal sería que las bayas caigan al suelo y crezcan nuevos arbustos de allí, no alejados unos de otros. Las piedras pueden estar esparcidas pero también juntos, de distintos tamaños y anclado a eso la cantidad de piedras que pueden dar.
>
> Los árboles se tienen que caer de forma realista al suelo, cuando cae al suelo cortan esa madera y esa madera se usa para leña o construcción. Cuando haya aserraderos esa madera va primero ahí y se asserran.

## Pedido F: la gente

> Generación de personajes 3D hiperrealistas (aldeanos y trabajadores) integrados estrictamente con la dirección artística, texturas y físicas del juego existente: proporciones humanas realistas con rostros muy básicos, limpios y uniformes (sin rasgos exagerados ni diferencias faciales marcadas), piel con shaders PBR y subsurface scattering sutil, y cabello/vello con respuesta a la iluminación solar dinámica y clima del entorno. Vestimenta y calzado modulares creados y equipados dinámicamente dentro del propio juego (sin ropa predefinida fija en el modelo base), con telas, cuero y costuras de alta resolución consistentes con el nivel de detalle del resto de assets, integrando simulación física realista (ropa, capas, herramientas colgadas y cabello reaccionando al viento, gravedad e inercia del movimiento). Aplicar ensuciamiento progresivo coherente con el terreno (barro, polvo o humedad en botas y bajos según la superficie y lluvia), compatibilidad total con rigging, movimientos y animaciones fieles al ritmo, escala y estilo de simulación del juego (caminar, cargar peso, talar, construir, descansar con IK en pies), y optimización mediante LODs e instancing sin perder fidelidad visual respecto al juego ya creado.

## Pedido G: comida de animales

> Pesca de momento, luego agregamos animales y carne, más adelante animales de granja, etc

## Pedido H: velocidad

> En la velocidad x1 lo siento lento y uso todo el rato la velocidad máxima. Pero tampoco quiero que todo sea tan rápido, la idea es que sea un poco lento, no quiero cambiar las horas del juego

## Pedido J: cambio de rumbo, un survival con un solo personaje

Hecho después de probar el invierno. **Está por encima de los demás pedidos**, y varios pierden sentido o cambian. No programar nada hasta que apruebe el plan nuevo, que está en `ETAPAS.md`.

> No me está gustando el juego, me gustaría que sea tipo un survival muy completo pero con los mismos gráficos. Jugable con un solo personaje y no con dos o tres ni que lleguen más aldeanos ni tener hijos.

**Respuestas:**
- Manejo: "Joystick y botones".
- Peligros: primero la naturaleza (hambre, sed, frío, lluvia y heridas). Los animales, más adelante.
- Al morir: "Modo normal y modo muerte permanente". En el normal se despierta en el refugio y se pierde lo que se llevaba encima.
- Tiempo: días de 24 minutos, una sola velocidad que se acelera al dormir.
- Lo que más quiere hacer: construir su casa, fabricar de todo, explorar y sobrevivir a lo difícil. Las cuatro.
- Referencia: Valheim o Minecraft, y textual: "Minecraf pero no quiero usar esos gráficos ni que hayan monstruos como creepers o cosas así muy fantasiosas".

**Qué pasaría con lo demás:** el pedido I encaja (empezar sin nada, herramientas y puestos que se mejoran, usados por el personaje). El F y los movimientos del A también. Perderían sentido los caminos obligatorios (D), los viajeros, los hijos, las edades y asignar trabajos.

## Pedido K: mundo sin fin, por zonas

Es parte del survival (pedido J). Reemplaza lo que decía el pedido C, "sin división por chunks".

> Y si hacemos que el mundo se genere proceduralmente como minecraft como con chunks, así no tiene que cargar directamente millones de kilómetros y saturar la carga del juego, o a medida que vas caminando se va generando el mapa, luego se guarda en un caché la información mínima del mapa para luego generarla exactamente igual cuando salga y vuelva a entrar?

**Cómo entenderlo:**
- Cada zona sale de la semilla y de su posición, siempre igual y sin importar en qué orden se visite. Se guarda solo lo que cambió: árboles talados, piedras juntadas, cosas en el suelo y construcciones.
- Solo existen en memoria las zonas cercanas. Se preparan de a poco, antes de que se vean, para no trabar el juego.
- Lo que pasa lejos (rebrotes, comida que se pudre) se calcula al volver, por el tiempo que pasó.
- Hoy la altura del suelo y el bosque ya salen de una cuenta por punto y sirven. Los árboles, arbustos y piedras salen de un azar en fila para todo el mapa: hay que pasarlos a azar por zona. El río es uno solo, de norte a sur: hacen falta ríos y lagos que sigan de una zona a otra.
- El suelo, el pasto, las plantas, el agua, las sombras, el buscador de caminos y el minimapa cuentan hoy con un mapa de tamaño fijo.

## Pedido I: empezar sin nada y puestos de trabajo

Hecho al probar el invierno, en la 3b. Los arreglos de la fogata, del aldeano que iba y venía y de los círculos de los peces eran del mismo mensaje y ya están.

> Lo de la elección de trabajos no me gusta, quiero que sea de la siguiente manera:
>
> Empiezan los aldeanos en un mapa totalmente vacío sin estructuras, ni siquiera la de almacenamiento; los aldeanos encuentran madera o ramas tiradas en el suelo bajo los árboles, con eso hacen un lugar para almacenamiento (no para comida), se puede asignar un lugar de almacenamiento provisional en el suelo, hacer eso y mantener para siempre hace que todo se he he a perder menos las piedras y cosas que no se echan a perder, la madera se le pega musgo, se humedece y ya no sirve; la comida tendría que estar en un almacenamiento bajo techo y hace que dure un poco más.
> Para acceder a los trabajos como pesca, lo primero que se tiene que hacer es un puesto de trabajo provisorio, sin paredes, sin techo, solo algunos materiales que hagan que se distinga un puesto de trabajo de otro, esa estructura luego se mejora para ponerle paredes y techos, cimientos, mejoras del trabajo para que sea más rápido, etc. en el puesto de trabajo se pueden fabricar hachas, picos, cañas de pescar, etc dependiendo de qué trabajo sea.
> Entonces cada puesto de trabajo va a tener: herramientas, mejoras, destruir estructura, etc.

**Cómo entenderlo:**
- Orden del comienzo: juntar ramas a mano → marcar un acopio en el suelo → puestos provisorios → mejorarlos.
- En el acopio del suelo la madera y las fibras se arruinan de a poco (se ve el musgo), la comida se pudre rápido y la piedra no cambia. Bajo techo todo dura más.
- El trabajo deja de elegirse en el panel de la persona: se toca el puesto y ahí se elige quién trabaja, qué herramienta se hace, qué mejora sigue, o se destruye.
- Cambia lo previsto: las herramientas iban a salir de un taller en la etapa 5; ahora las hace cada puesto. Al taller le quedan la ropa y el cuero.
- Con los caminos obligatorios (etapa 4) hay que decidir si un puesto provisorio también necesita camino. Propuesta: no, recién desde la primera mejora.

---

## Al empezar la etapa 3b

**Respuestas al empezar (3b):**
- Salud cero: cae y se lo puede salvar durante un día, si fue solo por hambre o solo por frío. Por las dos cosas, muere.
- Invierno: se vive de la pesca (pedido G).
- Sin comida guardada: come del arbusto solo si ya le baja la salud.
- Roles: se deja la regla. El trabajo lo elige quien juega.
- Orden: primero el invierno, se prueba, y después el cuerpo y los movimientos.
- El año no cambia. Un atajo de prueba arranca en otoño con la aldea empezada.
- Velocidad: pedido H. La gente camina algo más rápido; las horas quedan igual.
- Puerta 1: el criterio es **"quiero jugar otra vez"**, y que el comienzo con 2 personas no se haga lento.

- [ ] **Del A, los movimientos:** arrancar y frenar de a poco, giros suaves, pasar de un gesto a otro sin saltos (caminar, cargar, talar, construir, descansar) y pies apoyados en el terreno. Junto con los codos y rodillas ya previstos.
- [ ] **Del F, el cuerpo:** proporciones reales, cara simple y pareja, piel, pelo y un esqueleto con codos, rodillas y pies. Va con los movimientos: por separado habría que armar el esqueleto dos veces. La ropa que ya llevan pasa a ser piezas sueltas sobre el cuerpo, que siempre tiene algo puesto. Menos detalle de lejos.
- [ ] **Del A, los gestos sociales:** saludarse al cruzarse, pausas junto al fuego, mirar una obra.
- [x] **Del A, las necesidades:** el frío y el refugio ya están en el orden de comer, dormir y trabajar.

**Cómo entenderlo:** una simulación física de la tela por persona no es posible con 50 aldeanos en el iPhone. Ropa, pelo y herramientas colgadas se mueven con una cuenta barata que responde al viento y al paso; se ve parecido. Los gestos sociales son solo para mirar. No cambian el trabajo ni la salud, y no agregan ánimo ni relaciones, que están fuera del juego.

**Hay que decidir:** "roles dinámicos" choca con una regla del proyecto: el juego nunca reasigna aldeanos solo.
- *Dejar la regla (recomendada).* Dentro de su trabajo, cada uno decide solo cuándo comer, abrigarse, descansar y qué ir a buscar. Se gana peso en cada decisión de quién hace qué; se pierde comodidad con mucha gente. No complica.
- *Un trabajo de reemplazo elegido por quien juega*, para cuando el principal no tiene nada que hacer. Se gana comodidad y la regla se respeta; complica un poco la lista de la gente.
- *Roles automáticos.* Menos toques, pero el juego decide lo que hoy es la decisión principal. No conviene.

## Al empezar la etapa 4

- [ ] **D entero.** Ver también "Detalle de la etapa 4" en `ETAPAS.md`.
- [ ] **Del A, los recorridos:** caminos fluidos, sin atascos ni giros bruscos, y esquivar a los demás. Hacerlo junto con D: es el mismo sistema.
- [ ] **Del A, las huellas:** pisadas según el suelo, senderos que se forman donde más se pasa y que se borran con el tiempo.
- [ ] **Del A, la cadena de trabajo** completa: juntar, llevar, guardar y construir.
- [ ] **Del E:** arbustos en manchones, piedras de distintos tamaños, y árboles que caen y se cortan en el suelo.
- [ ] **Del C, la parte del mapa actual:** claros y praderas para construir, relieve en capas y río distinto en cada partida. Cambiar el mapa una sola vez, junto con el tamaño y las partidas viejas.

**Cómo entenderlo:** la simulación sigue usando celdas; en lugar de un "navmesh" se suaviza el recorrido sobre ellas, que con este mapa da lo mismo y es más barato. Esquivar multitudes recién importa con 50 personas: medirlo en el iPhone.

**Hay que decidir:** si el sendero marcado por el paso es solo un dibujo (recomendada: el camino construido sigue valiendo la pena) o si también se camina más rápido por ahí.

## Al empezar la etapa 5

- [ ] **Del B, el clima:** soleado, algo nublado, muy nublado, lluvia, tormenta y nevada, con su luz, su niebla y cambios graduales. Va con los cultivos, porque ahí la lluvia empieza a importar.
- [ ] **Del A, lo que depende del clima:** rutinas con lluvia o nieve, y huellas que se borran más rápido con lluvia, viento o nieve nueva.
- [ ] **Del E:** arbustos nuevos que nacen de las bayas caídas.
- [ ] **De los modelos botánicos:** las cuatro bayas ya se ven distintas, pero son un solo alimento. Proponer si pasan a ser cuatro, con temporada y duración propias.

- [ ] **Del F, la ropa:** lo que se fabrica en el taller se ve puesto, pieza por pieza: tela, cuero, calzado y herramientas colgadas. Ver en `IDEAS.md` cómo empiezan vestidos los fundadores.
- [ ] **Del F, la suciedad:** barro, polvo y humedad en botas y bajos, según el suelo y la lluvia.

- [ ] **G, la carne:** animales para cazar y carne.

**Hay que decidir:** si el clima es solo para mirar o cambia algo (cultivos, fuego al aire libre, ritmo de trabajo). Recomendada: que afecte cultivos y fuego, con aviso previo.

## Al empezar la etapa 6

- [ ] **Del F, las edades:** niños y ancianos con el mismo cuerpo y ropa por piezas, en su medida.

## Al empezar la etapa 9

- [ ] **Del E:** los troncos van primero al aserradero y salen tablas.
- [ ] **G, los animales de granja.** La etapa es una propuesta: confirmarla antes de hacerlo.

## Al empezar la etapa 11

- [ ] **Del C, el resto:** biomas distintos en cada mapa, costas y pendientes pronunciadas donde no se construye.
