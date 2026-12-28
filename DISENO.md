# Diseño del juego

Cada decisión lleva una marca:
- **[C] Confirmada**: la pidió o la eligió la persona dueña del proyecto.
- **[H] Hipótesis**: propuesta razonable que falta probar o confirmar.

Los números son valores iniciales y van en archivos de datos para poder cambiarlos.

## 1. Visión

- [C] Empieza con un hombre y una mujer en una pradera, con ropa rota y sin recursos. Termina en un pueblo.
- [C] La satisfacción principal es ver crecer y mejorar la aldea. Sobrevivir es el obstáculo, no el objetivo.
- [C] Se distingue por su ritmo pausado y por lo que se puede hacer con los materiales de forma semirrealista. El invierno es una presión más, no el tema central.
- [C] **Tensión central:** cada material sirve para varias cosas y hay que elegir en qué usarlo.
- [C] Después de la meta se puede seguir jugando sin límite.
- [C] El MVP (la primera versión completa) tiene pocos materiales. Después crece combinando materiales, propiedades y procesos, no programando cada objeto por separado.
- [C] Primer mapa: pradera templada con cuatro estaciones. Se empieza en primavera.
- [C] Lo que más motiva después de la meta: avanzar en tecnología hasta la electricidad y conquistar otras aldeas. Ver "Tensiones abiertas".

## 2. Tiempo

- [C] Tiempo real, nunca por turnos. Se ve a los aldeanos caminar, trabajar, volver a su casa y hacer su vida, como en Age of Empires o Anno 1800.
- [C] Un día de 24 horas del juego dura 24 minutos reales a x1.
- [C] Año de **28 días**: 4 meses de 7 días, uno por estación. Reemplaza al plan original de 84 días.
- [C] Velocidades: pausa, x1, x3, x5 y x7, dibujadas con flechas y sin números. Todo lo que se mueve sigue la velocidad: gente, hojas, agua y fuego.
- [C] De noche, cuando todos duermen, el tiempo corre a x10 solo. Vuelve a la velocidad elegida al despertar o si hay un aviso importante.
- [C] Lo que ordena quien juega se cumple siempre, también en la hora de descanso. Quien pasa la noche sin dormir rinde menos al otro día.
- [C] No se muestra la hora: se intuye por la luz, el color y las sombras. Sí se ve la estación y cuánto falta para que cambie, en un arco con una flecha.
- [C] Cultivos, embarazo y edades se miden en estaciones; comida y sueño, en días.
- [C] A x1 el juego es lento a propósito, pero no pesado: la gente camina a 1,85 metros por segundo. Las horas no cambian.
- [C] A x1 no deben pasar más de 5 minutos sin nada útil que decidir. Se mide desde la etapa 3.

| Duración real | a x1 | a x5 |
|---|---|---|
| 1 día | 24 min | casi 5 min |
| 1 estación (7 días) | 2 h 48 min | 34 min |
| Hasta el primer invierno (21 días) | 8 h 24 min | 1 h 41 min |
| 1 año | 11 h 12 min | 2 h 14 min |
| De bebé a adulto (12 estaciones) | 33 h 36 min | 6 h 43 min |

## 3. Aldeanos

- [C] Son individuos: nombre, edad, salud, hambre, frío y habilidades.
- [C] Con habilidad 0 se trabaja muy lento. Sube trabajando, y más habilidad es más rapidez.
- [C] Los dos fundadores y los nacidos en la aldea empiezan con todo en 0.
- [C] Hombres y mujeres pueden hacer todos los trabajos.
- [C] Sin ánimo, relaciones complejas ni personalidad.
- [C] Objetivo de 30 a 50 aldeanos, a confirmar midiendo en el iPhone, también a x5.

### Edades
- [C] Cada estación suma un año y medio de edad.
- [C] Desde las 4 estaciones (6 años): junta bayas o acompaña a su madre o padre al trabajo. Si acompaña, aprende despacio esa habilidad y no produce. Nada peligroso.
- [C] Desde las 12 estaciones (18 años): adulto. Puede hacer todos los trabajos y formar pareja.
- [C] Los aldeanos envejecen y mueren de viejos: desde los 60 trabajan más lento y mueren entre los 65 y los 80, con aviso previo.
- [H] La vejez se programa en la etapa 6. En la etapa 1 no hace falta: son 5 años de juego (30 años de edad) y los adultos empiezan jóvenes.

