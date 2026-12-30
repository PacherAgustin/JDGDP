# Seguimiento de la especificación S3

Una línea por cada característica de `ESPECIFICACION-S3.md` (apartados 2 a 24): código, etapa donde se hace, estado y texto. Son 607. **No hace falta leerlo entero:** al empezar una etapa, buscar su nombre, por ejemplo `grep '\*\*S3a1\*\*' SEGUIMIENTO-S3.md`.

- **Estados:** No implementada, En desarrollo, Implementada, Implementada parcialmente, Pendiente de pruebas, Verificada.
- **No cuenta como implementada** si es solo un dibujo o una opción de un menú: tiene que funcionar en la simulación y con los demás sistemas.
- **Verificada** es recién cuando la persona dueña la probó en su iPhone.
- La etapa es donde se hace por primera vez. Si depende de algo posterior, se completa ahí y mientras tanto queda "Implementada parcialmente", con la nota de lo que falta.
- Los apartados 1, 25 y 26 no son características sueltas: valen para todas y están resumidos en `PLAN-S3.md`.

**Al 30/12/2026:** 7 implementadas, 21 a medias y 579 sin hacer. Por etapa: S3a1 22, S3a2 16, S3b 37, S3c 26, S3d 14, S3e 32, S3f 8, S3g 39, S3h 21, S3j 32, S3k 26, S3l 27, S3m 33, S3n 18, S4a 34, S4b 49, S5a 7, S5b 14, S5c 32, S6 12, S7a 2, S7b 41, S8a 52, S8b 13.

### 2. HERRAMIENTAS

### 2.1. Categorías de herramientas

El juego debe incluir:

- `2.1-1` **S3a1** · Implementada parcialmente · Herramientas primitivas fabricadas con piedra, madera y hueso. _(Solo el hacha, sin hueso)_
- `2.1-2` **S3a2** · Implementada parcialmente · Herramientas manuales como martillos, hachas y sierras. _(Solo el hacha)_
- `2.1-3` **S3b** · No implementada · Herramientas de construcción.
- `2.1-4` **S8a** · No implementada · Herramientas agrícolas.
- `2.1-5` **S3b** · No implementada · Herramientas de reparación y mantenimiento.
- `2.1-6` **S3b** · No implementada · Herramientas de carpintería.
- `2.1-7` **S5b** · No implementada · Herramientas de minería.
- `2.1-8` **S3g** · No implementada · Herramientas de caza y pesca.
- `2.1-9` **S3a2** · Implementada parcialmente · Herramientas improvisadas fabricadas con materiales encontrados en el entorno. _(El hacha se hace con lo del suelo)_

### 2.2. Obtención y fabricación

- `2.2-1` **S3b** · Implementada parcialmente · El jugador debe poder fabricar herramientas desde cero utilizando materias primas. _(Solo el hacha)_
- `2.2-2` **S3a2** · Implementada parcialmente · También debe poder fabricar herramientas improvisadas sin necesitar obligatoriamente una mesa de trabajo. _(El hacha se hace sin mesa)_
- `2.2-3` **S3b** · No implementada · Cada herramienta debe requerir componentes específicos. Las materias primas deben poder necesitar procesamiento antes de convertirse en componentes utilizables.
- `2.2-4` **S3b** · No implementada · La calidad de una herramienta debe depender de los materiales utilizados.
- `2.2-5` **S3b** · No implementada · Deben existir diferentes diseños y métodos de fabricación para una misma categoría de herramienta.
- `2.2-6` **S3b** · No implementada · Las herramientas deben tener dimensiones, proporciones y pesos físicamente coherentes.

### 2.3. Procesamiento de materiales

El procesamiento debe poder realizarse mediante:

- `2.3-1` **S3b** · No implementada · Trabajo manual utilizando herramientas específicas.
- `2.3-2` **S3b** · No implementada · Estaciones de trabajo.
- `2.3-3` **S3b** · No implementada · Fuego y calor.
- `2.3-4` **S3b** · No implementada · Golpes.
- `2.3-5` **S3b** · No implementada · Cortes.
- `2.3-6` **S3b** · No implementada · Fricción.
- `2.3-7` **S3b** · No implementada · Cada material debe tener sus propios métodos de procesamiento.

### 2.4. Desgaste y mantenimiento

El desgaste de las herramientas debe depender de:

- `2.4-1` **S3a1** · No implementada · El material trabajado.
- `2.4-2` **S3a1** · No implementada · La intensidad del uso.
- `2.4-3` **S3a1** · No implementada · La duración del trabajo.
- `2.4-4` **S3a1** · No implementada · La dureza del material sobre el que se utilizan.
- `2.4-5` **S3b** · No implementada · Cada material de fabricación debe proporcionar una durabilidad diferente.
- `2.4-6` **S3a1** · No implementada · Las herramientas deben perder progresivamente su filo cuando corresponda.
- `2.4-7` **S3a1** · No implementada · Deben poder deteriorarse y romperse completamente.
- `2.4-8` **S3b** · No implementada · El jugador debe poder afilarlas, limpiarlas, lubricarlas y repararlas según sus características.

### 3. MATERIAS PRIMAS Y RECOLECCIÓN

- `3-1` **S3a1** · Implementada parcialmente · El mundo debe contener diferentes materiales naturales con propiedades propias. _(Ramas, piedras, fibras y bayas)_

### 3.1. Materiales disponibles

- `3.1-1` **S3a1** · Implementada parcialmente · Diferentes especies de madera. _(Roble, fresno, álamo y pino se ven distintos, pero dan la misma rama)_
- `3.1-2` **S3b** · No implementada · Piedras de distintas durezas y características.
- `3.1-3` **S5b** · No implementada · Diferentes tipos de metales.
- `3.1-4` **S7b** · No implementada · Huesos, dientes, cuernos y pieles de animales.
- `3.1-5` **S3d** · Implementada parcialmente · Fibras vegetales. _(Solo las de junco)_
- `3.1-6` **S3d** · No implementada · Cuerdas y materiales textiles.
- `3.1-7` **S3e** · No implementada · Arcilla.
- `3.1-8` **S3e** · No implementada · Barro.
- `3.1-9` **S5b** · No implementada · Minerales.
- `3.1-10` **S3e** · No implementada · Otros materiales naturales que requieran tratamientos específicos.
- `3.1-11` **S3a1** · No implementada · Las propiedades de los materiales deben poder cambiar dependiendo de su procesamiento.

### 3.2. Recolección

- `3.2-1` **S3a1** · Implementada · Los materiales deben poder recogerse manualmente directamente del entorno.
- `3.2-2` **S3a1** · Implementada parcialmente · También deben existir herramientas específicas para obtener determinados recursos. _(Solo el hacha, para talar)_
- `3.2-3` **S3a1** · No implementada · La tala de árboles debe ser necesaria para conseguir madera de determinadas dimensiones y características.
- `3.2-4` **S3b** · No implementada · Las piedras deben poder romperse en fragmentos de diferentes tamaños.
- `3.2-5` **S5b** · No implementada · Los minerales deben extraerse del suelo o de formaciones rocosas.
- `3.2-6` **S3a1** · Implementada parcialmente · La disponibilidad de los recursos debe depender de su ubicación y de las condiciones ambientales. _(Depende del lugar, y las bayas de la estación)_

### 4. ÁRBOLES Y PROCESAMIENTO DE MADERA

### 4.1. Tala de árboles

- `4.1-1` **S3a1** · No implementada · Los árboles deben tener un comportamiento físico durante la tala.
- `4.1-2` **S3a1** · No implementada · Su caída debe depender de los cortes realizados y de su inclinación.
- `4.1-3` **S3a1** · No implementada · Las ramas pueden romperse durante la caída.
- `4.1-4` **S3a1** · No implementada · Un árbol puede caer sobre otros objetos y afectarlos físicamente.
- `4.1-5` **S3a1** · No implementada · El tronco debe permanecer en el suelo después de caer.
- `4.1-6` **S3a2** · No implementada · El jugador debe poder cortar las ramas antes de procesar el tronco.
- `4.1-7` **S3a2** · No implementada · El tronco debe poder dividirse en secciones utilizando hachas o sierras.
- `4.1-8` **S3a2** · No implementada · Cada sección debe poder convertirse en tablas, troncos más pequeños o leña.
- `4.1-9` **S3a1** · Implementada · Los árboles deben poder permanecer parcialmente cortados si el jugador interrumpe el trabajo. _(Los golpes dados quedan guardados)_
- `4.1-10` **S3a1** · No implementada · Los troncos deben poder rodar por pendientes o desplazarse cuando reciben impactos.
- `4.1-11` **S3a1** · Implementada parcialmente · Los árboles jóvenes y adultos deben tener tamaños y propiedades diferentes. _(Los más grandes piden más golpes y dan más ramas)_

### 4.2. Crecimiento de árboles

