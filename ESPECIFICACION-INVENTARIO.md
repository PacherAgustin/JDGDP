<!-- Textual de la persona dueña, 30/12/2026. No se edita. -->

DESARROLLO Y MEJORA DEL SISTEMA DE INVENTARIO, BOLSILLOS, ALMACENAMIENTO Y TRANSPORTE

Quiero que desarrolles y mejores profundamente el sistema de inventario de mi juego de supervivencia, priorizando el realismo físico, la lógica de los materiales, las dimensiones de los objetos, las limitaciones humanas y la progresión mediante la fabricación de herramientas y elementos de transporte.

IMPORTANTE: No busco gráficos hiperrealistas. El objetivo es conseguir un mundo con físicas, materiales, objetos y sistemas de interacción realistas, aunque visualmente el juego mantenga un estilo gráfico propio, optimizado y sin necesidad de alcanzar el realismo visual extremo.

No quiero que implementes un inventario genérico. Quiero un sistema coherente en el que cada objeto tenga dimensiones, peso, volumen, propiedades físicas y requisitos de almacenamiento independientes.

Antes de modificar el proyecto, analiza el sistema de inventario existente, sus interfaces, sus dependencias y sus funcionalidades. Aprovecha todo lo que ya esté correctamente implementado y modifica únicamente lo necesario para conseguir el resultado solicitado.

⸻

1. INVENTARIO PRINCIPAL: 9 SLOTS DE ACCESO RÁPIDO

Actualmente existe una barra de acceso rápido en la parte inferior de la pantalla, pero aparentemente tiene entre 6 y 7 espacios.

Quiero que se modifique para que tenga exactamente 9 slots principales, organizados horizontalmente en la parte inferior de la pantalla.

Características:

* Deben existir exactamente 9 espacios.
* Cada espacio representa un objeto o una herramienta que el personaje puede seleccionar rápidamente.
* El jugador puede cambiar entre los 9 slots.
* Debe existir una indicación visual clara del slot seleccionado.
* La selección debe funcionar mediante teclado, rueda del ratón y controles compatibles con el sistema de entrada del juego.
* Los objetos deben poder trasladarse desde el inventario general hacia cualquiera de los 9 slots.
* Los objetos seleccionados deben poder utilizarse directamente cuando corresponda.
* Si un objeto se consume, se rompe o se agota, el slot debe actualizarse correctamente.
* Los slots deben mostrar cantidades cuando corresponda.
* No deben permitir almacenar objetos que excedan sus propias reglas de almacenamiento.

Estos 9 slots son una barra de acceso rápido independiente del inventario de los bolsillos.

No quiero que los 9 slots representen 9 espacios físicos adicionales en el cuerpo del personaje. Son espacios de selección rápida que permiten acceder a determinados objetos disponibles para el personaje.

La barra debe conservar una apariencia limpia, discreta y funcional.

2. ICONO DE MOCHILA Y ACCESO AL INVENTARIO

A la izquierda de los 9 slots principales quiero incorporar un icono de mochila.

Este icono debe funcionar como botón de acceso al inventario del personaje.

Al pulsarlo:

* Se abre la interfaz del inventario.
* Se muestran los objetos que el personaje lleva en sus bolsillos.
* Se muestra la distribución física de los objetos mediante un sistema de cuadrícula tipo Tetris.
* Se permite organizar, mover, dividir y combinar objetos cuando corresponda.
* Se muestra el peso total transportado.
* Se muestran las dimensiones y características de los objetos al seleccionarlos.

IMPORTANTE: El personaje comienza sin mochila.

Por lo tanto, el inventario inicial debe representar exclusivamente lo que una persona puede llevar razonablemente en sus bolsillos.

No quiero que el personaje tenga una capacidad inicial exagerada ni que pueda guardar cantidades ilimitadas de materiales.

3. INVENTARIO FÍSICO DE LOS BOLSILLOS

El personaje debe disponer de un inventario inicial pequeño, pero funcional.

Debe ser suficiente para llevar algunos objetos básicos de supervivencia sin convertirlo en un sistema excesivamente restrictivo.

La capacidad debe estar determinada por el espacio físico disponible en los bolsillos y no por una cantidad arbitraria de objetos.

Quiero que se tenga en cuenta:

* Cantidad de bolsillos disponibles.
* Capacidad física de cada bolsillo.
* Dimensiones de los objetos.
* Forma de los objetos.
* Peso individual.
* Volumen ocupado.
* Posibilidad de deformación.
* Fragilidad.
* Compatibilidad con otros objetos.
* Posibilidad de apilar objetos.

No todos los objetos deben poder guardarse en cualquier bolsillo.

Por ejemplo:

