<!-- Textual de la persona dueña, 30/12/2026. No se edita: los estados van en SEGUIMIENTO-S3.md y el reparto en PLAN-S3.md. -->

ESPECIFICACIÓN MAESTRA DE DESARROLLO — ETAPA S3

Juego de supervivencia con simulación física, fabricación, construcción y gestión de recursos

Quiero que desarrolles e integres la Etapa S3 de mi juego de supervivencia siguiendo estrictamente las especificaciones de este documento.

Este documento reúne todas las decisiones que tomé durante un proceso extenso de diseño mediante preguntas y respuestas. Cada característica seleccionada representa una decisión deliberada sobre cómo quiero que funcione el juego.

Es fundamental que no omitas, simplifiques, sustituyas ni ignores ninguna de las características especificadas.

⸻

1. FILOSOFÍA GENERAL DE LA ETAPA S3

La Etapa S3 debe incorporar una simulación de supervivencia con un nivel muy elevado de realismo en sus mecánicas, interacciones, fabricación, construcción y comportamiento físico del mundo.

El objetivo no es simplemente permitir que el jugador fabrique objetos mediante menús o que construya estructuras utilizando planos predeterminados. Quiero que exista una interacción física entre el jugador, los materiales, las herramientas, los objetos y el entorno.

El jugador debe poder:

* Recolectar materias primas.
* Procesarlas manualmente.
* Fabricar herramientas y objetos desde cero.
* Construir estaciones de trabajo.
* Trabajar físicamente sobre los materiales.
* Fabricar ropa y equipamiento.
* Pescar mediante diferentes técnicas.
* Talar árboles y procesar sus troncos.
* Cultivar alimentos.
* Extraer y procesar minerales.
* Fabricar productos de madera, metal, cerámica, fibras y materiales animales.
* Construir embarcaciones y vehículos terrestres.
* Construir caminos, puentes, depósitos, refugios y viviendas.
* Fabricar muebles y equipar interiores.
* Transportar, almacenar, reparar y mantener los recursos y objetos.

La simulación debe considerar propiedades físicas reales como:

* Peso.
* Volumen.
* Densidad.
* Resistencia.
* Dureza.
* Fricción.
* Gravedad.
* Flotabilidad.
* Humedad.
* Temperatura.
* Desgaste.
* Deformación.
* Estabilidad.
* Resistencia estructural.
* Deterioro por condiciones ambientales.

Importante sobre los gráficos: quiero conservar el estilo gráfico que ya está definido para el juego. No quiero que se cambie a gráficos realistas ni que se interprete el realismo de las mecánicas como una obligación de utilizar gráficos fotorrealistas.

La prioridad es conseguir un comportamiento físico y mecánico convincente, independientemente del estilo visual.

⸻

2. HERRAMIENTAS

2.1. Categorías de herramientas

El juego debe incluir:

* Herramientas primitivas fabricadas con piedra, madera y hueso.
* Herramientas manuales como martillos, hachas y sierras.
* Herramientas de construcción.
* Herramientas agrícolas.
* Herramientas de reparación y mantenimiento.
* Herramientas de carpintería.
* Herramientas de minería.
* Herramientas de caza y pesca.
* Herramientas improvisadas fabricadas con materiales encontrados en el entorno.

2.2. Obtención y fabricación

El jugador debe poder fabricar herramientas desde cero utilizando materias primas.

También debe poder fabricar herramientas improvisadas sin necesitar obligatoriamente una mesa de trabajo.

Cada herramienta debe requerir componentes específicos. Las materias primas deben poder necesitar procesamiento antes de convertirse en componentes utilizables.

La calidad de una herramienta debe depender de los materiales utilizados.

Deben existir diferentes diseños y métodos de fabricación para una misma categoría de herramienta.

Las herramientas deben tener dimensiones, proporciones y pesos físicamente coherentes.

2.3. Procesamiento de materiales

El procesamiento debe poder realizarse mediante:

* Trabajo manual utilizando herramientas específicas.
* Estaciones de trabajo.
* Fuego y calor.
* Golpes.
* Cortes.
* Fricción.

Cada material debe tener sus propios métodos de procesamiento.

2.4. Desgaste y mantenimiento

El desgaste de las herramientas debe depender de:

* El material trabajado.
* La intensidad del uso.
* La duración del trabajo.
* La dureza del material sobre el que se utilizan.

Cada material de fabricación debe proporcionar una durabilidad diferente.

Las herramientas deben perder progresivamente su filo cuando corresponda.

Deben poder deteriorarse y romperse completamente.

El jugador debe poder afilarlas, limpiarlas, lubricarlas y repararlas según sus características.

⸻

3. MATERIAS PRIMAS Y RECOLECCIÓN

El mundo debe contener diferentes materiales naturales con propiedades propias.

3.1. Materiales disponibles

* Diferentes especies de madera.
* Piedras de distintas durezas y características.
* Diferentes tipos de metales.
* Huesos, dientes, cuernos y pieles de animales.
* Fibras vegetales.
* Cuerdas y materiales textiles.
* Arcilla.
* Barro.
* Minerales.
* Otros materiales naturales que requieran tratamientos específicos.

Las propiedades de los materiales deben poder cambiar dependiendo de su procesamiento.

3.2. Recolección

Los materiales deben poder recogerse manualmente directamente del entorno.

También deben existir herramientas específicas para obtener determinados recursos.

La tala de árboles debe ser necesaria para conseguir madera de determinadas dimensiones y características.

Las piedras deben poder romperse en fragmentos de diferentes tamaños.

Los minerales deben extraerse del suelo o de formaciones rocosas.

La disponibilidad de los recursos debe depender de su ubicación y de las condiciones ambientales.

⸻

4. ÁRBOLES Y PROCESAMIENTO DE MADERA

4.1. Tala de árboles

Los árboles deben tener un comportamiento físico durante la tala.

