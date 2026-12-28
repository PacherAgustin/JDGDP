// Galpón y baranda del acopio, para la S3 y la S4. Usa el mismo "Armador" y las mismas piezas que src/vista/obras.ts: al traerlo, sumarlo a DIBUJOS.
/** Galpón abierto: piso de tablas anchas, paredes bajas de troncos gruesos, dos postes altos que sostienen la cumbre y techo de paja a dos aguas. Vale para cualquier edificio sin dibujo propio. */
const galpon: Dibujo = (a, t) => {
  const v = a.azar(17), x = t.ancho / 2 - 0.12, z = t.alto / 2 - 0.1, alto = Math.min(1.8, t.ancho * 0.55) * a.entre(3, 0.86, 1.12), cumbre = alto + z * a.entre(7, 0.42, 0.95, 4), centro = z * a.entre(9, -0.34, 0.24, 2), alero = a.entre(1, 0.22, 0.5, 3), vuelo = a.entre(3, 0.14, 0.46, 7);
  const corre = v.entre(-0.12, 0.12), cimientos = Array.from({ length: 10 }, (_, i): Poner => { const tam = v.entre(1.45, 1.95), chato = v.entre(0.8, 1.1), g = (i / 10) * 6.283 + corre + v.entre(-0.06, 0.06), s = Math.max(Math.abs(Math.cos(g)), Math.abs(Math.sin(g))); return () => a.poner(CANTO, (Math.cos(g) / s) * x, 0.03, (Math.sin(g) / s) * z, [0, i * 1.7, 0], [tam, tam * chato * 0.85, tam], true); });
  // Los de las esquinas llegan a las vigas; los del medio, a la cumbre.
  const postes = [[-x, -z], [x, -z], [x, centro], [x, z], [-x, z], [-x, centro]].map(([px, pz]): Poner => { const g = v.entre(1.22, 1.6), h = pz === centro ? cumbre : alto; return () => a.poner(POSTE, px, -0.4, pz, [0, px, 0], [g, h + 0.4, g]); });
  const paso = (2 * z) / 6, piso = Array.from({ length: 6 }, (_, i): Poner => { const punta = v.entre(-0.06, 0.12), corta = v.entre(0, 0.08); return () => a.poner(TABLA, punta / 2, 0.16, -z + paso * (i + 0.5), [0, 0, 0], [2 * x + 0.12 + punta - corta, 1, (paso * 0.96) / 0.2]); });
  // Dos troncos a cada costado y cuatro atrás. Según la variante van juntos, como un zócalo, o separados hasta el techo, como una baranda.
  const pared = (n: number, orden: number, corren: number) => { const g = v.entre(2.35, 2.75), junto = 0.108 * g, tope = (alto - 0.5) / n, sep = junto + (Math.max(junto, Math.min(tope, n > 2 ? tope : 0.62)) - junto) * a.entre(orden, 0, 1, corren); return Array.from({ length: n }, (_, i) => ({ y: 0.2 + junto / 2 + i * sep, g: g * v.entre(0.94, 1.05), punta: v.entre(0.04, 0.24), corre: v.entre(-0.05, 0.05) })); };
  const costado = (px: number, orden: number, corren: number): Poner[] => pared(2, orden, corren).map((p) => { const hasta = z * a.entre(orden, -0.1, 0.98, corren + 3), largo = z + hasta + p.punta; return () => a.poner(PALO, px, p.y, (hasta - z) / 2 - 0.02, [0, Math.PI / 2, 0], [largo, p.g, p.g]); });
  const paredes = [...costado(x, 7, 0), ...pared(4, 3, 1).map((p): Poner => () => a.poner(PALO, p.corre, p.y, -z, [0, 0, 0], [2 * x + p.punta, p.g, p.g])), ...costado(-x, 3, 5)];
  const viga = (pz: number): Poner => { const p = a.vara(v), g = v.entre(1.35, 1.6), s = v.entre(0.1, 0.3); return () => a.palo([-x - s, alto, pz], [x + s, alto, pz], g, p); };
  // La cuarta viga cambia de lugar: un tirante de adelante hacia atrás, o una diagonal a un costado del frente.
  const cual = a.variante % 3, tx = a.entre(9, -0.5, 0.5) * x, l = cual === 1 ? 1 : -1, cuarta: Poner = cual ? () => a.palo([l * x, alto - 0.62, z], [l * (x - 0.62), alto - 0.02, z], 1.2, PALO_ARCO) : () => a.palo([tx, alto + 0.05, -z - 0.15], [tx, alto + 0.05, z + 0.2], 1.35);
  const vigas = [viga(z), viga(-z), () => a.palo([-x - vuelo - 0.04, cumbre, centro], [x + vuelo + 0.04, cumbre, centro], 1.5), cuarta];
  // Cuatro columnas de dos paños por lado: el de abajo primero, y el de arriba lo pisa y tapa la cumbre.
  const ancho = (2 * x + 2 * vuelo) / 4, techo = [1, -1].flatMap((s) => { const base = s > 0 ? z - centro : z + centro, baja = Math.atan2(cumbre - alto, base), largo = Math.hypot(base, cumbre - alto) + alero; return [0, 1, 2, 3].flatMap((c) => [0.66, 0.23].map((k): Poner => { const d = largo * k + v.entre(-0.03, 0.03), px = -s * (c - 1.5) * ancho; return () => a.poner(PAJA_TECHO, px, cumbre + 0.09 - Math.sin(baja) * d + (1 - k) * 0.06, centro + s * Math.cos(baja) * d, [baja - 0.05, s > 0 ? 0 : Math.PI, 0], [ancho * 1.03, 1.25, largo * 0.51]); })); });
  const todo = [[], cimientos, postes, piso, paredes, vigas, techo]; if (t.clave === 'almacen') return todo;
  const lista = todo.flat(), n = totalPiezas(t); let p = 0; return t.etapas.map((e) => { const desde = Math.round((p * lista.length) / n); p += e.piezas; return lista.slice(desde, Math.round((p * lista.length) / n)); });
};

/** El acopio no se construye: una baranda atrás y el frente abierto. */
const corral = (a: Armador, t: TipoEdificio) => {
  const x = t.ancho / 2 - 0.08, z = t.alto / 2 - 0.08, v = a.azar(3), medio = v.entre(-0.35, 0.35) * x, sube = v.entre(-0.05, 0.05), altos = [v.entre(0.98, 1.25), v.entre(0.95, 1.15), v.entre(0.98, 1.25)], rieles = [0.42, 0.85].map((y) => ({ y: y + v.entre(-0.05, 0.05), largo: v.entre(0.94, 1.06), palo: a.vara(v) }));
  [-x, medio, x].forEach((p, i) => a.poner(POSTE, p, 0, -z, [0, p, 0], [v.entre(0.95, 1.2), altos[i], v.entre(0.95, 1.2)], true));
  for (const p of [-x, x]) a.poner(POSTE, p, 0, z, [0, p, 0], [1, v.entre(0.45, 0.72), 1], true);
  for (const r of rieles) { a.poner(r.palo, 0, r.y, -z, [0, 0, sube], [t.ancho * 0.96 * r.largo, 0.9, 0.9], true); for (const p of [-x + 0.03, medio, x - 0.03]) a.poner(ATADURA, p, r.y + p * sube, -z, [0, 0.35, Math.PI / 2], [1.3, 1.12, 1.12], true); }
};