* Una manzana puede ocupar un espacio relativamente pequeño.
* Una piedra puede ocupar un espacio similar, pero tener más peso.
* Un cuchillo puede necesitar una posición específica por su forma.
* Una cuerda puede enrollarse y ocupar menos espacio que si está extendida.
* Un objeto largo puede no caber en determinados bolsillos.
* Los objetos frágiles deben poder dañarse si se almacenan de forma inadecuada.

El inventario debe diferenciar entre capacidad de volumen, espacio físico y capacidad de peso.

No quiero que el personaje pueda transportar objetos infinitamente pesados simplemente porque todavía tiene casillas libres.

4. SISTEMA DE ORGANIZACIÓN TIPO TETRIS

Esta es una de las partes más importantes del sistema.

Quiero un inventario visual basado en una cuadrícula en la que cada objeto ocupe una cantidad determinada de casillas según sus dimensiones.

Cada objeto debe tener una forma y un tamaño propios.

No quiero que todos los materiales ocupen automáticamente una casilla.

Por ejemplo:

* Una manzana: 1 casilla.
* Una piedra pequeña: 1 casilla.
* Una piedra grande: varias casillas.
* Una rama pequeña: varias casillas dependiendo de su longitud.
* Una cuerda enrollada: un espacio compacto.
* Una herramienta larga: una forma alargada.
* Un tronco: no debería poder almacenarse en los bolsillos.

Estos son ejemplos orientativos. Los tamaños definitivos deben determinarse mediante un sistema coherente de dimensiones físicas y no asignarse arbitrariamente.

4.1. Dimensiones independientes de cada objeto

Cada objeto, material y recurso debe tener sus propias características dimensionales.

Quiero que cada elemento tenga, como mínimo:

* Longitud.
* Anchura.
* Altura.
* Volumen.
* Peso.
* Forma de almacenamiento.
* Tamaño en la cuadrícula.
* Posibilidad de rotación.
* Posibilidad de apilamiento.
* Capacidad de deformación.
* Fragilidad.

El tamaño de un objeto no debe depender únicamente de su categoría.

Dos piedras pueden tener tamaños diferentes. Dos ramas pueden tener longitudes diferentes. Dos piezas de madera pueden tener dimensiones diferentes.

El sistema debe permitir que existan variaciones individuales entre objetos de una misma categoría.

Por ejemplo, una manzana pequeña puede ocupar una casilla, mientras que una manzana considerablemente más grande podría necesitar más espacio.

4.2. Rotación de objetos

Permitir rotar los objetos dentro de la cuadrícula cuando su forma lo permita.

Por ejemplo:

* Una rama puede colocarse horizontal o verticalmente.
* Una herramienta puede cambiar de orientación.
* Una cuerda enrollada puede tener una forma compacta.
* Un objeto irregular puede necesitar una disposición particular.

La rotación no debe modificar las dimensiones físicas reales del objeto, solamente su orientación de almacenamiento.

4.3. Apilamiento de objetos

Implementar un sistema de apilamiento inteligente.

Algunos objetos pueden apilarse y otros no.

Ejemplos:

* Piedras pequeñas.
* Frutas.
* Semillas.
* Materiales pequeños.
* Recursos recolectables.
* Fragmentos de materiales.

El apilamiento debe depender del tamaño, peso, forma y compatibilidad de los elementos.

No quiero que se puedan acumular 999 unidades de cualquier recurso en una sola casilla.

Cada pila debe tener un límite físico razonable.

Cuando una pila supera su capacidad, los objetos adicionales deben ocupar nuevas casillas.

Los objetos de diferentes dimensiones no deben apilarse automáticamente si no son compatibles.

5. SISTEMA DE MOCHILAS Y TRANSPORTE EN LA ESPALDA

La capacidad de inventario debe aumentar progresivamente mediante la fabricación, obtención y utilización de elementos de transporte.

El personaje comienza sin mochila y con una capacidad limitada a sus bolsillos.

Posteriormente podrá fabricar o conseguir diferentes soluciones de transporte.

Quiero que el sistema contemple diferentes posibilidades:

* Bolsas pequeñas.
* Bolsas de tela.
* Bolsas de cuero.
* Mochilas rudimentarias.
* Mochilas de mayor capacidad.
* Sacos.
* Bolsas de transporte especializadas.
* Otros elementos de acarreo que puedan incorporarse en el futuro.

Cada elemento debe tener dimensiones, materiales, peso propio y capacidad de almacenamiento.

5.1. Progresión de capacidad

La capacidad debe incrementarse de manera progresiva.

Ejemplo de progresión:

Nivel inicial:

* Solamente bolsillos.
* Capacidad reducida.
* Objetos pequeños y algunos elementos compactos.

Primera progresión:

* Fabricación de una bolsa sencilla.
* Capacidad adicional limitada.
* Posibilidad de transportar más recursos pequeños.

Segunda progresión:

* Bolsa de mayor tamaño o mochila rudimentaria.
* Mayor capacidad.
* Posibilidad de almacenar herramientas y materiales adicionales.

Progresión avanzada:

* Mochilas más resistentes y espaciosas.
* Mayor capacidad de transporte.
* Diferentes configuraciones de almacenamiento.

No quiero que la progresión sea simplemente aumentar el número de casillas.

Cada mochila debe tener una distribución física propia, una forma, dimensiones y capacidad de carga determinadas por su construcción.

5.2. Características individuales de las mochilas

Cada mochila debe tener:

* Dimensiones exteriores.
* Capacidad interior.
* Peso vacío.
* Peso máximo recomendado.
* Resistencia de los materiales.
* Durabilidad.
* Protección frente a la lluvia, cuando corresponda.
* Posibilidad de deterioro.
* Capacidad de almacenamiento por cuadrícula.
* Compatibilidad con diferentes objetos.

Las mochilas más grandes no necesariamente deben ser siempre mejores.

Una mochila pesada puede reducir la comodidad del personaje. Una mochila de materiales resistentes puede soportar más peso, pero requerir recursos más difíciles de conseguir.

6. DIFERENCIACIÓN ENTRE PESO, VOLUMEN Y ESPACIO

Quiero que el sistema diferencie claramente tres conceptos:

Peso: cuánto pesa realmente el objeto.

Volumen: cuánto espacio físico ocupa.

Espacio de inventario: cuántas casillas necesita según su forma y dimensiones.

Estos tres valores no deben confundirse.

Ejemplos:

* Una piedra pequeña puede ocupar una casilla y pesar bastante.
* Una pluma puede ocupar una casilla y pesar prácticamente nada.
* Una rama puede ocupar varias casillas y pesar poco.
* Una pieza de metal puede ocupar poco espacio y tener mucho peso.
* Una cuerda puede ocupar poco espacio cuando está enrollada, pero mucho más cuando está extendida.

El jugador debe poder alcanzar el límite de peso antes de llenar completamente su inventario.

También debe poder quedarse sin espacio físico aunque todavía tenga margen de peso disponible.

7. INTERACCIÓN Y ORGANIZACIÓN DEL INVENTARIO

Quiero una interfaz funcional y fácil de entender.

Debe permitir:

* Arrastrar objetos entre espacios.
* Cambiar la orientación de los objetos.
* Dividir pilas.
* Combinar pilas compatibles.
* Organizar automáticamente los objetos.
* Soltar objetos al suelo.
* Trasladar objetos entre bolsillos y mochilas.
* Mover objetos hacia los 9 slots principales.
* Consultar las características de cada objeto.
* Mostrar advertencias cuando un objeto no cabe.
* Mostrar advertencias cuando se supera el peso permitido.

Cuando el jugador intente colocar un objeto en un espacio ocupado, el sistema debe comprobar si puede realizar un intercambio o si la operación no es válida.

No debe desaparecer ningún objeto durante las transferencias.

Las operaciones de inventario deben ser seguras y consistentes.

8. INTEGRACIÓN CON EL MUNDO Y LAS FÍSICAS

El inventario no debe funcionar como un sistema completamente independiente del mundo.

Quiero que los objetos tengan una relación realista con el entorno.

Ejemplos:

* Los objetos soltados deben aparecer físicamente en el suelo.
* Los objetos deben conservar sus dimensiones y propiedades.
* Los materiales pueden deteriorarse según sus características.
* Los alimentos pueden sufrir cambios dependiendo de las condiciones de almacenamiento.
* Los objetos frágiles pueden romperse.
* Los materiales mojados pueden modificar su peso.
* Los elementos almacenados en contenedores deben respetar las características del contenedor.

El sistema debe permitir futuras ampliaciones, como almacenamiento en cofres, barriles, cajas, vehículos y estructuras construidas por el jugador.

9. CONSECUENCIAS DEL PESO TRANSPORTADO

El peso transportado debe tener consecuencias físicas y jugables.

Por ejemplo:

* Cuanto mayor sea el peso, mayor será el esfuerzo físico.
* El movimiento puede volverse progresivamente más lento.
* La aceleración puede reducirse.
* La resistencia física puede consumirse más rápidamente.
* Saltar puede resultar más difícil.
* La capacidad de desplazamiento puede verse afectada.
* Transportar cargas excesivas puede generar penalizaciones importantes.