### Salud y muerte
- [C] El hambre y el frío bajan la salud y el ritmo de trabajo.
- [C] Los fundadores mueren como cualquier otro. Si muere uno, se sigue con el que queda.
- [C] Cuando la salud llega a cero, morir o sobrevivir depende de qué le pasó, no de una regla única.
- [C] Más adelante hay centros de salud. Con ellos se salvan las lesiones que no son mortales; las mortales siguen matando.
- [C] Con salud cero por una sola causa, la persona cae y se la puede salvar durante un día: otra le lleva comida o leña. Quién va lo elige quien juega. Por hambre y frío a la vez, muere.
- [C] Sin comida guardada, solo come del arbusto quien ya está perdiendo salud.
- [C] Cómo se cumple eso, sin azar, para que se pueda entender y evitar:

| Gravedad | Sin centro de salud | Con centro de salud |
|---|---|---|
| Leve | Se recupera solo, trabajando menos | Se recupera más rápido |
| Grave | Cae; muere si en un día nadie le lleva lo que le falta | Sobrevive |
| Mortal | Muere | Muere |

- [C] En el MVP solo existen dos causas: hambre y frío. Llegar a cero por una sola es *grave*; por las dos a la vez es *mortal*.

### Frío, fuego y comida de invierno
- [H] El frío depende de la estación y de la hora: nada en verano, algo en las noches de primavera, más en las de otoño, y todo el día en invierno.
- [H] Abrigan el fuego y el refugio; juntos, mejor. Quien tiene frío va solo a abrigarse y después vuelve a su trabajo.
- [C] La fogata arde hasta que se le acaba la leña, también si no hay nadie. Apagada, se prende llevándole leña. Gasta más cuanto más frío hace.
- [C] En el primer invierno se vive de la pesca. Los animales y la carne llegan después, y los de granja más adelante.
- [H] El río da menos pescado en invierno. La comida dura más cuando hace frío.

### Población
- [C] Viajeros: un mensaje avisa que alguien quiere unirse y muestra nombre, edad, habilidades y para cuántos días alcanza la comida si se acepta. Se acepta o se rechaza.
- [C] Condiciones: fuego y comida. El refugio no es obligatorio, pero hace que lleguen más seguido. Llegan con algunas habilidades bajas.
- [C] Parejas de adultos con casa y comida pueden tener hijos. Embarazo: 3 estaciones, con menor ritmo de trabajo.
- [H] Con un solo adulto vivo siguen llegando viajeros si hay fuego y comida. Si no, la partida quedaría trabada.

## 4. Perder y dificultad

- [C] Perder es definitivo: la partida termina y no se puede volver atrás.
- [H] Se pierde cuando no queda nadie vivo. Se ve un resumen de cuánto duró, qué pasó y por qué, y solo se puede empezar otra aldea.
- [C] El primer año es difícil, pero un solo error no termina la partida.
- [H] Como perder es definitivo, todo peligro de muerte avisa con tiempo para reaccionar. Así las dos reglas anteriores conviven.
- [C] Habrá dificultad elegible: tranquila, normal y dura. Hasta la etapa 7 existe solo la normal; las otras dos llegan ahí, con el balance.

## 5. Materiales

- [C] Cada material tiene pocas propiedades, como humedad, resistencia, valor como combustible y color. Las recetas usan esas propiedades. Nada se inventa fuera de esas reglas.
- [C] No se agrega un material si no tiene al menos 2 usos o estados que cambien una decisión.
- [C] Ropa y herramientas se gastan. La ropa protege del frío; las herramientas aceleran el trabajo.

| Material del MVP [C] | Estados | Usos |
|---|---|---|
| Madera | fresca, seca, carbón | construir, calentar, ahumar, herramientas |
| Fibras y hojas | | techo, cuerdas, ropa simple, cama |
| Piedra | | herramientas, fogata, cimientos |
| Cuero | crudo (se pudre), curado | ropa y bolsas de carga |
| Hueso | | herramientas y agujas |
| Comida | fresca, seca, ahumada, podrida | comer; la podrida es abono |