* Su caída debe depender de los cortes realizados y de su inclinación.
* Las ramas pueden romperse durante la caída.
* Un árbol puede caer sobre otros objetos y afectarlos físicamente.
* El tronco debe permanecer en el suelo después de caer.
* El jugador debe poder cortar las ramas antes de procesar el tronco.
* El tronco debe poder dividirse en secciones utilizando hachas o sierras.
* Cada sección debe poder convertirse en tablas, troncos más pequeños o leña.

Los árboles deben poder permanecer parcialmente cortados si el jugador interrumpe el trabajo.

Los troncos deben poder rodar por pendientes o desplazarse cuando reciben impactos.

Los árboles jóvenes y adultos deben tener tamaños y propiedades diferentes.

4.2. Crecimiento de árboles

Cada especie debe tener su propia velocidad de crecimiento.

El crecimiento debe contemplar las etapas:

1. Semilla.
2. Brote.
3. Árbol joven.
4. Árbol adulto.

El crecimiento debe depender de la lluvia, la temperatura, las estaciones y la calidad del suelo.

Los árboles necesitan espacio para desarrollarse.

El jugador debe poder plantar semillas y trasplantar árboles jóvenes.

El crecimiento puede presentar irregularidades según las condiciones ambientales.

La tala excesiva debe poder producir deforestación y modificar el ecosistema.

4.3. Procesamiento de madera

El jugador debe poder:

* Cortar troncos en secciones de diferentes longitudes.
* Dividir troncos longitudinalmente utilizando hachas y cuñas.
* Convertir troncos en tablas mediante sierras manuales.
* Fabricar tablones, vigas, listones y piezas de diferentes dimensiones.
* Utilizar aserraderos o estaciones especializadas.
* Obtener corteza, astillas y aserrín como subproductos.

La madera puede deformarse, agrietarse o pudrirse si se almacena incorrectamente.

⸻

5. MESAS DE TRABAJO Y ESTACIONES DE FABRICACIÓN

5.1. Tipos de estaciones

Deben existir diferentes mesas y estaciones especializadas según la profesión o actividad.

Las estaciones deben construirse manualmente utilizando piezas individuales.

Su funcionamiento puede requerir herramientas específicas.

Deben colocarse sobre superficies estables.

Pueden instalarse tanto en interiores como en exteriores.

El jugador debe poder mejorarlas agregando componentes adicionales.

Deben poder transportarse o desmontarse.

Cada estación debe tener una capacidad que limite el tamaño de los objetos que se pueden fabricar o procesar.

También deben existir estaciones especializadas como:

* Hornos.
* Yunques.
* Aserraderos.
* Molinos.
* Otras instalaciones necesarias para los diferentes procesos productivos.

5.2. Interacción física

La fabricación debe ser física y no limitarse a pulsar un botón.

El jugador debe poder:

* Colocar cada material físicamente sobre la mesa.
* Utilizar herramientas directamente sobre los materiales.
* Mover, rotar y acomodar objetos manualmente.
* Encajar piezas físicamente para construir componentes.
* Dejar herramientas sobre las mesas cuando las suelta.
* Utilizar una interfaz de interacción diferente según cada estación.
* Realizar movimientos y acciones específicas durante la fabricación.
* Dejar trabajos incompletos y continuarlos posteriormente.

⸻

6. PESCA

El sistema de pesca debe ofrecer diferentes métodos y equipos.

6.1. Métodos y herramientas

* Cañas de pescar con carrete.
* Cañas artesanales de madera.
* Redes de pesca.
* Arpones.
* Trampas para peces.
* Nasas y cestas de pesca.
* Fabricación de anzuelos, líneas y accesorios.

Los peces deben tener comportamientos diferentes según su especie.

La pesca debe depender de las condiciones meteorológicas, la hora y la estación.

Los peces deben poder escapar cuando el equipo se utiliza incorrectamente.

6.2. Ecología y comportamiento de los peces

Cada especie debe tener zonas de hábitat específicas.

Los peces pueden desplazarse en cardúmenes.

Deben reaccionar a movimientos y ruidos dentro del agua.

Pueden esconderse cuando detectan la presencia del jugador.

Cada especie debe tener horarios de mayor actividad.

La temperatura y profundidad del agua deben afectar su comportamiento.

Los peces deben tener diferentes tamaños y pesos.

Cada especie puede preferir cebos diferentes.

La sobrepesca debe poder reducir las poblaciones.

Los peces deben reproducirse y las poblaciones deben poder recuperarse.

6.3. Pesca con caña

El jugador debe detectar cuándo un pez está mordiendo el anzuelo.

Debe realizar movimientos adecuados para engancharlo.

El pez debe luchar y tirar de la línea durante la captura.

El jugador debe controlar la tensión para evitar que la línea se rompa.

El carrete y la caña deben tener límites físicos de resistencia.

El tamaño y la fuerza del pez deben modificar la dificultad.

Los errores pueden provocar la pérdida del pez.

6.4. Pesca con redes

Las redes pueden fabricarse utilizando fibras naturales y cuerdas.

El tamaño de la red debe determinar qué peces pueden quedar atrapados.

El jugador debe colocar físicamente las redes en el agua.

Las corrientes pueden desplazarlas o deformarlas.

Los peces deben quedar atrapados al atravesarlas.

El jugador debe revisar las redes periódicamente.

Una red puede capturar varias especies y tamaños simultáneamente.

La ubicación y profundidad deben influir en la cantidad de capturas.

6.5. Trampas y nasas

Pueden fabricarse con madera, ramas, piedras y fibras naturales.

El jugador puede colocar cebos en su interior.

Cada especie debe tener diferentes probabilidades de entrar.

La ubicación debe ser estratégica.

La profundidad y la corriente deben afectar su funcionamiento.

Las trampas deben poder capturar peces mientras el jugador realiza otras actividades.

Deben revisarse, limpiarse y repararse periódicamente.

6.6. Pesca con arpón

El jugador debe apuntar manualmente a los peces.

El alcance depende del diseño y los materiales del arpón.

