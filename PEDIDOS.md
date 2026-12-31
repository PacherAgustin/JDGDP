# Pedidos aprobados, por etapa

Lo que pidió la persona dueña del proyecto, puesto en la etapa que le toca. **Al empezar una etapa, los de esa etapa se activan solos: ya están aprobados.** Hay que:

1. Leer los de esa etapa y los que valen para todas.
2. Preguntar solo lo que figura en "Hay que decidir".
3. Hacerlos y, al terminar, marcarlos como hechos acá, con la fecha.

Lo que está entre comillas de cita (`>`) es textual. El resto está adaptado al survival a partir de sus pedidos, con su permiso. "Cómo entenderlo" es una nota de trabajo.

## Valen para todas las etapas

Ya están aplicados a lo que existe. Cada construcción, planta o material nuevo tiene que cumplirlos.

> Variaciones modulares de cada estructura (máximo 10 variantes distintas por tipo) usando exactamente el mismo tipo de madera y acabado PBR, pero con geometría y disposición de piezas diferentes en cada variante: distintas longitudes, grosores y curvaturas de troncos/vigas, cambios en el ángulo del techo, distribución asimétrica de aberturas, apoyos o escalones, y pequeñas diferencias de silueta y volumen entre cada ejemplar.

> Consistencia estricta de materiales y correspondencia visual con el costo en todas las estructuras: reutilizar exactamente el mismo conjunto de materiales, texturas PBR y acabados en cada construcción, variando libremente la forma, distribución, altura, proporción y silueta de cada ejemplar, pero asegurando que el conteo visual de piezas/elementos en el modelo 3D refleje fielmente la cantidad exacta de recursos que exige su receta (sin ocultar ni inflar piezas respecto al costo requerido).

Lo cuida `pruebas/receta.test.ts`: conservar esa idea cuando cambien las recetas. En la casa por piezas (S4) se cumple solo, porque cada pieza que se pone es la que se paga.

> Generación de modelos 3D y assets fieles a la realidad a partir de referencias fotográficas y botánicas reales, adaptados a la perspectiva cenital y dirección artística del juego: recrear objetos, estructuras y recursos (incluyendo bayas comestibles como frambuesas, moras, arándanos y grosellas) basados en especies biológicas y objetos reales documentados, replicando con precisión botánica su morfología, proporciones, hojas, racimos y madurez. Integrar cada elemento manteniendo de forma estricta las texturas PBR, resolución, iluminación ambiental cálida y nivel de detalle visual del entorno actual del juego, asegurando total coherencia gráfica sin desentonar con el estilo 3D existente.

> Optimización máxima de rendimiento 3D manteniendo la fidelidad visual: instancing por GPU (indirect draw) para estructuras, variantes y follaje, LOD escalonados con transiciones suaves, culling agresivo (frustum, oclusión y distancia), streaming asíncrono de assets, compresión de texturas y atlas/trim sheets, reducción de overdraw en transparencias, batching de materiales y shaders ligeros con presupuesto de CPU/GPU estable.

**Cómo entenderlo:** Safari no tiene "indirect draw", y preguntarle a la placa qué está tapado llega tarde y titila. En su lugar se dibuja por grupos y de adelante hacia atrás.

- **Nada fantasioso:** ni monstruos ni magia. Todo sale de cosas reales.
- **Sin círculos ni marcas sobre el agua** donde hay peces: se ven los peces y nada más.
- **El fuego arde de corrido** hasta que se acaba la leña, haya o no alguien cerca.

## Etapa S1a: el mundo

> Y si hacemos que el mundo se genere proceduralmente como minecraft como con chunks, así no tiene que cargar directamente millones de kilómetros y saturar la carga del juego, o a medida que vas caminando se va generando el mapa, luego se guarda en un caché la información mínima del mapa para luego generarla exactamente igual cuando salga y vuelva a entrar?

**Cómo entenderlo:**
- Cada zona sale de la semilla y de su posición, siempre igual y sin importar en qué orden se visite. Se guarda solo lo que cambió: árboles talados, piedras juntadas, cosas en el suelo y construcciones.
- Solo existen en memoria las zonas cercanas. Se preparan de a poco, antes de que se vean.
- Lo que pasa lejos se calcula al volver, por el tiempo que pasó.

Hechos el 28/12/2026. Falta que la persona dueña los pruebe en el iPhone:
- [x] El mundo por zonas, siempre igual al volver.
- [x] Relieve en capas, ríos distintos en cada partida, y árboles con claros amplios y praderas vacías para construir.
- [x] Arbustos en manchones, y piedras sueltas o en grupos, de distintos tamaños:

> Los spawns de los materiales como las piedras, bayas y eso no tiene que ser muy aleatorio; si hay bayas en una parte, lo normal sería que las bayas caigan al suelo y crezcan nuevos arbustos de allí, no alejados unos de otros. Las piedras pueden estar esparcidas pero también juntos, de distintos tamaños y anclado a eso la cantidad de piedras que pueden dar.

- [x] El personaje se maneja con joystick y botones.
- [x] Con las manos vacías, el joystick derecho mueve la cámara (es parte del pedido textual de controles, en la S1b).
- [x] Elegir hombre o mujer al empezar, y poder correr desde ahora.
- [x] Joystick de moverse:

> Aparece donde se pone el dedo en la parte izquierda de la pantalla, el joystick se queda fijo desde la primera posición y no se desliza

- [x] Se fue la barra de abajo de fogata y refugio. El inventario que la reemplaza va en la S1b.

Después de probarla por primera vez en el iPhone (28/12/2026):

> El personaje es muy tosco, se mueve muy lento y tarda en girarse, el joystick derecho tiene que ser no solamente para que se mueva así la cámara sino para que el personaje mire hacia esa dirección también.
> El movimiento de la cámara como está ahora está bien, pero que no sea tan bestia lo lejos que llega la cámara, el personaje siempre tiene que ser visible en cámara.

> También quiero que si con el joystick derecho estoy mirando hacia un lado, no solamente mueva la cabeza o el torso, sino que mueva todo su cuerpo y camine hacia la dirección que hago que se mueva, por ejemplo si miro hacia la derecha y camino hacia arriba, camina de costado hacia su izquierda hasta que suelto el joystick.

> El pasto se ve como con demasiada nitidez y se ve raro.

- [x] Más rápido, y gira y arranca enseguida.
- [x] Rodillas, codos y tobillos, con pasos naturales al caminar, correr, ir de costado y para atrás. Se adelantó de la S2 porque hace falta para que dé gusto moverse.
- [x] El joystick derecho hace mirar con todo el cuerpo, y la vista se asoma menos y nunca pierde al personaje.
- [x] Pasto más fino y suave en Alto y Ultra.

> Sistema de oclusión y transparencia selectiva en primer plano para mantener siempre visible al personaje: detectar mediante raycast/spherecast entre la cámara y el personaje los objetos que bloquean la línea de visión (copas de árboles, follaje alto, muros, techos o estructuras), excluyendo el suelo y superficies transitables. Aplicar un shader de recorte con patrón de tramado (screen-door dither transparency) en un radio suave alrededor del personaje para que la geometría obstructora se desvanezca gradualmente sin cortar la escena ni generar overdraw costoso de transparencia real. Mantener activas las sombras proyectadas en el pase de sombras (shadow pass) aunque la geometría esté recortada visualmente, e interpolar suavemente la transición de entrada y salida junto con un leve desenfoque o silueta sutil del contorno cuando sea necesario, garantizando lectura inmediata del personaje y coherencia total con los gráficos del juego.
>
> Además, añadir un modo de despeje ampliado para zonas boscosas densas: cuando el jugador entre bajo la copa de uno o varios árboles, ampliar dinámicamente el radio de recorte (o desactivar por completo el renderizado de las hojas y ramas superiores de los árboles cercanos al jugador en el pase visual, dejando únicamente los troncos y sus sombras proyectadas en el suelo). Esto permite explorar y detectar claramente fauna, recursos, peligros u otros elementos ocultos incluso a distancia dentro del bosque, con transiciones suaves de aparición/desaparición al entrar y salir de la zona arbolada.

- [x] Los árboles se abren para ver al personaje y lo que hay en el suelo del bosque, y las sombras quedan. Muros y techos se suman en la S4, cuando existan.

> Sistema de locomoción física y realismo de pasos sin deslizamiento (zero foot-sliding) para el personaje: sincronizar con precisión la velocidad de desplazamiento del capsule/controlador con la cadencia real de la animación (root motion o velocity-matched stride). Implementar IK en pies y ajuste de zancada para que cada pie plante exactamente en el punto donde toca el suelo y permanezca fijo en esa posición del mundo durante su fase de apoyo, sin arrastrarse ni quedarse rígidamente anclado o bloqueado al terreno. Simular con fidelidad biomecánica la trayectoria completa de cada paso: transferencia de peso en la cadera, apoyo inicial en el talón, balanceo natural por la planta, despegue suave en la punta de los dedos y arco limpio de elevación al avanzar hacia la siguiente pisada, adaptando la altura y rotación del pie a pendientes, rocas o desniveles del terreno con transiciones fluidas al arrancar, girar y frenar.

- [x] Pasos sin deslizar, con el pie apoyado en el terreno. Adelantado de la S2 porque es parte de que dé gusto moverse.

**Pasto, plantas que se atraviesan y agua (28/12/2026).** Hecho, falta que lo pruebe en el iPhone.

> El pasto se ve raro, te paso el video para que veas cómo se ve.

> Sistema de colisiones selectivas e interacción física con el terreno y la vegetación baja: desactivar por completo las colisiones sólidas en piedras pequeñas, guijarros, raíces finas, flores, helechos y maleza para que los personajes y animales puedan atravesarlos sin atascos ni vibraciones de cámara. Para arbustos y vegetación densa, sustituir el bloqueador sólido por volúmenes trigger/sensor que permitan el paso aplicando una resistencia progresiva (reducción temporal de velocidad de movimiento y mayor esfuerzo en la animación según la densidad del arbusto). Integrar feedback visual y sonoro ligero al atravesarlos: desplazamiento/inclinación dinámica de ramas

> Sistema de interacción física y simulación de agua al atravesarla para personajes y fauna: permitir el vadeo en zonas poco profundas sin colisiones rígidas de bloqueador, aplicando resistencia progresiva según la profundidad (reducción gradual de velocidad, mayor arrastre en cadera/piernas y esfuerzo en la animación) y transición automática a nado. Generar ondas concéntricas, estelas en V y salpicaduras proporcionales a la velocidad y masa al entrar, caminar o salir, junto con espuma y refracción localizadas. Aplicar humedecimiento progresivo y oscurecimiento PBR en botas, ropa y piel (con goteo temporal al salir), audio adaptativo de chapoteo según profundidad, y optimización mediante render target/ripple buffer de baja resolución, LODs y límite de fuentes de ondas para mantener altos FPS.

Lo que decidió al preguntarle:
> Ahora, el río se tiene que poder cruzar nadando, pero deja los vados para tener opción de cruzar sin mojarse mucho, solo las botas

- [x] Pasto: suelo parejo, sin manchas, y hojas que se distinguen sobre él.
- [x] Las piedras chicas no frenan; los arbustos se atraviesan más lento, con más esfuerzo, y se apartan. También el pasto y los juncos. Árboles, tocones y piedras grandes siguen siendo duros.
- [x] El agua frena de a poco, y donde no se hace pie se nada. Ondas, estela, salpicaduras, espuma, ropa mojada que gotea y se seca.
Al probarlo (28/12/2026, con video):
> Al pasar a través de los arbustos parece que soy un agujero negro, se curvan las texturas de los arbustos. Si te parece mejor busca arbustos nuevos gratis y que puedan ser atravesados y que tengan buen movimiento como el prompt que te pasé

- [x] Cada vara del arbusto se inclina entera desde la raíz, con sus hojas y bayas, y vuelve con un vaivén. Se dejaron los mismos arbustos: ya están armados vara por vara, y los que se bajan vienen en un solo bloque.
Al probarlo otra vez (28/12/2026, con video):
> Está todo bien, excepto que los troncos tirados en el piso (o por lo menos uno, el que encontré) no se pueden atravesar por arriba

- [x] Los troncos caídos se pasan por arriba, un poco más lento: el pie se levanta, pisa el lomo o lo salta, y nadie queda trabado. También se puede quedar parado encima.
- [ ] El sonido de las ramas y del chapoteo va con todos los demás sonidos juntos, después de la PUERTA A (elegido por la persona dueña; ver `IDEAS.md`).
- [ ] Los animales usan estas mismas reglas cuando existan, en la S7.

## Etapa S1b: sobrevivir

> Para atacar, pegar, talar un árbol, picar piedra con algún pico, etc, tiene que ser con otro joystick (esta vez fijo) en la parte derecha de la pantalla. Para interactuar con cosas un botón con un icono que va cambiando según lo que se pueda hacer con la mano en ese momento, por ejemplo agarrar una piedra del suelo (un dibujo de una mano), abrir un cofre o un taller (un dibujo de otra cosa)
> Si el jugador no tiene nada en la mano y usa el joystick derecho, mueve la cámara.
> El hud de abajo donde está la fogata, refugio etc se tiene que cambiar por un inventario tipo minecraft, no precisamente cuadrado, como encaje mejor con lo que es el juego y sus gráficos.

**Cómo entenderlo:**
- Joystick derecho fijo: con una herramienta en la mano, apunta y la usa hacia ese lado. En la S1b, el hacha simple; los picos, en la S3; atacar animales, en la S7.
- Con las manos vacías corre la vista hacia ese lado, sin girarla. Esto ya va en la S1a.
- Botón de la mano: un solo botón, que cambia de dibujo según lo que hay cerca. Sin nada cerca, no molesta.
- Abajo, una fila de lugares con lo que se lleva; se toca uno para tenerlo en la mano. Con la forma y los colores del juego, no una grilla de cuadrados. Es la mochila de la S1b.

- [x] Joystick derecho para usar lo que se tiene en la mano.
- [x] Botón de la mano, con el dibujo de lo que se puede hacer.
- [x] Inventario abajo.
- [x] Empezar en un mundo vacío, sin nada construido. Las primeras ramas se encuentran tiradas bajo los árboles.
- [x] Con esas ramas se marca un lugar provisorio para guardar en el suelo.
- [x] Hambre, sed y frío.
- [x] Modo normal (al morir despierta en su refugio y pierde lo que llevaba) y modo muerte permanente.
- [x] Días de 24 minutos, una sola velocidad, y el tiempo se acelera al dormir.

Sumados mientras se hacía la etapa:

> Círculos de vida, hambre, sed, frío y cansancio; como el medidor de combustible y estado del motor de gta6, desde la mitad de arriba del círculo, con iconos de cada uno y con su propio color; no molestos a la vista y bien pequeños

> Los medidores de salud etc tiene que ser el círculo entero no un medio circulo

> También agrega un medidor igual que los de la vida, que sea de envenenamiento, porque tomar agua del río o lago envenena.

- [x] Los medidores, como anillos completos que arrancan desde arriba.
- [x] El medidor de envenenamiento. Los lagos llegan en la S5: ahí también tiene que envenenar.
- [x] Charcos y ojos de agua, sin marcas en la pantalla.
- [x] Lo que se llevaba al morir queda tirado ahí y se puede ir a buscar.
- [x] Mojarse da frío, y el fuego seca.

Hechos el 28/12/2026. Los probó en el iPhone: medidores y mochila bien, y no se traba.

> Pon en opciones que el joystick quede fijo (mostrando dónde está en todo momento con poca opacidad) o no fijo (sin mostrar)

- [x] En Opciones, "Joystick para moverse". Hecho el 28/12/2026. El teléfono recuerda lo elegido.

### El metabolismo (pedido el 28/12/2026, después de probar la S1b)

> Sistema realista e interconectado de supervivencia y metabolismo para personajes, escalado dinámicamente a la duración del ciclo día/noche y vinculado a la actividad física, la ropa y el clima:
>
> - **Escalado temporal coherente:** ajustar todas las tasas de consumo, recuperación y degeneración de estadísticas según la duración real del día/noche del juego, evitando tanto el microgestión artificial (morir de hambre en minutos) como estados estáticos irrelevantes.
> - **Salud:** reflejar daño físico real (golpes, caídas, cortes, quemaduras), infecciones, hipotermia/golpe de calor, inanición, deshidratación severa y venenos. Regeneración lenta únicamente si el personaje está descansado, bien alimentado, hidratado y a temperatura estable (acelerada al dormir o con cuidados médicos).
> - **Hambre y sed:** variar su consumo según el gasto calórico de la acción actual (correr, talar, construir, cargar peso o caminar en pendientes/arbustos consumen más que estar quieto o dormir). La sed debe dispararse con calor intenso, sol directo o esfuerzo físico; el hambre debe aumentar ligeramente con el frío extremo (termogénesis). Incluir penalizaciones progresivas por déficit (menor estamina, lentitud, visión borrosa o pérdida gradual de salud en estados críticos).
> - **Temperatura corporal (frío/calor):** calcularla combinando temperatura ambiente (hora del día, estación, sol directo vs. sombra), viento, humedad/lluvia/vadeo en agua, proximidad a fuentes de calor (fogatas, interiores) y el aislamiento térmico de la ropa modular equipada. El frío excesivo genera temblores, rigidez y mayor consumo de energía; el calor excesivo genera sudoración, deshidratación rápida y agotamiento.
> - **Cansancio y energía (estamina):** distinguir entre energía a corto plazo (recuperable al detenerse o respirar) y fatiga acumulada a lo largo de la jornada (recuperable únicamente durmiendo o descansando en refugios). El esfuerzo sostenido, cargar peso, atravesar agua/arbustos, la mala nutrición, el frío/calor y llevar demasiada ropa pesada reducen la capacidad máxima temporal de energía.
> - **Envenenamiento y enfermedades:** activar mediante fuentes realistas (bayas/setas tóxicas, agua contaminada, comida en mal estado, mordeduras o heridas sin tratar) con tiempos de incubación e intensidad variable. Provocar síntomas coherentes (mareos, náuseas, pérdida gradual de salud/hidratación, fatiga o fiebre) que requieran tiempo, hidratación, reposo o antídotos/remedios naturales para revertirse.
> - **Feedback visual y mecánico integrado:** reflejar cada estado de forma sutil y diegética en el personaje (respiración agitada, vaho en frío, sudor, temblores, postura encorvada, paso lento o cojera) además de indicadores claros en la interfaz, sin perder el rendimiento ni la fidelidad realista del juego.

**Cómo entenderlo:** se reparte por etapas. El cálculo está en `src/sim/cuerpo.ts` y los números en `supervivencia.json`; lo que falta se suma ahí, por `Entorno`, sin hacerlo de nuevo.

- [x] Todo por hora de juego: si cambia lo que dura el día, cambia solo.
- [x] Hambre y sed según el esfuerzo, el peso, la subida, las plantas, el agua, el calor y el frío.
- [x] Frío y calor según la hora, la estación, el sol o la sombra, la ropa mojada, el fuego, el techo y el movimiento. Golpe de calor.
- [x] El aire del momento aparte del cansancio del día, que solo se va descansando.
- [x] El agua sucia tarda en hacer efecto y no pega siempre igual. Da náusea, cansancio y mareo.
- [x] La salud vuelve sola solo con el cuerpo bien, y más rápido durmiendo.
- [x] Se nota en el cuerpo: respiración, vaho, sudor, temblor, encorvado, paso lento y vista borrosa.
- [ ] Ropa que abriga y pesa, comida en mal estado, bayas y hongos tóxicos: S3.
- [ ] Viento, lluvia, caídas, cortes, quemaduras, infecciones, fiebre, cojera y remedios: S6.
- [ ] Mordeduras: S7.