- `4.2-1` **S8a** · No implementada · Cada especie debe tener su propia velocidad de crecimiento.

El crecimiento debe contemplar las etapas:

- `4.2-2` **S8a** · No implementada · Semilla.
- `4.2-3` **S8a** · No implementada · Brote.
- `4.2-4` **S8a** · No implementada · Árbol joven.
- `4.2-5` **S8a** · No implementada · Árbol adulto.
- `4.2-6` **S8a** · No implementada · El crecimiento debe depender de la lluvia, la temperatura, las estaciones y la calidad del suelo.
- `4.2-7` **S8a** · No implementada · Los árboles necesitan espacio para desarrollarse.
- `4.2-8` **S8a** · No implementada · El jugador debe poder plantar semillas y trasplantar árboles jóvenes.
- `4.2-9` **S8a** · No implementada · El crecimiento puede presentar irregularidades según las condiciones ambientales.
- `4.2-10` **S8a** · No implementada · La tala excesiva debe poder producir deforestación y modificar el ecosistema.

### 4.3. Procesamiento de madera

El jugador debe poder:

- `4.3-1` **S3a2** · No implementada · Cortar troncos en secciones de diferentes longitudes.
- `4.3-2` **S3b** · No implementada · Dividir troncos longitudinalmente utilizando hachas y cuñas.
- `4.3-3` **S5c** · No implementada · Convertir troncos en tablas mediante sierras manuales. _(una sierra que corte tablas necesita metal; antes, se parten con cuñas, y la sierra de dientes de piedra, de la S3a2, corta ramas y troncos finos)_
- `4.3-4` **S3b** · No implementada · Fabricar tablones, vigas, listones y piezas de diferentes dimensiones.
- `4.3-5` **S5c** · No implementada · Utilizar aserraderos o estaciones especializadas.
- `4.3-6` **S3a2** · No implementada · Obtener corteza, astillas y aserrín como subproductos. _(corteza y astillas en la S3a2; aserrín cuando haya sierra)_
- `4.3-7` **S3a2** · No implementada · La madera puede deformarse, agrietarse o pudrirse si se almacena incorrectamente.

### 5. MESAS DE TRABAJO Y ESTACIONES DE FABRICACIÓN

### 5.1. Tipos de estaciones

- `5.1-1` **S3b** · No implementada · Deben existir diferentes mesas y estaciones especializadas según la profesión o actividad.
- `5.1-2` **S3a2** · No implementada · Las estaciones deben construirse manualmente utilizando piezas individuales.
- `5.1-3` **S3b** · No implementada · Su funcionamiento puede requerir herramientas específicas.
- `5.1-4` **S3a2** · No implementada · Deben colocarse sobre superficies estables.
- `5.1-5` **S4a** · No implementada · Pueden instalarse tanto en interiores como en exteriores.
- `5.1-6` **S3b** · No implementada · El jugador debe poder mejorarlas agregando componentes adicionales.
- `5.1-7` **S3b** · No implementada · Deben poder transportarse o desmontarse.
- `5.1-8` **S3b** · No implementada · Cada estación debe tener una capacidad que limite el tamaño de los objetos que se pueden fabricar o procesar.

También deben existir estaciones especializadas como:

- `5.1-9` **S3e** · No implementada · Hornos.
- `5.1-10` **S5c** · No implementada · Yunques.
- `5.1-11` **S5c** · No implementada · Aserraderos.
- `5.1-12` **S3n** · No implementada · Molinos.
- `5.1-13` **S3b** · No implementada · Otras instalaciones necesarias para los diferentes procesos productivos.

### 5.2. Interacción física

- `5.2-1` **S3a2** · No implementada · La fabricación debe ser física y no limitarse a pulsar un botón.

El jugador debe poder:

- `5.2-2` **S3a2** · No implementada · Colocar cada material físicamente sobre la mesa.
- `5.2-3` **S3a2** · No implementada · Utilizar herramientas directamente sobre los materiales.
- `5.2-4` **S3b** · No implementada · Mover, rotar y acomodar objetos manualmente.
- `5.2-5` **S3a2** · No implementada · Encajar piezas físicamente para construir componentes.
- `5.2-6` **S3b** · No implementada · Dejar herramientas sobre las mesas cuando las suelta.
- `5.2-7` **S3b** · No implementada · Utilizar una interfaz de interacción diferente según cada estación.
- `5.2-8` **S3a2** · No implementada · Realizar movimientos y acciones específicas durante la fabricación.
- `5.2-9` **S3b** · Implementada parcialmente · Dejar trabajos incompletos y continuarlos posteriormente. _(Las obras quedan a medias y se siguen; no hay mesas)_

### 6. PESCA

- `6-1` **S3g** · No implementada · El sistema de pesca debe ofrecer diferentes métodos y equipos.

### 6.1. Métodos y herramientas

- `6.1-1` **S3g** · No implementada · Cañas de pescar con carrete.
- `6.1-2` **S3g** · No implementada · Cañas artesanales de madera.
- `6.1-3` **S3h** · No implementada · Redes de pesca.
- `6.1-4` **S3g** · No implementada · Arpones.
- `6.1-5` **S3h** · No implementada · Trampas para peces.
- `6.1-6` **S3h** · No implementada · Nasas y cestas de pesca.
- `6.1-7` **S3g** · No implementada · Fabricación de anzuelos, líneas y accesorios.
- `6.1-8` **S3g** · No implementada · Los peces deben tener comportamientos diferentes según su especie.
- `6.1-9` **S3g** · No implementada · La pesca debe depender de las condiciones meteorológicas, la hora y la estación.
- `6.1-10` **S3g** · No implementada · Los peces deben poder escapar cuando el equipo se utiliza incorrectamente.

### 6.2. Ecología y comportamiento de los peces

- `6.2-1` **S3g** · No implementada · Cada especie debe tener zonas de hábitat específicas.
- `6.2-2` **S3g** · No implementada · Los peces pueden desplazarse en cardúmenes.
- `6.2-3` **S3g** · No implementada · Deben reaccionar a movimientos y ruidos dentro del agua.
- `6.2-4` **S3g** · No implementada · Pueden esconderse cuando detectan la presencia del jugador.
- `6.2-5` **S3g** · No implementada · Cada especie debe tener horarios de mayor actividad.
- `6.2-6` **S3g** · No implementada · La temperatura y profundidad del agua deben afectar su comportamiento.
- `6.2-7` **S3g** · No implementada · Los peces deben tener diferentes tamaños y pesos.
- `6.2-8` **S3g** · No implementada · Cada especie puede preferir cebos diferentes.
- `6.2-9` **S3h** · No implementada · La sobrepesca debe poder reducir las poblaciones.
- `6.2-10` **S3h** · No implementada · Los peces deben reproducirse y las poblaciones deben poder recuperarse.

### 6.3. Pesca con caña

- `6.3-1` **S3g** · No implementada · El jugador debe detectar cuándo un pez está mordiendo el anzuelo.
- `6.3-2` **S3g** · No implementada · Debe realizar movimientos adecuados para engancharlo.
- `6.3-3` **S3g** · No implementada · El pez debe luchar y tirar de la línea durante la captura.
- `6.3-4` **S3g** · No implementada · El jugador debe controlar la tensión para evitar que la línea se rompa.
- `6.3-5` **S3g** · No implementada · El carrete y la caña deben tener límites físicos de resistencia.
- `6.3-6` **S3g** · No implementada · El tamaño y la fuerza del pez deben modificar la dificultad.
- `6.3-7` **S3g** · No implementada · Los errores pueden provocar la pérdida del pez.

### 6.4. Pesca con redes

- `6.4-1` **S3h** · No implementada · Las redes pueden fabricarse utilizando fibras naturales y cuerdas.
- `6.4-2` **S3h** · No implementada · El tamaño de la red debe determinar qué peces pueden quedar atrapados.
- `6.4-3` **S3h** · No implementada · El jugador debe colocar físicamente las redes en el agua.
- `6.4-4` **S3h** · No implementada · Las corrientes pueden desplazarlas o deformarlas.
- `6.4-5` **S3h** · No implementada · Los peces deben quedar atrapados al atravesarlas.
- `6.4-6` **S3h** · No implementada · El jugador debe revisar las redes periódicamente.
- `6.4-7` **S3h** · No implementada · Una red puede capturar varias especies y tamaños simultáneamente.
- `6.4-8` **S3h** · No implementada · La ubicación y profundidad deben influir en la cantidad de capturas.

### 6.5. Trampas y nasas

- `6.5-1` **S3h** · No implementada · Pueden fabricarse con madera, ramas, piedras y fibras naturales.
- `6.5-2` **S3h** · No implementada · El jugador puede colocar cebos en su interior.
- `6.5-3` **S3h** · No implementada · Cada especie debe tener diferentes probabilidades de entrar.
- `6.5-4` **S3h** · No implementada · La ubicación debe ser estratégica.
- `6.5-5` **S3h** · No implementada · La profundidad y la corriente deben afectar su funcionamiento.
- `6.5-6` **S3h** · No implementada · Las trampas deben poder capturar peces mientras el jugador realiza otras actividades.
- `6.5-7` **S3h** · No implementada · Deben revisarse, limpiarse y repararse periódicamente.

