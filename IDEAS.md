# Ideas futuras

Nada de esta lista se programa sin aprobación. El costo es aproximado:
- **Bajo:** casi todo son datos o un cambio chico.
- **Medio:** una parte de una etapa.
- **Alto:** una etapa completa.
- **Muy alto:** varias etapas.

| Idea | Etapa sugerida | Costo | Notas |
|---|---|---|---|
| Centro de salud | 9 | Medio | Salva a los heridos graves; las lesiones mortales siguen matando. Necesita gente que cuide. Las reglas de salud ya le dejan lugar |
| Lesiones por accidentes de trabajo | 9, junto con el centro de salud | Medio | Sin esto, el centro de salud solo atiende hambre y frío y tiene poco uso |
| Animales salvajes que rondan y pueden atacar | 9 | Medio | Sin sistema de combate: avisan antes, y se evitan con fuego, cercas o yendo de a dos. No conviene en el primer año, con 2 personas |
| Electricidad | 13 | Muy alto | Redes de energía, edificios y materiales nuevos. Se decide después de la puerta 2 |
| Guerra y conquista de aldeas, o ataques de otras aldeas | 14, opcional | Muy alto | Soldados, armas, defensas y aldeas enemigas que deciden solas. Choca con el ritmo pausado; se puede apagar al crear la partida |
| Fundar o sumar aldeas vecinas sin guerra | Después de la 12a | Alto | Alternativa más barata a la conquista: usa el trueque. Obliga a manejar varias aldeas |
| Historial de familias: generaciones y quién aprendió de quién | 7 o después | Bajo | Da cariño por los aldeanos y peso a cada muerte |
| Gráficos realistas vistos en diagonal desde arriba, como Age of Empires, Anno 1800 o "Where Kingdoms Grow" | 2, aprobada: empieza con una escena de prueba | Alto | Pedido directo; reemplazaría al low-poly. Río con reflejos, bosque denso, pasto, luz marcada y estaciones que cambian todo el paisaje. Riesgos: rendimiento en el iPhone, conseguir modelos gratuitos que combinen entre sí, y animar personas. Caminos: 3D con materiales realistas, o imágenes ya hechas a partir de modelos 3D (hay que repetirlas por cada giro de cámara y estación) |
| Movimientos más naturales de los aldeanos: codos y rodillas, y giros suaves | 3b | Medio | Hoy cada brazo y cada pierna es una sola pieza, y giran de golpe. No se pierde cuando cambien la ropa y las edades: sirve para todos los cuerpos |
| Mejorar el aspecto de los aldeanos: cara y más peinados | 6, junto con niños y ancianos | Medio | Hoy son figuras simples y sin cara. La ropa del taller llega en la 5 y las edades en la 6, que obligan a rehacer los cuerpos: hacerlo antes es trabajo repetido |
| Mapa más grande | 4, al medir 50 aldeanos | Bajo | Hoy son 80 × 80 celdas, que se cruzan en cerca de un minuto a x1. El tamaño está en `src/datos/mapa.json`. Da lugar para crecer, pero alarga las caminatas, la carga y el trabajo del teléfono |
| Los dos fundadores empiezan semidesnudos | 5, cuando se pueda hacer ropa | Bajo | Pedido directo. Él con taparrabos; ella con taparrabos y una tela en el pecho. Solo los fundadores, que son adultos: los niños van siempre vestidos. Reemplazaría la "ropa rota" de `DISENO.md`. A favor: se ve el progreso cuando se visten y se entiende el frío. En contra: antes de la etapa 5 no hay cómo hacer ropa, y pasarían el invierno así |
| Movimientos de construcción detallados: cavar, cargar piedras, martillar, subirse a poner el techo | 3b, junto con los movimientos más naturales | Medio | Pedido directo. La simulación ya dice qué pieza pone cada persona, dónde va y con qué gesto; hoy los gestos son simples |
| Montañas y cañones | 11, o antes si se agranda el mapa | Alto | Pedido directo. No se podría construir encima. Cambia el mapa, el agua, por dónde se camina y la cámara, que hoy supone un terreno suave |
| Caminos de tierra obligatorios para usar los edificios, con tramo automático y aldeanos que los prefieren | 4, ya estaba prevista | Alto | Pedido directo. El detalle está en `ETAPAS.md`, "Detalle de la etapa 4" |
| Más tipos de camino: piedra, madera, puentes | Después de la 4 | Medio | Cada uno, más rápido y más caro que el de tierra. El puente permite usar la otra orilla del río |
| Árboles que caen de forma creíble y se cortan en el suelo antes de llevarse la madera | 4, con el leñador | Medio | Pedido directo. Suma un paso de trabajo por árbol: la madera tarda más y pasa a haber troncos en el suelo |
| Arbustos en manchones, y piedras sueltas o en grupos de distintos tamaños | 4, junto con el mapa más grande | Bajo | Pedido directo. Cambia el mapa: las partidas empezadas tienen que seguir con el viejo |
| Arbustos nuevos que nacen de las bayas caídas, al lado de los que ya hay | 5, con el suelo y los cultivos | Medio | Pedido directo. Da un motivo para no juntar todo. Hace falta un límite para que no llenen el mapa ni tapen los caminos |
| Los troncos van primero al aserradero | 9, con el aserradero | Bajo | Pedido directo. Sin aserradero, la madera se usa como sale |
| Girar los edificios en ángulos más finos | 4, con los caminos | Bajo | Hoy giran de a cuartos de vuelta. Hay que revisar por dónde pasa la gente y cómo se pegan a los caminos |
| Formas más detalladas para los gráficos altos: gente con cara y manos, techos con volumen, fuego y humo suaves | 6, junto con el aspecto de los aldeanos | Alto | Tienen texturas, pero las formas siguen siendo simples y de cerca se nota, sobre todo en la gente |
| Nieve sobre los techos | 3b | Bajo | En invierno el suelo y los árboles se cubren, los edificios no |
| Mostrar para cuántos días alcanza la comida | 3b | Bajo | Se sacó de arriba por pedido. Hoy se ve al tocar las bayas en la lista de alimentos. Va a importar para el invierno |
