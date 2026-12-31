# Diseño del juego

Cada decisión lleva una marca:
- **[C] Confirmada**: la pidió o la eligió la persona dueña del proyecto.
- **[H] Hipótesis**: propuesta razonable que falta probar o confirmar.

Los números son valores iniciales y van en archivos de datos para poder cambiarlos.

## 1. Visión

- [C] Un survival muy completo, con un solo personaje. No hay otros habitantes, ni llega gente, ni hijos.
- [C] Se empieza sin nada, en un mundo vacío de construcciones.
- [C] Lo que más se disfruta son cuatro cosas, todas importantes: construir la casa propia, fabricar de todo, explorar y sobrevivir a lo difícil.
- [C] Referencia: Minecraft y Valheim, por la libertad de juntar, fabricar, construir y explorar. **Sin sus gráficos y sin monstruos ni nada fantasioso.** Todo es realista.
- [C] Cada material sirve para varias cosas y hay que elegir en qué usarlo.
- [H] No hay final: se juega mientras haya algo que mejorar o descubrir.

## 2. Tiempo

- [C] Tiempo real, nunca por turnos. Un día del juego dura 24 minutos.
- [C] Una sola velocidad. Al dormir, el tiempo se acelera hasta despertar.
- [C] Año de 28 días: 7 por estación. Se empieza en primavera, así que el primer invierno llega tras 21 días, unas 8 horas de juego sin contar lo que se ahorra durmiendo.
- [C] No se muestra la hora: se intuye por la luz, el color y las sombras. Sí se ven la estación y cuánto falta para que cambie.
- [H] Más de 5 minutos sin nada útil para hacer es una falla.

## 3. El personaje