### 6.6. Pesca con arpón

- `6.6-1` **S3g** · No implementada · El jugador debe apuntar manualmente a los peces.
- `6.6-2` **S3g** · No implementada · El alcance depende del diseño y los materiales del arpón.
- `6.6-3` **S3g** · No implementada · El agua debe afectar la visibilidad y la trayectoria del arpón.
- `6.6-4` **S3g** · No implementada · Cada especie debe tener velocidades y movimientos propios.
- `6.6-5` **S3g** · No implementada · El tamaño del pez debe influir en la dificultad para sujetarlo y sacarlo del agua.
- `6.6-6` **S3g** · No implementada · Los arpones pueden romperse o perderse.

### 6.7. Procesamiento de peces

- `6.7-1` **S3g** · No implementada · Los peces pueden continuar moviéndose durante un tiempo después de salir del agua.

El jugador debe poder:

- `6.7-2` **S3g** · No implementada · Cortar filetes y porciones.
- `6.7-3` **S3g** · No implementada · Retirar escamas.
- `6.7-4` **S3g** · No implementada · Retirar piel.
- `6.7-5` **S3g** · No implementada · Separar cabeza y espinas.
- `6.7-6` **S3g** · No implementada · Aprovechar los restos como cebos, fertilizantes u otros productos.
- `6.7-7` **S3g** · No implementada · Los peces deben deteriorarse con el paso del tiempo.
- `6.7-8` **S3g** · No implementada · La temperatura ambiental debe modificar la velocidad de descomposición.
- `6.7-9` **S3g** · No implementada · El pescado debe poder conservarse mediante secado, ahumado y salado.

### 7. AGRICULTURA

### 7.1. Herramientas agrícolas

El jugador debe poder fabricar:

- `7.1-1` **S8a** · No implementada · Azadas.
- `7.1-2` **S8a** · No implementada · Palas.
- `7.1-3` **S8a** · No implementada · Rastrillos.
- `7.1-4` **S8a** · No implementada · Hoces.
- `7.1-5` **S8a** · No implementada · Herramientas improvisadas.
- `7.1-6` **S8a** · No implementada · Herramientas especializadas para plantar, cosechar y mantener cultivos.
- `7.1-7` **S8a** · No implementada · Cada herramienta debe tener materiales, dimensiones y pesos propios.
- `7.1-8` **S8a** · No implementada · El terreno debe ofrecer diferentes resistencias según su composición y humedad.
- `7.1-9` **S8a** · No implementada · Las herramientas deben servir para preparar y remover el suelo.
- `7.1-10` **S8a** · No implementada · Su desgaste debe depender del tipo de suelo y de la intensidad de uso.
- `7.1-11` **S8a** · No implementada · Algunas deben tener mangos de madera reemplazables.
- `7.1-12` **S8a** · No implementada · El jugador debe poder repararlas y afilarlas.
- `7.1-13` **S8a** · No implementada · La utilización debe incluir movimientos físicos.

### 7.2. Preparación del suelo

- `7.2-1` **S8a** · No implementada · El jugador debe poder retirar piedras, raíces, malezas y otros obstáculos.
- `7.2-2` **S8a** · No implementada · El suelo debe removerse utilizando herramientas.
- `7.2-3` **S8a** · No implementada · La humedad debe modificar la facilidad de trabajo.
- `7.2-4` **S8a** · No implementada · Deben poder prepararse parcelas de diferentes tamaños y formas.
- `7.2-5` **S8a** · No implementada · Los fertilizantes naturales deben mejorar la fertilidad.

### 7.3. Plantación y crecimiento

- `7.3-1` **S8a** · No implementada · Cada cultivo debe requerir semillas específicas.
- `7.3-2` **S8a** · No implementada · Las semillas pueden obtenerse de plantas maduras o encontrarse en el entorno.
- `7.3-3` **S8a** · No implementada · El jugador debe colocar manualmente las semillas en el suelo.
- `7.3-4` **S8a** · No implementada · Cada cultivo debe tener un tiempo de crecimiento diferente.
- `7.3-5` **S8a** · No implementada · Las estaciones y la temperatura deben determinar qué cultivos pueden crecer.
- `7.3-6` **S8a** · No implementada · El jugador debe poder observar visualmente las distintas etapas de crecimiento.
- `7.3-7` **S8a** · No implementada · Las plantas pueden sufrir enfermedades y ataques de insectos o animales.

### 7.4. Riego

- `7.4-1` **S3e** · No implementada · El jugador debe poder transportar agua manualmente.
- `7.4-2` **S3e** · No implementada · Se deben poder utilizar cubos, recipientes y regaderas.
- `7.4-3` **S8a** · No implementada · Se deben poder construir canales de irrigación mediante zanjas.
- `7.4-4` **S8a** · No implementada · La cantidad de agua debe influir en el crecimiento.
- `7.4-5` **S8a** · No implementada · La lluvia debe regar naturalmente los cultivos.
- `7.4-6` **S8a** · No implementada · El suelo debe conservar humedad durante cierto tiempo.
- `7.4-7` **S8a** · No implementada · Deben poder construirse sistemas automáticos de riego por gravedad.

### 7.5. Cosecha

- `7.5-1` **S8a** · No implementada · El jugador debe identificar cuándo los cultivos están maduros.
- `7.5-2` **S8a** · No implementada · La cantidad de productos obtenidos debe variar según las condiciones de crecimiento.
- `7.5-3` **S8a** · No implementada · Algunos cultivos deben permitir varias cosechas antes de morir.
- `7.5-4` **S8a** · No implementada · Se deben poder recuperar semillas durante la cosecha.
- `7.5-5` **S8a** · No implementada · Los productos deben transportarse físicamente.
- `7.5-6` **S3f** · No implementada · Los alimentos cosechados deben deteriorarse con el tiempo.

### 7.6. Procesamiento de alimentos

- `7.6-1` **S3f** · No implementada · Los productos pueden lavarse y limpiarse antes de consumirlos.
- `7.6-2` **S3f** · No implementada · Las mesas de trabajo pueden utilizarse para procesar alimentos.
- `7.6-3` **S3f** · No implementada · Deben existir herramientas específicas para cocinar y procesar.
- `7.6-4` **S3f** · No implementada · Algunos alimentos deben cocinarse antes de consumirse.
- `7.6-5` **S3f** · No implementada · Se deben poder secar frutas, verduras, semillas y otros productos.
- `7.6-6` **S8a** · No implementada · Los cultivos pueden convertirse en harina mediante molinos.
- `7.6-7` **S3f** · No implementada · Se deben poder extraer aceites, jugos y derivados.
- `7.6-8` **S8a** · No implementada · Los residuos pueden utilizarse para compost o alimentación animal.
- `7.6-9` **S3f** · No implementada · Cada proceso debe requerir tiempo, herramientas y acciones físicas.

### 8. MOLINOS Y MAQUINARIA

- `8-1` **S3n** · No implementada · El jugador debe poder construir molinos manuales utilizando madera y piedra.
- `8-2` **S3n** · No implementada · Los materiales deben introducirse físicamente en las máquinas.
- `8-3` **S3n** · No implementada · Deben existir mecanismos accionados mediante fuerza manual, como manivelas y palancas.
- `8-4` **S3n** · No implementada · También deben poder construirse mecanismos impulsados por agua y viento.
- `8-5` **S3n** · No implementada · Cada máquina debe tener una capacidad máxima de procesamiento.
- `8-6` **S3n** · No implementada · Los procesos deben requerir tiempo y producir subproductos.
- `8-7` **S3n** · No implementada · Las máquinas deben poder mejorarse utilizando componentes más resistentes o eficientes.

### 9. MINERÍA Y EXTRACCIÓN DE MINERALES

- `9-1` **S3b** · No implementada · El jugador debe poder fabricar picos, cinceles, martillos y otras herramientas de minería.
- `9-2` **S3b** · No implementada · Cada roca y mineral debe tener una dureza diferente.
- `9-3` **S3b** · No implementada · La extracción debe realizarse mediante golpes manuales.
- `9-4` **S3b** · No implementada · Los golpes deben producir grietas y fracturas progresivas.
- `9-5` **S3b** · No implementada · Deben obtenerse fragmentos de diferentes tamaños.
- `9-6` **S5b** · No implementada · Se deben poder construir túneles y galerías de extracción. _(contradice "no hay túneles": hay que decidir)_
- `9-7` **S3b** · No implementada · Las herramientas deben desgastarse según la dureza del material.

### 9.1. Distribución de recursos