El agua debe afectar la visibilidad y la trayectoria del arpón.

Cada especie debe tener velocidades y movimientos propios.

El tamaño del pez debe influir en la dificultad para sujetarlo y sacarlo del agua.

Los arpones pueden romperse o perderse.

6.7. Procesamiento de peces

Los peces pueden continuar moviéndose durante un tiempo después de salir del agua.

El jugador debe poder:

* Cortar filetes y porciones.
* Retirar escamas.
* Retirar piel.
* Separar cabeza y espinas.
* Aprovechar los restos como cebos, fertilizantes u otros productos.

Los peces deben deteriorarse con el paso del tiempo.

La temperatura ambiental debe modificar la velocidad de descomposición.

El pescado debe poder conservarse mediante secado, ahumado y salado.

⸻

7. AGRICULTURA

7.1. Herramientas agrícolas

El jugador debe poder fabricar:

* Azadas.
* Palas.
* Rastrillos.
* Hoces.
* Herramientas improvisadas.
* Herramientas especializadas para plantar, cosechar y mantener cultivos.

Cada herramienta debe tener materiales, dimensiones y pesos propios.

El terreno debe ofrecer diferentes resistencias según su composición y humedad.

Las herramientas deben servir para preparar y remover el suelo.

Su desgaste debe depender del tipo de suelo y de la intensidad de uso.

Algunas deben tener mangos de madera reemplazables.

El jugador debe poder repararlas y afilarlas.

La utilización debe incluir movimientos físicos.

7.2. Preparación del suelo

El jugador debe poder retirar piedras, raíces, malezas y otros obstáculos.

El suelo debe removerse utilizando herramientas.

La humedad debe modificar la facilidad de trabajo.

Deben poder prepararse parcelas de diferentes tamaños y formas.

Los fertilizantes naturales deben mejorar la fertilidad.

7.3. Plantación y crecimiento

Cada cultivo debe requerir semillas específicas.

Las semillas pueden obtenerse de plantas maduras o encontrarse en el entorno.

El jugador debe colocar manualmente las semillas en el suelo.

Cada cultivo debe tener un tiempo de crecimiento diferente.

Las estaciones y la temperatura deben determinar qué cultivos pueden crecer.

El jugador debe poder observar visualmente las distintas etapas de crecimiento.

Las plantas pueden sufrir enfermedades y ataques de insectos o animales.

7.4. Riego

El jugador debe poder transportar agua manualmente.

Se deben poder utilizar cubos, recipientes y regaderas.

Se deben poder construir canales de irrigación mediante zanjas.

La cantidad de agua debe influir en el crecimiento.

La lluvia debe regar naturalmente los cultivos.

El suelo debe conservar humedad durante cierto tiempo.

Deben poder construirse sistemas automáticos de riego por gravedad.

7.5. Cosecha

El jugador debe identificar cuándo los cultivos están maduros.

La cantidad de productos obtenidos debe variar según las condiciones de crecimiento.

Algunos cultivos deben permitir varias cosechas antes de morir.

Se deben poder recuperar semillas durante la cosecha.

Los productos deben transportarse físicamente.

Los alimentos cosechados deben deteriorarse con el tiempo.

7.6. Procesamiento de alimentos

Los productos pueden lavarse y limpiarse antes de consumirlos.

Las mesas de trabajo pueden utilizarse para procesar alimentos.

Deben existir herramientas específicas para cocinar y procesar.

Algunos alimentos deben cocinarse antes de consumirse.

Se deben poder secar frutas, verduras, semillas y otros productos.

Los cultivos pueden convertirse en harina mediante molinos.

Se deben poder extraer aceites, jugos y derivados.

Los residuos pueden utilizarse para compost o alimentación animal.

Cada proceso debe requerir tiempo, herramientas y acciones físicas.

⸻

8. MOLINOS Y MAQUINARIA

El jugador debe poder construir molinos manuales utilizando madera y piedra.

Los materiales deben introducirse físicamente en las máquinas.

Deben existir mecanismos accionados mediante fuerza manual, como manivelas y palancas.

También deben poder construirse mecanismos impulsados por agua y viento.

Cada máquina debe tener una capacidad máxima de procesamiento.

Los procesos deben requerir tiempo y producir subproductos.

Las máquinas deben poder mejorarse utilizando componentes más resistentes o eficientes.

⸻

9. MINERÍA Y EXTRACCIÓN DE MINERALES

El jugador debe poder fabricar picos, cinceles, martillos y otras herramientas de minería.

Cada roca y mineral debe tener una dureza diferente.

La extracción debe realizarse mediante golpes manuales.

Los golpes deben producir grietas y fracturas progresivas.

Deben obtenerse fragmentos de diferentes tamaños.

Se deben poder construir túneles y galerías de extracción.

Las herramientas deben desgastarse según la dureza del material.

9.1. Distribución de recursos

Deben existir minerales raros que requieran excavaciones profundas.

Los depósitos y vetas deben distribuirse por diferentes zonas del mundo.

Los minerales pueden aparecer mezclados con otros materiales.

El jugador debe poder descubrir cuevas naturales durante las excavaciones.

El transporte de minerales extraídos debe poder realizarse mediante carretillas y otros sistemas manuales.

Los minerales deben procesarse antes de poder utilizarse.

9.2. Procesamiento mineral

Los minerales deben poder separarse de las rocas mediante lavado con agua.

Determinados minerales deben poder fundirse utilizando hornos.

La temperatura debe controlarse durante la fundición.

Los procesos deben requerir tiempo, herramientas y trabajo físico.

⸻

10. METALURGIA Y FORJA

10.1. Fabricación de metales

El jugador debe poder verter metales fundidos en moldes de diferentes formas.

Deben poder fabricarse lingotes de diferentes tamaños y pesos.

El metal debe calentarse y golpearse sobre un yunque.

El jugador debe poder fabricar herramientas manualmente.

Deben poder producirse piezas mediante moldes.

El trabajo del metal debe realizarse mediante movimientos físicos.