## 6. Vivienda

- [C] Dormir en el suelo junto a la fogata → refugio de hojas y poca madera → cabaña de madera → mejores casas.
- [H] Quien duerme en el suelo trabaja más lento al otro día; junto al fuego, un poco menos; en el refugio, normal.
- [C] Cada nivel protege más y se ve distinto.

## 7. Puestos de trabajo

- [C] Al inicio se recolecta a mano, sin edificios. Los puestos aparecen al construirlos.
- [C] MVP: leñador, caza, huerta, ahumadero y taller (ropa, herramientas y cuero).
- [C] Al tocar un edificio se abre su menú: aldeanos libres primero, después ocupados con su puesto actual, la habilidad de cada uno para esa tarea y botones + y -. También se puede elegir a mano.
- [C] A cada aldeano se le da un trabajo que sigue solo. También se puede tocar un árbol o una piedra puntual para que empiece por ahí.
- [C] La asignación se mantiene hasta que el jugador la cambie. El juego nunca reasigna solo.
- [C] Huerta: 2 cultivos en el MVP. Uno rinde mucho y muere con la helada; el otro resiste el frío y rinde poco. Si no hay nada que hacer, sus trabajadores figuran como disponibles, pero conservan su puesto.

## 8. Transporte y abastecimiento

- [C] Los materiales se juntan de a 1, a la vista. Cuanta más habilidad, menos tarda cada unidad.
- [C] Cada unidad se suma al total cuando se deja en el acopio, no al juntarla.
- [C] Lo que se puede contar a simple vista coincide con la cantidad real: cada edificio muestra exactamente las piezas que pide su receta, ni una más ni una menos.
- [C] Cada trabajador lleva lo que produce. Al llenar el almacenamiento interno (por ejemplo, 20 maderas), lo lleva al almacén y mientras tanto no produce.
- [C] También entrega al final de la jornada, y hay un botón "Llevar ahora".
- [C] Los trabajadores buscan en el almacén los materiales que necesitan. Cada aldeano busca ahí su comida y su leña.
- [H] El acopio guarda 30 de cada material y el almacén 60. La comida se echa a perder de a poco; en el almacén dura el doble.
- [C] Mejoras: a mano → carretilla sin ruedas → carretilla con ruedas.

## 9. Construcción y avisos

- [C] Se toca el plano de una obra y se elige quién la construye. Al terminar, esa persona queda libre.
- [C] Se construye en cualquier punto del mapa, sin cuadros marcados. No se puede sobre el agua ni encima de otro edificio; tampoco se podrá sobre montañas y cañones cuando existan. Las celdas se usan solo para caminar.
- [C] El edificio se arrastra con el dedo, se gira con un botón y se confirma. Verde si entra, rojo si no. Los árboles que estorban se talan antes y dan madera.
- [C] Se puede derribar y vuelve la mitad de los materiales. No se puede mover.
- [C] Las obras son progresivas: primero los cimientos, después la madera y al final el techo. Cada pieza la pone una persona y ningún edificio aparece de golpe.
- [H] Cada fase pide solo sus materiales: los cimientos empiezan con la piedra, sin esperar la madera.
- [C] Un "!" marca las obras sin gente. Al tocarlo se elige a quién mover. Íconos distintos si faltan materiales o lugar.
- [C] La alimentación, la salud y el resto del estado de cada persona no se ven. Si alguien está mal, aparece un ícono a la izquierda, y al tocarlo la cámara va hasta esa persona. Las habilidades se muestran solo al elegir a quién mandar a un edificio.
- [C] Al tocar a alguien en la lista de la gente, la cámara va hasta ahí.
- [C] Cada edificio muestra si está frenado y por qué.
- [C] Todo edificio tiene orientación, punto de acceso y cara trasera.

## 10. Imagen y cámara