- [C] Se maneja con joystick y botones. El joystick de moverse aparece donde se apoya el dedo o, si se elige en Opciones, queda fijo y siempre a la vista, tenue.
- [C] Se elige hombre o mujer al empezar.
- [C] Se mueve a la velocidad de una persona, en metros por segundo: camina de 1,4 a 2; trota de 2,8 a 4,2; esprinta de 5 a 6. Cuanto más se aleja el joystick, más rápido. Caminando, de costado va al 72 % y para atrás al 62 %. Nada entre 1 y 1,8; de costado, al 60 %; para atrás, a la mitad.
- [C] Lo frenan la cuesta, la maleza, el barro, el agua, el peso, el cansancio, el frío, el calor y el veneno. Una bajada suave ayuda un poco.
- [C] Caminar gasta poco; de costado y para atrás, algo más; correr y nadar, mucho más.
- [H] Arranca, frena y gira en menos de medio segundo, sin patinar.
- [C] Los pies dejan huellas simples según el suelo, que se borran de a poco. Pasar muchísimas veces exactamente por el mismo lugar gasta el pasto, en cuadraditos del tamaño del pie, hasta que queda un sendero de tierra. Sin uso, el pasto vuelve.
- [C] Un solo botón cambia entre caminar y esprintar, y muestra lo que viene si se lo toca. El trote está en el joystick, alejándolo bastante más allá de su borde. Otro botón salta. Las piedras chicas se pasan caminando, con un pie encima y el siguiente afuera. Las medianas se pasan de un salto. A las grandes se salta y se cae parado arriba, sin escalar. Solo se trepa con las manos la que es más alta que el torso. Al techo se sube desde el menú de tocarlo. Nunca salta solo; construir incluye subirse cuando la pieza va arriba. Hasta la S6, caerse no lastima. [H] Sin aire, camina hasta recuperarlo. [C] Hay dos límites: el aire del momento, que vuelve al parar, y el cansancio del día, que solo se va descansando.
- [C] Otro botón agacha y para. Agachado camina, trota y esprinta, más despacio que parado, gastando antes el aire y cansándose más por metro. Si salta, queda parado. En agua honda no se puede. Quieto agachado tiene sus propios movimientos al azar.
- [C] Al salir del agua deja pisadas mojadas y gotas, según cuánto se metió, el suelo, el sol y el calor, y después el calzado. Se secan solas.
- [C] Se sienta a descansar en un tronco, un tocón, una piedra o junto al fuego, desde el menú de tocar. Tocar el suelo no ofrece nada.
- [C] Un botón casi transparente abre un círculo de gestos: se mantiene apretado, se arrastra hacia uno y se suelta. Hay: sentarse (en el tronco, el tocón, la piedra o el suelo, según lo que tenga al lado), acostarse en el suelo, pararse y, solo cuando ya está acostado, dormir. Después se suman más gestos ahí. [H] Al terminar de acostarse el círculo vuelve solo, con "Dormir" arriba.
- [H] Sentado recupera el aire y el cansancio mejor que parado; más en un asiento que en el piso, y más todavía acostado, aunque menos que durmiendo. Se para con el joystick, saltando o al pedirle otra cosa; sentado puede comer.
- [C] Gestos que salen solos, uno por vez y solo si está quieto y sin hacer nada: acerca las manos al fuego (tras 1,5 segundos quieto), se sacude o se escurre el pelo al salir de nadar (las manos no: no le gustó), y se tapa los ojos si el sol fuerte le da de frente. Duran un rato, se van y tardan en repetirse. Se cortan apenas se le ordena algo. Sacudirse seca un poco; los otros dos son solo dibujo. El pelo se escurre también caminando y trotando; esprintando saltan gotas en cada pisada.
- [C] Quieto, sentado o acostado, cada tanto hace algo al azar: rascarse, estirarse, cruzarse de brazos, apoyarse en las manos, ponerse los brazos de almohada. Entre uno y otro tiene que pasar un buen rato.
- [C] Necesidades: hambre, sed, frío y cansancio. [C] Se gastan según el esfuerzo, el peso, el frío y el calor, y por hora de juego. [H] Frenan al personaje de a poco y, en cero, le sacan salud. También se puede sufrir un golpe de calor.
- [C] Lo que le pasa se nota en su cuerpo: respiración, vapor, sudor, temblor, postura, paso y vista nublada.
- [C] El agua del río, de los charcos y de los lagos envenena. [C] Tarda unas horas en hacer efecto y no pega siempre igual. [H] Se va solo, y antes durmiendo y con agua limpia. Con mucho veneno se pierde salud. El agua de los ojos de agua, que brota de la tierra, es limpia.
- [C] Nadar empapa y da frío hasta secarse; por el vado se mojan solo las botas. El fuego seca.
- [H] Aprende haciendo: cuanto más tala, pesca o construye, más rápido le sale.
- [C] Lleva las cosas en una barra de 9 lugares, que es lo que tiene en las manos, y en los bolsillos y las bolsas, que son cuadrículas. En la barra van las cosas grandes, con límite por lugar según el tamaño. [C] Se puede cargar cualquier peso: pasados los 30 kilos va más lento por cada kilo, y pasados los 50 pierde vida.
- [C] Empieza con un pantalón corto con 4 bolsillos. Las bolsas y las mochilas se fabrican, se ven puestas, se gastan y se remiendan. Hay una chica y una grande para el hombro y para la espalda, con partes: adentro, costados, adelante y amarres por afuera para lo largo. [C] Al abrirla se la saca y la apoya, y recién ahí el juego espera; tocar otra vez la abre ya mismo.
- [C] Cada cosa tiene largo, ancho, alto, forma y peso de verdad. Lo único que limita lo que se guarda es el lugar. [H] Casillas de 5 centímetros. [C] Cada cosa ocupa solo las casillas de su silueta, y se gira hacia los cuatro lados. [C] Las cosas iguales se apilan, con el mismo montón en la barra, los bolsillos y las bolsas. [C] Nada se aplasta: en la mochila todo está a salvo. [C] La mochila se abre en pantalla completa y el juego espera. [C] Todo se puede girar mientras se elige dónde ponerlo, entre o no.
- [C] La hoja del personaje tiene seis pestañas: Personaje, Salud, Heridas, Mochila, Habilidades y Fabricación. En la mochila se ve su figura: ahí se ponen y se sacan la mochila, la bolsa y, más adelante, la ropa. Quien juega le pone nombre. Lo que todavía no existe se ve apagado. [C] En Heridas se ve su cuerpo, de frente y de espalda, y cada herida se ve dibujada como lo que es, en su lugar, sin círculos ni marcas; al lado, la lista de qué tiene y dónde. [C] Las heridas se ven también en el mundo: la ropa las tapa, y puede quedar rasgada donde la atravesaron. [C] Lo que es de todo el cuerpo, como el veneno o la sed, sale solo en la lista, y el veneno va siempre en verde.
- [C] En Hacer está todo lo que se fabrica y se construye, por grupos, con uno de "Puedo ahora". [H] Una franja dice de un vistazo si está todo, una parte o nada; al lado, lo que lleva, lo que hay, dónde se consigue lo que falta y cuánto lugar ocupa. Se puede anotar una cosa para verla mientras se junta. Lo guardado en un depósito al lado cuenta como si lo llevara encima.
- [C] Subir una habilidad tiene que llevar mucho trabajo: muchos árboles, no uno. Los niveles todavía no existen.
- [C] Hay 6 tipos de rama, que mezclan 5 grosores y 5 largos. [H] Cada receta pide las que sirven por su medida, y gasta primero la más liviana.
- [C] Cuerpo de proporciones reales (1,78 y 1,70 metros), cara simple y ropa hecha de piezas sueltas que se ven puestas. Siempre tiene algo puesto: empieza solo con una prenda mínima y se viste con lo que fabrica, desde la S3.
- [C] Ella, pelo largo y suelto; él, corto. El pelo se mueve con el paso, el viento y el agua; el de él, menos.
- [C] La piel se ensucia con barro y polvo, y el agua la limpia. [C] El barro está en la orilla y se pega en lo que pisa: la planta y el borde de cada pie, distinto cada vez.
- [C] El medidor de la temperatura está partido: el frío crece hacia la izquierda y el calor hacia la derecha, con el dibujo del que gana en el medio.
- [C] El sol broncea de a poco y también quema. No hace falta ropa para quemarse. [C] Solo se quema mientras le da el sol y el medidor de la temperatura marca calor; a la sombra no avanza, el fuego no quema la piel, y no hay ningún cartel que lo avise. [H] En primavera, sin hacer mucho esfuerzo, no llega a quemarse. La quemadura da calor y sed, se cura con sombra, agua y descanso, y sola no mata.