## Etapa S2: cuerpo y movimientos

- [x] **Cuerpo:** (28/12/2026, sin ropa por piezas: va en la S3) proporciones humanas reales, cara muy simple y limpia, piel y pelo que responden a la luz, y un esqueleto con codos, rodillas y pies. La ropa va en piezas sueltas sobre el cuerpo, que siempre tiene algo puesto.
- [x] **Movimientos:** (28/12/2026) (caminar y correr con rodillas y codos, y los pies apoyados en el terreno, ya están desde la S1a; falta el resto): pasar de un gesto a otro sin saltos (caminar, cargar, talar, construir, descansar).
- **Ropa que se mueve:** pasó a la S3 el 29/12/2026, con su aprobación, porque ahora empiezan en ropa interior. Textual ahí.
- [x] **Gestos de construir detallados:** cavar, cargar piedras, martillar, atar y apoyar. Hecho el 28/12/2026.
- [x] Subirse a poner el techo. Hecho el 29/12/2026: sube solo cuando la pieza que sigue va arriba, porque es parte de la orden de construir.
- [x] **Huellas y senderos.** Hecho el 29/12/2026. Textual más abajo.

### Los cuerpos base (pedido el 28/12/2026, al empezar la S2)

> Diseño de personajes jugables base (hombre y mujer) evolucionados a partir del prototipo visual del juego, presentados en estado semidesnudo (sin vestimenta modular, capas ni mochilas equipadas, únicamente con cobertura mínima neutra/básica de supervivencia y anatomía humana realista limpia) para servir como base de equipamiento dinámico dentro del juego. Escala y proporciones estrictamente calibradas a tamaños reales y coherentes con el mundo: si los árboles, arbustos, troncos o rocas del prototipo presentan desproporciones, reajustar la escala relativa del entorno a medidas reales (altura humana de ~1,70–1,80 m frente a troncos, arbustos de cintura/rodilla, flores a ras de suelo y árboles adultos de gran porte), manteniendo rostros básicos, limpios y uniformes (sin rasgos exagerados ni diferencias marcadas), piel con shaders PBR, subsurface scattering sutil y ensuciamiento progresivo por barro, polvo, humedad o agua.
>
> - **Personaje masculino (base semidesnuda):** complexión atlética y funcional de trabajador rural, hombros y extremidades proporcionadas a escala real, cabello corto oscuro, rostro uniforme de facciones suaves y piel con respuesta realista al sol, sombra y clima.
> - **Personaje femenino (base semidesnuda):** complexión ágil y proporcionada con la misma escala humana real, cabello oscuro recogido o en trenza corta, rostro básico de líneas limpias y coherente con la estética del juego.
> - **Compatibilidad modular:** cuerpo base preparado para recibir ropa, cinturones, bolsillos, calzado y mochilas generados y equipados en el juego sin clips ni deformaciones.
> - **Recolección y guardado físico:** animaciones con IK de manos para agarrar piedras, ramas o bayas desde el suelo o arbustos, flexionando rodillas y espalda, y llevar el objeto al bolsillo o a la mochila cuando estén equipados.
> - **Tala de árboles:** postura firme con transferencia de peso en la cadera, agarre a dos manos del hacha, arco de golpe con inercia real e impacto sincronizado en el tronco con vibración y astillas.
> - **Construcción manual:** arrodillarse o agacharse junto a la estructura con ambas manos posicionadas con precisión sobre troncos, tablas o herramientas, simulando encaje, amarre y martilleo real.
> - **Natación y locomoción biomecánica:** pasos sin deslizamiento (zero foot-sliding) con trayectoria completa de cada pisada adaptada a pendientes, arbustos atravesables y agua, pasando de vadeo con resistencia a natación con brazadas, pataleo e inmersión proporcional a la profundidad.

Lo que agregó mientras se hacían, el 28/12/2026:

> Los modelos están muy mal hecho, mira ejemplos en internet y cálcalos o hazlos muy fieles sin perder fidelidad del juego

> La mujer con el pelo suelto; el pelo de la mujer va a tener físicas también para que se mueva con el movimiento del personaje, agua, viento, etc

> El hombre lo mismo, con físicas, pero no tanto como al mujer

> Este pelo me parece buen candidato

(Es el largo, oscuro y suelto de puntas desparejas, `sonntag78_junglebook_hair`, que marcó en una foto de los peinados libres.)

> Hacemos un poco más pixelart, la idea es que sea fiel al juego ya hecho

(Lo dijo al ver los cuerpos nuevos de cerca: tenían que dejar de parecer un muñeco 3D aparte. Se les da una paleta propia de pocos colores, luz en escalones, manchas limpias y contorno, sin perder las proporciones reales.)

Lo que decidió al preguntarle, el 28/12/2026:
- En el juego se ve el cuerpo base desde ya; se viste recién en la S3, con lo que fabrique.
- Árboles "Grandes, pero con el grosor real de los árboles": de 12 a 17 metros.
- La ropa que se mueve, las huellas y los senderos van después, en otra sesión.
- En alto y ultra, el personaje queda sin píxeles, con sus pocos colores y el contorno fino. Lo eligió viendo las dos versiones lado a lado.
- "No importa que afecte a mi partida guardada, lo importante es que quede bien hecho."

Hecho el 28/12/2026, falta que lo pruebe en el iPhone:
- [x] Los dos cuerpos, con la cara limpia y el pelo que se mueve con el paso, el viento y el agua.
- [x] El mundo a medidas reales.
- [x] Barro, polvo y agua en la piel.
- [x] Recolectar, talar, construir y nadar, con las manos y los pies en su lugar.
- [ ] Llevar lo que se junta al bolsillo o a la mochila que se vean puestos: en la S3. Hoy la mano va a la cintura.

Al probarlo en el iPhone, en gráficos sin píxeles (con una captura):

> Mejor volvamos al modelo anterior del personaje pero mejorado, con articulaciones en sus piernas bien hechas y movimiento de brazos, etc. porque no me gusta como queda un modelo así en este juego, tiene que ser más caricaturezco o con más polígonos.
> El movimiento de sus piernas es como un trapo que sigue el torso.

> Pásame una foto del modelo anterior y veo como mejorar y te lo digo

- [x] Volver al personaje anterior, mejorado: rehecho y publicado el 29/12/2026. Falta que lo pruebe en el iPhone.
- [x] Revisar las piernas (ahora pisa arriba de la piedra): en su captura queda parado con las piernas muy abiertas, una a cada lado de una piedra.

Lo que contestó al ver las fotos del personaje anterior (29/12/2026):

> Prompt maestro de mejora y unificación para personajes jugables (hombre y mujer, base semidesnuda modular) fieles a la dirección artística, escala real y sistemas físicos ya definidos del juego:
>
> - **Identidad, escala y fidelidad PBR:** partir del prototipo visual del juego manteniendo la coherencia con las texturas PBR (albedo sin iluminación horneada, normal, roughness, subsurface scattering sutil y LODs), proporciones humanas reales calibradas frente a árboles, arbustos y objetos del mundo, y rostros básicos y limpios sin rasgos exagerados. Preparar ambos cuerpos base para recibir ropa, bolsillos, cinturones y mochilas modulares sin clips ni deformaciones.
> - **Interacción física del cabello y el cuerpo con el agua:** integrar el sistema de vadeo y natación para que el agua moje de forma progresiva la piel, la ropa modular y el cabello. El pelo debe oscurecerse, perder volumen, agruparse en mechones más pesados y responder con inercia/arrastre al sumergirse, salir o sacudirse, con goteo temporal y secado gradual según viento, sol y temperatura ambiente.
> - **Correlación con sistemas ambientales y metabólicos:** sincronizar el aspecto y la postura del personaje con el resto del mundo: oclusión/dithering de copas sin perder lectura, telas ligeras de alto FPS, atravesar flores sin colisión y arbustos con resistencia, acumulación de barro/polvo/humedad, bronceado o quemaduras solares con marcas de ropa y señales diegéticas de salud, hambre, sed, frío/calor, cansancio y venenos.
> - **Locomoción biomecánica sin deslizamiento:** aplicar zero foot-sliding con trayectoria completa de pisada (talón, planta, puntera y arco), inclinación en pendientes, arrastre proporcional en agua o maleza y transiciones limpias entre caminar, trotar, correr, frenar, girar, agacharse/arrastrarse, trepar o nadar.
> - **Agarre físico de herramientas y acciones específicas:** usar IK de manos, dedos y torso para tomar objetos del suelo o arbustos y guardarlos en bolsillos o mochila; empuñar hachas, martillos, sierras o antorchas con puntos de anclaje reales y peso percibido; ejecutar tala con arco e impacto sincronizado, construcción manual (encaje, amarre y martilleo), recolección/cosecha, uso de remedios o consumo de alimentos/agua, y reacciones defensivas o de fatiga al realizar esfuerzos prolongados.

> Perdón, no quiero nada realista en los gráficos c físicas del juego si

**Esto último manda sobre lo anterior:** el personaje se ve caricaturesco, nada realista; lo realista son las físicas (pasos, agua, pelo, herramientas).

> El modelo del personaje inicial que teníamos antes (adjuntado) está bien, pero vamos a mejorar añadiéndole articulaciones y movimientos bien elaborados para agarrar objetos y construcción, etc

**Definido (adjuntó la foto del personaje anterior, vestido):** queda ese modelo, con su cabeza redonda, su ropa y sus colores. Se le agregan articulaciones (hombros, codos, muñecas, dedos, cintura, cadera, rodillas, tobillos) y los movimientos de la parte 1.

Lo que agregó el 29/12/2026, al ver que se rehacía:

> Los personajes empiezan siempre semidesnudos

> Haz los personajes más detallados, porque se ve demasiado bien que están hechos con geometrías metidas a la fuerza, tienen que tener pelo bien hecho con los mismos gráficos del juego siendo fieles

> Primero pásame fotos de los modelos finalizados y yo te digo si están bien o si falta mejorar algo, pásame fotos de muchas formas y haciendo distintas acciones

> A la mujer hazle más mechones de pelos y más finos, para que parezca que tiene mucho pelo. Los dedos de los pies de los dos no tienen continuidad, están muy abajo. A la mujer ponle en ropa interior, bragas y corpiño. Al hombre déjalo en calzoncillos

> Añádeles un pequeño ombligo

> En las fotos de los modelos de los personajes, el dedo meñique sobresale del pie, arréglalo y ponlo bien

**Cómo entenderlo:** empiezan en ropa interior (ella bombacha y corpiño, él calzoncillo) y descalzos; el vestido, la túnica, el pantalón y las botas del personaje anterior se fabrican en la S3. **No se publica hasta que apruebe las fotos.**

**De otras etapas:** ropa, bolsillos, mochila, martillo, sierra, antorcha, remedios y marcas de la ropa, en la S3; reacciones defensivas, en la S7, con los animales. Treparse y agacharse se hicieron después, en la S2. Arrastrarse no existe: falta decidir cuándo.

### El sol en la piel (pedido el 28/12/2026, mientras se hacían los cuerpos)

> Sistema realista de exposición solar acumulativa sobre la piel (quemadura solar aguda y bronceado/oscurecimiento progresivo) integrado con el shader PBR, la ropa modular y el ciclo día/noche del juego:
>
> - **Máscaras de exposición exactas:** calcular la radiación acumulada por píxel/vértice según la orientación normal de la piel hacia el sol, la hora del día, la estación, la nubosidad/lluvia, la sombra de árboles o estructuras y la oclusión de la ropa modular o mochilas equipadas (generando cortes nítidos y realistas de "marca de ropa/tirantes" al quitarse prendas).
> - **Dos vías diferenciadas y acumulativas:**
>   - *Bronceado / oscurecimiento progresivo:* adaptación gradual con exposición moderada y sostenida, desplazando el albedo hacia tonos cálidos/tostados coherentes con el tono base del personaje, reduciendo ligeramente el subsurface scattering y conservando la textura de poros.
>   - *Quemadura solar (eritema y daño):* activación por exposición intensa o prolongada sin aclimatación, aplicando enrojecimiento progresivo, aumento de calor superficial, mayor brillo/tensión en zonas críticas (hombros, nuca, pómulos, nariz, empeines) y, en fases severas, descamación localizada o ampollas sutiles mediante mapas de detalle/roughness.
> - **Recuperación, secuelas y compatibilidad:** permitir que el eritema remita con sombra, agua, reposo o remedios, dejando un remanente de bronceado o hiperpigmentación temporal según la gravedad; mantener todo en parámetros globales de shader y texturas de máscara de bajo costo (sin duplicar mallas), respetando la suciedad por barro/polvo, la humedad por lluvia/agua y los LODs del juego.

Lo que agregó enseguida, el 28/12/2026:

> Las quemaduras tienen que ser sin ropa también, no hace falta ropa para quemarse

**Cómo entenderlo:** se hace en la S2 sobre la piel descubierta, con lo que el juego ya tiene: sol, hora, estación, nubes, lluvia, sombra de árboles y techos, y agua. La ropa de hoy (calzón y banda) ya tapa. Las marcas al sacarse prendas y los remedios van en la S3, cuando existan. Las nubes y la lluvia todavía no existen: se suman en la S6, por `nubes` en `src/sim/piel.ts`.

- [x] Bronceado, quemadura, descamado y recuperación sobre la piel descubierta. Hecho el 28/12/2026.

Lo que pidió después de jugar, el 29/12/2026:

> Me sale a cada rato que el personaje se está quemando la piel por el sol, no quiero que salga ese aviso, si se está quemando es porque tiene calor por el sol, y no me sale que su temperatura esta alta, el fuego no me tiene que quemar la piel como el sol. Si estoy en la sombra, la quemadura de piel no tiene que avanzar.

- [x] Sin aviso; solo se quema con sol y con calor en el medidor; a la sombra, de noche y junto al fuego no avanza. **Hecho el 29/12/2026.** Lo que parecía el fuego era la quemadura del sol, que aparecía horas más tarde.

**Decidido el 28/12/2026:** el sendero marcado por el paso es solo un dibujo; no se camina más rápido por ahí.

### Pasos, barro y pruebas (pedido el 29/12/2026, después de probar los personajes nuevos)

> A pasar por los troncos caídos o piedras en el suelo, el personaje hace movimientos extraños que no caracterizan a movimientos realistas. El barro que se genera en las piernas tiene varios puntos débiles: 1- el barro siempre es exactamente del mismo largos y de la misma cantidad. 2- el barro llega hasta las rodillas siendo que la tierra solo lo está tocando su pie, en todo caso tiene que ser la planta del pie la que se tiene que ensuciar. 3- en el suelo hay pasto y piedritas cerca del agua, en ninguna parte hay barro.

> También al dar el primer paso, el torso va primero y luego las dos piernas al mismo tiempo y luego decide cuál pierna va adelante; queda mal

> Cuando arregles todo, haz cientos de pruebas con muchas formas de caminar, correr, hacia cualquier dirección, pasos pequeños caminando y corriendo, etc. hasta encontrar un error, si luego de cientos de pruebas no hay nada que parece raro avísame y lo pruebo yo mismo.

- [x] Hecho el 29/12/2026, falta que lo pruebe en el iPhone. **Para todas las sesiones:** mostrarle los errores encontrados al terminar las pruebas; lo pidió.

### Velocidades de una persona de verdad (pedido el 29/12/2026)

> Sistema de locomoción y velocidades direccionales calibradas a promedios reales (en metros por segundo, m/s) para personajes jugables, manteniendo sincronía total con zero foot-sliding, IK de pies/manos, resistencia ambiental y física del agua ya definidas en el juego:
>
> - **Velocidades base en tierra (terreno plano, sin carga ni fatiga):**
>   - *Caminar hacia adelante:* ~1,3–1,5 m/s.
>   - *Caminar de costado (strafe / paso lateral):* ~0,9–1,1 m/s (~70–75% del avance frontal), con cruce o ajuste biomecánico de zancada sin perder el contacto limpio con el suelo.
>   - *Caminar marcha atrás (mirando de frente):* ~0,8–1,0 m/s (~60–65% del avance frontal), con orientación de torso y cabeza fija hacia el objetivo/frente, transferencia de peso en talón/puntera invertida y chequeo de obstáculos traseros.
>   - *Correr hacia adelante:* ~4,0–6,0 m/s (ajustable según condición física y sprint sostenido, evitando velocidades arcade irreales).
>   - *Transiciones direccionales:* interpolación suave de velocidad y cadencia al girar o cambiar de dirección (evitando cortes bruscos o patinaje en el suelo).
>
> - **Velocidades y cinemática en agua (vadeo y natación):**
>   - *Natación hacia adelante:* ~1,0–1,8 m/s (según estilo, flotabilidad y ropa/mochila equipadas), con brazadas y pataleo coordinados.
>   - *Natación de costado:* ~0,6–1,0 m/s (~55–65% del avance frontal), con estabilización de caderas, brazadas asimétricas y arrastre lateral proporcional.
>   - *Natación marcha atrás (manteniendo vista al frente):* ~0,5–0,8 m/s (~45–55% del avance frontal), usando sculling/pataleo inverso, cabeza elevada o alineada al frente y menor eficiencia propulsora.
>   - *Vadeo intermedio:* transición continua desde caminar/strafe/retroceso con arrastre hidráulico hasta flotación completa según profundidad.
>
> - **Modificadores físicos, climáticos y metabólicos:**
>   - *Pendientes y terreno:* penalización en subidas, leve impulso controlado en bajadas y ajuste de inclinación de pelvis/pies.
>   - *Obstáculos y vegetación:* reducción progresiva en arbustos/maleza y lodo/barro espeso; sin bloqueo en flores o piedras pequeñas.
>   - *Carga, ropa y humedad:* reducir velocidades máximas según peso de mochila/herramientas, rigidez de armaduras/ropa mojada y arrastre del agua.
>   - *Estado físico:* modular por estamina, fatiga acumulada, temperatura corporal (frío/calor), dolor/lesiones o envenenamiento, manteniendo siempre la velocidad del controlador acoplada a la animación para cero deslizamiento.
>
> - **Rebalanceo automático de energía y atributos de supervivencia:**
>   - *Consumo de energía/estamina por dirección y medio:* ajustar el gasto energético según la eficiencia biomecánica real de cada movimiento. Caminar hacia adelante en plano consume energía mínima; caminar de costado o marcha atrás consume ligeramente más por esfuerzo de estabilización; correr incrementa el gasto de forma exponencial; y nadar (especialmente de costado o marcha atrás) o vadear contra corriente genera el mayor consumo de energía por unidad de tiempo.
>   - *Impacto en hambre, sed y fatiga acumulada:* recalibrar las tasas de gasto calórico e hidratación en proporción a estas velocidades reales y al esfuerzo sostenido (cargar peso, subir pendientes o atravesar arbustos/agua a menor velocidad pero con mayor esfuerzo muscular aumenta la fatiga acumulada, la sed por sudoración y la demanda calórica).
>   - *Escalado de temperatura corporal:* sincronizar la generación de calor metabólico con la intensidad real de cada desplazamiento (correr o nadar rápido genera calor corporal que ayuda contra el frío pero acelera el sobrecalentamiento y la deshidratación en clima cálido; el agua fría acelera la pérdida térmica al reducir la velocidad de natación).
>   - *Coherencia con el ciclo día/noche y recuperación:* asegurar que las distancias recorridas a velocidades humanas reales se equilibren con la duración del día/noche, evitando que el personaje agote su energía, hambre o sed de forma injusta al desplazarse por el mapa, y ajustando las tasas de recuperación de estamina al detenerse o caminar lentamente.