- `9.1-1` **S5b** · No implementada · Deben existir minerales raros que requieran excavaciones profundas. _(depende de lo de los túneles)_
- `9.1-2` **S5b** · No implementada · Los depósitos y vetas deben distribuirse por diferentes zonas del mundo.
- `9.1-3` **S5b** · No implementada · Los minerales pueden aparecer mezclados con otros materiales.
- `9.1-4` **S5b** · No implementada · El jugador debe poder descubrir cuevas naturales durante las excavaciones. _(depende de lo de los túneles)_
- `9.1-5` **S3l** · No implementada · El transporte de minerales extraídos debe poder realizarse mediante carretillas y otros sistemas manuales.
- `9.1-6` **S5b** · No implementada · Los minerales deben procesarse antes de poder utilizarse.

### 9.2. Procesamiento mineral

- `9.2-1` **S5b** · No implementada · Los minerales deben poder separarse de las rocas mediante lavado con agua.
- `9.2-2` **S5b** · No implementada · Determinados minerales deben poder fundirse utilizando hornos.
- `9.2-3` **S5b** · No implementada · La temperatura debe controlarse durante la fundición.
- `9.2-4` **S5b** · No implementada · Los procesos deben requerir tiempo, herramientas y trabajo físico.

### 10. METALURGIA Y FORJA

### 10.1. Fabricación de metales

- `10.1-1` **S5c** · No implementada · El jugador debe poder verter metales fundidos en moldes de diferentes formas.
- `10.1-2` **S5c** · No implementada · Deben poder fabricarse lingotes de diferentes tamaños y pesos.
- `10.1-3` **S5c** · No implementada · El metal debe calentarse y golpearse sobre un yunque.
- `10.1-4` **S5c** · No implementada · El jugador debe poder fabricar herramientas manualmente.
- `10.1-5` **S5c** · No implementada · Deben poder producirse piezas mediante moldes.
- `10.1-6` **S5c** · No implementada · El trabajo del metal debe realizarse mediante movimientos físicos.

### 10.2. Forja

- `10.2-1` **S5c** · No implementada · El metal debe calentarse hasta alcanzar una temperatura adecuada.
- `10.2-2` **S5c** · No implementada · Los golpes del martillo deben modificar físicamente su forma.
- `10.2-3` **S5c** · No implementada · Deben poder fabricarse herramientas con diferentes perfiles y geometrías.
- `10.2-4` **S5c** · No implementada · Algunas piezas pueden requerir varios ciclos de calentamiento y forjado.
- `10.2-5` **S5c** · No implementada · El metal debe enfriarse progresivamente durante el trabajo.
- `10.2-6` **S5c** · No implementada · Se deben utilizar tenazas para sujetar y girar las piezas calientes.
- `10.2-7` **S5c** · No implementada · Las herramientas de forja deben desgastarse y romperse.

### 10.3. Fabricación y acabado

Se deben poder fabricar:

- `10.3-1` **S5c** · No implementada · Hojas metálicas para cuchillos.
- `10.3-2` **S5c** · No implementada · Hojas para hachas.
- `10.3-3` **S5c** · No implementada · Puntas.
- `10.3-4` **S5c** · No implementada · Clavos.
- `10.3-5` **S5c** · No implementada · Tornillos.
- `10.3-6` **S5c** · No implementada · Componentes pequeños.
- `10.3-7` **S5c** · No implementada · Se deben poder perforar piezas metálicas.
- `10.3-8` **S5c** · No implementada · Las herramientas deben poder afilarse utilizando piedras abrasivas.
- `10.3-9` **S5c** · No implementada · Cada técnica debe requerir herramientas y temperaturas diferentes.

### 10.4. Uniones y ensamblajes metálicos

- `10.4-1` **S5c** · No implementada · Deben poder fabricarse bisagras y articulaciones móviles.
- `10.4-2` **S5c** · No implementada · Se deben poder utilizar tornillos y tuercas para ensamblar componentes.
- `10.4-3` **S5c** · No implementada · Los componentes metálicos deben poder desmontarse y reutilizarse.

### 11. CERÁMICA, ARCILLA Y VIDRIO

### 11.1. Obtención y preparación

- `11.1-1` **S3e** · No implementada · El jugador debe recolectar diferentes tipos y calidades de arcilla.
- `11.1-2` **S3e** · No implementada · La arcilla debe amasarse y prepararse antes de utilizarse.

### 11.2. Fabricación

Se deben poder fabricar:

- `11.2-1` **S3e** · No implementada · Recipientes.
- `11.2-2` **S3e** · No implementada · Platos.
- `11.2-3` **S3e** · No implementada · Ollas.
- `11.2-4` **S3e** · No implementada · Vasijas.
- `11.2-5` **S3e** · No implementada · Utensilios de cocina.
- `11.2-6` **S3e** · No implementada · Ladrillos de arcilla.
- `11.2-7` **S4a** · No implementada · Tejas de cerámica.
- `11.2-8` **S3n** · No implementada · Tuberías.
- `11.2-9` **S3n** · No implementada · Conductos de agua.
- `11.2-10` **S8a** · No implementada · Macetas.
- `11.2-11` **S3e** · No implementada · Filtros cerámicos para purificar agua.
- `11.2-12` **S5c** · No implementada · Ladrillos refractarios para hornos.
- `11.2-13` **S3e** · No implementada · Los objetos pueden moldearse manualmente o mediante tornos de alfarería.
- `11.2-14` **S3e** · No implementada · Deben existir hornos cerámicos de diferentes capacidades.

### 11.3. Secado y cocción

- `11.3-1` **S3e** · No implementada · Los objetos deben poder secarse al sol o en espacios protegidos.
- `11.3-2` **S3e** · No implementada · El jugador debe introducirlos y retirarlos físicamente de los hornos.
- `11.3-3` **S3e** · No implementada · Los hornos deben necesitar combustible para alcanzar temperaturas elevadas.
- `11.3-4` **S3e** · No implementada · Los recipientes deben poder contener líquidos sin presentar filtraciones.

### 12. FIBRAS, CUERDAS Y TEXTILES

### 12.1. Obtención de fibras

- `12.1-1` **S3d** · Implementada parcialmente · Se deben poder recolectar fibras de plantas, cortezas y fuentes naturales. _(Solo juncos)_
- `12.1-2` **S8b** · No implementada · También deben obtenerse fibras animales, como lana y pelo.

### 12.2. Fabricación

El jugador debe poder:

- `12.2-1` **S3d** · No implementada · Fabricar cuerdas de diferentes grosores y resistencias.
- `12.2-2` **S3d** · No implementada · Construir telares manuales.
- `12.2-3` **S3d** · No implementada · Producir telas mediante entrelazado de fibras.
- `12.2-4` **S3d** · No implementada · Fabricar cestas y recipientes vegetales.
- `12.2-5` **S3h** · No implementada · Fabricar redes de pesca y transporte.
- `12.2-6` **S3d** · No implementada · Hilar fibras manualmente para obtener hilos.
- `12.2-7` **S3j** · No implementada · Teñir fibras y telas utilizando pigmentos naturales.
- `12.2-8` **S3j** · No implementada · Fabricar telas gruesas para abrigos y mantas.
- `12.2-9` **S3d** · No implementada · Fabricar telas resistentes para bolsas y mochilas.
- `12.2-10` **S3d** · No implementada · Fabricar alfombras y tapetes.
- `12.2-11` **S3j** · No implementada · Coser piezas de tela utilizando agujas e hilos.
- `12.2-12` **S3j** · No implementada · Los colores obtenidos mediante tintes naturales pueden variar según las plantas, minerales y materiales utilizados.

### 12.3. Productos textiles

Se deben poder fabricar:

- `12.3-1` **S3d** · No implementada · Bolsas y sacos.
- `12.3-2` **S3d** · No implementada · Mochilas con compartimentos y correas.
- `12.3-3` **S5a** · No implementada · Cuerdas de escalada.
- `12.3-4` **S3d** · No implementada · Sistemas de sujeción.
- `12.3-5` **S6** · No implementada · Tiendas de campaña con telas impermeabilizadas.
- `12.3-6` **S4b** · No implementada · Colchones.
- `12.3-7` **S4b** · No implementada · Almohadas rellenas de fibras naturales.
- `12.3-8` **S4b** · No implementada · Cortinas.
- `12.3-9` **S4b** · No implementada · Separadores de ambientes.
- `12.3-10` **S6** · No implementada · Vendajes textiles.
- `12.3-11` **S3d** · No implementada · Filtros de tela para separar partículas.

### 13. PIELES, CUEROS Y MATERIALES ANIMALES

### 13.1. Procesamiento de pieles

