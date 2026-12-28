# Juego de gestión de aldeas

Juego web de gestión de aldeas en tiempo real, de ritmo pausado, en 3D y en horizontal, pensado para Safari en iPhone. Nunca por turnos.

**Al empezar cada sesión leé `ETAPAS.md`** (estado actual y qué toca hacer). Leé `DISENO.md` antes de decidir algo sobre el juego. Las ideas sueltas van en `IDEAS.md`. Los pedidos ya aprobados para otras etapas, en `PEDIDOS.md`.

## Con quién trabajás
- La persona dueña del proyecto no programa y solo tiene un iPhone 14 Plus. Hablale en español simple, sin jerga.
- Nunca le pidas usar una computadora ni una terminal. Si tiene que hacer algo, dale el enlace y los pasos exactos para el iPhone.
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
- No agregues sin permiso: combate, enfermedades contagiosas, ánimo ni sistemas de etapas futuras.
- Al terminar: actualizá `ETAPAS.md` (y `DISENO.md` si cambió una decisión), guardá los cambios, recomendá abrir otra sesión y decí qué modelo y esfuerzo usar.

## Reglas técnicas permanentes
- TypeScript, Vite y Three.js (Three.js desde la etapa 2).
- La simulación funciona sin gráficos. El render solo la lee, nunca la modifica.
- Ticks de paso fijo y azar con semilla: misma semilla y mismas órdenes dan el mismo resultado a cualquier velocidad. En la simulación no se usan `Math.random` ni la hora del teléfono.
- Las decisiones de los aldeanos se reparten entre ticks.
- La lógica usa celdas y norte/sur/este/oeste, nunca coordenadas de pantalla.
- Materiales, recetas, edificios, cultivos, edades, calendario, clima y dificultad van en archivos de datos. Agregar un material o una receta no debe requerir tocar el código de la simulación.
- Las partidas guardadas llevan versión y migraciones.
- Todo edificio tiene orientación, punto de acceso y cara trasera.
- La cámara se mueve y se acerca, pero no gira hasta la etapa 8. Desde la etapa 2, un botón interno de prueba la gira 90°; no es una función para el jugador.
- Desde la etapa 3, medí el ritmo: a x1, más de 5 minutos sin nada útil que decidir es una falla.
- El juego nunca reasigna aldeanos solo.

## Publicación
- La página sale de la carpeta `sitio/` por medio de `.github/workflows/publicar.yml`, solo con lo que está en `main`. `sitio/` se arma sola al publicar (`npm run build`): no se edita ni se guarda.
- Antes de guardar cambios: `npm test`, `npm run build` y, si cambian reglas o números, `npm run balance`.
- Enlace: https://pacheragustin.github.io/JDGDP/
- Pedí aprobación antes de pasar cambios a `main`.