10.2. Forja

El metal debe calentarse hasta alcanzar una temperatura adecuada.

Los golpes del martillo deben modificar físicamente su forma.

Deben poder fabricarse herramientas con diferentes perfiles y geometrías.

Algunas piezas pueden requerir varios ciclos de calentamiento y forjado.

El metal debe enfriarse progresivamente durante el trabajo.

Se deben utilizar tenazas para sujetar y girar las piezas calientes.

Las herramientas de forja deben desgastarse y romperse.

10.3. Fabricación y acabado

Se deben poder fabricar:

* Hojas metálicas para cuchillos.
* Hojas para hachas.
* Puntas.
* Clavos.
* Tornillos.
* Componentes pequeños.

Se deben poder perforar piezas metálicas.

Las herramientas deben poder afilarse utilizando piedras abrasivas.

Cada técnica debe requerir herramientas y temperaturas diferentes.

10.4. Uniones y ensamblajes metálicos

Deben poder fabricarse bisagras y articulaciones móviles.

Se deben poder utilizar tornillos y tuercas para ensamblar componentes.

Los componentes metálicos deben poder desmontarse y reutilizarse.

⸻

11. CERÁMICA, ARCILLA Y VIDRIO

11.1. Obtención y preparación

El jugador debe recolectar diferentes tipos y calidades de arcilla.

La arcilla debe amasarse y prepararse antes de utilizarse.

11.2. Fabricación

Se deben poder fabricar:

* Recipientes.
* Platos.
* Ollas.
* Vasijas.
* Utensilios de cocina.
* Ladrillos de arcilla.
* Tejas de cerámica.
* Tuberías.
* Conductos de agua.
* Macetas.
* Filtros cerámicos para purificar agua.
* Ladrillos refractarios para hornos.

Los objetos pueden moldearse manualmente o mediante tornos de alfarería.

Deben existir hornos cerámicos de diferentes capacidades.

11.3. Secado y cocción

Los objetos deben poder secarse al sol o en espacios protegidos.

El jugador debe introducirlos y retirarlos físicamente de los hornos.

Los hornos deben necesitar combustible para alcanzar temperaturas elevadas.

Los recipientes deben poder contener líquidos sin presentar filtraciones.

⸻

12. FIBRAS, CUERDAS Y TEXTILES

12.1. Obtención de fibras

Se deben poder recolectar fibras de plantas, cortezas y fuentes naturales.

También deben obtenerse fibras animales, como lana y pelo.

12.2. Fabricación

El jugador debe poder:

* Fabricar cuerdas de diferentes grosores y resistencias.
* Construir telares manuales.
* Producir telas mediante entrelazado de fibras.
* Fabricar cestas y recipientes vegetales.
* Fabricar redes de pesca y transporte.
* Hilar fibras manualmente para obtener hilos.
* Teñir fibras y telas utilizando pigmentos naturales.
* Fabricar telas gruesas para abrigos y mantas.
* Fabricar telas resistentes para bolsas y mochilas.
* Fabricar alfombras y tapetes.
* Coser piezas de tela utilizando agujas e hilos.

Los colores obtenidos mediante tintes naturales pueden variar según las plantas, minerales y materiales utilizados.

12.3. Productos textiles

Se deben poder fabricar:

* Bolsas y sacos.
* Mochilas con compartimentos y correas.
* Cuerdas de escalada.
* Sistemas de sujeción.
* Tiendas de campaña con telas impermeabilizadas.
* Colchones.
* Almohadas rellenas de fibras naturales.
* Cortinas.
* Separadores de ambientes.
* Vendajes textiles.
* Filtros de tela para separar partículas.

⸻

13. PIELES, CUEROS Y MATERIALES ANIMALES

13.1. Procesamiento de pieles

El jugador debe poder obtener pieles de diferentes animales.

Las pieles deben limpiarse y prepararse antes del procesamiento.

Deben poder secarse mediante exposición controlada al aire.

Se deben poder curtir utilizando cortezas, taninos y otros materiales naturales.

Las pieles pueden deteriorarse si no se procesan o almacenan correctamente.

13.2. Productos de cuero

Se deben poder fabricar:

* Prendas.
* Botas.
* Cinturones.
* Bolsos.
* Contenedores impermeables.
* Bolsas resistentes al agua.

El jugador debe poder perforar los bordes de las piezas para facilitar su costura.

Las piezas deben unirse mediante costuras utilizando tendones, fibras o hilos.

Se deben poder cortar tiras largas de cuero.

Los agujeros y desgarros deben repararse mediante parches y costuras.

13.3. Huesos, cuernos, dientes y tendones

Se deben poder fabricar:

* Agujas de costura con huesos.
* Botones.
* Broches.
* Cierres.
* Mangos para herramientas.
* Anzuelos.
* Puntas.
* Adornos.
* Cuerdas resistentes utilizando tendones.
* Arcos y componentes de arcos.
* Recipientes y herramientas de cuerno.

Los huesos deben poder cortarse, perforarse, pulirse y afilarse.

Los dientes pueden convertirse en puntas de corte y herramientas pequeñas.

Los restos animales deben poder almacenarse para utilizarlos posteriormente.

Cada especie debe proporcionar materiales con diferentes propiedades y resistencias.

Se deben poder combinar huesos, cuernos, dientes y tendones para crear objetos compuestos.

También deben poder fabricarse:

* Herramientas de corte combinando dientes y mangos de madera.
* Agujas grandes y punzones para trabajar cuero grueso.
* Mangos y empuñaduras ergonómicas.
* Objetos compuestos desmontables para recuperar sus materiales.

Los tendones deben poder utilizarse para atar vigas, postes y estructuras.

El pelo animal y la lana deben poder utilizarse como aislantes térmicos.

⸻

14. ROPA Y VESTIMENTA

La ropa debe tener un sistema de fabricación, equipamiento y desgaste propio.

Cada prenda debe tener materiales, peso y resistencia específicos.