- `13.1-1` **S7b** · No implementada · El jugador debe poder obtener pieles de diferentes animales.
- `13.1-2` **S7b** · No implementada · Las pieles deben limpiarse y prepararse antes del procesamiento.
- `13.1-3` **S7b** · No implementada · Deben poder secarse mediante exposición controlada al aire.
- `13.1-4` **S7b** · No implementada · Se deben poder curtir utilizando cortezas, taninos y otros materiales naturales.
- `13.1-5` **S7b** · No implementada · Las pieles pueden deteriorarse si no se procesan o almacenan correctamente.

### 13.2. Productos de cuero

Se deben poder fabricar:

- `13.2-1` **S7b** · No implementada · Prendas.
- `13.2-2` **S7b** · No implementada · Botas.
- `13.2-3` **S7b** · No implementada · Cinturones.
- `13.2-4` **S7b** · No implementada · Bolsos.
- `13.2-5` **S7b** · No implementada · Contenedores impermeables.
- `13.2-6` **S7b** · No implementada · Bolsas resistentes al agua.
- `13.2-7` **S7b** · No implementada · El jugador debe poder perforar los bordes de las piezas para facilitar su costura.
- `13.2-8` **S7b** · No implementada · Las piezas deben unirse mediante costuras utilizando tendones, fibras o hilos.
- `13.2-9` **S7b** · No implementada · Se deben poder cortar tiras largas de cuero.
- `13.2-10` **S7b** · No implementada · Los agujeros y desgarros deben repararse mediante parches y costuras.

### 13.3. Huesos, cuernos, dientes y tendones

Se deben poder fabricar:

- `13.3-1` **S7b** · No implementada · Agujas de costura con huesos.
- `13.3-2` **S7b** · No implementada · Botones.
- `13.3-3` **S7b** · No implementada · Broches.
- `13.3-4` **S7b** · No implementada · Cierres.
- `13.3-5` **S7b** · No implementada · Mangos para herramientas.
- `13.3-6` **S7b** · No implementada · Anzuelos.
- `13.3-7` **S7b** · No implementada · Puntas.
- `13.3-8` **S7b** · No implementada · Adornos.
- `13.3-9` **S7b** · No implementada · Cuerdas resistentes utilizando tendones.
- `13.3-10` **S7a** · No implementada · Arcos y componentes de arcos.
- `13.3-11` **S7b** · No implementada · Recipientes y herramientas de cuerno.
- `13.3-12` **S7b** · No implementada · Los huesos deben poder cortarse, perforarse, pulirse y afilarse.
- `13.3-13` **S7b** · No implementada · Los dientes pueden convertirse en puntas de corte y herramientas pequeñas.
- `13.3-14` **S7b** · No implementada · Los restos animales deben poder almacenarse para utilizarlos posteriormente.
- `13.3-15` **S7b** · No implementada · Cada especie debe proporcionar materiales con diferentes propiedades y resistencias.
- `13.3-16` **S7b** · No implementada · Se deben poder combinar huesos, cuernos, dientes y tendones para crear objetos compuestos.

También deben poder fabricarse:

- `13.3-17` **S7b** · No implementada · Herramientas de corte combinando dientes y mangos de madera.
- `13.3-18` **S7b** · No implementada · Agujas grandes y punzones para trabajar cuero grueso.
- `13.3-19` **S7b** · No implementada · Mangos y empuñaduras ergonómicas.
- `13.3-20` **S7b** · No implementada · Objetos compuestos desmontables para recuperar sus materiales.
- `13.3-21` **S7b** · No implementada · Los tendones deben poder utilizarse para atar vigas, postes y estructuras.
- `13.3-22` **S7b** · No implementada · El pelo animal y la lana deben poder utilizarse como aislantes térmicos.

### 14. ROPA Y VESTIMENTA

- `14-1` **S3j** · No implementada · La ropa debe tener un sistema de fabricación, equipamiento y desgaste propio.
- `14-2` **S3j** · No implementada · Cada prenda debe tener materiales, peso y resistencia específicos.
- `14-3` **S3j** · No implementada · Se deben poder fabricar prendas utilizando pieles, fibras, telas y otros materiales.
- `14-4` **S3j** · No implementada · El jugador debe cortar, coser y ensamblar las prendas manualmente.
- `14-5` **S3j** · No implementada · Cada prenda debe ocupar espacios específicos del cuerpo.
- `14-6` **S3j** · No implementada · Se deben poder combinar varias capas de ropa.

La ropa debe proteger contra:

- `14-7` **S3j** · No implementada · Frío.
- `14-8` **S3j** · No implementada · Calor.
- `14-9` **S6** · No implementada · Lluvia.
- `14-10` **S3j** · No implementada · Viento.
- `14-11` **S3j** · No implementada · Las prendas pueden mojarse, ensuciarse y deteriorarse.
- `14-12` **S3j** · No implementada · Los desgarros deben afectar zonas específicas.
- `14-13` **S3j** · No implementada · Se deben poder reparar utilizando agujas, hilos y materiales compatibles.

### 14.1. Calzado

Deben existir:

- `14.1-1` **S7b** · No implementada · Botas.
- `14.1-2` **S3j** · No implementada · Zapatos.
- `14.1-3` **S3j** · No implementada · Sandalias.
- `14.1-4` **S3j** · No implementada · Calzado improvisado.
- `14.1-5` **S3j** · No implementada · Cada tipo debe tener una suela y construcción diferentes.
- `14.1-6` **S3j** · No implementada · El calzado puede mojarse y necesita tiempo para secarse.
- `14.1-7` **S3j** · No implementada · Las botas deben proteger contra piedras, espinas y superficies peligrosas.
- `14.1-8` **S3j** · No implementada · El calzado debe influir en el ruido producido al caminar.
- `14.1-9` **S3j** · No implementada · También debe modificar la velocidad y resistencia al desplazamiento.
- `14.1-10` **S3j** · No implementada · Las suelas pueden fabricarse con cuero, madera y otros materiales.
- `14.1-11` **S3j** · No implementada · Se deben poder reemplazar individualmente las suelas y otras partes.
- `14.1-12` **S3j** · Implementada parcialmente · El jugador debe poder caminar descalzo, pero asumiendo los riesgos del terreno. _(Anda descalzo, sin riesgos)_

### 14.2. Fabricación de prendas

- `14.2-1` **S3j** · No implementada · El jugador debe poder crear prendas sin patrones predeterminados cuando tenga los conocimientos necesarios.
- `14.2-2` **S3j** · No implementada · Los materiales deben cortarse con herramientas adecuadas.
- `14.2-3` **S3j** · No implementada · Las costuras deben realizarse manualmente utilizando aguja e hilo.
- `14.2-4` **S3j** · No implementada · Algunas prendas deben requerir mesas de trabajo específicas.
- `14.2-5` **S3j** · No implementada · También deben poder fabricarse prendas improvisadas sin mesa de trabajo.

### 15. FUEGO, ILUMINACIÓN Y HORNOS

### 15.1. Fuentes de iluminación

Deben existir:

- `15.1-1` **S3c** · No implementada · Antorchas fabricadas con madera, fibras y materiales combustibles.
- `15.1-2` **S7b** · No implementada · Velas fabricadas con grasa animal o ceras naturales.
- `15.1-3` **S8a** · No implementada · Lámparas de aceite con recipientes de arcilla, piedra o metal.
- `15.1-4` **S6** · No implementada · Faroles que protejan la llama del viento y la lluvia.
- `15.1-5` **S3c** · Implementada · Fogatas para iluminación exterior. _(La fogata)_
- `15.1-6` **S4b** · No implementada · Sistemas de iluminación colgantes para interiores.
- `15.1-7` **S3c** · No implementada · La iluminación debe disminuir progresivamente cuando se consume el combustible.
- `15.1-8` **S3c** · No implementada · El viento y la lluvia pueden afectar o apagar las fuentes de luz.
- `15.1-9` **S3c** · Implementada parcialmente · Las fuentes luminosas deben producir humo, calor y otros efectos físicos. _(Calor en la simulación; el humo es solo dibujo)_

### 15.2. Fabricación de iluminación

- `15.2-1` **S3c** · No implementada · Las antorchas deben poder fabricarse con diferentes maderas y combustibles.
- `15.2-2` **S7b** · No implementada · Las velas deben utilizar moldes para controlar su forma y tamaño.
- `15.2-3` **S8a** · No implementada · Las lámparas de aceite deben rellenarse manualmente.
- `15.2-4` **S8a** · No implementada · Se deben poder fabricar distintos aceites a partir de grasas y recursos naturales.
- `15.2-5` **S3c** · No implementada · Las mechas pueden fabricarse con fibras vegetales o telas.
- `15.2-6` **S4b** · No implementada · Se deben poder fabricar soportes, candelabros y bases para las fuentes de iluminación.

### 15.3. Comportamiento de la luz y las llamas