- [x] Velocidades de frente, de costado, para atrás y corriendo, en tierra y nadando; cuestas, maleza, barro, agua y peso de la mochila; cansancio, frío, calor y veneno; y el gasto de cada una. Hecho el 29/12/2026, falta que lo pruebe en el iPhone.
- **Queda para otras etapas,** porque depende de cosas que no existen: peso y rigidez de la ropa, armadura y ropa mojada, en la S3; lesiones, dolor y lluvia, en la S6; corriente del río, en la S5.

### Caminar, trotar y esprintar (pedido el 29/12/2026, después de probar las velocidades)

> Los movimientos del personaje ya están bien.
>
> La caminata es muy lenta, pero déjalo así, quiero que según más alejes el joystick del punto inicial, se camine más rápido y velocidad de caminar actual si está cerca del punto inicial. Entonces hay velocidad variable; la máxima de velocidad que se puede alcanzar alejando el joystick es una caminata rápida. Si correr está activado corre a una velocidad media cerca del punto inicial, si está lejos es un trote más rápido, y quiero uno nuevo que sea esprintar, en el mismo botón donde se corre. Al estar caminando, el dibujo del botón tiene que ser un trote; al estar trotando el dibujo tiene que ser un sprint; al estar esprintando el dibujo tiene que ser caminar.

> El joystick fijo pon una opción (al lado mismo, un cuadrado con el icono de una mirilla de scope) de elegir donde es la posición inicial, luego se fija y se queda ahí.

- [x] Las dos cosas, hechas el 29/12/2026. Falta que las pruebe en el iPhone.

### Tocar las cosas, mover la cámara y el estilo del HUD (pedido el 29/12/2026)

> También elimina el movimiento de la cámara con el joystick derecho, ese joystick solo tiene que girar hacia donde mira el personaje.
> Para mover la cámara se tiene que mover arrastrando la parte izquierda de la pantalla, cualquier zona que no sea botón o joystick.
>
> También quiero que por ejemplo para talar un árbol, tenga que apretar el árbol (no las hojas) y me sale un menú de opciones cercanas al árbol, talar, cortar corteza, etc. si hay una piedra detrás de justo donde toque el árbol, también sale recoger piedra, entonces no se pierden opciones por colocación aleatoria de objetos naturales. Está regla con todos los objetos, tomar agua, recoger bayas, seguir construyendo, etc. el botón de la mano de momento lo sacamos y dejamos por si acaso un backup.

Después corrigió: "El arrastre para mover la cámara para ver lejos del personaje tiene que ser en la parte derecha de la pantalla, error mío". Al soltar, la vista vuelve. Muy lejos no se puede, sin el mensaje de "acercate más". Y:

> "De lejos" sería muy lejos, si está en un radio medio, el jugador camina hasta el objeto seleccionado para interactuar

> Todo el HUD cámbialo y hazlo SIEMPRE con el estilo parecido al de Anno 1800 con los mismo colores y formas del HUD.
> Cuando hayan muchas mesas de trabajo el HUD actual se va a quedar corto ya que vamos a necesitar más secciones: construcción, herramientas, etc. todavía no lo añadas si no es necesario.

> Solo cambiar los colores y formas del HUD, no añadir cosas del anno 1800 al juego, no añadir el mapa, etc.

- [x] Todo, hecho el 29/12/2026. Reemplaza lo pedido antes: que el joystick derecho use la herramienta, el botón de la mano y la mochila sin cuadrados. "Cortar corteza" va en la S3 con las demás reglas de materiales: aparece en el mismo menú.
- [x] El botón de la mano y el joystick que usa la herramienta están de reserva en `src/datos/controles.json`.

### Un solo botón y el aire (pedido el 29/12/2026, después de probar el esprint)

> El aire dura mal, Tener tres velocidades de movimiento no me gusta, quiero que unifiques y pongas solo el botón de sprint y que cambia a caminar también, el movimiento progresivo al alejar el joystick se queda y el trote pasa a estar dentro del joystick, pero alejado bastante para no trotar sin querer

> El esprint dura muy poco, El trote dura muy poco

- [x] Hecho el 29/12/2026. Reemplaza al botón de tres pasos de más arriba. Medido: el esprint a fondo dura entre 40 y 45 segundos, el trote rápido entre 2 y 3 minutos según el terreno, y el suave no se corta.

### Senderos y huellas (pedido el 29/12/2026)

> Los senderos tiene que ser solo si se pasa muchísimas veces por exactamente el mismo camino, y más delante con carros o caballos, lo mismo pero un poco más reducido

> Los senderos tienen que ser pequeños pixeles del tamaño exacto de los pies del personaje que se van convirtiendo a color tierra en el pasto

> Sistema realista y físico de pisadas e improntas en el terreno para personajes jugables (hombre y mujer) y aldeanos, sincronizado con la posición exacta de cada pie (zero foot-sliding), el tipo de superficie, la humedad, el peso corporal/carga acarreable y las condiciones climáticas del juego:
>
> - **Detección exacta por contacto de pie y superficie:**
>   - Disparar el registro de cada huella desde el momento exacto en que el pie (talón, planta y puntera) hace contacto real con el suelo durante la animación (caminar, strafe, marcha atrás, correr, aterrizar de un salto o escalar), alineando la orientación y el ángulo según la inclinación del terreno.
>   - Leer el material/splatmap físico bajo cada pie para determinar si y cómo se marca la pisada:
>     - *Roca, piedra, madera y asfalto:* sin deformación ni huella hundida; únicamente marcas sutiles temporales si la suela está mojada o manchada de barro/sangre.
>     - *Pasto denso y césped:* huella prácticamente invisible o mínima; en lugar de deformar tierra, aplastar/inclinar levemente la hierba en el punto exacto de pisada con recuperación gradual.
>     - *Tierra compacta / polvo seco:* marca superficial y polvorienta, más visible al correr o frenar bruscamente (arrastre).
>     - *Barro, lodo y tierra húmeda:* impronta profunda y bien definida con bordes desplazados ligeramente hacia arriba, oscurecimiento húmedo en el interior y acumulación de agua/brillo en el fondo si el terreno está muy saturado.
>     - *Arena (seca y húmeda):* huella hundida con grano suelto y bordes suaves que colapsan parcialmente en arena seca, o más firme y nítida en la orilla húmeda.
>     - *Nieve:* hundimiento profundo y nítido que comprime la nieve, dejando sombra interior azulada/oscura según la iluminación solar.
>
> - **Correlación con calzado, peso, lesiones y estado del personaje:**
>   - *Tipo de huella:* diferenciar entre **pies descalzos** (forma anatómica de dedos, arco y talón) y **calzado equipado** (suela lisa o dibujo de botas/sandalias modulares).
>   - *Profundidad y arrastre según peso:* modular la profundidad, relieve y tamaño del desplazamiento de borde según el **peso corporal total** (bajo peso, equilibrado o alto peso) sumado a la **carga acarreable actual** (mochila llena o cargar troncos/piedras genera huellas más profundas y marcadas).
>   - *Locomoción y salud:* reflejar la velocidad y el estado físico en el patrón de pisada (zancadas largas y deslizamiento de tierra al correr o frenar; marcas asimétricas, de arrastre o con menos apoyo si el personaje cojea por una fractura o herida en una pierna/pie).
>
> - **Transferencia de suciedad y sangre (huellas contaminadas):**
>   - Integrar el sistema de suciedad y heridas: si el personaje sale de barro, charcos, agua o tiene una herida sangrante en el pie/pierna, dejar **huellas de transferencia** (de barro, agua húmeda o sangre) sobre superficies duras, piedra o madera que se desvanecen progresivamente con cada paso hasta limpiarse.
>
> - **Ciclo de vida, clima y optimización de rendimiento:**
>   - *Erosión y borrado dinámico:* las huellas no desaparecen de golpe; se suavizan y rellenan de forma gradual según el clima (la lluvia deshace las huellas en barro/arena, la nevada cubre las pisadas en nieve, el viento borra las de arena/polvo seco y el secado solar endurece temporalmente las de lodo antes de erosionarlas).
>   - *Eficiencia gráfica:* implementar mediante un sistema de *decals* proyectados de bajo costo, *render target* local de desplazamiento (heightfield/normal blending) alrededor del jugador y un *ring buffer* / *pooling* circular que recicle las huellas más lejanas o antiguas, garantizando altos FPS sin saturar memoria ni afectar el renderizado PBR.

Después de ver las primeras fotos:

> Las pisadas son muy profundas en el barro y de lejos parecen una luz en el suelo, en la nieve está bien la profundidad pero es muy caricaturezco, tiene que ser más simple

- [x] Hecho el 29/12/2026 con lo que ya existe: cada huella sale cuando el pie toca el suelo, descalza, con la inclinación del terreno. Barro, nieve, tierra, pasto que se aplasta y vuelve, y piedra y madera que solo se manchan si el pie está mojado o embarrado. Más hondas con más peso de cada cuerpo y con más carga. Se borran de a poco y hay un tope.
- [x] Lo de las fotos: sin brillo, menos hondas en el barro y de forma simple.
- [x] Senderos: cuadraditos del ancho de un pie que pasan de a poco a tierra, y vuelven a ser pasto si no se usan.

**S3:** huella del calzado según cuál lleve, y hondura según el peso del cuerpo, que ahí empieza a variar.
**S5:** arena seca y húmeda, si hay costas.
**S6:** sangre, cojera, y lluvia, viento, nevada y secado que las borran o endurecen. Asfalto no hay.
**Más adelante, con animales de carga:** senderos de carros y caballos, un poco más reducidos.
**Aldeanos:** no hay otras personas en el mundo. Si las hubiera, dejarían las mismas huellas.

### Saltar, trepar y escalar (pedido el 29/12/2026, después de publicar el HUD nuevo)

> Sistema realista de salto, trepado y escalada para personajes jugables, totalmente integrado con IK de manos/pies, zero foot-sliding, física del entorno, construcciones del jugador y correlaciones biométricas y metabólicas ya definidas:
>
> - **Saltos sobre obstáculos, rocas y construcciones:**
>   - Evaluar altura, distancia, pendiente y agarre disponible para diferenciar entre *paso alto* (sin salto), *salto corto/en carrera* (rocas bajas, troncos, vallas, cimientos) y *salto con impulso/apoyo* (muros de construcción, salientes bajos).
>   - Incluir fase de preparación (flexión de rodillas y cadera), despegue con transferencia de peso, trayectoria balística coherente y aterrizaje amortiguado (absorción articular, contacto talón-puntera, polvo/salpicaduras y posible daño/esguince si la caída supera un umbral).
>   - Permitir trepar/impulsarse sobre construcciones del jugador (andamios, muros, techos, escaleras improvisadas) respetando el estado estructural y el material (madera húmeda o resbaladiza reduce agarre).
>
> - **Escalada progresiva en paredes verticales y salientes de montaña:**
>   - Detectar bordes, grietas, fisuras, raíces y salientes utilizables mediante muestreo geométrico/normal del terreno y construcciones.
>   - Secuencia biomecánica fiel: *salto inicial de alcance* (lanzando uno o ambos brazos hacia el borde/saliente), *anclaje de manos* (ajuste IK de dedos y muñecas con carga de tracción), *tracción y ascenso de piernas* (búsqueda de apoyos en repisas o fricción de calzado/pies descalzos), *mantle/izamiento* para subir el torso al plano superior y *descenso controlado* (rapel/descolgado o búsqueda de apoyo inferior).
>   - Distinguir entre escalada libre asistida (bordes/grietas) y escalada de pared casi lisa (requiere mayor fuerza, precisión o herramientas).
>
> - **Correlación estricta con características del personaje:**
>   - *Resistencia (estamina y fatiga):* el salto consume un pico de energía; colgarse, traccionar y escalar drenan estamina de forma continua. Si se agota, aparecen temblores, fallos de agarre, resbalones o caída.
>   - *Peso corporal (grasa/masa total) y carga acarreable:* mayor masa propia o mochila/troncos pesados reducen la altura de salto, el alcance vertical del impulso inicial, la velocidad de ascenso y la resistencia en los brazos; un cuerpo más ligero facilita el impulso y el agarre, aunque con menor aguante ante impactos de caída.
>   - *Musculatura:* mayor fuerza muscular mejora la explosividad del salto, el tiempo de suspensión con una mano, la tracción en salientes pronunciados y la capacidad de izarse cargado; poca fuerza obliga a buscar rutas más escalonadas o descargar peso.
>   - *Condiciones ambientales, ropa y piel:* lluvia, barro, nieve, agua o sudor reducen la fricción de manos y pies/calzado; guantes o calzado adecuado mejoran el agarre, mientras que heridas en manos/piernas, frío intenso (rigidez) o quemaduras solares severas penalizan el control y el dolor.
>
> - **Coherencia visual, física y de rendimiento:**
>   - Mantener zero foot-sliding y anclaje de manos sin flotación ni atravesar geometría, usando colisiones selectivas y verificación de espacio libre antes de completar el izamiento.
>   - Sincronizar sonidos de roce de roca, respiración entrecortada, desprendimiento de gravilla y marcas de suciedad/polvo en palmas, rodillas y punteras tras escalar.

**Lo que ya existe:** pasar por arriba de troncos caídos y piedras chicas, y pisarles el lomo. La simulación no guarda a qué altura está el personaje: siempre va pegado al suelo. Hay que agregarlo primero (lleva migración).

**Cómo entenderlo:**
- Se reparte según cuándo haya algo que saltar o trepar: hoy hay lomas, piedras de hasta un par de metros y tres construcciones; no hay muros ni montañas.
- Nunca salta ni trepa solo: lo ordena quien juega. Pasar un tronco caminando sigue como hasta ahora.
- La cámara no gira: del lado de atrás de una pared o de un cerro no se vería a quien escala. Hay que abrir lo que lo tapa, como con los árboles (`recortar`), o no dejar escalar de ese lado.
- Tiene que poder hacerse con los dos joysticks y el menú de tocar, sin llenar la pantalla de botones.

**S2, parte 2** (hecho el 29/12/2026, falta que lo pruebe en el iPhone):
- [x] Altura del personaje en la simulación: saltar, caer y quedar parado sobre algo.
- [x] Salto corto y en carrera: preparación, despegue, vuelo y caída amortiguada, con polvo o salpicadura. Gasta aire, y con carga salta menos.
- [x] Subirse a piedras grandes y a lo construido apoyando las manos, y bajar. Es lo mismo que hace falta para poner el techo.

**S3:** fuerza y peso del cuerpo, calzado y guantes que agarran mejor, herramientas para escalar, y palmas, rodillas y punteras sucias.
**S4:** muros, andamios, escaleras y techos, según el material y cómo está.
**S5:** escalar paredes y salientes de montaña: bordes y grietas, colgarse, izarse, bajar con control, temblar y soltarse sin fuerzas.
**S6:** daño y esguinces al caer, heridas en manos y piernas, y lluvia, barro y nieve que hacen resbalar. Hasta entonces, caerse no lastima.
**Con todos los demás sonidos:** roce de roca y gravilla.

**Decidido el 29/12/2026:** el reparto de arriba, con saltar y treparse en la parte 2 de la S2. Se salta con un botón redondo cerca del de esprintar; "Treparse" sale en el menú al tocar la piedra o la construcción.

### Sentarse y gestos según lo que pasa (pedido el 29/12/2026, después de publicar la parte 2)

Eligió "Sentarse a descansar" (en el suelo, un tronco, una piedra o junto al fuego, desde el menú de tocar; recupera el aire y el cansancio mejor que parado) y además:

> Gestos según lo que pasa: acercar las manos al fuego (solo si el jugador está más de 1,5 sg quieto cerca del fuego, porque si pasa cerca de la fogata y la mano siguen el fuego, va a quedar como una mano con imán); sacude las manos y el pelo uno por uno al salir del agua, con partículas bien hechas que caen al suelo, la mujer escurre su pelo hacia atrás para que esté menos mojada; se tapa los ojos con las manos con mucho sol solo si el sol está de frente al personaje y si no está haciendo algo más, que no quede como una mano con imán a la cabeza todo el tiempo.

- [x] Sentarse a descansar. **Hecho el 29/12/2026.**
- [x] Manos al fuego: después de 1,5 segundos quieto, dura unos 10 segundos y descansa entre 5 y 10. **Hecho el 29/12/2026.**
- [x] Sacudirse al salir del agua: el pelo, después de nadar. **Hecho el 29/12/2026.** La sacudida de las manos se sacó el mismo día: "La animación de sacudirse la mano elimínala, queda horrible".
- [x] Taparse del sol: unos 3 segundos, y pasa cerca de un minuto o más hasta que se repite. **Hecho el 29/12/2026.**

Después de publicarlo, el 29/12/2026:

> No quiero que se pueda tocar el suelo para sentarse, añade un botón que abra un radial de gestos, entre ellos sentarse en el suelo, acostarse en el suelo (cuando esté acostado en el suelo da opción de dormir) y más adelante creamos amas gestos

- [x] Tocar el suelo o al personaje ya no ofrece nada. **Hecho el 29/12/2026.**
- [x] Botón con el círculo de gestos: sentarse, acostarse, pararse y dormir estando acostado. **Hecho el 29/12/2026.**
- [ ] Más gestos en el círculo: cuáles y cuándo, los dice la persona dueña. La lista está en `src/datos/gestos.json`.

### Arreglos después de probar (pedido el 29/12/2026, con una foto)

> 1- cuando frota las manos, las manos no llegan a tocarse
> 2- al entrar al refugio, no hace la animación de entrar de cuclillas y acostarse bien.
> 3- no me deja escalar las rocas con el botón de saltar, no se tiene que escalar tocando la piedra, si voy esprintando hacia una piedra, al estar cerca aprieto el botón de saltar, y lo escala a una velocidad mayor, porque si estoy esprintando es porque estoy apurado (gasta más energía si corre y salta para escalar)
> 4- talar, picar piedra (más adelante) tiene que ser con un botón nuevo bien posicionado arriba del joystick de mirar, ese botón también es un joystick de mirar pero escondido en un botón, no tiene que aparecer como los otros joysticks, cuando se aprieta, se revela que se puede usar como joystick; si tengo un hacha en la mano y un árbol de frente, lo tala manualmente el jugador, si no tiene un árbol de frente hace el movimiento de talar de izquierda a derecha o viceversa pero falla la tala porque no tiene el "que talar"; si tengo un pico en la mano y piedras grandes en frente, pico la piedra poniendo el pico arriba de su cabeza y estampándolo por la piedra con fuerza con ritmo realista, si no tiene una piedra enfrente y tiene el pico en la mano, hace un movimiento de izquierda a derecha o viceversa porque no tiene el "que picar".
> 5- se tiene que poder secar su pelo caminando y trotando, corriendo no; corriendo las partículas de agua salen disparadas por el lado que ondula su pelo en la respectiva pisada.
> 6- las piedras que salen del inventario del personaje para construir la fogata son enormes, más grandes que su cabeza, eso tiene que pesar muchísimo y no es realista llevar 6 piedras de ese tamaño en el bolsillo.
> 7- cuando está construyendo, arriba a la derecha en el medio del contador de la estación y opciones, tiene que aparecer el icono de acelerar el tiempo, para que las construcciones no se hagan pesadas y aburridas.
> 8- (foto adjuntada) hay piedras que la pierna las traspasa, no quiero que hagas que la pierna suba a la piedra, porque se va a quedar súper raro.