## 4. Salud, muerte y modos

- [C] Al empezar una partida se elige:
  - **Modo normal:** al morir, el personaje cae al suelo y sale de qué murió, con dos botones: reaparecer o volver al menú principal. Reaparece en el último refugio (más adelante, cama) donde durmió, y sale como si se despertara. Dormir en el suelo no cuenta. Lo que llevaba queda tirado donde cayó, sin plazo, y una flecha lleva hasta ahí. Lo construido queda.
  - **Muerte permanente:** al morir se termina la partida. Se ve un resumen de cuánto duró, qué pasó y por qué.
- [H] En modo normal, si nunca durmió en un refugio o ya no está, despierta donde empezó.
- [H] El menú principal deja seguir la partida o empezar otra. Al abrir el juego se entra directo a la partida guardada.
- [H] Todo peligro de muerte avisa con tiempo para reaccionar, y ninguna muerte es por azar.
- [C] La salud vuelve sola, de a poco, solo si está comido, sin sed, descansado y a buena temperatura; más rápido durmiendo.
- [C] Peligros, en orden de llegada: hambre, sed y frío; después lluvia y heridas; después animales reales, algunos peligrosos.

## 5. El mundo

- [C] No tiene fin. Se genera por zonas a medida que se camina, y cada zona es siempre igual al volver.
- [C] Se guarda solo lo que cambió. Lo que pasa lejos, como los arbustos que vuelven a dar o la comida que se pudre, se calcula al regresar.
- [C] Cada partida sale distinta, por su semilla.
- [C] Primer paisaje: pradera templada con bosques, río y cuatro estaciones. Más adelante, otros biomas, lagos y montañas.
- [C] Claros y praderas amplias para construir. Los arbustos crecen en manchones; las piedras, sueltas o en grupos, de distintos tamaños, y las grandes dan más.
- [C] El río se puede cruzar nadando por cualquier lado, y uno queda empapado. Por los vados, donde es bajo y se ve más claro, se cruza caminando y se mojan solo las botas. El agua frena más cuanto más honda.
- [C] Las piedras chicas, las flores y el pasto no frenan. Los arbustos se atraviesan, más lento. Los troncos caídos se pasan por arriba. Árboles, tocones y piedras grandes no se atraviesan.
- [C] Todo tiene medidas reales: árboles de 12 a 17 metros con el grosor de tronco real, arbustos entre la rodilla y la cintura.
- [H] Los materiales especiales están lejos: es la razón para explorar.
- [C] No se rompe el terreno bloque por bloque ni hay túneles.