- `15.3-1` **S3c** · No implementada · La intensidad de iluminación debe depender del tamaño e intensidad de la llama.
- `15.3-2` **S3c** · No implementada · Cada fuente debe iluminar una distancia diferente según su diseño.
- `15.3-3` **S3c** · No implementada · Los objetos deben proyectar sombras según la posición de la fuente de luz.
- `15.3-4` **S3c** · Implementada parcialmente · Las llamas deben producir iluminación irregular y parpadeante. _(La llama se mueve; no ilumina de verdad lo de alrededor)_
- `15.3-5` **S4b** · No implementada · El humo puede acumularse en habitaciones mal ventiladas.
- `15.3-6` **S4b** · No implementada · Las fuentes de luz pueden provocar incendios al entrar en contacto con materiales combustibles.
- `15.3-7` **S7a** · No implementada · Algunas criaturas pueden reaccionar a la luz durante la noche.
- `15.3-8` **S5c** · No implementada · La luz debe reflejarse sobre agua, metal y vidrio.
- `15.3-9` **S3c** · No implementada · Cada combustible debe producir diferentes cantidades de calor.
- `15.3-10` **S6** · No implementada · La iluminación debe verse afectada por lluvia, viento y ventilación.

### 15.4. Física del fuego

- `15.4-1` **S3c** · No implementada · Las llamas deben inclinarse según la dirección e intensidad del viento.
- `15.4-2` **S3c** · No implementada · Pueden disminuir cuando queda poco combustible.
- `15.4-3` **S4b** · No implementada · Pueden apagarse por falta de oxígeno.
- `15.4-4` **S4b** · No implementada · El fuego puede propagarse entre materiales combustibles cercanos.
- `15.4-5` **S3c** · No implementada · Diferentes combustibles deben proporcionar diferentes duraciones de combustión.
- `15.4-6` **S3c** · No implementada · Las brasas deben conservar calor después de desaparecer las llamas.
- `15.4-7` **S4b** · No implementada · El tamaño de la llama debe cambiar según la disponibilidad de oxígeno.
- `15.4-8` **S3c** · No implementada · Las fuentes de fuego pueden producir chispas.
- `15.4-9` **S3c** · Implementada parcialmente · El jugador debe poder regular la intensidad agregando o retirando combustible. _(Se agrega leña, no se saca)_

### 15.5. Encendido y control

El jugador debe poder iniciar fuego mediante:

- `15.5-1` **S3c** · No implementada · Fricción entre piezas de madera.
- `15.5-2` **S3c** · No implementada · Pedernal y materiales capaces de producir chispas.
- `15.5-3` **S3c** · No implementada · Preparación de nidos de fibras secas para facilitar el encendido.
- `15.5-4` **S3c** · No implementada · Debe proteger la llama inicial hasta que se estabilice.
- `15.5-5` **S4b** · No implementada · Se deben poder construir chimeneas para evacuar humo.
- `15.5-6` **S3c** · No implementada · El fuego debe poder apagarse manualmente utilizando agua, tierra o arena.

### 15.6. Fogones y hornos

Se deben poder construir:

- `15.6-1` **S3c** · Implementada · Fogones directamente sobre el suelo. _(La fogata)_
- `15.6-2` **S3e** · No implementada · Fogones elevados con piedra y barro.
- `15.6-3` **S3c** · Implementada · Fogatas rodeadas de piedras. _(La fogata)_
- `15.6-4` **S3e** · No implementada · Hornos cerrados de barro.
- `15.6-5` **S3e** · No implementada · Hornos de piedra con cámaras de combustión.
- `15.6-6` **S3c** · No implementada · Braseros portátiles.
- `15.6-7` **S4b** · No implementada · Chimeneas interiores.
- `15.6-8` **S3e** · No implementada · Hornos especializados para cerámica, metalurgia y fabricación de materiales.
- `15.6-9` **S3e** · No implementada · Las paredes de barro y piedra deben acumular calor y liberarlo progresivamente.
- `15.6-10` **S3e** · No implementada · El jugador debe introducir y retirar materiales físicamente.
- `15.6-11` **S3e** · No implementada · Los hornos pueden tener cámaras separadas para combustión y cocción.

### 16. AGUA, TRANSPORTE Y COMPORTAMIENTO NATURAL

### 16.1. Fuentes y almacenamiento

Deben existir fuentes naturales:

- `16.1-1` **S3n** · Implementada · Ríos.
- `16.1-2` **S5a** · No implementada · Lagos.
- `16.1-3` **S5a** · No implementada · Arroyos.
- `16.1-4` **S3n** · Implementada · Manantiales. _(Los ojos de agua)_
- `16.1-5` **S6** · No implementada · El jugador debe poder recolectar agua de lluvia mediante techos y canaletas.
- `16.1-6` **S3n** · No implementada · Se deben poder construir cisternas y depósitos de almacenamiento.
- `16.1-7` **S3e** · No implementada · Se deben poder fabricar recipientes con diferentes materiales para transportar agua.
- `16.1-8` **S3n** · No implementada · Deben poder construirse acueductos y canales para transportar agua por gravedad.
- `16.1-9` **S3n** · No implementada · El agua debe poder distribuirse hacia diferentes sectores de una base.

### 16.2. Mecanismos de transporte

- `16.2-1` **S3n** · No implementada · Se deben poder construir ruedas hidráulicas impulsadas por corrientes.
- `16.2-2` **S3n** · No implementada · Las ruedas deben poder accionar mecanismos de bombeo.
- `16.2-3` **S3n** · No implementada · Se deben poder fabricar tuberías de madera, cerámica y metal.

### 16.3. Purificación

- `16.3-1` **S3e** · No implementada · El jugador debe poder hervir agua para eliminar microorganismos peligrosos.
- `16.3-2` **S3e** · No implementada · También debe poder recolectar agua mediante condensación de vapor.

### 16.4. Comportamiento del agua

- `16.4-1` **S3m** · No implementada · Los ríos deben tener diferentes velocidades de corriente según su profundidad y pendiente.
- `16.4-2` **S5a** · No implementada · Los lagos deben tener diferentes profundidades y temperaturas según la zona.
- `16.4-3` **S6** · No implementada · El agua puede congelarse durante períodos de frío intenso.
- `16.4-4` **S6** · No implementada · La lluvia debe producir charcos y acumulaciones de agua.
- `16.4-5` **S5a** · No implementada · Las cascadas y desniveles deben generar corrientes y salpicaduras particulares.
- `16.4-6` **S6** · No implementada · Las orillas deben erosionarse por el movimiento constante del agua.
- `16.4-7` **S6** · No implementada · Las piedras pueden desplazarse por el fondo cuando existen corrientes fuertes.
- `16.4-8` **S3m** · No implementada · Las corrientes pueden transportar objetos según su peso, forma y flotabilidad.
- `16.4-9` **S3m** · No implementada · Los troncos y otros materiales pueden flotar y desplazarse por los ríos.
- `16.4-10` **S3m** · Implementada parcialmente · El barro puede acumularse en las orillas y zonas inundadas. _(Hay barro fijo en la orilla)_

### 16.5. Flotabilidad

- `16.5-1` **S3m** · No implementada · Cada objeto debe tener una flotabilidad determinada por su densidad y forma.
- `16.5-2` **S5c** · No implementada · Los objetos metálicos generalmente deben hundirse, salvo que su diseño permita desplazar suficiente agua.
- `16.5-3` **S3e** · No implementada · Los recipientes pueden flotar vacíos y hundirse cuando se llenan.
- `16.5-4` **S3m** · No implementada · Los objetos flotantes pueden inclinarse, girar y darse vuelta.
- `16.5-5` **S3m** · No implementada · Los objetos parcialmente sumergidos deben reaccionar de manera diferente según la corriente.
- `16.5-6` **S3m** · No implementada · Los materiales pueden absorber agua y aumentar progresivamente su peso.

### 17. EMBARCACIONES Y NAVEGACIÓN

### 17.1. Construcción de embarcaciones

Se deben poder fabricar:

- `17.1-1` **S3m** · No implementada · Balsas sencillas con troncos unidos mediante cuerdas.
- `17.1-2` **S3m** · No implementada · Canoas excavadas en troncos.
- `17.1-3` **S7b** · No implementada · Canoas con estructuras de madera cubiertas de cuero.
- `17.1-4` **S3m** · No implementada · Botes pequeños con tablas ensambladas.
- `17.1-5` **S3m** · No implementada · Embarcaciones con cascos reforzados para transportar cargas pesadas.
- `17.1-6` **S3m** · No implementada · Las embarcaciones deben tener diferentes dimensiones y capacidades de pasajeros.
- `17.1-7` **S3m** · No implementada · Deben poder incorporar compartimentos interiores para guardar objetos y materiales.
- `17.1-8` **S3m** · No implementada · Se deben poder instalar cubiertas para proteger la carga de la lluvia y las salpicaduras.
- `17.1-9` **S3m** · No implementada · Se deben poder instalar flotadores laterales para mejorar la estabilidad.
- `17.1-10` **S3m** · No implementada · Las piezas deben poder intercambiarse para modificar o mejorar las embarcaciones.