> El botón de gestos hacelo más transparente para que no moleste a la vista, quiero que sea manteniendo el botón de gestos y seleccionando arrastrando.
> Cuando se acuesta, parece que se tira para atrás y se revienta el culo, y despues se cae de espaldas, el movimiento tiene que ser más suave y bien desarrollado, primero se tiene que sentar, luego pone los brazos de apoyo hacia atrás y se acuesta. También agrega movimientos aleatorios de cuando está solamente acostado, por ejemplo poner los dos brazos detrás de la cabeza como almohada, también un solo brazo, el izquierdo y derecho; lo mismo cuando está sentado, movimientos aleatorios que tengan sentido, por ejemplo poner los dos brazos de apoyo hacia atrás (durante ese movimiento no puede poner las manos hacia el fuego); también movimientos para cuando está quieto sin hacer nada parado, rascarse, etc; y así con todos los movimientos y/o gestos

> Solamente se pueden "trepar" las piedras grandes, piedras medianas solamente con saltar ya se le tiene que poder pasar por encima.
> (Foto adjuntada) el movimiento de escalar: en curva demasiado su cuerpo para escalar esa roca.

> Las piedras medianas, se pueden saltar normalmente y también que el personaje suba una pierna y haga un esfuerzo en subir. Ese movimiento también vamos a usar cuando hagamos escaleras

> También se tiene que poder pasar de estar sentado con el gesto de sentarse, a acostarse directamente sin pararse y volver a acostarse

> Esos movimientos al azar tienen que tener un tiempo entre cada movimiento para que no sean muy consecutivos, tiene que pasar un buen tiempo

> Cuando escala una piedra, la dirección de su cabeza es prácticamente la misma que la de su torso, tiene que ser natural, moviéndo hacia donde se va a mover (hacia el frente) pero no horizontalmente literalmente, sino medio en diagonal

> Cuando termines dame ideas de qué más puede ir en esta etapa, y vemos para seguir o pasar a la siguiente etapa

**Hecho el 29/12/2026, falta que lo pruebe en el iPhone:**
- [x] Al frotarse las manos, las palmas se tocan.
- [x] Al refugio se entra en cuclillas, y adentro se acuesta. Para salir, al revés.
- [x] A las piedras grandes se sube solo con el botón de saltar, de frente. Esprintando la alcanza de más lejos y sube más rápido, y gasta más aire. Tocarlas ya no ofrece treparse.
- [x] Las medianas se pasan de un salto, o caminando derecho contra ellas: sube una pierna, hace fuerza y sigue.
- [x] Al trepar va con la espalda más derecha, y la cara mira hacia adelante y un poco hacia abajo.
- [x] Botón de la herramienta, arriba del joystick de mirar. Aparece con el hacha en la mano. Un toque da un golpe; apretado muestra que es un joystick y sigue golpeando para donde se lo lleva. Sin nada adelante golpea al aire (siempre del mismo lado desde el 30/12/2026). Talar ya no sale al tocar el árbol.
- [x] Se escurre el pelo caminando y trotando. Esprintando, en cada pisada saltan gotas para el lado que ondula.
- [x] Piedras de la fogata de unos 20 centímetros. La fogata quedó más chica.
- [x] Botón para acelerar el tiempo mientras construye, entre la estación y las opciones. Va cuatro veces más rápido y se apaga solo al terminar.
- [x] Las piernas ya no traspasan las piedras, y no suben a ellas para esquivarlas: el cuerpo choca con la forma de verdad de cada una.
- [x] Botón de gestos más transparente. Se mantiene apretado, se arrastra hacia un gesto y se suelta.
- [x] Se acuesta por partes: se agacha, se sienta, apoya los brazos atrás, los codos y la espalda. De sentado pasa a acostado, y al revés, sin pararse.
- [x] Movimientos al azar parado, sentado en el piso, sentado en algo y acostado. Entre uno y otro pasan de 30 a 70 segundos. Se cortan apenas se ordena algo. La lista está en `src/vista/ratos.ts`.
- El pico va en la S3, y las escaleras en la S4: están anotados ahí.

### Pisadas mojadas y agacharse (pedido el 29/12/2026)

> Pisadas mojadas al salir del agua, se secan solas, dependiendo de cuanto cuerpo entro al agua, y dependiendo si tiene puesto algun calzado entre otras variables. Tiene que ser con el mismo realismo que siempre estoy buscando

> También quiero que añadas un botón de agacharse, con sus animaciones correspondientes de cuando está AFK agachado, si salta, salta y se queda parado, se puede correr y esprintar agachado, con sus respectivos usos de aire y resistencia y velocidades correspondientes y diferentes a las de parado

Los senderos siguen siendo solo un dibujo: no eligió que sirvan para caminar más rápido.

> Las marcas de los pasos que son de agua, duran poco en lo que desaparece de donde se piso cada pisada de forma progresiva y suave

**Hecho el 29/12/2026, falta que lo pruebe en el iPhone:**
- [x] Pisadas mojadas al salir del agua. Dependen de hasta dónde se metió el cuerpo: con el agua a los tobillos deja pocas; si se sumergió, el agua sigue bajando del pelo y de la piel y deja muchas más. Cada paso deja menos. Quieto se le junta un charquito, y caen gotas.
- [x] Con mucha agua la pisada tapa el arco; con menos se ven los dedos. Cada pisada dura poco, unos 12 segundos en un día templado, y se borra de a poco y suave, en el orden en que se pisó. Con sol o calor, antes; con frío, algo más. En piedra y tierra se notan más que entre el pasto. En el pie mojado se pega la tierra.
- [x] Descalzo marca el pie. El calzado ya está previsto (suela lisa, no entra agua si es alto, y si entra la suelta de a poco): se enciende con la ropa, en la S3.
- [x] Botón de agacharse, que también para. Quieto baja más y apoya los antebrazos en las piernas. Tiene sus movimientos al azar: apoyar una rodilla, juntar las manos, tocar el piso, escarbar la tierra, mecerse, mirar alrededor.
- [x] Agachado camina de 0,7 a 1,1 metros por segundo, trota de 1,6 a 2,2 y esprinta de 2,9 a 3,5. Con el joystick a fondo, el aire dura unos 55 segundos al trote (parado, 140) y 20 esprintando (parado, 44). Caminando no se acaba. Cada metro cansa más.
- [x] Si salta o se trepa, queda parado. Con agua arriba de la rodilla se para solo. Para trabajar se acomoda como siempre y después vuelve a agacharse; comer, come agachado.
- Esconderse de los animales agachado va en la S7: está anotado ahí.

### Acomodar los botones (pedido el 29/12/2026)

> Haz que todos los botones y joysticks sean configurables, tamaños, opacidad y posición en pantalla y se quede ahí para cada jugador.
> Cuando termines esto, publícalo

**Hecho el 29/12/2026, falta que lo pruebe en el iPhone:**
- [x] En Opciones, "Acomodar los botones". El juego espera mientras tanto. Se arrastra cada uno adonde se quiera, y dos barras cambian tamaño (60 a 180 %) y opacidad (10 a 100 %). Sin tocar ninguno, las barras cambian todos juntos.
- [x] Vale para los dos joysticks, la herramienta, esprintar, saltar, agacharse, gestos, la mochila, la estación, opciones, acelerar y los tres de ubicar una obra. Los medidores del cuerpo no son botones y quedan donde están.
- [x] Queda guardado en el teléfono de cada quien, y empezar de nuevo no lo borra. Avisa si uno tapa a otro, no deja que nada salga de la pantalla, y se puede volver a como estaba, uno o todos.
- [x] Los joysticks se pueden cambiar de lado: si el de moverse queda a la derecha, la vista se arrastra desde la izquierda. Reemplaza a la mira que elegía el lugar del joystick; el lugar ya elegido se conserva.

### Recoger todos, y botón de comer o tomar (pedido el 29/12/2026, después de publicar el acomodo de los botones)

> Cuando aprieto para recoger bayas por ejemplo, quiero que se pueda "recoger 1" para agarrar las bayas de un solo arbusto, o "recoger todos" agarra todas las bayas de todos los arbustos cercanos; agrega un botón de "comer" o "tomar que aparece solo cuando hay un producto comestible o bebible cerca o lo tengo en la mano, igual si es venenoso o saludable; si mantengo apretado come o toma hasta que esté satisfecho o se acabe
> Que al "recoger todos" camine por cada uno de los arbustos para recoger todas las bayas
> En vez de crear un nuevo botón, si tengo un alimento en la mano, que aparezca el botón de atacar o talar con la hachas, pero con el objeto que tenga en la mano, ya sea bayas o carne más adelante; para no llenar de botones la pantalla

**Hecho el 29/12/2026, falta que lo pruebe en el iPhone:**
- [x] Al tocar un arbusto que tiene otros cerca, el menú ofrece "Recoger 1" (vacía ese) y "Recoger todos" (va caminando de uno en uno y los vacía, hasta 10 metros alrededor). Si no hay otros, queda "Recoger bayas". Vale también para ramas, piedras y juncos.
- [x] Deja de recoger si se mueve el joystick, si se llena la mochila o si se le pide otra cosa. Al que no puede llegar, lo saltea.
- [x] Un solo botón, el de la herramienta, con el dibujo de lo que tiene en la mano: con el hacha tala, con un alimento come. Sin herramienta ni alimento en la mano, ofrece lo que haya a menos de 2 metros (arbusto, suelo, acopio o agua), y si no hay nada no aparece. Un toque es un bocado o un trago; apretado, sigue hasta quedar satisfecho o que se acabe.
- [x] De un arbusto come directo, sin pasar por la mochila.
- [x] Aparece igual con agua limpia o sucia. **Al sumar plantas venenosas (S3), el botón tiene que aparecer igual, sin delatar que lo son.**

### Piedras sin escalar, medidores, sentarse en X y la muerte (pedido el 30/12/2026, con dos fotos)

> Todas las piedras quiero que no se puedan escalar, a menos que haya una más alto que el torso del personaje, las piedras pequeñas y medianas se pasan por arriba caminando normal, pone un pie encima de la piedra y el siguiente fuera de la piedra si es que es pequeña, si es mediana se pasa saltando, si es grande la puedo saltar pero sin animación de escalado.
>
> Todos los iconos están bien, pero cuando uno de ellos está llegando a su punto más bajo (en este caso el agua), la barra de la izquierda de cada icono también parpadea, se hace grande y pequeño avisando que hay algo mal.
>
> En la sección de gestos, si estoy cerca de algo donde me puedo sentar, tiene que cambiar de "sentarse en el suelo" a "sentarse en X" x ya sea suelo, tronco, silla, etc.
>
> La muerte no tiene que ser instantánea con reaparición, primero muere y cae al suelo con animación, luego sale "moriste por tal motivo" y abajo "reaparecer" y "volver al menú principal", si elige reaparecer, reaparece en la última parte donde durmió en un refugio o cama o lo que sea, menos en el suelo; si es en un refugio, reaparece desde adentro del refugio, saliendo como si fuera que acaba de despertarse; si es en una cama (que no hay todavía, eso es más adelante en otra etapa), se levanta y queda parado.

- [x] Las piedras chicas se pasan caminando, sin frenar: un pie encima y el siguiente afuera. Las medianas se pasan de un salto; caminando, frenan.
- [x] A las grandes se salta y se cae parado arriba, sin escalar. Solo se trepa la que es más alta que el torso (1,30 metros desde donde se está parado): hoy son muy pocas.
- [x] En los medidores late el círculo con su dibujo, y la rayita que lo separa queda quieta.
- [x] El círculo de gestos dice "en el tronco", "en el tocón", "en la piedra" o "en el suelo", según lo que haya al lado, y se sienta ahí. La silla, cuando exista (S4).
- [x] Al morir, cae al suelo. Después sale de qué murió, con "Reaparecer" y "Volver al menú principal". Reaparece adentro del último refugio donde durmió y sale, como al despertarse. Dormir en el suelo no cuenta; si nunca durmió en un refugio, o ya no está, vuelve a donde empezó.
- [x] Menú principal: seguir la partida o empezar otra.
- [ ] **S4:** al reaparecer en una cama, se levanta y queda parado.

Hecho el 30/12/2026, falta que lo pruebe en el iPhone.

### Distinguir montañas, elevaciones, subidas y bajadas (pedido el 30/12/2026)

> Implementa un sistema para distinguir con claridad montañas, elevaciones, subidas y bajadas manteniendo la cámara cenital/inclinada actual, sin modificar el personaje.
>
> Antes de editar código, detecta qué motor, arquitectura y sistema de renderizado usa el proyecto, y aplica la solución correspondiente:
>
> 1. Si usa un motor 3D (por ejemplo Unity, Unreal o Godot):
>    - Calcula pendiente e inclinación direccional en el shader/material o script del terreno a partir de la normal (`normal.y` para grado de inclinación; comparación del vector de pendiente contra la dirección de cámara/luz para diferenciar laderas que suben hacia el fondo vs. bajan hacia el frente).
>    - Mezcla texturas de roca/acantilado en pendientes pronunciadas, añade curvas de nivel o bandas sutiles de elevación y refuerza el ambient occlusion en bases y pliegues.
>    - Agrega height fog o niebla/neblina suave por altitud y rim light sutil en bordes elevados para separar cimas del fondo.
>
> 2. Si usa un render 2D / canvas / WebGL con capas o heightmap:
>    - Usa un mapa de altura (heightmap o datos por tile/celda) para desplazar en Y los elementos del relieve y proyectar sombras desplazadas según altura y dirección de luz.
>    - Dibuja líneas de contorno/curvas de nivel, bordes de corte en laderas y degradados de luminosidad por cota (valles vs. cimas).
>    - Si hay normal maps 2D o iluminación por fragmentos, úsalos para resaltar caras orientadas a la luz y oscurecer las opuestas.
>
> 3. Cámara y HUD contextual (independientes del personaje):
>    - Ajuste sutil de altura/FOV o distancia de cámara al entrar en zonas muy altas o valles para no perder visibilidad detrás de bordes.
>    - Opcional: un indicador discreto en el HUD o brújula que muestre el cambio de cota/pendiente del terreno bajo el área actual.
>    - Evita que árboles o props tapen por completo las laderas (fade o recorte de oclusión cerca de la cámara).

**Hecho el 30/12/2026** con la opción 1: el juego usa Three.js, en 3D de verdad. Está en `src/vista/cuestas.ts` y los números, en `src/datos/relieve-vista.json`. No cambia ni el mundo ni el personaje.
**Falta:** que lo pruebe. Las montañas de verdad llegan en la S5: hoy lo más alto son lomas de unos 12 metros. Cuando lleguen, ajustar `cota`, `niebla` y `camara` a esas alturas.

### Un solo ángulo (pedido el 30/12/2026)

> Elimina el giro de la cámara, para que solo se vea desde un solo ángulo, igualmente seguimos haciendo todos los materiales en 3D

**Hecho el 30/12/2026:** se sacó el botón "Girar cámara" de las opciones, que era para probar, y todo lo que giraba la vista. La vista se sigue pudiendo acercar y arrastrar. Las cosas se siguen haciendo en 3D y enteras, con todos sus lados.

### El brazo al comer y las manchas del agua (pedido el 30/12/2026, con un video y dos fotos)

> Al mantener apretado para comer, pone su brazo con el que come al frente en un bocado, atrás al otro bocado y a su lado en otro bocado.
> Encontré un bug visual en el agua, creo que son de los reflejos del agua.
> Termina de corregir esto y ya cerramos esta etapa

**Hecho el 30/12/2026.** Entre bocado y bocado la mano espera adelante del pecho (`sostener` en `gestos.ts`). Las manchas negras no eran de los reflejos: salían del sombreado de contacto de los gráficos altos (`pixeles.ts`), donde el fondo del río es parejo.

### Revisión de los movimientos (pedido el 29/12/2026)

> Cuando termines de hacer eso, haz cientos de revisiones buscando fallas, errores de movimiento, movimientos no naturales o no realistas, con muchas formas de probarlos, con diferentes ángulos, diferentes velocidades de movimiento, etc, luego arréglalos y vuelve a revisar.

- [x] Hecho el 29/12/2026 con `herramientas/revisar-movimientos.ts`. Lo encontrado y lo que queda, en `ETAPAS.md`. **Volver a pasarlo cada vez que cambie un movimiento.**

### El medidor de la temperatura (pedido el 29/12/2026)

> Divide el coso de temperatura para que muestre el calor y el frío, mitad frío hacia la izquierda y mitad calor hacia la derecha, con el icono del dominante.

- [x] Hecho el 29/12/2026, falta que lo pruebe en el iPhone.

## Etapa S3: fabricar

**El 30/12/2026 sumó una especificación completa para la S3.** Está textual en `ESPECIFICACION-S3.md`, es la referencia principal y manda si algo de abajo dice otra cosa. El reparto en partes está en `PLAN-S3.md` y el estado de cada característica, en `SEGUIMIENTO-S3.md`. Al mandarla dijo:

> Te voy a pasar más cosas para la S3 y luego me decís vos como repartimos las cosas en más subetapas de la etapa 3

Lo de abajo, pedido antes, sigue en pie y tiene su parte asignada en el plan.

### Trabajar con las manos en primera persona (pedido el 30/12/2026, al ver el plan)

> Los trabajos que tengo que hacer el el dedo tiene que ser en primera persona, el juego pasa con una transición desde la cenital a una en primera persona, y ahí por ejemplo aserro los troncos moviendo el dedo de arriba a abajo unas cuantas veces y luego se corta; otro ejemplo, armar herramientas con el dedo, la madera ya está cortada en la parte de arriba, yo bajo lo que vendría siendo el filo del hacha y lo lío (moviendo el dedo en diagonal para pasar las cuerdas por donde tiene que ser) con cuerdas o raíces o lo que sea que se use para que sea una herramienta bien creada

**Cómo entenderlo:**
- Es la excepción a "un solo ángulo" (30/12/2026): caminar, explorar y todo lo demás se sigue viendo desde arriba y sin girar.
- Cada trabajo tiene su gesto, parecido al de verdad: aserrar, de arriba a abajo; atar, en diagonal, pasando la cuerda por donde va. Unas pocas veces y se termina.
- El orden para armar un hacha: el mango ya tiene el corte arriba, se baja la piedra hasta que entra y se ata.
- Se ata con lo que haya: cuerda, raíces, corteza o fibras. Cada una aguanta distinto.
- Se hace en la S3a2 y lo usan todas las partes que siguen.
- **Decidido el 30/12/2026:** talar, picar y construir siguen desde arriba. Mientras se trabaja de cerca el tiempo sigue corriendo, con los medidores a la vista, y se puede salir sin perder lo hecho.

Después agregó:

> Cuando se ponga en primera persona, los gráficos tienen que ser muchísimo mejores para que se vea bien; la vista de atrás de lo que está pasando (trabajo, aserrar, crear herramientas, etc) tiene que estar borroso y con menos calidad gráfica, mientras que todo lo que está detrás del jugador no se tiene que renderizar para ahorrar memoria

**Cómo entenderlo:**
- Mucho más detalle en manos, piezas y herramientas: formas, vetas, corteza, filo, cuerda, luz y sombras. El estilo es el mismo del juego, no fotorrealista (apartado 1 de la especificación).
- El fondo, borroso y más simple. Lo que queda detrás del personaje no se dibuja.
- Propuesto por quien programa, a confirmar al probarlo: de cerca, sin píxeles en ningún nivel de gráficos, porque a esa distancia los píxeles taparían el detalle.

- [ ] La transición y la vista de cerca, con las manos del personaje.
- [ ] Más calidad en lo de cerca, fondo borroso y simple, y nada dibujado detrás.