No quiero cambios exagerados o artificiales.

Las consecuencias deben ser graduales y estar relacionadas con el peso total, la distribución de la carga y las capacidades físicas del personaje.

10. ARQUITECTURA TÉCNICA Y ESCALABILIDAD

Este sistema debe estar preparado para incorporar nuevos materiales, herramientas, alimentos, objetos y elementos de transporte sin tener que reconstruir el inventario desde cero.

Quiero una arquitectura basada en datos individuales de objetos.

Cada objeto debe poder definirse mediante parámetros propios.

El sistema debe permitir incorporar nuevos elementos sin tener que programar manualmente una lógica completamente diferente para cada uno.

Separar correctamente:

* Datos de los objetos.
* Dimensiones físicas.
* Propiedades de materiales.
* Lógica de almacenamiento.
* Lógica de apilamiento.
* Lógica de transporte.
* Interfaz visual.
* Interacción del jugador.
* Consecuencias físicas del peso.

La cuadrícula debe calcular automáticamente el espacio necesario para cada objeto según sus dimensiones y reglas de almacenamiento.

Debe existir una lógica central que valide todas las operaciones de inventario.

Evitar duplicaciones, pérdida de objetos, inconsistencias de cantidades y errores al transferir elementos entre diferentes contenedores.

11. COMPATIBILIDAD CON EL SISTEMA ACTUAL

Antes de implementar:

1. Examina el inventario que ya existe.
2. Identifica cuántos slots principales tiene actualmente.
3. Identifica cómo se almacenan los objetos.
4. Comprueba cómo funcionan los materiales existentes.
5. Revisa las interacciones actuales.
6. Identifica los sistemas que dependen del inventario.
7. Comprueba si existen herramientas, alimentos y recursos que deban adaptarse.

No elimines funcionalidades existentes que ya funcionan correctamente.

No sustituyas sistemas completos sin una razón técnica.

No crees un sistema paralelo que termine siendo incompatible con el resto del juego.

Adapta los objetos ya existentes al nuevo sistema y prepara la estructura para los materiales que se incorporen posteriormente.

12. PRUEBAS Y VALIDACIÓN

Una vez implementado, realiza pruebas reales de funcionamiento.

Como mínimo:

* Comprobar que existen exactamente 9 slots principales.
* Comprobar que el icono de mochila abre y cierra el inventario.
* Comprobar que el personaje comienza únicamente con sus bolsillos.
* Comprobar que los bolsillos tienen capacidad limitada.
* Comprobar que una manzana ocupa el espacio definido.
* Comprobar que objetos de diferentes dimensiones ocupan espacios diferentes.
* Comprobar que se pueden rotar objetos.
* Comprobar que el apilamiento respeta sus límites.
* Comprobar que el peso y el volumen funcionan independientemente.
* Comprobar que las mochilas aumentan la capacidad de almacenamiento.
* Comprobar que los objetos pueden transferirse entre diferentes contenedores.
* Comprobar que los objetos soltados aparecen físicamente en el mundo.
* Comprobar que no se pierden ni duplican objetos.
* Comprobar que las consecuencias del peso funcionan correctamente.

Corregir los errores encontrados antes de considerar terminado el sistema.

⸻

RESULTADO FINAL QUE BUSCO

Quiero un sistema de inventario de supervivencia que combine:

1. Una barra inferior de exactamente 9 slots de acceso rápido.
2. Un icono de mochila a la izquierda de esa barra.
3. Un inventario inicial pequeño basado en los bolsillos del personaje.
4. Una organización visual tipo Tetris.
5. Dimensiones individuales para absolutamente todos los objetos y materiales.
6. Peso, volumen y espacio de almacenamiento independientes.
7. Apilamiento realista y limitado.
8. Rotación de objetos.
9. Mochilas y diferentes elementos de transporte fabricables.
10. Progresión gradual de la capacidad de almacenamiento.
11. Consecuencias físicas del peso transportado.
12. Integración con las físicas y los materiales del mundo.

PRINCIPIO FUNDAMENTAL: El jugador no debe poder llevar un objeto simplemente porque existe un espacio vacío en el inventario. Debe poder llevarlo porque sus dimensiones, forma, peso y características son compatibles con el espacio físico disponible.

Quiero que el inventario se sienta como el almacenamiento real de una persona que está sobreviviendo en un entorno físico, no como una colección ilimitada de casillas de videojuego.

Prioriza la coherencia física, la profundidad de simulación, la modularidad y la escalabilidad. No sacrifiques estos aspectos por una interfaz visualmente atractiva.

Implementa el sistema directamente sobre el proyecto existente, conserva las funcionalidades compatibles y verifica su funcionamiento completo.