## 6. Materiales, herramientas y ropa

- [C] Cada material tiene pocas propiedades, como humedad, resistencia, valor como combustible y color. Las recetas usan esas propiedades.
- [C] No se agrega un material si no tiene al menos 2 usos o estados que cambien una decisión.
- [C] Al principio se junta a mano lo que hay en el suelo: ramas, piedras sueltas, fibras y bayas.
- [C] Hay cinco tamaños de piedra. Piedrita, de mano, mediana, grande y roca, y cada una se parte en las del tamaño siguiente. Las más chicas se afilan en una mesa de trabajo que se puede hacer desde el principio, y con muchas encastradas en un palo se arma una sierra.
- [H] Para talar, picar piedra o pescar hace falta la herramienta.
- [H] Herramientas y ropa se gastan. La ropa protege del frío. Desde cuándo se gastan se decide en la S3.

| Material | Estados | Usos |
|---|---|---|
| Madera | seca, húmeda, con musgo, carbón | construir, calentar, ahumar, herramientas |
| Fibras y hojas | | techo, cuerdas, ropa simple, cama |
| Piedra | | herramientas, fogata, cimientos |
| Cuero | crudo (se pudre), curado | ropa y mochila |
| Hueso | | herramientas y agujas |
| Comida | fresca, seca, ahumada, podrida | comer; la podrida es abono |

## 7. Puestos de trabajo y guardado

- [C] Un puesto empieza provisorio: sin paredes ni techo, solo los materiales que lo distinguen de otro. Después se mejora con cimientos, paredes, techo y cosas que aceleran el trabajo.
- [C] En cada puesto se fabrican sus herramientas: hachas, picos, cañas de pescar.
- [C] Al tocar un puesto se ven sus herramientas, sus mejoras y destruirlo.
- [C] Se puede guardar en el suelo, en un lugar provisorio. Ahí la madera junta musgo, se humedece y deja de servir; la piedra no cambia.
- [C] La comida necesita techo para durar más.
- [C] Lo guardado se ve acomodado y en la cantidad real, nunca en torres.

## 8. La casa

- [C] Se construye en cualquier lugar libre, y se pone cada parte: pisos, paredes, puertas y techos. También muebles.
- [C] Lo primero es un refugio de ramas y hojas. Cada mejora protege más y se ve distinta.
- [C] Verde si entra, rojo si no. Se puede destruir y vuelve una parte de los materiales.
- [C] Cada pieza se ve ponerse: nada aparece de golpe.
- [C] **Lo que se ve es lo que cuesta:** la cantidad de piezas coincide con la receta, ni una más ni una menos.
- [C] Cada tipo de construcción tiene variantes de forma, con los mismos materiales y el mismo costo.
- [H] Adentro se duerme mejor y se pasa menos frío.