### Mesa para afilar, cinco tamaños de piedra y la sierra (pedido el 30/12/2026)

> Al principio se puede hacer una mesa de trabajo donde se puedan afilar piedras, de ahora en más tiene que haber 5 tipos de tamaño de piedras, entonces las más chicas se pueden afilar y hacer una sierra con un palo de madera y muchas piedras pequeñas afiladas y encastradas por la madera.

**Cómo entenderlo:** la mesa es de lo primero que se hace, con materiales del suelo. Los cinco tamaños valen para todo el mundo. La medida y el uso de cada uno los aprobó el 30/12/2026, y eligió que cada tamaño se parta en el siguiente, hasta llegar a piedritas:

| Tamaño | Ancho | Para qué |
|---|---|---|
| Piedrita | 3 a 8 cm | Se afila: dientes de la sierra y puntas |
| De mano | 8 a 20 cm | Cabeza de hacha y de martillo, y para afilar |
| Mediana | 20 a 40 cm | Fogata y cimientos. Se levanta con las dos manos |
| Grande | 40 cm a 1,2 m | No se levanta: se parte |
| Roca | más de 1,2 m | Se parte de a poco, y se trepa si es más alta que el torso |

- Hoy la más chica mide unos 20 centímetros de ancho: **las piedritas no existen, hay que agregarlas** con su propio azar, para que nada cambie de lugar en las partidas empezadas.
- Pisar, saltar o trepar sigue dependiendo de la altura de cada piedra, como ya se aprobó (`trepar` en `juego.json`).
- La sierra lleva tantos dientes como piedritas se gastaron: lo que se ve es lo que cuesta. Se hace la ranura en el palo y se encastran una por una, en primera persona. Afilar varias de una vez, para que no canse.
- Los dientes se gastan y se cambian de a uno. Corta ramas y troncos finos; los gruesos, con el hacha.

- [ ] Los cinco tamaños (S3a1).
- [ ] La mesa provisoria, afilar piedritas y armar la sierra (S3a2).
- [ ] Cada tamaño se parte en el siguiente: roca, grande, mediana, de mano y piedrita (S3b, con el pico y el martillo).
- [ ] Cortar un tronco y armar el hacha así.

- [ ] **Pico** (textual en la S2, "Arreglos después de probar", punto 4): con el mismo botón de la herramienta. De frente a una piedra grande lo levanta arriba de la cabeza y lo estampa con fuerza, con ritmo realista; sin piedra adelante, lo mueve de izquierda a derecha o al revés.
- [ ] **Puestos de trabajo:** cada uno empieza provisorio, sin paredes ni techo, solo con los materiales que lo distinguen de otro. Después se mejora con cimientos, paredes, techo y cosas que aceleran el trabajo.
- [ ] Picar y las otras herramientas, copiadas de gente de verdad, como se hizo con el hacha (textual en la S3, inventario: "Calcanposturas para talar árboles y usar otras herramientas"): el pico sube por arriba del hombro, la mano de arriba se desliza por el mango al bajar, y el golpe lo da la cadera.
- [ ] En la hoja "Hacer", las herramientas que hacen falta van aparte de lo que se gasta (como en SCUM: una marca para la herramienta y otra para lo que se consume), con cuánto les queda de vida.
- [ ] En cada puesto se fabrican sus herramientas (hachas, picos, cañas de pescar) y se ven herramientas, mejoras y destruir.
- [ ] **Guardar:** en el suelo, la madera junta musgo, se humedece y ya no sirve; la piedra no se arruina. La comida va bajo techo para durar un poco más.
- [ ] **Pesca** con caña.
- [ ] **Antorcha,** para las noches cerradas (de la luna, textual en la S6).
- [ ] **Árboles:** caen al suelo de forma creíble, y ahí se corta la madera, que sirve para leña o para construir.
- [ ] **Secciones en el HUD** (construcción, herramientas y demás), cuando haya varias mesas de trabajo y la hoja "Hacer" quede corta. Pedido el 29/12/2026, textual en la S2. Con el estilo de siempre.
- [ ] **Reglas más extensas para trabajar los materiales** (preguntó el 29/12/2026 en qué etapa van; al empezar la S3, confirmar cuáles):

> En qué etapa se hacen las reglas del juego más extensas? Por ejemplo, sacar corteza de los troncos de los árboles y luego troncos grandes

- [ ] La ropa del personaje anterior: vestido rojo con cinto amarillo y bolsillo; túnica beige con cinto, pantalón azul grisáceo y botas. Su forma está en el historial, en `muneco.ts` del commit `9ca21d1`.
- [ ] Del pedido del metabolismo (textual en la S1b): cada prenda abriga y pesa, y demasiada ropa cansa y da calor; comida en mal estado, y bayas y hongos tóxicos que tardan en hacer efecto, con especies reales. Entran por `siente` y `carga` y por `incuba`, en `src/sim/cuerpo.ts`.
- [ ] Del pedido de las velocidades (textual en la S2): la ropa, la armadura y la ropa mojada frenan según su peso, en tierra y nadando. Entran por `carga` en `src/sim/juego.ts`.
- [ ] Del pedido de las pisadas mojadas (textual en la S2): al agregar calzado, avisarle a la vista cuál lleva (`Escurre.calzado` en `src/vista/escurre.ts`; cada uno es un renglón de `escurre.calzado` en `juego.json`). La ropa puesta también junta agua.
- [ ] Huellas según el calzado y el peso del cuerpo (textual en la S2).
- [ ] **Ropa que se mueve** (pedido el 28/12/2026):

> Simulación ligera de telas modulares en 3D optimizada para altos FPS (sin simulación completa de tela de alta resolución): usar aproximación híbrida con vértice-shader (ondas direccionales, inercia por velocidad y ráfagas de viento) combinada con cadenas cortas de huesos/springs limitados en capas, faldones o cintas. Respetar los límites de distancia y cámara (desactivar o congelar simulación lejos, reducir iteraciones en planos medios y usar LODs), evitar colisiones de malla complejas contra todo el cuerpo (usar cápsulas o esferas simples de colisión y anclajes limpios), mantener la coherencia con las texturas PBR y la ropa generada en el juego, y amortiguar rebotes para evitar vibraciones o estiramientos.

**Cómo entenderlo:** la tela y lo que cuelga se mueven con una cuenta barata que responde al viento y al paso, como ya hace el pelo, no con una simulación física completa.

- [ ] **Ropa y calzado** que se fabrican y se ven puestos, pieza por pieza: tela, cuero y herramientas colgadas.

**Ya contestado por la especificación** (3.2 y 2.4): lo suelto se junta a mano, lo grande pide su herramienta, y las herramientas se gastan, se afilan, se reparan y se rompen.

### Inventario, bolsillos y mochilas (pedido el 30/12/2026)

Textual en `ESPECIFICACION-INVENTARIO.md`. Es la parte S3a0, antes de la madera. Pidió hacerla directamente. Decidido al empezarla:
- **Pantalón corto con 4 bolsillos** para empezar, en lugar de la ropa interior sola.
- **La barra de 9 lugares guarda de verdad,** en contra de lo que dice el documento:

> El acceso rápido de 9 slots no tienen tamaño de tetrix, es como llevar en la mano pero sin que se vean. Las cosas muy grandes se llevan en los slots de acceso rápido

  Y después:

> Tampoco se tienen que poder llevar cosas grandes en el acceso rápido de forma infinita, dependiendo del tamaño se lleva 1 solo ítem o más

- **Ramas y troncos de distintos tamaños:**

> Las ramas tienen que tener 5 tamaños de grosor y 5 de largos y 6 de grosor y largor, se encuentran en el suelo y cuando los árboles se caen por ser talados; a parte también 5 tamaños de troncos dependiendo siempre del árbol que se tala, si es un árbol pequeño, troncos pequeños, y así con todos.

  Eligió 6 tipos que combinan 5 grosores y 5 largos: ramita corta, ramita larga, vara fina, palo corto y grueso, rama larga, y rama gruesa y larga.
- [x] Barra de 9, botón de mochila, bolsillos, cuadrícula, bolsas y los 6 tipos de rama (S3a0). Publicado el 30/12/2026.
- [x] Cambios después de probarlo, hechos el 30/12/2026. Reemplazan lo que diga distinto el documento:

> Los ítems te tienen que poder stackear en la mochila, no tiene que ser una unidad de ítem por cada cuadrado.
> Pone la mochila en pantalla completa y pausa el juego mientras se está en la mochila.
> Las opciones de los ítems tiene que ser, dividir (si hay 4 de un ítem en un lugar, se dividen entre 2 y 2), soltar (tira al suelo), girar. Largo ancho y alto elimínalo, no quiero que se vea eso ahi. Cambia "pesa" por "peso" y añadí otro que sea "peso del montón".
> Lo de que "se aplasta si va con algo duro" elimínalo, en la mochilas están a salvo.
> Añade una pequeña descripción del objeto seleccionado en la mochila.

> Cuando muevo objetos en el acceso rápido, tienen que tener el mismo tamaño del cuadrado del acceso rápido, no el tamaño real del objeto. Cuando mantanto un objeto en el acceso rápido y muevo por la mochila, tiene que mostrar el tamaño real dentro de la mochila solo cuando está dentro de los cuadros tipo tetrix, su muevo por otros lugares de la mochila no tiene que aparecer el tamaño real.

- [x] Segunda tanda de cambios después de probarla, pedida y hecha el 30/12/2026. Lo que es de otras etapas está anotado en cada una:

> Está bien como sale cuando todavía no lo pongo en la mochila, aparece sin el tamaño real, pero un poco antes de entrar a la zona de la mochila ya tiene que mostrar el tamaño real.
> El tamaño real de las cosas grandes no aparece, aparece como 3x2 que no entra siendo que es de 34x2.
> Tampoco me deja meter una piedra siendo que es 3x2.
> Me tiene que dejar rotar cualquier ítem, entre o no, antes de colocar, lo roto mientras selecciono la zona donde quiero que vaya sin ningun botón de aceptar o cancelar colocación.
> A la izquierda de la mochila tiene que haber un personaje en 2D donde elijo la ropa y la mochila, para poder sacármelo arrastrando desde la espalda hacia una barra de acceso rápido o bolsillos.
> También agrega una pestaña que sea información del personaje, donde va a salir el nombre que el jugador le ponga a su personaje, y todas las características del personaje como vida, energía actual, sed, hambre, resistencia al frío/calor; todas las características que hay y todavía no hay pero que están en ideas y pueden tener características; mejor si me hacer preguntas y yo te digo todos los que tiene que tener para no meter cosas que son muy randoms o si no pones algo importante.

  Contestó a las preguntas:
  - Qué limita lo que se guarda:

> Se puede llevar cualquier cantidad de peso, si se sobrepasa el peso va a tener debuffs como caminar un poco más lento por cada kilo que se sobrepasa, si se sobrepasa mucho la ida empieza a bajar

  - Desde 30 kilos va más lento y desde 50 pierde vida.
  - Personaje, además de lo que pidió: aire y velocidad, veneno y mojado, piel y suciedad, carga y días vividos, y lo que hizo. A futuro: peso y musculatura, abrigo de la ropa, fuerza y aguante. Lo que todavía no existe se ve apagado.
  - El orden de las pestañas:

> Las habilidades van a estar en otra pestaña a la derecha de la mochila, la información del personaje a la izquierda de la mochila

> Lo de las heridas en otra pestaña a parte a la derecha de la información del personaje y a la izquierda de la mochila

  - Las habilidades, para su etapa:

