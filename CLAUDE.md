# Survival de un solo personaje

Juego web de supervivencia en 3D y en horizontal, pensado para Safari en iPhone. Un solo personaje, manejado con joystick y botones, en un mundo realista que se genera sin fin. En tiempo real, nunca por turnos.

**Al empezar cada sesión leé `ETAPAS.md`** (estado actual y qué toca hacer). Leé `DISENO.md` antes de decidir algo sobre el juego. Las ideas sueltas van en `IDEAS.md`. Los pedidos ya aprobados para otras etapas, en `PEDIDOS.md`.

## Con quién trabajás
- La persona dueña del proyecto no programa y solo tiene un iPhone 14 Plus. Hablale en español simple, sin jerga.
- Nunca le pidas usar una computadora ni una terminal. Si tiene que hacer algo, dale el enlace y los pasos exactos para el iPhone.
- Las preguntas, para responder eligiendo opciones en pantalla, no escribiendo.
- El repositorio es público: nada de claves, contraseñas ni datos personales, tampoco en los mensajes de los commits.

## Forma de trabajo
- Una etapa por sesión. No empieces la siguiente sin su aprobación.
- No pases una PUERTA sin que confirme los resultados.
- Al empezar una etapa, preguntá solo lo necesario para esa etapa, con opciones: qué gana, qué pierde, cuánto complica y cuál recomendás.
- **Al empezar una etapa, leé `PEDIDOS.md` y hacé los pedidos de esa etapa sin esperar que los repita:** ya están aprobados. Preguntá solo lo que ahí figura como "Hay que decidir". Los que valen para todas las etapas se cumplen siempre.
- Si pide algo que es de otra etapa, decíselo y guardalo textual en `PEDIDOS.md`, en su etapa.
- Pará y avisá cada vez que tenga que probar algo.
- Probá lo que puedas antes de decir que funciona, y decí qué no pudiste probar.
- Si una idea es mala o cara, o si sus respuestas se contradicen, decilo antes de hacerla.
- Idea nueva: anotala en `IDEAS.md` con etapa sugerida y costo. No la programes sin aprobación.
- No agregues sin permiso: animales que atacan o pelea antes de la S7, otras personas en el mundo, enfermedades contagiosas, ánimo ni sistemas de etapas futuras. Nunca monstruos ni cosas fantasiosas.
- Al terminar: actualizá `ETAPAS.md` (y `DISENO.md` si cambió una decisión), guardá los cambios, recomendá abrir otra sesión y decí qué modelo y esfuerzo usar.

## Reglas técnicas permanentes
- TypeScript, Vite y Three.js.
- La simulación funciona sin gráficos. El render solo la lee, nunca la modifica.
- Ticks de paso fijo y azar con semilla: misma semilla y mismas órdenes dan el mismo resultado. El joystick y los botones entran a la simulación como órdenes anotadas por tick. En la simulación no se usan `Math.random` ni la hora del teléfono.
- El mundo se genera por zonas. Cada zona sale solo de la semilla y de su posición, igual sin importar en qué orden se visite. Se guarda solo lo que cambió. Nada puede suponer que el mapa tiene un tamaño fijo ni que las posiciones son positivas.
- Preparar una zona no puede trabar el juego: se reparte entre cuadros y se hace antes de que se vea.
- La lógica usa metros, celdas y norte/sur/este/oeste, nunca coordenadas de pantalla. La vista traduce el joystick a una dirección del mundo.
- Materiales, recetas, construcciones, cultivos, calendario, clima y dificultad van en archivos de datos. Agregar un material o una receta no debe requerir tocar el código de la simulación.
- Las partidas guardadas llevan versión y migraciones.
- Todo lo que se construye tiene orientación y lados definidos.
- La cámara sigue al personaje, se acerca y se arrastra con el dedo desde la mitad derecha, pero no gira nunca: se ve desde un solo ángulo, tampoco para probar. Única excepción, pedida por la persona dueña: los trabajos que se hacen con el dedo pasan, con una transición, a primera persona (`PLAN-S3.md`). Igual, todo se sigue haciendo en 3D y entero, con todos sus lados.
- Todo lo que se hace con algo del mundo sale en el menú de tocarlo (`posibles` en `src/sim/juego.ts`): lo nuevo se suma ahí, no en botones aparte. Excepciones, pedidas por la persona dueña: las piedras chicas se pisan caminando, y las medianas y grandes se pasan o se suben con el salto, talar y picar van con el botón de la herramienta, y con ese mismo botón se come lo que tiene en la mano o se come y toma lo de al lado.
- Todo botón nuevo del juego se suma a `acomodar` en `src/datos/controles.json`, para que cada quien elija su tamaño, opacidad y lugar.
- El HUD lleva siempre el estilo parecido al de Anno 1800 que está en `src/vista/estilo.css`: fondos azul marino pizarra, tarjetas de pergamino crema, marcos y aros de latón, títulos con letra clásica y números con letra lisa. Los colores, letras y bordes salen siempre de las variables de `:root` de ese archivo: ninguna ventana usa colores propios ni botones comunes. Solo colores y formas: nada de sumar cosas de ese juego.
- Medí el ritmo: más de 5 minutos sin nada útil para hacer o decidir es una falla.
- El personaje hace lo que ordena quien juega. El juego no decide por él.

## Publicación
- La página sale de la carpeta `sitio/` por medio de `.github/workflows/publicar.yml`, solo con lo que está en `main`. `sitio/` se arma sola al publicar (`npm run build`): no se edita ni se guarda.
- Antes de guardar cambios: `npm test`, `npm run build` y, si cambian reglas o números, `npm run balance` (partidas automáticas).
- Si la publicación falla por el paquete `github-pages`, lanzá una ejecución nueva de "Publicar"; repetir la fallada choca con el paquete anterior.
- Enlace: https://pacheragustin.github.io/JDGDP/
- Pedí aprobación antes de pasar cambios a `main`.