Se deben poder fabricar prendas utilizando pieles, fibras, telas y otros materiales.

El jugador debe cortar, coser y ensamblar las prendas manualmente.

Cada prenda debe ocupar espacios específicos del cuerpo.

Se deben poder combinar varias capas de ropa.

La ropa debe proteger contra:

* Frío.
* Calor.
* Lluvia.
* Viento.

Las prendas pueden mojarse, ensuciarse y deteriorarse.

Los desgarros deben afectar zonas específicas.

Se deben poder reparar utilizando agujas, hilos y materiales compatibles.

14.1. Calzado

Deben existir:

* Botas.
* Zapatos.
* Sandalias.
* Calzado improvisado.

Cada tipo debe tener una suela y construcción diferentes.

El calzado puede mojarse y necesita tiempo para secarse.

Las botas deben proteger contra piedras, espinas y superficies peligrosas.

El calzado debe influir en el ruido producido al caminar.

También debe modificar la velocidad y resistencia al desplazamiento.

Las suelas pueden fabricarse con cuero, madera y otros materiales.

Se deben poder reemplazar individualmente las suelas y otras partes.

El jugador debe poder caminar descalzo, pero asumiendo los riesgos del terreno.

14.2. Fabricación de prendas

El jugador debe poder crear prendas sin patrones predeterminados cuando tenga los conocimientos necesarios.

Los materiales deben cortarse con herramientas adecuadas.

Las costuras deben realizarse manualmente utilizando aguja e hilo.

Algunas prendas deben requerir mesas de trabajo específicas.

También deben poder fabricarse prendas improvisadas sin mesa de trabajo.

⸻

15. FUEGO, ILUMINACIÓN Y HORNOS

15.1. Fuentes de iluminación

Deben existir:

* Antorchas fabricadas con madera, fibras y materiales combustibles.
* Velas fabricadas con grasa animal o ceras naturales.
* Lámparas de aceite con recipientes de arcilla, piedra o metal.
* Faroles que protejan la llama del viento y la lluvia.
* Fogatas para iluminación exterior.
* Sistemas de iluminación colgantes para interiores.

La iluminación debe disminuir progresivamente cuando se consume el combustible.

El viento y la lluvia pueden afectar o apagar las fuentes de luz.

Las fuentes luminosas deben producir humo, calor y otros efectos físicos.

15.2. Fabricación de iluminación

Las antorchas deben poder fabricarse con diferentes maderas y combustibles.

Las velas deben utilizar moldes para controlar su forma y tamaño.

Las lámparas de aceite deben rellenarse manualmente.

Se deben poder fabricar distintos aceites a partir de grasas y recursos naturales.

Las mechas pueden fabricarse con fibras vegetales o telas.

Se deben poder fabricar soportes, candelabros y bases para las fuentes de iluminación.

15.3. Comportamiento de la luz y las llamas

La intensidad de iluminación debe depender del tamaño e intensidad de la llama.

Cada fuente debe iluminar una distancia diferente según su diseño.

Los objetos deben proyectar sombras según la posición de la fuente de luz.

Las llamas deben producir iluminación irregular y parpadeante.

El humo puede acumularse en habitaciones mal ventiladas.

Las fuentes de luz pueden provocar incendios al entrar en contacto con materiales combustibles.

Algunas criaturas pueden reaccionar a la luz durante la noche.

La luz debe reflejarse sobre agua, metal y vidrio.

Cada combustible debe producir diferentes cantidades de calor.

La iluminación debe verse afectada por lluvia, viento y ventilación.

15.4. Física del fuego

Las llamas deben inclinarse según la dirección e intensidad del viento.

Pueden disminuir cuando queda poco combustible.

Pueden apagarse por falta de oxígeno.

El fuego puede propagarse entre materiales combustibles cercanos.

Diferentes combustibles deben proporcionar diferentes duraciones de combustión.

Las brasas deben conservar calor después de desaparecer las llamas.

El tamaño de la llama debe cambiar según la disponibilidad de oxígeno.

Las fuentes de fuego pueden producir chispas.

El jugador debe poder regular la intensidad agregando o retirando combustible.

15.5. Encendido y control

El jugador debe poder iniciar fuego mediante:

* Fricción entre piezas de madera.
* Pedernal y materiales capaces de producir chispas.
* Preparación de nidos de fibras secas para facilitar el encendido.

Debe proteger la llama inicial hasta que se estabilice.

Se deben poder construir chimeneas para evacuar humo.

El fuego debe poder apagarse manualmente utilizando agua, tierra o arena.

15.6. Fogones y hornos

Se deben poder construir:

* Fogones directamente sobre el suelo.
* Fogones elevados con piedra y barro.
* Fogatas rodeadas de piedras.
* Hornos cerrados de barro.
* Hornos de piedra con cámaras de combustión.
* Braseros portátiles.
* Chimeneas interiores.
* Hornos especializados para cerámica, metalurgia y fabricación de materiales.

Las paredes de barro y piedra deben acumular calor y liberarlo progresivamente.

El jugador debe introducir y retirar materiales físicamente.

Los hornos pueden tener cámaras separadas para combustión y cocción.

⸻

16. AGUA, TRANSPORTE Y COMPORTAMIENTO NATURAL

16.1. Fuentes y almacenamiento

Deben existir fuentes naturales:

* Ríos.
* Lagos.
* Arroyos.
* Manantiales.

El jugador debe poder recolectar agua de lluvia mediante techos y canaletas.

Se deben poder construir cisternas y depósitos de almacenamiento.

Se deben poder fabricar recipientes con diferentes materiales para transportar agua.

Deben poder construirse acueductos y canales para transportar agua por gravedad.

El agua debe poder distribuirse hacia diferentes sectores de una base.

16.2. Mecanismos de transporte

Se deben poder construir ruedas hidráulicas impulsadas por corrientes.

Las ruedas deben poder accionar mecanismos de bombeo.

Se deben poder fabricar tuberías de madera, cerámica y metal.

16.3. Purificación