### 17.2. Construcción y reparación de cascos

- `17.2-1` **S3m** · No implementada · Las tablas deben poder unirse utilizando clavos, clavijas de madera o cuerdas.
- `17.2-2` **S3m** · No implementada · Se deben poder reemplazar tablas dañadas sin reconstruir toda la embarcación.
- `17.2-3` **S3m** · No implementada · Las grietas deben poder repararse con piezas de madera y selladores.
- `17.2-4` **S3m** · No implementada · El agua acumulada dentro de las embarcaciones debe poder retirarse utilizando recipientes o bombas.
- `17.2-5` **S3m** · No implementada · Las reparaciones deben poder realizarse desde el interior o exterior del casco.

### 17.3. Propulsión

Las embarcaciones deben poder desplazarse mediante:

- `17.3-1` **S3m** · No implementada · Remos individuales.
- `17.3-2` **S3m** · No implementada · Remos dobles.
- `17.3-3` **S3m** · No implementada · Remos instalados en soportes sobre el casco.
- `17.3-4` **S3m** · No implementada · Velas de diferentes tamaños y formas.
- `17.3-5` **S3m** · No implementada · Múltiples mástiles.
- `17.3-6` **S3m** · No implementada · El jugador debe poder remar manualmente y controlar la velocidad y dirección.
- `17.3-7` **S3m** · No implementada · Debe poder ajustar la orientación y tensión de las velas según el viento.

### 17.4. Navegación y orientación

- `17.4-1` **S3m** · No implementada · Se deben poder construir mecanismos de control del timón mediante cuerdas.
- `17.4-2` **S5a** · No implementada · El jugador debe poder utilizar mapas físicos para marcar rutas y destinos.
- `17.4-3` **S3m** · No implementada · Los anclajes deben tener diferentes pesos y diseños según el tamaño de la embarcación.

### 17.5. Condiciones ambientales

- `17.5-1` **S3m** · No implementada · Las corrientes pueden acelerar, frenar o desviar embarcaciones.
- `17.5-2` **S3m** · No implementada · Las olas pueden balancearlas, inclinarlas y desestabilizarlas.
- `17.5-3` **S6** · No implementada · En condiciones extremas de frío, las embarcaciones pueden quedar atrapadas en el hielo.

### 18. TRANSPORTE TERRESTRE

### 18.1. Vehículos y sistemas de transporte

Deben poder construirse:

- `18.1-1` **S3l** · No implementada · Trineos de madera.
- `18.1-2` **S3l** · No implementada · Carretillas de una rueda.
- `18.1-3` **S8b** · No implementada · Carros de dos ruedas tirados por animales.
- `18.1-4` **S8b** · No implementada · Carros de cuatro ruedas para cargas pesadas.
- `18.1-5` **S6** · No implementada · Trineos para nieve y hielo.
- `18.1-6` **S3l** · No implementada · Carros especializados para transportar troncos y materiales largos.

### 18.2. Ruedas

- `18.2-1` **S3l** · No implementada · Se deben poder fabricar ruedas sólidas talladas directamente en madera.
- `18.2-2` **S3l** · No implementada · Las ruedas deben tener diferentes diámetros según el vehículo y la carga.

### 18.3. Tracción

Los vehículos pueden ser arrastrados por:

- `18.3-1` **S8b** · No implementada · Caballos.
- `18.3-2` **S8b** · No implementada · Bueyes.
- `18.3-3` **S8b** · No implementada · Burros.
- `18.3-4` **S8b** · No implementada · Mulas.
- `18.3-5` **S3l** · No implementada · El jugador también debe poder empujarlos manualmente.
- `18.3-6` **S3l** · No implementada · Se deben poder arrastrar utilizando cuerdas.
- `18.3-7` **S8b** · No implementada · Deben existir sistemas de enganche para conectar animales a vehículos.
- `18.3-8` **S8b** · No implementada · Los arneses y correas deben poder fabricarse con cuero y fibras.

### 18.4. Transporte de cargas

Los vehículos deben poder incluir:

- `18.4-1` **S3l** · No implementada · Plataformas abiertas para troncos, piedras y materiales.
- `18.4-2` **S3l** · No implementada · Cajas de madera para objetos pequeños.
- `18.4-3` **S3l** · No implementada · Contenedores desmontables.
- `18.4-4` **S3l** · No implementada · Sacos y bolsas asegurados mediante cuerdas.
- `18.4-5` **S3l** · No implementada · Sistemas de sujeción para evitar que la carga caiga durante el desplazamiento.

### 18.5. Física de los vehículos

- `18.5-1` **S3l** · No implementada · Las ruedas pueden atascarse en barro, arena, nieve y terrenos blandos.
- `18.5-2` **S3l** · No implementada · Los vehículos pueden inclinarse al atravesar pendientes laterales.
- `18.5-3` **S3l** · No implementada · Las ruedas pueden perder contacto con el suelo en terrenos irregulares.
- `18.5-4` **S3l** · No implementada · Se necesita más fuerza para mover vehículos cuesta arriba.
- `18.5-5` **S3l** · No implementada · Los trineos deben presentar diferentes resistencias según la superficie.
- `18.5-6` **S3l** · No implementada · Los vehículos deben dejar huellas en barro, arena y nieve.

### 18.6. Mantenimiento y personalización

- `18.6-1` **S3l** · No implementada · Se deben poder reemplazar ruedas dañadas individualmente.
- `18.6-2` **S3l** · No implementada · Los vehículos deben poder repararse mediante herramientas y mesas de trabajo.
- `18.6-3` **S3l** · No implementada · Se deben poder instalar barandas laterales para evitar la caída de materiales.
- `18.6-4` **S3l** · No implementada · Se deben poder instalar techos y cubiertas de tela, cuero o madera.
- `18.6-5` **S8b** · No implementada · Se deben poder cambiar los sistemas de enganche para utilizar animales diferentes.
- `18.6-6` **S3l** · No implementada · Se deben poder agregar compartimentos y cajas adicionales.
- `18.6-7` **S3l** · No implementada · Los vehículos pueden pintarse, decorarse y tallarse.

### 18.7. Estacionamiento y almacenamiento

- `18.7-1` **S8b** · No implementada · Se deben poder construir establos y espacios de estacionamiento.
- `18.7-2` **S3l** · No implementada · Se deben poder construir depósitos para ruedas, ejes y repuestos.
- `18.7-3` **S3l** · No implementada · Los vehículos estacionados en pendientes pueden desplazarse por efecto de la gravedad.
- `18.7-4` **S8b** · No implementada · Los animales deben poder ayudar a arrastrar cargas pesadas.

### 19. CAMINOS, PUENTES E INFRAESTRUCTURA

### 19.1. Construcción de caminos

- `19.1-1` **S3k** · Implementada parcialmente · El jugador debe poder despejar manualmente senderos entre bosques y zonas naturales. _(El sendero sale de tanto pasar; no se despeja a mano)_

Se deben poder construir:

- `19.1-2` **S5a** · No implementada · Caminos elevados sobre terrenos inundables o pantanosos.
- `19.1-3` **S3k** · No implementada · Caminos construidos con troncos colocados transversalmente.

### 19.2. Puentes de madera

- `19.2-1` **S3k** · No implementada · Los puentes deben poder construirse utilizando troncos enteros como vigas principales.
- `19.2-2` **S3k** · No implementada · También deben poder utilizarse tablas ensambladas para formar plataformas de paso.
- `19.2-3` **S3k** · No implementada · Se deben poder construir puentes colgantes mediante cuerdas, fibras y madera.
- `19.2-4` **S3k** · No implementada · Deben poder instalarse barandas laterales para evitar caídas.
- `19.2-5` **S3k** · No implementada · Se deben poder construir pilares de madera dentro de ríos poco profundos.
- `19.2-6` **S3k** · No implementada · Las piedras deben poder utilizarse como bases de apoyo para los pilares.
- `19.2-7` **S3k** · No implementada · Los puentes deben tener diferentes longitudes y anchuras.
- `19.2-8` **S3k** · No implementada · Deben permitir el paso de personas, animales y vehículos de carga.
- `19.2-9` **S3k** · No implementada · La estructura debe contemplar la estabilidad y resistencia de cada componente.

### 20. DEPÓSITOS Y ALMACENAMIENTO DE MATERIALES

### 20.1. Construcción de depósitos

- `20.1-1` **S3k** · No implementada · Se deben poder construir depósitos de madera para almacenar recursos.
- `20.1-2` **S3k** · No implementada · También deben existir cobertizos abiertos para materiales voluminosos.
- `20.1-3` **S3k** · No implementada · Los troncos deben poder almacenarse en pilas organizadas por tamaño y longitud.
- `20.1-4` **S3k** · No implementada · Las piedras deben poder apilarse según su tipo y tamaño.
- `20.1-5` **S3k** · No implementada · Se deben poder construir estanterías para herramientas y objetos pequeños.
- `20.1-6` **S3k** · No implementada · Los barriles deben poder utilizarse para almacenar líquidos y otros materiales.