- [C] Se juega con el iPhone en horizontal. Safari no deja girar la pantalla desde la página: si está en vertical, se muestra un aviso para girarlo.
- [C] Lo que se busca: un paisaje realista visto en diagonal desde arriba, como Age of Empires o Anno 1800. No gusta el aspecto de papel dibujado.
- [C] Se hace en 3D, no con imágenes ya hechas. El aspecto realista se descartó al verlo en el iPhone.
- [C] Estilo: pixel art de píxeles finos, con paleta fija de colores vivos y contorno suave. Se logra dibujando la escena 3D en chico, así que conserva estaciones, sombras y giro.
- [C] En Opciones hay una sola lista de gráficos: muy bajo, bajo (el de siempre), medio, alto y ultra. Hasta medio son píxeles cada vez más finos; alto y ultra, sin píxeles. Todo lo que se agregue al juego tiene que verse bien en bajo y en alto.
- [C] Las sombras se mueven con el sol, sin fundirse unas en otras. Las estaciones cambian el paisaje de a poco, con el punto máximo a los 2 días y medio.
- [C] Los edificios se ven bien armados desde todos lados, también a medio construir. Los materiales guardados se ven acomodados y bajo techo, nunca en torres.
- [C] Cada edificio tiene diez variantes que cambian forma, medidas y lugar de las piezas, con los mismos materiales y la misma cantidad. Es solo aspecto.
- [C] Alto y ultra son para teléfonos más potentes o computadora: no se les pone tope de cuadros ni se les saca detalle para que entren en un iPhone 14 Plus. La fluidez en ese teléfono se cuida en bajo y medio.
- [C] Alto y ultra tienen río, árboles, plantas, edificios y sombras detallados, fieles a especies y objetos reales. El sol sigue un recorrido real según la hora y la estación en todos los gráficos.
- [C] La cámara no tiene perspectiva: lo lejano se ve del mismo tamaño que lo cercano, como en los juegos clásicos de gestión.
- [C] Vista aérea diagonal. La cámara se mueve y se acerca, pero no gira hasta la etapa 8.
- [C] Prioridad: Safari en iPhone y controles táctiles.
- [C] HUD como el de Anno 1800, con dibujos propios: paneles oscuros pegados a los bordes, secciones de construcción abajo, botón de mapa a la izquierda y velocidad a la derecha. Botones chicos y sin carteles que aparezcan solos: lo que hay que saber se ve en los paneles y en los íconos del costado. En Opciones se puede cambiar a pergamino.
- [C] Lo guardado se agrupa (materias primas, alimentos) y cada grupo se abre desde un dibujo, en una lista que se arrastra. Así entran muchos materiales en la pantalla del teléfono. Los nombres de la gente también van detrás de un botón.
- [H] Este estilo exige más al teléfono y se lee peor en pantalla chica. Para cuidarlo: una sola luz con sombras, pocos píxeles, menos detalle en lo que está lejos, y contraste e íconos claros en lo que se puede tocar. Se confirma midiendo en las etapas 2 y 4; si no rinde, se simplifican primero las sombras.

## 11. Reglas técnicas

- [C] TypeScript, Three.js y Vite. Publicación en GitHub Pages.
- [C] Las reglas permanentes (simulación sin gráficos, ticks fijos, azar con semilla, celdas, datos en archivos, versiones de guardado) están en `CLAUDE.md`.

## 12. Fuera del juego por ahora

- [C] Combate y guerra. La guerra queda como etapa 14 opcional; no se programa sin aprobación.
- [C] Ataques de animales salvajes: anotados en `IDEAS.md`.
- [C] Enfermedades contagiosas.
- [C] Ánimo, relaciones complejas y personalidad.
- [C] Moneda antes de la etapa 12b. Cuando exista, los aldeanos no pagan: no hay ricos ni pobres.
- [C] Rotar la cámara como función del jugador antes de la etapa 8.

## 13. Decisiones tomadas

