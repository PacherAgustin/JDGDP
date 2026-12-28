/** Los árboles de perfil al lado de una persona de 1,75 m, para revisar medidas y formas. */
import * as THREE from 'three';
import { cargar } from '../src/vista/recursos';
const r = await cargar(() => {}), n = ['roble0', 'roble1', 'roble2', 'fresno0', 'fresno1', 'alamo0', 'alamo1', 'pino0', 'pino1'], nivel = new URLSearchParams(location.search).get('nivel') ?? '', gl = new THREE.WebGLRenderer({ canvas: document.getElementById('c') as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: true }); gl.setSize(1800, 620);
const e = new THREE.Scene(), c = new THREE.OrthographicCamera(-4, 86, 17.5, -13.5, 0, 200); e.background = new THREE.Color('#9db0a0'); c.position.set(0, 0, 80); const sol = new THREE.DirectionalLight('#fff', 2.5); sol.position.set(-3, 5, 4); e.add(sol, new THREE.HemisphereLight('#cde', '#564', 1.6));
r.tex.hojas.colorSpace = THREE.SRGBColorSpace;
n.forEach((k, i) => { for (const [fila, niv] of [['', nivel], ['b', '_lejos']].entries()) { const g = new THREE.Group(), v = niv[1] as string; g.add(new THREE.Mesh(r.geo[`${k}_tronco${v}`], new THREE.MeshStandardMaterial({ map: r.tex.corteza })), new THREE.Mesh(r.geo[`${k}_hojas${v}`], new THREE.MeshLambertMaterial({ map: r.tex.hojas, alphaTest: 0.4, side: THREE.DoubleSide, color: '#9c6' }))); const x = 1 + i * 9.4, y = fila ? -13.5 : 0; g.position.set(x + 1, y, 0); const p = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.75, 0.3), new THREE.MeshBasicMaterial({ color: '#d33' })); p.position.set(x - 1, y + 0.875, 6); e.add(g, p); } });
gl.render(e, c); document.body.dataset.listo = '1';