## 9. Fuego, frío y comida

- [H] El frío depende de la estación, la hora, el sol y la sombra: nada en verano, cuando lo que aprieta es el calor; algo en las noches de primavera, más en las de otoño y todo el día en invierno. Abrigan el fuego, el techo y la ropa.
- [C] La fogata arde hasta que se le acaba la leña, haya o no alguien cerca. Apagada, se prende poniéndole más. Gasta más cuanto más frío hace.
- [C] Comida: bayas y pesca primero; después caza y carne; más adelante cultivos y animales de granja.
- [H] Con frío, la comida dura más.
- [H] Los arbustos no dan en invierno y el río da menos pescado: hay que juntar antes.
- [C] Lejos del río hay charcos y ojos de agua, sin marcas en la pantalla. Hervir el agua o llevarla se decide más adelante.

## 10. Imagen y cámara

- [C] iPhone en horizontal. Si está en vertical, un aviso pide girarlo.
- [C] Los trabajos que se hacen con el dedo, como aserrar un tronco o armar una herramienta, son en primera persona: la vista baja desde arriba con una transición y vuelve al terminar. Cada uno tiene su gesto, parecido al real, y se repite unas pocas veces. El tiempo sigue corriendo y se puede salir sin perder lo hecho. Talar, picar y construir siguen desde arriba. De cerca, los gráficos son mucho mejores, con el mismo estilo; el fondo va borroso y más simple, y lo que queda detrás del personaje no se dibuja.
- [C] 3D visto en diagonal desde arriba, sin perspectiva. La cámara sigue al personaje.
- [C] Estilo: pixel art de píxeles finos, con paleta fija de colores vivos y contorno suave, hecho a partir de la escena 3D.
- [C] Cinco niveles de gráficos: muy bajo, bajo, medio, alto y ultra. Hasta medio son píxeles cada vez más finos; alto y ultra, sin píxeles. [C] El personaje usa siempre su propia paleta de pocos colores y un contorno, para que no parezca de otro juego; en alto y ultra, sin píxeles, como el resto. Todo lo nuevo tiene que verse bien en bajo y en alto.
- [C] Alto y ultra son para equipos más potentes. La fluidez en el iPhone 14 Plus se cuida en bajo y medio.
- [C] El sol sigue un recorrido real según la hora y la estación, y las sombras se mueven con él. Las estaciones cambian el paisaje de a poco.
- [C] Plantas, animales y objetos se basan en especies y cosas reales.
- [C] Se ve solo lo que el personaje puede llegar a ver: lo que está detrás de una puerta o una pared se ve vacío o como una sombra muy oscura. Desde la S4, con la casa.
- [C] Cuando un árbol tapa al personaje, se abre alrededor de él con un punteado. En el bosque se abre un claro más grande: se van las hojas y las ramas altas y quedan los troncos y sus sombras, para ver qué hay en el suelo. Vale también para los muros y techos cuando existan. Mientras se abre, se ve su silueta.
- [C] Los pies no patinan: cada uno se apoya en un punto del suelo y queda ahí hasta despegar, siguiendo la pendiente.

## 11. Controles y pantalla