El jugador debe poder hervir agua para eliminar microorganismos peligrosos.

También debe poder recolectar agua mediante condensación de vapor.

16.4. Comportamiento del agua

Los ríos deben tener diferentes velocidades de corriente según su profundidad y pendiente.

Los lagos deben tener diferentes profundidades y temperaturas según la zona.

El agua puede congelarse durante períodos de frío intenso.

La lluvia debe producir charcos y acumulaciones de agua.

Las cascadas y desniveles deben generar corrientes y salpicaduras particulares.

Las orillas deben erosionarse por el movimiento constante del agua.

Las piedras pueden desplazarse por el fondo cuando existen corrientes fuertes.

Las corrientes pueden transportar objetos según su peso, forma y flotabilidad.

Los troncos y otros materiales pueden flotar y desplazarse por los ríos.

El barro puede acumularse en las orillas y zonas inundadas.

16.5. Flotabilidad

Cada objeto debe tener una flotabilidad determinada por su densidad y forma.

Los objetos metálicos generalmente deben hundirse, salvo que su diseño permita desplazar suficiente agua.

Los recipientes pueden flotar vacíos y hundirse cuando se llenan.

Los objetos flotantes pueden inclinarse, girar y darse vuelta.

Los objetos parcialmente sumergidos deben reaccionar de manera diferente según la corriente.

Los materiales pueden absorber agua y aumentar progresivamente su peso.

⸻

17. EMBARCACIONES Y NAVEGACIÓN

17.1. Construcción de embarcaciones

Se deben poder fabricar:

* Balsas sencillas con troncos unidos mediante cuerdas.
* Canoas excavadas en troncos.
* Canoas con estructuras de madera cubiertas de cuero.
* Botes pequeños con tablas ensambladas.
* Embarcaciones con cascos reforzados para transportar cargas pesadas.

Las embarcaciones deben tener diferentes dimensiones y capacidades de pasajeros.

Deben poder incorporar compartimentos interiores para guardar objetos y materiales.

Se deben poder instalar cubiertas para proteger la carga de la lluvia y las salpicaduras.

Se deben poder instalar flotadores laterales para mejorar la estabilidad.

Las piezas deben poder intercambiarse para modificar o mejorar las embarcaciones.

17.2. Construcción y reparación de cascos

Las tablas deben poder unirse utilizando clavos, clavijas de madera o cuerdas.

Se deben poder reemplazar tablas dañadas sin reconstruir toda la embarcación.

Las grietas deben poder repararse con piezas de madera y selladores.

El agua acumulada dentro de las embarcaciones debe poder retirarse utilizando recipientes o bombas.

Las reparaciones deben poder realizarse desde el interior o exterior del casco.

17.3. Propulsión

Las embarcaciones deben poder desplazarse mediante:

* Remos individuales.
* Remos dobles.
* Remos instalados en soportes sobre el casco.
* Velas de diferentes tamaños y formas.
* Múltiples mástiles.

El jugador debe poder remar manualmente y controlar la velocidad y dirección.

Debe poder ajustar la orientación y tensión de las velas según el viento.

17.4. Navegación y orientación

Se deben poder construir mecanismos de control del timón mediante cuerdas.

El jugador debe poder utilizar mapas físicos para marcar rutas y destinos.

Los anclajes deben tener diferentes pesos y diseños según el tamaño de la embarcación.

17.5. Condiciones ambientales

Las corrientes pueden acelerar, frenar o desviar embarcaciones.

Las olas pueden balancearlas, inclinarlas y desestabilizarlas.

En condiciones extremas de frío, las embarcaciones pueden quedar atrapadas en el hielo.

⸻

18. TRANSPORTE TERRESTRE

18.1. Vehículos y sistemas de transporte

Deben poder construirse:

* Trineos de madera.
* Carretillas de una rueda.
* Carros de dos ruedas tirados por animales.
* Carros de cuatro ruedas para cargas pesadas.
* Trineos para nieve y hielo.
* Carros especializados para transportar troncos y materiales largos.

18.2. Ruedas

Se deben poder fabricar ruedas sólidas talladas directamente en madera.

Las ruedas deben tener diferentes diámetros según el vehículo y la carga.

18.3. Tracción

Los vehículos pueden ser arrastrados por:

* Caballos.
* Bueyes.
* Burros.
* Mulas.

El jugador también debe poder empujarlos manualmente.

Se deben poder arrastrar utilizando cuerdas.

Deben existir sistemas de enganche para conectar animales a vehículos.

Los arneses y correas deben poder fabricarse con cuero y fibras.

18.4. Transporte de cargas

Los vehículos deben poder incluir:

* Plataformas abiertas para troncos, piedras y materiales.
* Cajas de madera para objetos pequeños.
* Contenedores desmontables.
* Sacos y bolsas asegurados mediante cuerdas.
* Sistemas de sujeción para evitar que la carga caiga durante el desplazamiento.

18.5. Física de los vehículos

Las ruedas pueden atascarse en barro, arena, nieve y terrenos blandos.

Los vehículos pueden inclinarse al atravesar pendientes laterales.

Las ruedas pueden perder contacto con el suelo en terrenos irregulares.

Se necesita más fuerza para mover vehículos cuesta arriba.

Los trineos deben presentar diferentes resistencias según la superficie.

Los vehículos deben dejar huellas en barro, arena y nieve.

18.6. Mantenimiento y personalización

Se deben poder reemplazar ruedas dañadas individualmente.

Los vehículos deben poder repararse mediante herramientas y mesas de trabajo.

Se deben poder instalar barandas laterales para evitar la caída de materiales.

Se deben poder instalar techos y cubiertas de tela, cuero o madera.

Se deben poder cambiar los sistemas de enganche para utilizar animales diferentes.

Se deben poder agregar compartimentos y cajas adicionales.

Los vehículos pueden pintarse, decorarse y tallarse.

18.7. Estacionamiento y almacenamiento

Se deben poder construir establos y espacios de estacionamiento.