> Habilidad de tala, habilidad de picar, habilidad de construcción, cada uno con su habilidad separada. Habilidad de pesca, cultivar, puntería (para cazar)(la forma de apuntar y disparar arcos va a ser con el joystick de mirar, al soltar el joystick se ejecuta el disparo, y para cancelar el disparo sale un botón de X a la izquierda, arriba del joystick izquierdo. Habilidad de curación para vendarse más rápido o usar cataplasmas más rápido.

- [x] Cómo se ve la salud, pedido y hecho el 30/12/2026 con una foto de Project Zomboid: a la izquierda, la silueta del cuerpo en línea, con la parte herida o vendada marcada; al lado, una barra vertical de vida con un corazón abajo; a la derecha, el estado general y la lista de partes con lo que tiene cada una, en rojo lo malo y en verde lo curado; y un menú que se abre al lado de la parte elegida, con otro al costado para elegir con qué (Vendar > trapo sucio o tela):

> El menú tiene que ser así y la zona de salud también. Pero con los mismo gráficos y texturas de anno 1800 que te pasé en otros chats

  Aclaró:

> El menú de heridas se abre desde la mochila, es otra pestaña, y se tiene que ver así la parte de heridas, no como hiciste vos en esa pestaña; tiene que aparecer el cuerpo del personaje y las heridas visibles en el cuerpo y al lado las heridas y donde están esas heridas

  Eligió hacer ahora el diseño, con lo que ya existe, y dejar las heridas y las vendas para la S6.

- [x] Heridas dibujadas en el cuerpo, pedido el 30/12/2026 al ver esa hoja:

> Los iconos de donde está dañado tienen que ser con respecto a que tenga, por ejemplo si es un arañazo, en el cuerpo en 2D tiene que salir el arañazo bien dibujado y puesto sea donde sea la herida (mano, antebrazo, bíceps, tríceps, cuello, etc), no un círculo rojo o verde.
> Cosas como veneno o sed no aparecen en el cuerpo, solo a la derecha, veneno tiene que ser color verde (usa el mejor color verde para un veneno)

> Las quemaduras tampoco salen en el cuerpo en 2D.
> Todas las heridas que tengas tienen que ser visibles en el mundo 3D, dependiendo si tiene ropa puesta, la ropa también puede ser rota o rasguñada

  **Hecho el 30/12/2026.** Las heridas se dibujan sobre la piel del personaje (`src/vista/heridas.ts`), así que salen en la hoja y en el mundo a la vez, y se mueven con el cuerpo: arañazo, corte, golpe y mordida, en cualquiera de las 22 partes. La ropa las tapa, y donde la herida la atravesó queda abierta y deshilachada. La quemadura enrojece y saca ampollas. Lo de todo el cuerpo sale solo en la lista, y el veneno en verde. Falta que algo lastime, que es de la S6: hasta entonces solo aparecen las quemaduras del sol. La rotura se va con la herida: que quede en la prenda, se remiende y dependa del material es de la S3j.

- [x] Errores de la mochila y movimientos raros, pedido el 30/12/2026 con tres videos (tocar el cuerpo de la figura agarraba la mochila; mientras se arrastraba algo quedaba marcada otra bolsa; las correas se metían en el pecho):

> Hay errores dentro de la mochila, arréglalos y haz cientos y cientos de pruebas para encontrar errores o movimientos del personaje raros que no sean naturales, por el movimiento más mínimo raro quiero que arregles y lo dejes súper bien pulido y arreglado, cuando termines de hacer las pruebas, vuelve a hacer otras tantas pruebas con movimientos nuevos y combinaciones de movimientos aleatorios para encontrar errores o bugs o movimientos no naturales y poco realistas.

> Las cientas de pruebas no tiene por qué ser solamente de la mochila, también movimientos del jugador

- [x] Movimientos, pestañas y fabricación inspirados en videos y en otros juegos, pedido el 30/12/2026:

> Busca en internet videos o movimientos de personajes para inspirarte en esos movimientos, por ejemplo los de talar árboles, posición de crafteo y nuchas posiciones distintas e interacciones para dejar el juego súper bien hecho.
> También busca en todos los juegos del estilo de supervivencia ejemplos de cómo pueden ser las pestañas de salud, heridas, habilidades y la mochila. Lo único que no quiero es que cambies el sistema tetrix del inventario, el resto podes cambiar todo. Cómo están hechos los inventarios de otros juegos parecidos, cómo están hecho el crafteo, etc. busca si tiene buenas reseñas o malas y según qué le guste más a la gente, implementalos y déjalo súper bien hecho, con lujo de detalles y sin que se te escape nada.

> Calcanposturas para talar árboles y usar otras herramientas para que los movimientos queden lo más natural y realista posible

> Ten en cuenta muchos juegos de supervivencia igual si no tienen el mismo sistema de cámara cenital en 3D, juegos AAA juegos AA etc

> Usa ejemplos de juegos realistas, como es el sistema de crafteo dentro del inventario, como se ven las pestañas de crafteo y demás, también las habilidades y la cantidad de trabajo necesaria para subir un nivel tiene que ser mucho trabajo, no tala un árbol y que te suba la mitad de un nivel, tienen que ser muchos.
> Busca en internet y muchos portales de juegos donde se muestran las diferentes formas de hacer una pestaña de crafteo, también en los juegos que usan el sistema tetrix del inventario, busca ejemplos de los tamaños para poder hacer lo más parecido a los objetos que tenemos y no tenemos todavía.

  **Medidas de los objetos, comparadas con DayZ (30/12/2026).** Medidas de DayZ leídas de [su base de objetos](https://db.mydayz.eu/database/gear/). Allá un cuadrito son unos 11 cm y acá 5 (`casilla` en `src/datos/bolsas.json`), así que lo mismo ocupa el doble de cuadritos, y la mochila también tiene más. Lo que ya está coincide, salvo lo muy largo: allá una lanza de metro y medio entra en 8 cuadritos y en una mochila; acá va en la mano, como en la vida real. Lo que falta, al llegar a su etapa, se anota con estas medidas (largo × ancho en `materiales.json`; los cuadritos salen solos):

| Objeto | DayZ | De verdad | Acá |
|---|---|---|---|
| Ramita corta (ya está) | 5 × 1 | 20 × 1 cm | 4 × 1 |
| Vara o palo largo (ya está) | 8 × 1 | 110 × 2 cm | 22 × 1 |
| Hacha simple (ya está) | 4 × 2 | 45 × 15 cm | 9 × 3 |
| Piedra (ya está) | grande 3 × 3, chica 1 × 1 | 12,3 × 9 cm | 3 × 2 |
| Cuchillo de piedra | 2 × 1 | 18 × 5 cm | 4 × 1 |
| Cuchillo de hueso | 2 × 1 | 20 × 4 cm | 4 × 1 |
| Cuchillo de caza | 3 × 1 | 28 × 4 cm | 6 × 1 |
| Pico | 6 × 3 | 80 × 40 cm | 16 × 8 |
| Pala | 8 × 2 | 110 × 20 cm | 22 × 4 |
| Hoz | 3 × 2 | 35 × 20 cm | 7 × 4 |
| Azada | 7 × 2 | 120 × 18 cm | 24 × 4 |
| Hacha grande | 7 × 2 | 80 × 20 cm | 16 × 4 |
| Soga (rollo) | 3 × 1 | 25 × 20 cm | 5 × 4 |
| Tira de tela o venda | 3 × 1 | 12 × 8 cm | 3 × 2 |
| Corteza | 3 × 1 | 25 × 10 cm | 5 × 2 |
| Antorcha | 5 × 1 | 50 × 6 cm | 10 × 2 |
| Lanza | 8 × 1 | 170 × 3 cm | 34 × 1 |
| Caña de pescar | 9 × 1 | 180 × 3 cm | 36 × 1 |
| Olla | 4 × 3 | 28 × 22 cm | 6 × 5 |
| Cantimplora | 2 × 2 | 20 × 15 cm | 4 × 3 |
| Bota de cuero para agua | 4 × 2 | 35 × 18 cm | 7 × 4 |
| Huesos | 2 × 2 | 30 × 8 cm | 6 × 2 |
| Carne (un trozo) | 2 × 1 | 20 × 10 cm | 4 × 2 |
| Pescado | 3 × 2 | 35 × 12 cm | 7 × 3 |
| Liebre entera | 4 × 3 | 45 × 18 cm | 9 × 4 |
| Cuero de liebre | 3 × 2 | 30 × 20 cm | 6 × 4 |
| Cuero de ciervo (doblado) | 6 × 3 | 60 × 40 cm | 12 × 8 |
| Cuero de lobo (doblado) | 5 × 3 | 50 × 35 cm | 10 × 7 |
| Cuero curtido (doblado) | 4 × 3 | 40 × 30 cm | 8 × 6 |
| Leña partida | 5 × 2 | 40 × 12 cm | 8 × 3 |
| Tabla | 8 × 2 | 120 × 15 cm | 24 × 3 |
| Tronco | 11 × 3 | 200 × 25 cm | 40 × 5 |
| Cajón de madera | 10 × 5 | 100 × 50 cm | 20 × 10 |

> "525 de 600" esos que no están arreglados, déjalos bien hechos

> Al usar el hacha por un árbol, no tiene que ser primero derecha y luego izquierda y luego derecha y así sucesivamente, si empiezo a cortar de un lado, de ese lado se hace.

**Cuarta tanda, pedida el 31/12/2026** (textual):

> En la sección de hacer, está el botón de dormir en el suelo, nada que ver eso ahí.
>
> Cuando agarro bayas o piedras en montones, se tiene que podes acelerar el tiempo con el mismo botón de cuando se construye. Se acelera todo, incluyendo vientos, animales, el agua, y el personaje.
>
> Sistema avanzado y realista de mochilas artesanales, inventario espacial tipo cuadrícula orgánica (Tetris) e interfaz limpia de gestión, totalmente integrado con el peso corporal/acarreable, la física de suciedad/mojado, la ropa modular y las animaciones biomecánicas del personaje jugable (hombre y mujer):
>
> - **Diseño y fabricación de mochilas artesanales con materiales reales:**
>   - *Recetas realistas y coherentes:* cada mochila requiere una cantidad lógica de materiales según su tamaño y resistencia real en la vida real (por ejemplo: un morral simple de corteza o tela cruda usa pocos retazos y fibra vegetal trenzada; una mochila de cuero de supervivencia exige varias pieles curtidas, correas, tendones/hilo resistente y pasadores de hueso o madera; un macuto de expedición requiere lona encerada, armazón de ramas ligeras, cuero reforzado y hebillas).
>   - *Propiedades físicas por material:* el material determina la capacidad de carga máxima, el peso propio en vacío, la resistencia al agua (cuero o lona protegen el contenido de la lluvia y al nadar; tela sin tratar se empapa, aumenta de peso y humedece lo de dentro), la durabilidad frente a rasguños/mordidas y el sonido al moverse.
>   - *Diferenciación visual PBR:* modelado detallado de costuras, nudos, correas, bolsillos exteriores y puntos de desgaste que acumulan barro, polvo, humedad o sangre según el sistema de capas del juego, sin *clipping* sobre el torso base (semidesnudo o con ropa modular).
>
> - **Seccionamiento real de la mochila e interfaz limpia y legible:**
>   - *Compartimentos funcionales:* dividir las mochilas medianas y grandes en secciones lógicas y claramente identificadas (compartimento principal, bolsillos laterales de acceso rápido para botellas/vendas/hierbas, bolsillo frontal pequeño y amarres exteriores para herramientas largas, hachas, cuerdas o mantas enrolladas).
>   - *UI minimalista y rápida de leer:* interfaz de cuadrícula con alto contraste, jerarquía visual clara, código cromático sutil por categoría (salud, comida, herramientas, materiales), iconos nítidos con silueta real de cada objeto, filtros/ordenación rápida y lectura inmediata de peso total, capacidad restante y humedad interna.
>
> - **Sistema de almacenamiento espacial tipo Tetris con siluetas reales (sin espacios vacíos falsos):**
>   - *Formas compuestas y fieles al objeto:* abandonar los rectángulos genéricos; cada ítem (herramientas, armas, pieles, huesos, carnes, madera, hierbas, frascos) ocupa exactamente las celdas que corresponden a su silueta física real (por ejemplo, un hacha o un pico tienen forma de "L" o "T"; un arco es curvo y alargado; una botella es vertical; una piel doblada o piedra irregular usa celdas asimétricas).
>   - *Rotación y encaje exacto:* permitir rotar cualquier objeto para aprovechar huecos libres, evitando colisiones fantasma o espacios en blanco inutilizables donde el ítem físicamente no existe.
>   - *Escala realista:* mantener proporciones lógicas entre el tamaño de un ítem y el tamaño del compartimento (los objetos demasiado grandes, como troncos o tablas largas, no caben en la mochila y deben llevarse en manos/hombros o atados al exterior).
>
> - **Animaciones realistas e interacción física en tiempo real:**
>   - *Acceso diegético:* al abrir la mochila o buscar un objeto, el personaje realiza una animación real (descolgar una correa o quitarse la mochila al suelo/rodilla, abrir la solapa/cuerda con IK de manos, buscar dentro y volver a cerrarla y ajustarla).
>   - *Física de peso y movimiento:* una mochila llena se ve más abultada, genera inercia sutil en el balanceo de las correas/contenido al correr, saltar o escalar, incrementa el desgaste energético y modifica la postura del torso, las huellas en el suelo y la flotabilidad al nadar, manteniendo total sincronía con el sistema de peso corporal y acarreable del personaje.
>
> document:
> Rehacer y unificar visualmente las interfaces de **"Salud"**, **"Personaje"**, **"Habilidades"**, **"Heridas"** y **"Fabricación"** aplicando estrictamente la identidad visual, paleta de colores y estética de **Anno 1800** (que aún no fue implementada). No dejar estilos genéricos ni UI por defecto: cada panel, pestaña, botón, barra, marco e icono debe seguir este mismo sistema de diseño:
>
> - **Estética y paleta de colores (estilo Anno 1800):**
>   - *Fondos y superficies:* combinar paneles principales en **azul marino pizarra / gris carbón profundo** (`#161E27` / `#1D2733`) y secciones de lectura/tarjetas en **pergamino crema cálido** o gris piedra claro (`#EFE7D6` / `#E3D9C3`) con textura sutil de papel o metal cepillado muy discreto (sin ruido excesivo).
>   - *Bordes y acentos estructurales:* marcos finos y elegantes en **bronce/latón envejecido y ámbar** (`#B68D40`, `#C9A45C`, `#8A6A2E`), con remates sutiles en esquinas, líneas divisorias finas y sombras suaves de profundidad.
>   - *Tipografía:* encabezados y títulos de pestañas en fuente **serif clásica** (elegante, legible, estilo siglo XIX), combinada con fuente **sans-serif limpia** para estadísticas, pesos, cantidades y descripciones cortas.
>   - *Código cromático funcional:*
>     - Estado óptimo / positivo / curado: **verde esmeralda / oliva sobrio** (`#3F7D58` / `#5CA372`).
>     - Advertencia / desgaste / en proceso: **ámbar / ocre** (`#C88A2E`).
>     - Crítico / hemorragia / infección / error: **carmesí / rojo ladrillo** (`#A63A3A` / `#C94A4A`).
>     - Información neutra / agua / resistencia: **azul acero / pizarra** (`#3D6B8E`).
>
> - **Navegación unificada y layout limpio:**
>   - Barra superior o lateral con pestañas claramente separadas e iconos vectoriales sobrios para cambiar al instante entre: **Personaje**, **Salud**, **Heridas**, **Habilidades** y **Fabricación**, manteniendo la misma altura de ventana, márgenes consistentes, contraste alto y lectura en menos de 2 segundos.
>
> - **Rediseño específico de cada apartado:**
>   1. **Personaje:** silueta/vista limpia del modelo jugable (hombre o mujer) en el centro con ranuras modulares de ropa, calzado y mochila en marcos de latón; a un lado, tarjetas compactas con peso corporal, carga acarreable, temperatura, hidratación, hambre, energía y resistencia.
>   2. **Salud:** panel general de vitalidad y metabolismo con barras finas y elegantes (estilo medidor industrial/náutico clásico, no barras neón ni arcade), mostrando tendencias en tiempo real (subiendo/bajando), fatiga acumulada, estado de descanso y efectos activos (buffs/nerfs de peso, clima, sol/quemaduras).
>   3. **Heridas:** silueta anatómica seccionada del personaje (adaptada automáticamente a hombre o mujer) sobre fondo de pergamino/pizarra con código de color exacto por zona; al hacer clic en una parte del cuerpo, desplegar una tarjeta lateral limpia con el tipo de lesión (rasguño, mordida, corte, fractura, quemadura), nivel de sangrado/infección/dolor y botones claros de tratamiento (desinfectar, vendar, coser, entablillar).
>   4. **Habilidades:** lista o árbol limpio de destrezas (recolección, tala, construcción, escalada, natación, resistencia, curación) con barras de progreso en bronce/esmeralda, nivel actual y una breve línea de impacto real en el personaje (mayor fuerza de agarre, menos gasto de estamina, mejor eficiencia de fabricación).
>   5. **Fabricación:** cuadrícula ordenada de recetas con filtros claros por categoría (herramientas, mochilas, ropa, construcción, remedios) en la columna izquierda, y ficha detallada en la derecha mostrando el ítem, su silueta espacial (tamaño real), los materiales exactos requeridos (en verde si están disponibles, en carmesí si faltan), peso resultante y un botón principal de **"Fabricar"** destacado en latón/ámbar.
>
> - **Regla de implementación obligatoria:**
>   - Aplicar estos estilos mediante variables/tokens globales de CSS/UI (colores, bordes, tipografías, sombras) para que **todas** las ventanas mencionadas compartan exactamente el mismo tema de Anno 1800 de forma coherente, sin mezclar botones genéricos del navegador, bordes blancos sin estilo ni paletas ajenas al diseño.

Contestó en pantalla: abrir la mochila, "Animación corta y pausa"; las habilidades, "Esperar a la S7".

- [x] "Dormir en el suelo" no está más en Fabricación. Se duerme con el círculo de gestos o en el refugio.
- [x] Acelerar todo al juntar montones, con el mismo botón que al construir.
- [x] Morral de corteza y mochila de armazón, además de la bolsa y la mochila de varas. Cada una con su receta, lo que aguanta, cuánta agua deja pasar y lo que pesa mojada.
- [x] Secciones: adentro, costados, bolsillo de adelante y amarres por afuera. Lo atado se ve puesto.
- [x] Casillas con la forma real de cada cosa, y giro hacia los cuatro lados.
- [x] Filtros por clase, ordenar, peso, casillas libres y humedad a la vista.
- [x] Se la saca, la abre y se la vuelve a poner. Llena se ve más gorda y se hamaca al andar.
- [x] Personaje, Salud, Heridas, Mochila, Habilidades y Fabricación con un solo estilo, hecho con variables.
- [ ] Mochilas y bolsas de tela y lona, y remendar con tela (S3d). De cuero, con hebillas y pasadores de hueso (S7b).
- [ ] Que el peso cambie la postura, hunda más las huellas y haga flotar menos (S3i). Hoy el peso ya frena, cansa más y acorta el salto.
- [ ] Que lo de adentro se moje y pese más, según el material (S3a2). Lluvia (S6).
- [ ] Suciedad y sangre en la mochila (la suciedad por capas, S3j; la sangre, S6).
- [ ] Gastarla con rasguños y mordidas (S7). Botellas, vendas y mantas para los bolsillos y amarres: cuando existan.
- [ ] El sonido al moverse: el juego todavía no tiene sonidos.
- [ ] Botones para desinfectar, vendar, coser y entablillar, y nivel de sangrado, infección y dolor (S6).
- [ ] Niveles y barras de progreso en Habilidades (S7). Peso del cuerpo (S3i). Ropa y calzado (S3j). Remedios (S3f y S6).

- [ ] Los 5 tamaños de tronco, según el árbol (S3a1).
- [ ] Bolsas de tela y sacos (S3d), de cuero (S7b), protección de la lluvia (S6), peso de lo mojado (S3a2), cofres, cajas y vehículos (S3k, S3l).

### La suciedad por capas (pedido el 29/12/2026, mientras se rehacían los personajes)

> Sistema dinámico y realista de suciedad acumulativa condicionado por capas de vestimenta (barro, polvo, tierra, sangre, ceniza y resina) para personajes jugables, integrado con el shader PBR, la física del terreno y el ciclo climático del juego:
>
> - **Lógica de oclusión por capas (ropa vs. piel):**
>   - Si el personaje lleva prendas equipadas (túnica, pantalones, botas, guantes o abrigo): la suciedad se acumula exclusiva y lógicamente sobre la capa exterior textil o de cuero, actuando como escudo protector. La piel cubierta por la ropa permanece limpia, sin traspaso de texturas de suciedad.
>   - Si el personaje va semidesnudo o le faltan prendas (descalzo, sin torso, mangas arremangadas o sin pantalones): la suciedad se aplica directamente sobre la piel expuesta en esas zonas específicas.
>   - Al equipar o desequipar prendas en tiempo real, el shader transfiere o limpia las máscaras correspondientes (por ejemplo, al quitarse unas botas llenas de barro, los pies y tobillos debajo aparecen limpios, pero si camina descalzo por lodo, la piel de los pies se ensucia al instante).
>
> - **Acumulación zonal y por contacto físico real:**
>   - *Calzado y extremidades inferiores:* barro y tierra en botas/pies, pantorrillas y bajos del pantalón al caminar, correr o arrodillarse sobre terreno húmedo, lodo o hierba empapada.
>   - *Salpicaduras dinámicas:* salpicaduras direccionales en piernas y faldones de la túnica al correr por charcos, barro o vadeo, proporcionales a la velocidad del movimiento.
>   - *Extremidades superiores y torso:* barro, polvo y resina en manos, antebrazos, mangas o pecho al talar árboles, cargar materiales, recolectar en el suelo, construir o arrastrarse.
>   - *Actividades específicas:* hollín y cenizas en manos y mangas al alimentar o interactuar con hogaras; polvo y tierra seca en hombros y espalda al cargar troncos o recursos pesados.
>
> - **Diferenciación física de materiales PBR por tipo de suciedad:**
>   - *Barro húmedo/lodo:* oscurecimiento del albedo, brillo especular bajo (roughness húmedo) y leve relieve en normal map para acumulación de barro espeso sobre tela o piel.
>   - *Barro seco y polvo:* secado progresivo por el sol, viento o calor de hogueras, transformándose en tonos terrosos claros, mate, polvorientos y de alta rugosidad, con costras que se agrietan sutilmente sobre los pliegues de la ropa.
>   - *Ceniza, hollín y resina:* manchas de carbón mate oscuro en puntos de contacto de fuego, y pátinas orgánicas de tierra/resina vegetal en herramientas y manos.
>
> - **Interacción con el agua, lluvia y lavado:**
>   - La lluvia ligera ablanda el barro seco; la lluvia intensa, el vadeo y la natación lavan progresivamente la suciedad de la ropa o de la piel según la profundidad del agua, diluyendo primero el calzado y piernas, y luego el torso y brazos al nadar.
>   - Limpieza manual en fuentes de agua al agacharse o frotarse.
>
> - **Optimización y fidelidad técnica:**
>   - Uso de máscaras dinámicas (multi-layer vertex/texture blending) controladas por un script de inventario y estado corporal, garantizando que el coste de GPU sea mínimo, sin duplicación de mallas y con perfecta compatibilidad con los LODs y el sistema de quemaduras solares, mojado y desgaste estacional.

**Cómo entenderlo:** la suciedad se comporta de forma realista, pero se dibuja con los colores y el estilo del juego ("no quiero nada realista en los gráficos"). Ya existe algo simple: barro que sube por las piernas en la orilla del río, polvo al andar y trabajar, y el agua que lo lava. Son tres números para todo el cuerpo; pasa a llevarse por zonas, como ya se lleva el sol.

Eligió hacer la piel y la ropa de una vez, en la S3 ("Toda junta en la S3"). Hasta entonces queda la suciedad simple.

**S3, sobre la piel** (usar lo que dejen hecho las huellas de la S2: qué suelo se pisa y si está mojado):
- [ ] Suciedad por zonas y por contacto: pies, piernas, rodillas al arrodillarse, manos, antebrazos, pecho, hombros y espalda.
- [ ] Salpicaduras según la velocidad.
- [ ] Barro húmedo, que se seca con el sol, el viento o el fuego, se aclara y se agrieta; tierra y polvo; ceniza y hollín al tocar el fuego; resina al talar.
- [ ] Vadear y nadar lavan de abajo hacia arriba, y lavarse a mano en el agua.

**S3, con la ropa:**
- [ ] La suciedad va en la prenda de afuera y la piel de abajo queda limpia; ponerse y sacarse ropa en el momento.
- [ ] Hombros y espalda al cargar troncos, y resina en las herramientas.

**S6, con el clima y las heridas:**
- [ ] La lluvia ablanda y lava, los charcos y el pasto empapado ensucian, y el desgaste con las estaciones.
- [ ] La sangre, con las heridas (y al faenar, en la S7).

- [ ] Del pedido de saltar y escalar (textual en la S2): fuerza y peso del cuerpo, calzado y guantes que agarran, herramientas para escalar, y manos y rodillas sucias.
- [ ] Del pedido de las heridas (textual en la S6): la ropa se arma con las partes del cuerpo de ese pedido, para que después proteja y se rasgue donde toca. El dibujo de la tela rota ya está (`src/vista/heridas.ts`); falta que la rotura quede en la prenda aunque la herida se cure, y remendarla.

### El peso del cuerpo y lo que se carga (pedido el 29/12/2026, después de publicar el HUD nuevo)

Decidido el 30/12/2026: no hay tope de carga; desde 30 kilos va más lento por cada kilo y desde 50 pierde vida. Peso y musculatura, fuerza, aguante y abrigo de la ropa ya tienen su lugar apagado en la pestaña Personaje (`futuras` en `src/datos/ficha.json`).

> Sistema dinámico de peso corporal del personaje (sin microgestión calórica numérica) y capacidad de carga acarreable, totalmente correlacionado con los atributos físicos, la locomoción, el metabolismo y el apartado visual del personaje jugable (hombre y mujer):
>
> - **Peso corporal abstracto y evolución orgánica (sin contar calorías):**
>   - Determinar el peso del personaje en un espectro continuo (bajo peso / delgado, peso óptimo / equilibrado, alto peso / robusto) que evoluciona lentamente a lo largo de los días según hábitos reales: frecuencia y tipo de alimentación (pasar hambre prolongada o comer poco baja el peso; alimentarse en exceso y con poco movimiento lo sube), nivel de actividad física (cargar troncos, talar, correr y nadar moldean la constitución) y descanso.
>   - Evitar tablas numéricas complejas o contadores de calorías; reflejar el cambio de forma orgánica y progresiva, sincronizado con la duración del ciclo día/noche y duración del año en forma realista.
>
> - **Ventajas y desventajas (buffs y nerfs) del peso corporal:**
>   - *Bajo peso / constitución ligera:* mayor eficiencia para desplazar su propio cuerpo y **mayor capacidad de peso acarreable útil** (margen de carga libre), mayor agilidad y resistencia para correr/nadar, menor consumo de energía en desplazamientos largos y recuperación de estamina más rápida. Como contrapartida: menor salud máxima/aguante ante impactos físicos, menor reserva energética frente a la inanición prolongada y **menor resistencia al frío** (pérdida térmica más rápida en clima helado o agua fría).
>   - *Peso óptimo / equilibrado:* valores base balanceados en vida, estamina, termorregulación y carga acarreable, sin penalizaciones marcadas.
>   - *Alto peso / constitución robusta:* **mayor salud máxima y aguante ante daño físico**, mayor **aislamiento y resistencia al frío**, y mayor reserva ante periodos sin comida. Como contrapartida: **menor margen de peso acarreable** (ya que las piernas soportan más masa propia), menor resistencia y mayor gasto de estamina al correr/trepar/nadar, velocidad punta ligeramente reducida y mayor propensión al sobrecalentamiento/sudoración y sed en climas cálidos.
>
> - **Sistema de peso acarreable e impacto físico en el inventario:**
>   - Calcular la carga total sumando el peso real de herramientas equipadas, ropa/calzado (aumentado si está mojada o llena de barro espeso), mochila y materiales transportados en manos o espalda (troncos, piedras, botín).
>   - Establecer umbrales claros y progresivos de carga (ligero, moderado, pesado, sobrecarga): a medida que el peso acarreable se acerca al límite, reducir gradualmente la velocidad en todas las direcciones (caminar, strafe, marcha atrás, correr y vadeo), incrementar el gasto de energía y fatiga acumulada, y limitar el salto o la natación (mayor hundimiento y riesgo en agua profunda).
>
> - **Correlación visual, biomecánica y de equipamiento:**
>   - *Morfología sutil del modelo base:* ajustar ligeramente los blendshapes/proporciones del cuerpo base semidesnudo (masculino y femenino) según la franja de peso, manteniendo el realismo anatómico, las facciones limpias y el ajuste sin *clipping* de la ropa modular y mochilas.
>   - *Animación y locomoción (zero foot-sliding):* adaptar la postura, el balanceo de cadera, la inclinación del torso hacia adelante y la fuerza de pisada tanto al peso corporal propio como a la carga acarreable actual (huellas más profundas en barro/nieve, mayor arrastre en arbustos y agua, respiración más agitada y paso más pesado bajo sobrecarga).

**Lo que ya existe:** cada material pesa; desde 16 kilos se camina más lento, se gasta más energía y aire, se nada peor y el personaje se encorva. Los números están en `supervivencia.json` ("peso") y entran por `carga` en `src/sim/juego.ts`.

**Cómo entenderlo:**
- El peso y la musculatura son un solo valor continuo, hacia un lado o hacia el otro, que se guarda en la partida (lleva migración). Se ve en su medidor y en el cuerpo, sin números ni calorías.
- El año del juego dura 28 días, así que un día vale por unos 13 de verdad. El cuerpo cambia en ese ritmo: algo se nota en unos días y un cambio grande lleva cerca de una estación.
- Las formas del cuerpo se hacen antes que la ropa: cada prenda tiene que quedar bien en todas, y al revés habría que rehacerla.
- "Realismo anatómico" quiere decir que el cambio sea creíble: los cuerpos siguen siendo caricaturescos ("no quiero nada realista en los gráficos").
- El salto, trepar y escalar tienen su propio pedido (textual en la S2).

**S3:**
- [ ] Tope de carga y sobrecarga, que lastima. Hoy, pasados los 34 kilos, llevar más no empeora nada, y en la mochila entran hasta 77 kilos de piedras.
- [ ] El peso del cuerpo y la musculatura, en un solo medidor partido, que cambia con la comida, el movimiento y el descanso, con sus ventajas y desventajas. Necesita comida variada: hoy solo hay bayas y nadie podría engordar.
- [ ] El cuerpo que pasa de a poco de robusto a normal y a musculoso, de mujer y de hombre, antes de empezar la ropa.
- [ ] Suman peso la herramienta, la ropa, el calzado, la ropa mojada, el barro y los troncos al hombro.
- [ ] Postura, balanceo y pisada según el cuerpo y la carga, sin que resbalen los pies.

**S6 y S7** (ya anotado allá)**:** el aguante ante golpes y heridas, y las huellas en la nieve.

**Decidido el 29/12/2026:** va todo en la S3. Sobre si el delgado carga más, contestó:

> Tiene que haber sistema de peso y musculatura, como el del frío/calor, dividido a la mitad, correr, nadar y llevar mucho peso sin excederse para no perder vida aumenta la musculatura mientras que no hacer actividad física baja la musculatura y aumenta el peso.

- Después aclaró:

> No se puede ser gordo y musculoso al mismo tiempo; como tampoco se puede tener frío y calor al mismo tiempo

- Es un solo valor, en un medidor partido al medio como el de la temperatura: de un lado se llena el peso, del otro la musculatura, nunca los dos. En el medio, un cuerpo delgado y normal. Reemplaza las tres franjas del pedido y que el delgado cargue más: del lado de los músculos se carga más, del lado del peso, menos.
- Correr, nadar y cargar mucho llevan hacia los músculos; quedarse quieto y comer de más, hacia el peso. Excederse con la carga quita vida.
- Propuesto por quien programa, falta confirmarlo: pasar hambre lleva hacia el medio desde los dos lados. Se pierde peso, pero también músculo.

### Lo que falta del sol en la piel

El pedido textual está en la S2, donde se hizo la parte de la piel descubierta. Acá quedan:
- [ ] Las marcas nítidas de la ropa, los tirantes y la mochila al sacárselos.
- [ ] Los remedios que alivian la quemadura.

### La flora (pedido el 28/12/2026)

> Sistema masivo y modular de generación e integración de flora (cientos de especies reales de plantas, hierbas, hongos, arbustos y flores) con propiedades botánicas, biológicas y de supervivencia diferenciadas, basado en referencias fotográficas reales y totalmente integrado con la dirección artística y optimización del juego:
>
> - **Base de datos botánica estructurada (Data-Driven):** crear cientos de especies únicas mediante archivos de configuración (JSON/ScriptableObjects/DataTables) con nombre común/científico, bioma, estación de floración/cosecha, tipo de suelo, rangos de humedad y luz requeridos, altura, escala, probabilidad de aparición y propiedades mecánicas exactas.
> - **Generación y spawneo condicionado por humedad y luz:** distribuir cada especie únicamente en zonas que cumplan sus umbrales ambientales (humedad del suelo, proximidad a agua/lluvia, exposición solar directa, sombra de copa o nivel de luz), evaluando mapas ambientales/splatmaps y máscaras de oclusión lumínica del terreno, con transiciones suaves de densidad en los bordes y reevaluación dinámica ante cambios climáticos o estacionales (por ejemplo, hongos en sombra húmeda, líquenes en zonas rocosas iluminadas o plantas ribereñas junto a cauces).
> - **Clasificación y efectos reales diferenciados:**
>   - *Medicinales / beneficiosas para la salud:* cicatrizantes, analgésicas, antiinflamatorias, antídotos contra venenos específicos o recuperadoras graduales de salud (en crudo, infusión o emplasto).
>   - *Tóxicas / perjudiciales:* venenos de distinta potencia y tiempo de incubación (náuseas, fiebre, deshidratación, daño continuo o confusión), incluyendo especies que se parezcan visualmente a otras comestibles para premiar la observación del jugador.
>   - *Estimulantes / buenas para la resistencia y energía:* plantas que reducen la fatiga temporal, mejoran la recuperación de estamina, hidratan o ayudan a regular la temperatura corporal (frío/calor).
>   - *Comestibles / nutritivas:* raíces, hojas, bayas y semillas con valores reales de calorías, agua y tiempo de descomposición.
>   - *Puramente estéticas / ambientales:* especies sin utilidad mecánica directa que aportan biodiversidad, densidad visual y realismo al ecosistema.
> - **Usos múltiples y procesamiento:** definir para cada especie sus posibles usos (consumo directo, cocción, infusión, tinte para la ropa modular, veneno para herramientas/armas, combustible seco, material de construcción ligero o abono), integrados con el sistema de supervivencia y economía de los aldeanos.
> - **Búsqueda y fidelidad a referencias reales:** consultar en internet fotografías botánicas de alta resolución y referencias reales de cada especie (morfología exacta de hojas, venación, forma de flores, disposición de tallos, frutos/bayas y raíces) para modelar y texturizar cada planta con rigor botánico real, evitando diseños genéricos o inventados.
> - **Coherencia visual con las texturas del juego:** procesar y adaptar todas las referencias y texturas obtenidas (Albedo sin iluminación horneada/delit, Normal Map, Roughness, Translucency/Subsurface Scattering y Alpha Mask) al pipeline PBR existente del juego para que compartan exactamente el mismo nivel de nitidez, paleta natural, respuesta a la iluminación solar dinámica, humedad por lluvia y cambios estacionales (brote, floración, marchitamiento y caída de hojas).
> - **Optimización y rendimiento a gran escala:** implementar la flora mediante GPU Instancing, atlas de texturas compartidos, shaders unificados de vegetación (con viento e interacción física al atravesar), LODs progresivos e impostores/billboards a larga distancia y culling agresivo para renderizar miles de ejemplares en pantalla manteniendo altos FPS.
> - **Físicas e interacción fieles al juego:** comportarse según el tipo y tamaño de cada especie respetando el sistema de colisiones selectivas del motor. Las flores, hierbas bajas, helechos y hongos se pueden pisar y pasar por encima sin generar colisión ni fricción (aplastándose o inclinándose suavemente vía vértice-shader al paso del personaje); los arbustos y maleza densa se pueden traspasar mediante volúmenes trigger aplicando resistencia progresiva al movimiento, desplazamiento dinámico de ramas, partículas sutiles y sonido de roce; y las especies con tallos gruesos o troncos leñosos mantienen únicamente el bloqueador físico correspondiente.

**Cómo entenderlo:** va por tandas, porque cada especie hay que buscarla, modelarla y probarla. Se empieza en la S3, que es cuando recolectar sirve para algo, y sigue en las etapas de abajo.

- Hoy hay cuatro árboles (roble, fresno, álamo y pino), arbustos con bayas, juncos y pasto. Ya existen el atravesarlas con ramas que se apartan, dibujarlas por grupos y cambiarlas con la estación: se reutiliza.
- Cada especie es una entrada en un archivo de datos, con nombre común y científico, dónde crece, cuándo da, qué hace y cuánto tarda. Agregar una no toca el código de la simulación.
- Los modelos salen de familias (roseta, mata, tallo con flor, helecho, trepadora, hongo) con medidas propias de cada especie real. Así "cientos" es posible sin cientos de modelos hechos de cero. Las que hay que reconocer para comerlas o evitarlas van con detalle propio.
- Las fotos se usan como referencia. Si una foto o textura entra al juego, tiene que ser de uso libre, y se anota de dónde salió.
- Cada especie nueva pesa en la descarga y en la memoria del iPhone: medir en cada tanda. De lejos, solo se dibujan las que cambian el paisaje.
- No es parte de este juego "la economía de los aldeanos": hay un solo personaje. Los usos se conectan con lo que fabrica él.
- Las parecidas y venenosas tienen que tener una diferencia que se vea en la pantalla del iPhone, y ninguna mata sin aviso ni tiempo de reaccionar.
- Los efectos son los del juego, inspirados en los reales: no es una guía para comer plantas de verdad.
- Las especies nuevas se ubican con su propio azar, para no mover lo que ya existe en las partidas empezadas. Hay que comprobarlo.

Por tandas:
- [ ] **S3:** archivo de especies, dónde crece cada una según luz, humedad y suelo, y la primera tanda: comestibles, medicinales, tóxicas que se parecen a otras, estimulantes y de adorno. Comer, cocinar, infusión y emplasto. Tinte para la ropa.
- [ ] **S5:** la tanda grande, repartida en los biomas nuevos.
- [ ] **S6:** más o menos humedad según la lluvia (hongos después de llover), brote y marchitado, plantas mojadas, y las que curan heridas, infecciones y fiebre.
- [ ] **S7:** veneno para armas.
- [ ] **S8:** cultivar y abonar.
- [ ] El sonido de roce, con todos los demás sonidos.

**Decidido el 28/12/2026:** en la S3, primero unas 20 especies bien hechas, para ver si recolectar divierte y cuánto le cuestan al iPhone. Después se crece.

**Hay que decidir:** si el juego dice el nombre de la planta desde el principio o recién cuando se la conoce.

## Etapa S4: la casa

- [ ] **Reaparecer en una cama:** se levanta y queda parado (pedido el 30/12/2026, textual en la S2). El lugar es `cama` en `src/sim/juego.ts`, que hoy guarda el último refugio donde durmió.
- [ ] **Sentarse en la silla:** que el círculo de gestos lo diga igual que con el tronco.
- [ ] **Escaleras:** se suben con el movimiento de subir una piedra mediana: una pierna arriba y hace fuerza (pedido el 29/12/2026, textual en la S2). El 30/12/2026 las piedras dejaron de subirse así; el movimiento está en el commit `00af478`: `escalon` en `src/sim/juego.ts` y `trepar` en `src/vista/saltos.ts`.
- [ ] Pisos, paredes, puertas y techos puestos uno por uno donde se quiera, y muebles.
- [ ] Empezar con un refugio de ramas y mejorarlo hasta tener una casa completa.
- [ ] Cada pieza se ve poner; nada aparece de golpe.
- [ ] Treparse a muros, andamios, escaleras y techos, según el material y cómo está (textual en la S2).
- [ ] Los muros y techos que tapan al personaje se abren igual que los árboles (`recortar`, en `src/vista/despeje.ts`; pedido textual en la S1a).
- [ ] Ver solo lo que el personaje puede ver:

> Más adelante también quiero hacer que el personaje vea solo lo que puede llegar a ver, si hay algo detrás de una puerta no se ve, sale como un vacío o una sombra muy oscura.

**Hay que decidir:** si vale solo para paredes y puertas (recomendada: es lo que se pidió, y alcanza para que haya misterio al entrar a un lugar) o también al aire libre, detrás de árboles, rocas y lomas (cuesta más y oscurecería buena parte del paisaje). Para los animales que se esconden, volver a mirarlo en la S7.

### Casa redonda por piezas (pedido el 30/12/2026, con una foto)

> También mira videos de cómo se construyen algunas casas rústicas como las que vamos a tener dentro del juego, te adjunto una foto de una casa que estaba pensando añadir al juego y que sea modular y poder añadir piezas adicionales si el jugador quiere (también mira como otros juegos hacen para aumentar el tamaño de las casas o refugios).

Lo que muestra la foto, para rehacerla sin tenerla: choza redonda de unos cinco metros, piso de tierra apisonada. Un poste grueso en el centro y otros más bajos en ronda, adentro de la pared. Del poste del centro salen vigas como rayos hasta los postes de la ronda, todas atadas con soga donde se cruzan. La pared es de palos parados y juntos, con postes más gruesos cada metro y medio, y dos ataduras de varas que la recorren entera, una abajo y otra arriba; adelante, un tramo bajo, a la altura de la cintura. Arriba de la pared, un tronco acostado. El techo es un cono de paja gruesa y despeinada, que sobresale medio metro, sobre varas que salen de la punta y otras en anillos. En la foto le falta un gajo del techo, para ver adentro: en el juego eso lo hacen los techos que se abren.

**Cómo se construyen de verdad** (buscado el 30/12/2026, en casas redondas rehechas por museos y en el video "Round hut" de Primitive Technology):
1. Se marca el círculo, con una soga atada a una estaca en el centro.
2. Se entierran los postes de la ronda, a medio metro de hondo. La pared y la ronda cargan casi todo el techo: el poste del centro ayuda sobre todo a levantarlo.
3. Se atan los travesaños de poste a poste, hasta cerrar el anillo.
4. Se paran cuatro varas largas, unidas en la punta, y después las demás; cerca de la punta, un anillo las traba.
5. Se atan varas finas en anillos, una cada 40 centímetros, de abajo hacia arriba.
6. Se pone la paja de abajo hacia arriba, cada hilera tapando a la de abajo, desde una escalera; al final, un gorro en la punta.
7. Se cierra la pared: palos parados y atados, o varas tejidas entre los postes, que después se pueden tapar con barro.
8. Afuera, una zanjita por donde se va el agua que cae del techo.

**Cómo agrandan la casa otros juegos, y qué dice la gente:** gustan las piezas sueltas que se pegan solas a la de al lado y la libertad de elegir la forma; cansa apuntarle al punto justo, que haya muchos puntos de encaje muy juntos, que los pisos y las paredes no coincidan, y tener que levantar todo tronco por tronco sin ayuda. Lo que más se pide es poder elegir entre que se pegue sola o ponerla libre. En Medieval Dynasty se elige el material de cada tramo de pared y se arregla por partes, pero cambiar un tramo empezado pierde lo que se le puso: eso acá no puede pasar.

- [ ] La casa redonda de la foto, hecha por piezas: poste, travesaño, tramo de pared alto, tramo bajo, entrada, gajo de techo y gorro.
- [ ] **Agrandarla sin desarmarla (propuesta):** cada tramo de pared es un lugar donde se puede sumar algo. Se toca y se elige: abrirlo como puerta, bajarlo, o pegarle otra pieza (un cuarto redondo más chico, un alero para la leña, un corralito). Las piezas se pegan solas al tramo tocado, así en el teléfono no hay que apuntar.
- [ ] De la choza chica a la grande: sumar otra ronda de postes por afuera y techar hasta ahí, usando lo que ya estaba.
- [ ] Cada paso de los de arriba es una etapa de la obra, y se ve al personaje hacerlo: marcar, cavar, parar el poste, atar, subirse a techar.

**Hay que decidir, al empezar la S4:** si todas las casas son redondas, como la foto, o también cuadradas; qué se le puede pegar primero; y si además de pegarse solas se quiere un modo libre (complica bastante y en el teléfono cuesta apuntar).

## Etapa S5: explorar

- [ ] Biomas distintos, costas y lagos, montañas y cañones, y pendientes pronunciadas donde no se construye.
- [ ] Del pedido de las velocidades (textual en la S2): corriente en el río, que empuja y cansa más al ir en contra.
- [ ] Escalar paredes y salientes de montaña (textual en la S2).
- [ ] Materiales que solo están lejos.
- [ ] La tanda grande de especies de plantas y hongos, según el bioma (pedido textual en la S3).
- [ ] Mapa que se va descubriendo.
- [ ] Huellas en la arena, seca y húmeda, si hay costas (textual en la S2).
- [ ] Mareas en las costas, y plantas y hongos que reaccionan a la luna (textual en la S6).
- [ ] Arbustos nuevos que nacen de las bayas que caen, al lado de los que ya hay, con un límite.

## Etapa S6: clima y heridas

> Sistema dinámico de iluminación solar realista en 3D con trayectoria física según hora, latitud y estación (amanecer, cenit, ocaso, acimut y elevación), temperatura de color variable (ámbar cálido en horizontes, blanco neutro al mediodía, azul frío en crepúsculo) y adaptación automática de luz directa, luz ambiental del cielo, niebla atmosférica y contraste según el clima (soleado, parcialmente nublado, nublado denso, lluvia, tormenta y nevada), manteniendo transiciones suaves sin saltos bruscos.

El sol y sus colores ya están. Falta el clima.

- [ ] Lluvia, tormenta y nieve que cambian lo que conviene hacer.
- [ ] Follaje que vive el año entero (pedido el 28/12/2026):

> Sistema dinámico de comportamiento estacional del follaje y hojas integrado con el ciclo anual del juego: variar de forma continua y sin cortes bruscos la densidad, el color (vía shader tint/rampas PBR), la humedad y la física de las hojas según la estación actual y sus transiciones. En primavera, brote progresivo con tonos verdes claros y frescos y mayor flexibilidad al viento; en verano, copas densas de verde profundo con leve translucidez (subsurface scattering) bajo el sol intenso; en otoño, transición gradual por especie hacia amarillos, ocres, naranjas y cobrizos, deshidratación progresiva y desprendimiento físico de hojas con partículas arrastradas por el viento que se acumulan en el suelo formando mantos temporales; en invierno, ramas desnudas en árboles caducifolios (manteniendo verdes oscuros con posible escarcha o nieve acumulada en coníferas y perennes). Optimizar las transiciones mediante parámetros globales de shader (sin duplicar mallas ni texturas por estación), sincronizar la acumulación de hojas caídas con la lluvia, viento y caché del terreno, y asegurar coherencia total con la iluminación solar dinámica.

**Cómo entenderlo:** ya existe que las hojas cambien de color y caigan de a poco, que los pinos sigan verdes y que haya nieve, todo con números globales y sin duplicar nada. Falta: brote de primavera ramita por ramita y más flexible, color y fecha propios de cada especie, hojas que vuelan y se juntan en el suelo, y que lluvia y viento las mojen, las muevan y las borren. Va con el clima porque depende de la lluvia y del viento. El manto de hojas se calcula de la fecha, del clima y de los árboles de cada zona: no se guarda.

- [ ] Huellas que se borran más rápido con lluvia, viento o nieve nueva, y más hondas en la nieve según el peso (textual en la S3). También sangre, cojera y barro que se endurece al sol (textual en la S2).
- [ ] El peso del cuerpo cambia cuánto se aguantan los golpes y las heridas (textual en la S3).
- [ ] Barro, polvo y humedad en botas y bajos, según el suelo y la lluvia. Con lluvia, charcos y sangre: ver "La suciedad por capas", en la S3.
- [ ] Caerse lastima, y lo mojado o embarrado resbala al trepar (textual en la S2).
- [ ] Heridas y cómo curarlas, por parte del cuerpo y con su panel (textual más abajo). El dolor y las lesiones frenan el paso, y la lluvia también (textual en la S2, velocidades).
- [ ] De la flora (textual en la S3): humedad que cambia con la lluvia, brote y marchitado, y plantas que curan.
- [ ] Del pedido del metabolismo (textual en la S1b): viento y lluvia que enfrían; golpes, caídas, cortes y quemaduras; heridas sin tratar que se infectan y dan fiebre; cojera; y remedios naturales, antídotos y cuidados que aceleran la recuperación. Sin contagio: enfermedades contagiosas, no.

**Hay que decidir:** cuánto afecta la lluvia al fuego al aire libre y a la madera guardada en el suelo. Recomendada: que lo haga, con aviso previo.

### Heridas por parte del cuerpo y panel de salud (pedido el 29/12/2026)

El panel ya está, en la pestaña Heridas, entre Personaje y Mochila (`src/vista/salud.ts`; `partes` y `males` en `src/datos/ficha.json`): el cuerpo de los dos lados con las heridas dibujadas, la barra de vida, la lista de qué tiene y dónde, y el menú al costado. Por ahora muestra lo que existe: quemaduras del sol por parte del cuerpo, veneno, frío, calor, hambre, sed, cansancio y peso. Las 22 partes y el dibujo de arañazos, cortes, golpes y mordidas ya están (`src/vista/heridas.ts`): alcanza con anotarlas en `cuerpo.heridas`. En la S6 se suma que las cosas lastimen, y en el menú, Vendar y Desinfectar con otro menú al costado para elegir con qué.

> Sistema avanzado y realista de daño anatómico localizado, lesiones visibles y panel interactivo de salud para personajes jugables (hombre y mujer, base semidesnuda modular), integrado con la ropa protectora, la suciedad, el metabolismo y la locomoción biomecánica ya definidas en el juego:
>
> - **Seccionamiento anatómico preciso del cuerpo:**
>   - Dividir el cuerpo en zonas independientes con detección exacta de impacto: cabeza, cuello, pecho, abdomen, espalda, hombros (izquierdo/derecho), brazos superiores, antebrazos, manos, pelvis/ingles, muslos, rodillas, pantorrillas y pies.
>   - Cada zona registra su propio estado de integridad, dolor, inflamación, hemorragia, nivel de infección, vendaje/férula aplicada y oclusión por ropa (la vestimenta equipada amortigua cortes, rasguños o mordidas según su material y puede desgarrarse en la zona impactada).
>
> - **Tipos de lesiones diferenciadas y efectos reales:**
>   - *Rasguños y laceraciones:* provocados por arbustos espinosos, rocas al escalar, herramientas o ataques superficiales; generan sangrado leve a moderado, ardor y riesgo de infección si entran en contacto con barro, tierra o agua sucia.
>   - *Heridas profundas y cortes:* pérdida continua de sangre que reduce la vitalidad y marea al personaje; requieren sutura o vendajes limpios y tiempo de cicatrización.
>   - *Mordidas de animales:* daño penetrante con alto riesgo de infección bacteriana/veneno, inflamación localizada y sangrado severo que exige desinfección y tratamiento específico (plantas medicinales, emplastos o curaciones).
>   - *Fracturas y rotura de huesos:* consecuencia de caídas desde altura, impactos fuertes o accidentes de escalada; inmovilizan o penalizan severamente la función del miembro (cojera marcada y velocidad reducida en piernas/pies; imposibilidad de talar, escalar o sostener objetos pesados con brazos/manos rotos). Requieren entablillado/férula y reposo prolongado.
>   - *Contusiones, hematomas y quemaduras:* golpes contundentes o exposición al fuego que elevan el dolor local y reducen la eficiencia muscular temporalmente.
>
> - **Representación visual directa en el personaje (diegesis PBR):**
>   - Proyectar cada herida directamente sobre la malla/textura de la zona exacta del cuerpo (o ropa desgarrada): marcas rojas de rasguños, cortes abiertos, moratones oscuros, manchas de sangre fresca/seca (sensibles al lavado con lluvia o natación), hinchazón sutil en fracturas y visualización real de vendajes limpios, ensangrentados o férulas improvisadas ajustadas sin *clipping*.
>   - Respetar el sistema de capas: si la herida está bajo la ropa, se refleja como sangre filtrándose o tela rasgada en ese punto exacto; si la zona está descubierta, se muestra directamente sobre la piel (conviviendo con el bronceado, quemaduras solares y barro).
>
> - **Menú/Panel de salud interactivo con silueta adaptable:**
>   - Interfaz limpia y clara que muestra una **silueta anatómica completa del personaje jugable**, adaptada automáticamente al modelo seleccionado (silueta masculina o femenina) con las mismas secciones exactas del cuerpo.
>   - Código visual de color y estado por zona (sano, leve, moderado, crítico, infectado, vendado, entablillado) para lectura inmediata.
>   - Al seleccionar cualquier parte del cuerpo, desplegar un panel detallado con: tipo exacto de herida (rasguño, corte, mordida, fractura, etc.), estado actual (sangrando, sucia, infectada, cicatrizando, suciedad del vendaje), intensidad del dolor y acciones contextuales de tratamiento disponibles según el inventario (desinfectar con remedios/hierbas, vendar, coser, retirar cuerpos extraños o entablillar).
>
> - **Correlación con movimiento, atributos y supervivencia:**
>   - El dolor agudo aumenta el gasto de energía, reduce la concentración y altera la postura/animación (llevarse la mano a la herida, cojear al caminar/correr, proteger el torso o temblar al usar un brazo lesionado).
>   - La pérdida de sangre y las infecciones elevan la sed, la fiebre/temperatura corporal y el agotamiento, afectando directamente el descanso y la recuperación.
>   - Mantener el seguimiento de lesiones mediante máscaras de shader y estructuras de datos ligeras para no penalizar los FPS ni duplicar mallas en el renderizado.

**Lo que ya existe:** la salud general y la piel del sol, que ya se lleva por 10 partes del cuerpo (`zonas` en `src/datos/piel.json`, `src/sim/piel.ts`) y se dibuja sobre el cuerpo sin duplicarlo. Las heridas usan el mismo camino, con las 22 partes del pedido.

**Cómo entenderlo:**
- Las heridas se comportan de forma creíble y se dibujan con el estilo caricaturesco del juego: se entiende qué pasó, sin nada morboso.
- La silueta del panel es la del personaje, en ropa interior, con el estilo de siempre del HUD. Se da vuelta para ver la espalda. En el iPhone, manos, pies y cuello quedan chicos: tocar cerca elige la parte lastimada más próxima.
- El panel no frena el tiempo: el juego es en tiempo real.
- La salud general sigue siendo el medidor de siempre. Las heridas la bajan; no hay dos vidas distintas.
- Los tiempos siguen el ritmo del año (un día vale por unos 13): una fractura llevaría algo más de 3 días, más de una hora de juego. Lastimado tiene que quedar siempre algo útil para hacer (fabricar, cocinar, curarse), o se cae en la falla de más de 5 minutos sin nada que hacer.
- Ninguna herida mata sin aviso ni sin tiempo para tratarla. Con la muerte permanente importa más.
- Los remedios son los del juego: no es una guía para curarse de verdad.

**S3:** plantas que curan, vendas y férulas como cosas para fabricar solo si ya sirven para algo; si no, esperan a la S6. La ropa se hace con las mismas partes del cuerpo, para que después proteja y se rasgue donde toca.
**S6:**
- [ ] Las 22 partes, cada una con su estado: herida, dolor, sangrado, infección y lo que tenga puesto.
- [ ] Rasguños, cortes, golpes, quemaduras y fracturas, por espinas, herramientas, fuego, caídas y escalada.
- [ ] Curar: limpiar, vendar, coser, entablillar y descansar.
- [ ] En el panel: las 22 partes, las heridas y curarlas desde el menú.
- [ ] Heridas, vendas y sangre a la vista, sobre la piel o la ropa; el agua lava la sangre.
- [ ] Cojear, no poder usar un brazo, llevarse la mano a la herida; más sed, fiebre y cansancio.
**S7:** mordeduras, y veneno de animales reales.

**Hay que decidir (al empezar la S6):** cuánta sangre se ve, y si una fractura cura en el tiempo que le toca (más de una hora de juego) o más rápido.

### Infecciones y huesos rotos, con números (pedido el 30/12/2026)

> Si a un corte o arañazo no se limpia, tiene 4% de infectase, si es una mordida de un animal tiene 13% de infectarse si no se limpia, si es una laceración 10% si no se limpia, un hueso roto te deja cojo y da espasmos de dolor cuando camina, por lo que hay que hacer una férula o caminar muy despacio y agacharse hace más daño si es en la pierna, con huesos rotos en los brazos hace todos los trabajos más lentos y no puede talar, picar, usar arcos, etc.
> Avísame en qué etapa hacemos todo esto, si es en esta etapa lo hacemos y si es en otra guarda todo este prompt

**Cómo entenderlo:** completa el pedido de las heridas de más arriba; donde se crucen, valen estos números.

| Herida sin limpiar | Se infecta |
|---|---|
| Arañazo o corte | 4 de cada 100 |
| Laceración | 10 de cada 100 |
| Mordida de animal | 13 de cada 100 |

**S6:**
- [ ] Infección de arañazos, cortes y laceraciones con esos números, en un archivo de datos. Al limpiarla a tiempo, no se infecta.
- [ ] La laceración, que es un tipo nuevo: hacerle su dibujo (`src/vista/heridas.ts`) y su renglón en la lista (`males` en `src/datos/ficha.json`).
- [ ] Pierna rota: cojea y le dan espasmos de dolor al caminar. Con férula, o caminando muy despacio, no. Agacharse lastima más.
- [ ] Brazo roto: todos los trabajos más lentos, y no puede talar ni picar.
- [ ] La férula, para fabricar y poner.

**S7:** la mordida de animal con su 13 de cada 100, y no poder usar el arco con un brazo roto.

**Hay que decidir (al empezar la S6):** si la chance es una sola vez por herida (recomendada: se sortea una vez, al pasar unas horas sin limpiarla) o se repite cada día sin limpiar, que termina siendo mucho más alta.

### La luna y la dureza de la noche (pedido el 29/12/2026, mientras se revisaban los movimientos)

> Sistema realista de fases lunares, iluminación nocturna dinámica y dureza de la noche integrado con el pipeline PBR, el ciclo día/noche, el clima y el sistema de sombras ya existente del juego:
>
> - **Ciclo orbital y fases lunares continuas:** simular un ciclo lunar progresivo (luna nueva, creciente, cuarto creciente, gibosa creciente, luna llena, gibosa menguante, cuarto menguante y menguante), con interpolación suave de iluminación, inclinación orbital, libración sutil y variación estacional del arco nocturno.
> - **Luz lunar físicamente coherente con cada fase:** modular la intensidad, el ángulo de incidencia y la temperatura de color de la luz lunar según el porcentaje de iluminación visible (desde ausencia casi total en luna nueva hasta luz fría plateada/azulada en luna llena), respetando la respuesta especular, rugosidad, humedad y subsurface scattering del entorno y personajes.
> - **Integración realista con las sombras del juego:** reutilizar la arquitectura de sombras existente (cascadas, mapas de sombra y filtros) adaptando la longitud, dureza de penumbra y contraste según la fase lunar y la altura de la luna, evitando sombras artificialmente planas, *shadow acne* o *peter-panning* y manteniendo el coste de GPU bajo.
> - **Escala de dureza y oscuridad nocturna:** hacer que las noches sean progresivamente más exigentes según la fase: noches cerradas y opresivas en luna nueva (donde solo destacan brasas, antorchas, linternas o reflejos puntuales), noches de penumbra controlada en cuartos y noches de mayor alcance visual con siluetas nítidas en luna llena.
> - **Atmósfera, halos y oclusión climática:** acoplar la luz lunar a nubes bajas, niebla, lluvia, nieve y humedad ambiental (atenuación realista, halos/coronas tenues en cielos húmedos y ventanas de penumbra absoluta bajo tormentas cerradas), incluyendo eventos raros como eclipses lunares con tinte cobrizo temporal.
> - **Adaptación ocular y lectura diegética:** simular la transición de adaptación de la pupila/visión del jugador al pasar de zonas iluminadas (hogueras, interiores) a la oscuridad exterior, conservando señales sutiles de contorno en objetos cercanos sin romper el realismo ni recurrir a filtros de visión nocturna arcade.
> - **Correlación con supervivencia, fauna y entorno:** vincular la fase lunar y la oscuridad a la navegación sin referencias, el riesgo de tropiezos/caídas en terrenos irregulares, la actividad y agresividad de fauna nocturna, la respuesta fotosensible de flora/hongos y las variaciones de marea en costas y ríos.
> - **Optimización y estabilidad de rendimiento:** controlar la oscuridad mediante curvas de exposición/iluminación global y *ambient occlusion* en lugar de añadir luces dinámicas costosas, sincronizando actualizaciones de sombras con los LODs y el presupuesto de FPS del juego.

**Lo que ya existe:** de noche hay una sola luz con sombra, la de la luna, pero queda quieta y siempre con la misma fuerza (`src/vista/ambiente.ts`, `src/datos/luz.json`). El fuego ya alumbra y la sombra ya se rehace de a poco cuando el sol se mueve: la luna usa el mismo camino, sin luces nuevas.

**Cómo entenderlo:**
- La fase sale de la fecha y la hora, sin guardar nada: misma partida y misma hora, misma luna. La cuenta va en la simulación, porque después la usan los tropiezos, los animales y las mareas; el dibujo solo la lee. Los números, en un archivo de datos.
- La cámara mira desde arriba: el cielo casi no se ve. La luna, los halos y el eclipse se notan en la luz, las sombras, el color y el reflejo en el agua.
- Con luna nueva se tiene que distinguir apenas lo que está al alcance de la mano. En un iPhone al sol o con poco brillo, "casi negro" es negro: probarlo en el teléfono.
- Una noche dura entre 8 y 14 minutos. A oscuras tiene que quedar algo útil para hacer (dormir, fabricar o cocinar junto al fuego), o se cae en la falla de más de 5 minutos sin nada que hacer.

**S3:** antorcha, que hoy no existe. Conviene tenerla antes de las noches cerradas. **Linternas eléctricas, no:** el juego no tiene electricidad (ver `IDEAS.md`).
**S5:** mareas en las costas, y plantas y hongos que reaccionan a la luz de la luna. En un río real la marea se nota solo cerca del mar.
**S6:**
- [ ] Fases, arco de la luna según la estación, y luz, color y sombras según la fase y la altura.
- [ ] Noches más o menos oscuras según la fase, y la vista que se acostumbra de a poco al salir de la luz del fuego.
- [ ] Nubes, niebla, lluvia y tormenta que tapan la luna; halos con humedad; eclipse, raro.
- [ ] Tropezar en lo irregular a oscuras, junto con las caídas que lastiman.
**S7:** animales más activos según la luna y la oscuridad.

**Hay que decidir (al empezar la S6):** cuánto dura el ciclo de la luna, porque el año del juego tiene 28 días y una luna real daría la vuelta entera en poco más de 2; y si la luz de la luna con sus fases se adelanta a una etapa anterior, porque no necesita el clima.

## Etapa S7: animales

- [ ] Habilidades de tala, picar, construcción, pesca, cultivar, puntería y curación, cada una por separado, y el arco: se apunta con el joystick de mirar, se dispara al soltarlo y se cancela con una X arriba del joystick izquierdo (textual en la S3, inventario, segunda tanda). La pestaña ya está, apagada (`habilidades` en `src/datos/ficha.json`). **Hay que decidir** si las que no son de caza se adelantan.
  - Subir de nivel tiene que ser **mucho trabajo**, pedido el 30/12/2026 (textual en la S3, inventario: "no tala un árbol y que te suba la mitad de un nivel, tienen que ser muchos"). Propuesta, con la forma de la curva de [Project Zomboid](https://pindrop.gg/project-zomboid/skills/axe), donde el último nivel solo cuesta más de la cuarta parte de todo: 10 niveles. En tala, árboles para pasar cada uno: 15, 30, 55, 90, 140, 200, 270, 350, 440 y 550 (2.140 en total). Cada nivel ayuda poco (menos golpes, menos cansancio, menos desgaste del hacha) y se nota recién cada dos o tres. Lo que se hizo desde el principio cuenta: el juego ya lo anota (`cuenta`). En SCUM cada nivel cuesta [diez veces el anterior](https://scum.wiki.gg/wiki/Skills): para acá, demasiado.
- [ ] Animales reales para cazar, con carne, cuero y hueso.
- [ ] Algunos peligrosos, como lobos.
- [ ] Idea, sin aprobar todavía: que agachado y despacio lo oigan y lo vean menos. El botón de agacharse ya está (S2).
- [ ] Veneno de plantas para las armas (flora, textual en la S3).
- [ ] Animales más activos de noche según la luna (textual en la S6).
- [ ] Mordeduras que lastiman y pueden infectarse (13 de cada 100 si no se limpian), en la parte del cuerpo donde fue. Con un brazo roto, sin arco (textual en la S6; pedido del metabolismo, en la S1b).

**Hay que decidir:** cómo es la pelea o la forma de evitarla.
- [ ] Los animales pasan por piedras chicas y arbustos, vadean, nadan y hacen ondas igual que el personaje (`Mundo.maleza`, `src/vista/roce.ts` y `src/vista/estela.ts`; pedido textual en la S1a).

## Etapa S8: cultivos y granja

- [ ] Cultivos que cambian de a poco con el suelo, la estación y el clima.
- [ ] Cultivar las especies que ya existen y hacer abono (flora, textual en la S3).
- [ ] Animales de granja.
- [ ] Senderos de carros o caballos, como los de a pie pero un poco más reducidos (textual en la S2). En esta etapa si entran animales de carga; si no, cuando los haya.