| Decisión | Motivo | Estado |
|---|---|---|
| Año de 28 días en lugar de 84 | Con 84, el primer invierno llegaba tras 25 horas a x1 y un bebé tardaba 100 horas en ser adulto | [C] |
| Los aldeanos mueren de viejos | Da sentido a tener hijos y a pasar las habilidades a tiempo | [C] |
| Los fundadores pueden morir y se sigue con uno | Elección directa; se prefirió a dejarlos solo heridos | [C] |
| Al llegar a salud cero, el resultado depende de la causa | Elección directa; se prefirió a una regla única | [C] |
| Niveles leve, grave y mortal, sin azar | Hace entendible la regla anterior y deja lugar al centro de salud | [H] |
| Perder es definitivo | Que cada decisión pese | [C] |
| Tres dificultades, dos de ellas recién en la etapa 7 | La puerta 1 debe medir un solo juego para poder comparar partidas | [C] |
| Pixel art fino con colores vivos, en lugar del estilo sobrio y realista | Al verlo en el iPhone, el realista parecía de bajo presupuesto. Se eligió entre cuatro muestras; la ilustrada gustó por sus colores, pero exige más al teléfono | [C] |
| Electricidad como etapa 13 | Da un horizonte largo sin frenar el MVP | [C] |
| Guerra opcional como etapa 14, se puede apagar al crear la partida | La conquista motiva después de la meta, pero choca con el ritmo pausado | [C] |
| Con salud cero se cae y se lo puede salvar un día | Elección directa al empezar la 3b. Reemplaza a la muerte inmediata del prototipo: con 2 personas, un descuido no borra la partida | [C] |
| Atajo que arranca en otoño, solo para probar | El año no se acorta, pero llegar al invierno lleva más de una hora a x7 | [C] |
| Etapa 1: para la meta cuentan también niños y bebés | Deja dos caminos para crecer: viajeros y familias | [C] |
| Etapa 1: el azar siempre se avisa un turno antes | Partidas distintas sin perder por mala suerte | [C] |
| Se descartan los turnos | La persona dueña probó el prototipo de la etapa 1 y no le resultó divertido. Lo que busca es ver vivir la aldea en tiempo real | [C] |
| El juego es horizontal | Pedido directo | [C] |
| 3D en lugar de imágenes ya hechas | Con imágenes habría que rehacer todo por cada giro y estación, y se ven borrosas al acercar | [C] |
| Órdenes de dos formas: trabajo fijo y tocar un objeto puntual | Elección directa, sabiendo que complica más que una sola | [C] |
| Las unidades se suman al llegar al acopio | Hace que importen la distancia, los caminos y la carretilla | [C] |
| Colocación libre, sin cuadros | Pedido directo. Los edificios giran de a cuartos de vuelta | [C] |
| Obras por fases y pieza por pieza | Pedido directo: que se vea a la gente construir todo | [C] |
| Gráficos sin píxeles, como opción | Pedido directo. El realista se había descartado en la etapa 2 por verse de bajo presupuesto; ahora tiene más texturas y mejor luz, y no se lo llama realista porque no lo es. Costo: cada cosa nueva hay que revisarla de las dos formas | [C] |
| El modelo sigue a la receta, no al revés | Pedido directo. Subir los costos hasta igualar los modelos viejos habría triplicado la madera del almacén y alargado el comienzo | [C] |
| Con hambre se come antes de seguir trabajando | Pedido directo. No es una reasignación: conserva su trabajo | [C] |
| HUD oscuro como Anno 1800, en lugar del de madera | Al verlo en fotos, el de madera no gustó | [C] |
| Sin hora en pantalla | La gente de la aldea no sabe qué hora es | [C] |
| Animales que atacan: solo idea | Mantener el foco del MVP | [C] |

## 14. Tensiones abiertas

1. **Conquista y ritmo pausado.** Lo que motiva después de la meta (conquistar) tira en otra dirección que la visión (construir con calma). Por eso la guerra es opcional y va última. Hasta entonces, lo que sostiene el juego después de la meta es mejorar la aldea y descubrir procesos. La puerta 1 dirá si alcanza.
2. **Derrota definitiva y primer año difícil.** Con 2 personas, dos descuidos pueden borrar la partida. Si en la puerta 1 se pierde seguido en el primer invierno, se cambian los números o los avisos antes que agregar contenido.
3. **"Termina en un pueblo" y electricidad.** El pueblo sigue siendo el final del MVP. La electricidad es un horizonte posterior, y se decide si se hace después de la puerta 2.
4. **Gráficos y 50 aldeanos a x5 en un iPhone.** Se resuelve midiendo, no opinando.