Se deben poder construir depósitos para ruedas, ejes y repuestos.

Los vehículos estacionados en pendientes pueden desplazarse por efecto de la gravedad.

Los animales deben poder ayudar a arrastrar cargas pesadas.

⸻

19. CAMINOS, PUENTES E INFRAESTRUCTURA

19.1. Construcción de caminos

El jugador debe poder despejar manualmente senderos entre bosques y zonas naturales.

Se deben poder construir:

* Caminos elevados sobre terrenos inundables o pantanosos.
* Caminos construidos con troncos colocados transversalmente.

19.2. Puentes de madera

Los puentes deben poder construirse utilizando troncos enteros como vigas principales.

También deben poder utilizarse tablas ensambladas para formar plataformas de paso.

Se deben poder construir puentes colgantes mediante cuerdas, fibras y madera.

Deben poder instalarse barandas laterales para evitar caídas.

Se deben poder construir pilares de madera dentro de ríos poco profundos.

Las piedras deben poder utilizarse como bases de apoyo para los pilares.

Los puentes deben tener diferentes longitudes y anchuras.

Deben permitir el paso de personas, animales y vehículos de carga.

La estructura debe contemplar la estabilidad y resistencia de cada componente.

⸻

20. DEPÓSITOS Y ALMACENAMIENTO DE MATERIALES

20.1. Construcción de depósitos

Se deben poder construir depósitos de madera para almacenar recursos.

También deben existir cobertizos abiertos para materiales voluminosos.

Los troncos deben poder almacenarse en pilas organizadas por tamaño y longitud.

Las piedras deben poder apilarse según su tipo y tamaño.

Se deben poder construir estanterías para herramientas y objetos pequeños.

Los barriles deben poder utilizarse para almacenar líquidos y otros materiales.

20.2. Capacidad y organización

Cada depósito debe tener una capacidad máxima según sus dimensiones.

Los materiales deben colocarse y retirarse manualmente.

Los objetos deben poder organizarse en:

* Estantes.
* Cajas.
* Compartimentos.

Los materiales deben poder apilarse hasta una altura determinada antes de perder estabilidad.

Los depósitos deben poder ampliarse agregando nuevas secciones.

Se deben poder colocar carteles para identificar el contenido.

Los depósitos deben poder construirse con diferentes alturas, anchuras y distribuciones interiores.

⸻

21. REFUGIOS Y VIVIENDAS

21.1. Tipos de construcciones

El jugador debe poder construir:

* Refugios improvisados con ramas, hojas y troncos.
* Cabañas de madera utilizando troncos enteros.
* Viviendas con paredes de tablas ensambladas.
* Refugios con barro, arcilla y estructuras de madera.
* Viviendas de piedra con mortero de barro.
* Techos de paja, hojas, madera y tejas de cerámica.
* Viviendas con diferentes habitaciones y divisiones interiores.
* Construcciones de diferentes tamaños según los recursos disponibles.
* Ampliaciones mediante nuevas habitaciones y estructuras.
* Refugios temporales desmontables y transportables.

21.2. Cimientos y soportes

Se deben poder utilizar pilares de madera enterrados en el suelo.

Las vigas horizontales deben distribuir el peso de las paredes y los techos.

Las esquinas deben poder reforzarse mediante vigas diagonales.

La estabilidad de una vivienda debe depender de su estructura y de la resistencia del terreno.

21.3. Construcción de paredes

Se deben poder colocar troncos horizontalmente, uno encima de otro.

También deben poder ensamblarse tablas verticalmente para formar paredes.

Las tablas deben poder ensamblarse horizontalmente sobre estructuras de madera.

Los espacios entre troncos deben poder rellenarse con barro, arcilla o fibras.

Se deben poder construir paredes mediante entramados de ramas recubiertos de barro.

Las aberturas para puertas y ventanas deben poder crearse durante la construcción.

21.4. Techos

Deben existir:

* Techos inclinados de una sola pendiente.
* Techos inclinados de dos o más pendientes.
* Techos de paja, pasto seco y fibras vegetales.
* Techos de hojas grandes superpuestas.
* Techos de tablas de madera ensambladas.
* Techos de tejas de cerámica colocadas individualmente.
* Techos de piedra para construcciones resistentes.
* Techos sostenidos por estructuras de troncos y vigas.
* Techos con varias capas para mejorar el aislamiento.

21.5. Aislamiento

Se debe poder utilizar barro y arcilla para sellar grietas y espacios entre paredes.

Se deben poder colocar fibras vegetales entre las paredes para conservar el calor.

Se deben poder utilizar lana y pelo animal como aislantes térmicos.

Se deben poder construir paredes dobles con espacios de aire interiores.

⸻

22. MUEBLES Y EQUIPAMIENTO INTERIOR

22.1. Muebles disponibles

Se deben poder fabricar:

* Mesas de madera.
* Sillas de madera.
* Camas con estructuras de madera y colchones de fibras naturales.
* Estanterías.
* Armarios.
* Cofres.
* Baúles.
* Bancos.
* Asientos construidos con troncos o tablas.
* Chimeneas y hogares interiores.
* Escaleras de madera.
* Separaciones interiores.
* Pisos de tablas, piedra, barro o cerámica.
* Puertas interiores.
* Ventanas con marcos de madera.
* Decoraciones de madera, piedra, huesos y fibras.

22.2. Interacción física con los muebles

Cada mueble debe construirse ensamblando físicamente sus componentes.

Los muebles deben poder moverse, levantarse, arrastrarse y rotarse.

Los muebles pesados deben requerir más fuerza para desplazarse.

Deben poder desmontarse para transportarlos o repararlos.

Los cajones y puertas deben poder abrirse y cerrarse.

Los cofres y armarios deben tener capacidad de almacenamiento limitada.

Los muebles deben poder fabricarse en diferentes tamaños y diseños.

Se deben poder combinar materiales como madera, cuero y metal en un mismo mueble.

⸻

23. PUERTAS Y VENTANAS