### 20.2. Capacidad y organización

- `20.2-1` **S3k** · Implementada parcialmente · Cada depósito debe tener una capacidad máxima según sus dimensiones. _(El lugar para guardar: 60 cosas)_
- `20.2-2` **S3k** · No implementada · Los materiales deben colocarse y retirarse manualmente.

Los objetos deben poder organizarse en:

- `20.2-3` **S3k** · No implementada · Estantes.
- `20.2-4` **S3k** · No implementada · Cajas.
- `20.2-5` **S3k** · No implementada · Compartimentos.
- `20.2-6` **S3k** · No implementada · Los materiales deben poder apilarse hasta una altura determinada antes de perder estabilidad.
- `20.2-7` **S3k** · No implementada · Los depósitos deben poder ampliarse agregando nuevas secciones.
- `20.2-8` **S3k** · No implementada · Se deben poder colocar carteles para identificar el contenido.
- `20.2-9` **S3k** · No implementada · Los depósitos deben poder construirse con diferentes alturas, anchuras y distribuciones interiores.

### 21. REFUGIOS Y VIVIENDAS

### 21.1. Tipos de construcciones

El jugador debe poder construir:

- `21.1-1` **S4a** · Implementada parcialmente · Refugios improvisados con ramas, hojas y troncos. _(El refugio de ramas y hojas; sin troncos)_
- `21.1-2` **S4a** · No implementada · Cabañas de madera utilizando troncos enteros.
- `21.1-3` **S4a** · No implementada · Viviendas con paredes de tablas ensambladas.
- `21.1-4` **S4a** · No implementada · Refugios con barro, arcilla y estructuras de madera.
- `21.1-5` **S4a** · No implementada · Viviendas de piedra con mortero de barro.
- `21.1-6` **S4a** · No implementada · Techos de paja, hojas, madera y tejas de cerámica.
- `21.1-7` **S4a** · No implementada · Viviendas con diferentes habitaciones y divisiones interiores.
- `21.1-8` **S4a** · No implementada · Construcciones de diferentes tamaños según los recursos disponibles.
- `21.1-9` **S4a** · No implementada · Ampliaciones mediante nuevas habitaciones y estructuras.
- `21.1-10` **S4a** · No implementada · Refugios temporales desmontables y transportables.

### 21.2. Cimientos y soportes

- `21.2-1` **S4a** · No implementada · Se deben poder utilizar pilares de madera enterrados en el suelo.
- `21.2-2` **S4a** · No implementada · Las vigas horizontales deben distribuir el peso de las paredes y los techos.
- `21.2-3` **S4a** · No implementada · Las esquinas deben poder reforzarse mediante vigas diagonales.
- `21.2-4` **S4a** · No implementada · La estabilidad de una vivienda debe depender de su estructura y de la resistencia del terreno.

### 21.3. Construcción de paredes

- `21.3-1` **S4a** · No implementada · Se deben poder colocar troncos horizontalmente, uno encima de otro.
- `21.3-2` **S4a** · No implementada · También deben poder ensamblarse tablas verticalmente para formar paredes.
- `21.3-3` **S4a** · No implementada · Las tablas deben poder ensamblarse horizontalmente sobre estructuras de madera.
- `21.3-4` **S4a** · No implementada · Los espacios entre troncos deben poder rellenarse con barro, arcilla o fibras.
- `21.3-5` **S4a** · No implementada · Se deben poder construir paredes mediante entramados de ramas recubiertos de barro.
- `21.3-6` **S4a** · No implementada · Las aberturas para puertas y ventanas deben poder crearse durante la construcción.

### 21.4. Techos

Deben existir:

- `21.4-1` **S4a** · No implementada · Techos inclinados de una sola pendiente.
- `21.4-2` **S4a** · No implementada · Techos inclinados de dos o más pendientes.
- `21.4-3` **S4a** · No implementada · Techos de paja, pasto seco y fibras vegetales.
- `21.4-4` **S4a** · No implementada · Techos de hojas grandes superpuestas.
- `21.4-5` **S4a** · No implementada · Techos de tablas de madera ensambladas.
- `21.4-6` **S4a** · No implementada · Techos de tejas de cerámica colocadas individualmente.
- `21.4-7` **S4a** · No implementada · Techos de piedra para construcciones resistentes.
- `21.4-8` **S4a** · No implementada · Techos sostenidos por estructuras de troncos y vigas.
- `21.4-9` **S4a** · No implementada · Techos con varias capas para mejorar el aislamiento.

### 21.5. Aislamiento

- `21.5-1` **S4a** · No implementada · Se debe poder utilizar barro y arcilla para sellar grietas y espacios entre paredes.
- `21.5-2` **S4a** · No implementada · Se deben poder colocar fibras vegetales entre las paredes para conservar el calor.
- `21.5-3` **S8b** · No implementada · Se deben poder utilizar lana y pelo animal como aislantes térmicos.
- `21.5-4` **S4a** · No implementada · Se deben poder construir paredes dobles con espacios de aire interiores.

### 22. MUEBLES Y EQUIPAMIENTO INTERIOR

### 22.1. Muebles disponibles

Se deben poder fabricar:

- `22.1-1` **S4b** · No implementada · Mesas de madera.
- `22.1-2` **S4b** · No implementada · Sillas de madera.
- `22.1-3` **S4b** · No implementada · Camas con estructuras de madera y colchones de fibras naturales.
- `22.1-4` **S4b** · No implementada · Estanterías.
- `22.1-5` **S4b** · No implementada · Armarios.
- `22.1-6` **S4b** · No implementada · Cofres.
- `22.1-7` **S4b** · No implementada · Baúles.
- `22.1-8` **S4b** · No implementada · Bancos.
- `22.1-9` **S4b** · No implementada · Asientos construidos con troncos o tablas.
- `22.1-10` **S4b** · No implementada · Chimeneas y hogares interiores.
- `22.1-11` **S4b** · No implementada · Escaleras de madera.
- `22.1-12` **S4b** · No implementada · Separaciones interiores.
- `22.1-13` **S4b** · No implementada · Pisos de tablas, piedra, barro o cerámica.
- `22.1-14` **S4b** · No implementada · Puertas interiores.
- `22.1-15` **S4b** · No implementada · Ventanas con marcos de madera.
- `22.1-16` **S4b** · No implementada · Decoraciones de madera, piedra, huesos y fibras.

### 22.2. Interacción física con los muebles

- `22.2-1` **S4b** · No implementada · Cada mueble debe construirse ensamblando físicamente sus componentes.
- `22.2-2` **S4b** · No implementada · Los muebles deben poder moverse, levantarse, arrastrarse y rotarse.
- `22.2-3` **S4b** · No implementada · Los muebles pesados deben requerir más fuerza para desplazarse.
- `22.2-4` **S4b** · No implementada · Deben poder desmontarse para transportarlos o repararlos.
- `22.2-5` **S4b** · No implementada · Los cajones y puertas deben poder abrirse y cerrarse.
- `22.2-6` **S4b** · No implementada · Los cofres y armarios deben tener capacidad de almacenamiento limitada.
- `22.2-7` **S4b** · No implementada · Los muebles deben poder fabricarse en diferentes tamaños y diseños.
- `22.2-8` **S4b** · No implementada · Se deben poder combinar materiales como madera, cuero y metal en un mismo mueble.

### 23. PUERTAS Y VENTANAS

- `23-1` **S4b** · No implementada · Se deben poder fabricar puertas utilizando troncos y estructuras de madera.
- `23-2` **S4b** · No implementada · Las puertas deben utilizar bisagras fabricadas de madera o metal.
- `23-3` **S4b** · No implementada · Se deben poder construir ventanas con telas, pieles y materiales translúcidos como cerramiento.
- `23-4` **S4b** · No implementada · Las puertas y ventanas deben poder desmontarse y reemplazarse.
- `23-5` **S4b** · No implementada · Los sistemas de apertura deben comportarse físicamente según sus componentes.

### 24. VENTILACIÓN DE LAS VIVIENDAS

- `24-1` **S4b** · No implementada · La ventilación debe formar parte del comportamiento físico de las construcciones.

Se deben contemplar:

- `24-2` **S4b** · No implementada · Circulación natural del aire.
- `24-3` **S4b** · No implementada · Ventilación cruzada.
- `24-4` **S4b** · No implementada · Acumulación y evacuación de humo.
- `24-5` **S4b** · No implementada · Interacción entre aberturas y condiciones ambientales.
- `24-6` **S4b** · No implementada · Ventilación de espacios interiores.
- `24-7` **S4b** · No implementada · El diseño de las construcciones debe permitir que las instalaciones de fuego y las chimeneas interactúen con el sistema de ventilación.