- [C] Joystick izquierdo para moverse: aparece donde se apoya el dedo, en la parte izquierda, y su base queda fija ahí, sin seguir al dedo. Inclinarlo poco es ir despacio.
- [C] Joystick derecho, siempre en el mismo lugar, que se puede cambiar: solo hace mirar hacia ese lado. Pegar y atacar, en la S7, se decide entonces.
- [C] Botón de la herramienta, arriba del joystick derecho: es un joystick escondido, que se muestra al apretarlo. Con el hacha y un árbol de frente, tala; sin árbol, golpea al aire. El hacha pega siempre del mismo lado: no alterna. Con el pico, en la S3, igual.
- [C] Mientras construye aparece un botón para acelerar el tiempo.
- [C] Al recoger algo que hay repetido cerca se elige "Recoger 1" o "Recoger todos": va caminando de uno en uno.
- [C] Los movimientos se copian de gente de verdad y ninguna parte del cuerpo salta: frena antes de agacharse, se da vuelta antes de trabajar, y cada golpe de hacha a un árbol va siempre del mismo lado. [H] Cada cosa que se fabrica tiene su postura.
- [C] Un solo botón para lo que tiene en la mano: con una herramienta la usa y con un alimento lo come. Sin nada de eso, ofrece comer o tomar lo que haya al lado, sea sano o no; si no hay nada, no aparece. Un toque es un bocado o un trago; apretado, sigue hasta quedar satisfecho o que se acabe.
- [C] Todos los botones y joysticks se acomodan a gusto desde Opciones: tamaño, opacidad y lugar. Queda guardado en el teléfono de cada quien. El juego espera mientras se acomodan.
- [C] La vista se corre arrastrando un dedo en la mitad derecha, fuera de los botones; al soltarlo, vuelve. Si el joystick de moverse se puso a la derecha, desde la izquierda. El personaje siempre queda a la vista.
- [C] Mientras se usa el joystick derecho, todo el cuerpo mira hacia ese lado, aunque camine para otro: va de costado o para atrás hasta que se lo suelta. [H] De costado y de espaldas va un poco más lento.
- [C] Tocar algo del mundo abre un menú con todo lo que se le puede hacer, y también lo de al lado o lo que quedó escondido atrás. En los árboles cuenta el tronco, no las hojas. Hasta 8 metros, camina solo hasta ahí rodeando lo que haya; más lejos, el menú sale apagado. Mover el joystick lo deja.
- [C] Todo el HUD, siempre, con un estilo parecido al de Anno 1800, solo en colores y formas.
- [C] Abajo, un inventario como el de Minecraft, con la forma y los colores del juego.
- [H] Esprintar es un botón que se prende y se apaga; trotar es alejar mucho el joystick. Con dos dedos se acerca o se aleja la vista.
- [C] Lo que está siempre a la vista, en barras oscuras pegadas a los bordes; lo que se abre, en ventanas azul marino pizarra con tarjetas de pergamino crema, marcos de latón y títulos con letra clásica. Verde es bien, ocre es cuidado, rojo es grave y azul es agua o aguante. Dibujos propios y un solo estilo en todas las ventanas.
- [C] Botones chicos y sin carteles que aparezcan solos: lo importante avisa con íconos.
- [C] La salud, el hambre, la sed, el frío, el cansancio y el envenenamiento se ven siempre, en anillos completos y muy chicos, cada uno con su dibujo y su color. [H] Laten cuando algo anda mal.

## 12. Fuera del juego

- [C] Monstruos, magia y todo lo fantasioso.
- [C] Otras personas: habitantes, visitantes, hijos.
- [C] Animales que atacan y pelea, hasta la S7.
- [H] Jugar de a varios, enfermedades contagiosas, ánimo, moneda y comercio.
- [C] Girar la cámara: se ve siempre desde un solo ángulo, menos los trabajos con las manos, que son en primera persona. Arrastrarla hacia un lado y acercarla, sí. Todo se sigue haciendo en 3D.

## 13. Riesgos

1. **Mundo sin fin en un iPhone.** Crear zonas mientras se camina puede dar tirones. Se mide en la S1a, antes de sumar nada.
2. **Un mundo enorme puede aburrir** si todo es igual. Hasta la S5 hay un solo paisaje.
3. **Construir pieza por pieza en pantalla chica.** Hay que probar pronto que el dedo alcance; si no, las piezas se acomodan solas a las vecinas.
4. **Muerte permanente y primer invierno difícil.** Son muchas horas en juego: los avisos tienen que ser claros.
5. **Todo a la vez.** Casa, fabricación, exploración y peligro son cuatro juegos en uno. Por eso cada etapa suma uno y se prueba antes de seguir.