Se deben poder fabricar puertas utilizando troncos y estructuras de madera.

Las puertas deben utilizar bisagras fabricadas de madera o metal.

Se deben poder construir ventanas con telas, pieles y materiales translúcidos como cerramiento.

Las puertas y ventanas deben poder desmontarse y reemplazarse.

Los sistemas de apertura deben comportarse físicamente según sus componentes.

⸻

24. VENTILACIÓN DE LAS VIVIENDAS

La ventilación debe formar parte del comportamiento físico de las construcciones.

Se deben contemplar:

* Circulación natural del aire.
* Ventilación cruzada.
* Acumulación y evacuación de humo.
* Interacción entre aberturas y condiciones ambientales.
* Ventilación de espacios interiores.

El diseño de las construcciones debe permitir que las instalaciones de fuego y las chimeneas interactúen con el sistema de ventilación.

⸻

25. PRINCIPIOS GENERALES DE IMPLEMENTACIÓN

Todas las características anteriores deben integrarse en un sistema coherente.

No quiero que cada sistema funcione de forma aislada.

Por ejemplo:

* La madera obtenida al talar árboles debe poder procesarse, almacenarse y utilizarse para fabricar herramientas, muebles, vehículos, puentes y viviendas.
* Las fibras vegetales deben poder utilizarse para fabricar cuerdas, redes, ropa, aislamiento y elementos de construcción.
* Los materiales animales deben poder aprovecharse en ropa, herramientas, cuerdas, recipientes y estructuras.
* La arcilla debe poder utilizarse para fabricar cerámica, ladrillos, tejas, tuberías y hornos.
* Los metales deben poder convertirse en herramientas, componentes y mecanismos.
* Las estaciones de trabajo deben permitir transformar físicamente los materiales obtenidos.
* Los vehículos deben facilitar el transporte de los recursos extraídos y procesados.
* Los depósitos deben permitir almacenar los materiales y productos fabricados.
* Los materiales almacenados deben conservar sus propiedades o deteriorarse según las condiciones ambientales.

25.1. Física consistente

Todos los sistemas deben compartir principios físicos coherentes.

Un objeto no debe tener un peso arbitrario si sus dimensiones y materiales indican otro comportamiento.

Una estructura debe soportar cargas según sus componentes y uniones.

Los vehículos deben responder a la masa transportada, la superficie y la pendiente.

Las embarcaciones deben responder a su flotabilidad, carga y condiciones del agua.

Los materiales deben reaccionar al calor, humedad, impactos y desgaste.

Los procesos de fabricación deben respetar las propiedades de los materiales utilizados.

25.2. Interacción manual

Siempre que una actividad requiera trabajo físico, el jugador debe poder participar directamente.

Evitar convertir procesos complejos en una única acción automática.

La fabricación, construcción, reparación, transporte y mantenimiento deben mantener la coherencia con el nivel de simulación buscado.

25.3. Persistencia

Los trabajos incompletos deben poder permanecer en el mundo para continuarse posteriormente cuando corresponda.

Los materiales, herramientas, componentes y objetos deben conservar su estado físico.

Las construcciones y los vehículos deben poder modificarse y repararse sin necesidad de destruirlos completamente.

⸻

26. INSTRUCCIONES OBLIGATORIAS PARA LA IA DESARROLLADORA

Quiero que utilices este documento como una especificación funcional del juego, no como una simple lista de ideas.

Antes de implementar, realiza las siguientes tareas:

1. Analiza todas las características y agrúpalas en sistemas técnicos relacionados.
2. Identifica las dependencias entre materiales, herramientas, estaciones de trabajo y productos.
3. Diseña una arquitectura que permita que los diferentes sistemas compartan propiedades físicas y recursos.
4. Comprueba qué sistemas ya están implementados en el proyecto.
5. Conserva las características existentes que sean compatibles con estas especificaciones.
6. Identifica las características que todavía no existen.
7. Evita duplicar sistemas que ya estén funcionando.
8. Implementa las características faltantes de forma progresiva y coherente.
9. Verifica que las mecánicas interactúen entre sí.
10. Mantén intacto el estilo gráfico ya definido.

No elimines características simplemente porque su implementación sea compleja. Si alguna requiere dividirse en varias etapas técnicas, conserva su objetivo y planifica su desarrollo.

No sustituyas una mecánica física por una animación o una interfaz que solamente simule su funcionamiento.

No inventes sistemas que contradigan las decisiones seleccionadas.

Cuando una característica necesite detalles técnicos adicionales que todavía no están definidos, propón una implementación coherente con los principios de esta especificación, sin presentar esa propuesta como una decisión que ya tomé.

26.1. Control de integridad

Quiero que mantengas una lista de seguimiento de todas las características de este documento.

Cada característica debe tener uno de estos estados:

* No implementada.
* En desarrollo.
* Implementada.
* Implementada parcialmente.
* Pendiente de pruebas.
* Verificada.

No marques una característica como implementada simplemente porque exista un objeto visual o una opción en un menú.

Debe funcionar dentro del juego y relacionarse correctamente con los sistemas correspondientes.

26.2. Entregables

Quiero que me presentes:

1. Un análisis de la arquitectura necesaria.
2. Un inventario de los sistemas ya existentes.
3. Una lista de las características faltantes.
4. Un plan de implementación ordenado por dependencias.
5. La implementación de los sistemas.
6. Pruebas de funcionamiento e integración.
7. Un registro de las características terminadas y pendientes.

Objetivo final: conseguir una etapa de supervivencia profunda, interconectada y físicamente coherente, donde el jugador pueda obtener recursos naturales, transformarlos mediante trabajo manual, fabricar herramientas y objetos, construir infraestructura, establecer refugios y viviendas, transportar materiales y desarrollar progresivamente sus capacidades utilizando sistemas que interactúen entre sí.

Este documento representa las decisiones que tomé durante el diseño de la Etapa S3. Debe utilizarse como referencia principal durante todo su desarrollo.
