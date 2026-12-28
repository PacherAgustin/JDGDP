/** Dibujos propios de los botones, en 32 × 32. Los de un solo color toman el de la letra. */
const tronco = (x: number, y: number) => `<g transform="translate(${x} ${y}) rotate(-30)"><rect width="22" height="7" rx="3.4" fill="#7d4a20"/><rect x="2" y=".6" width="19" height="2.6" rx="1.3" fill="#c28a4c"/><ellipse cx="2.6" cy="3.5" rx="2.6" ry="3.5" fill="#f0cf95"/><ellipse cx="2.6" cy="3.5" rx="1.2" ry="1.7" fill="#b98447"/></g>`;
const roca = (x: number, y: number, k: number) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 14 3 5l7-5 9 3 5 8-2 6-9 2-9-1z" fill="#6f7880"/><path d="M3 5l7-5 9 3-5 5-8 1z" fill="#c9d1d6"/><path d="M14 8l5-5 5 8-2 6-6-1z" fill="#929ca3"/><path d="M0 14 3 5l3 4 8-1 2 8-3 3-9-1z" fill="#a9b2b8"/></g>`;
const baya = (x: number, y: number, r = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#a81f33"/><circle cx="${x - r * 0.15}" cy="${y - r * 0.2}" r="${r * 0.75}" fill="#d93a4b"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.4}" r="${r * 0.25}" fill="#ffd0cf"/>`;
const arbol = (oscuro: string, medio: string, claro: string, extra = '') => `<path d="M14 18h4l1 11h-6z" fill="#7a4c26"/><circle cx="10" cy="15" r="7" fill="${oscuro}"/><circle cx="22" cy="15" r="7" fill="${oscuro}"/><circle cx="16" cy="10" r="8" fill="${medio}"/><circle cx="11" cy="13" r="5" fill="${medio}"/><circle cx="13" cy="8" r="4" fill="${claro}"/><circle cx="21" cy="12" r="2.6" fill="${claro}"/>${extra}`;
const puntos = (color: string, l: [number, number][], r = 1.4) => l.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`).join('');
const linea = (d: string, ancho = 3) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${ancho}" stroke-linecap="round" stroke-linejoin="round"/>`;
const flecha = (x: number) => `<path d="M${x} 7l9 9-9 9z" fill="currentColor"/>`;
const mazo = '<path d="M7 27 20 13" stroke="#8a5a2c" stroke-width="3.4" stroke-linecap="round"/><path d="M14 7l4-3 9 8-3 5z" fill="#8b959c"/><path d="M14 7l4-3 9 8-2 1z" fill="#d5dce0"/>';
const I: Record<string, string> = {
  madera: tronco(3, 16) + tronco(9, 21) + tronco(6, 11.5),
  piedra: roca(4, 8, 1),
  fibras: '<g fill="none" stroke-linecap="round"><path d="M16 29C14 18 9 9 5 5M16 29c-1-12-3-18-5-26M16 29c0-12 1-18 1-27M16 29c2-12 5-19 8-24M16 29c3-10 8-16 12-19" stroke="#5f8a35" stroke-width="3"/><path d="M15.500 28C13.500 17 9 9 5.500 5.500M16 20c-.5-7-2-13-4-17M16.500 20c0-7 1-13 1-17M17 21c2-8 5-13 7-15.500" stroke="#a9cc5f" stroke-width="1.200"/></g><path d="M11.500 21.500q4.500 2 9 0l-.6 3.500q-4 1.500-7.800 0z" fill="#d6a75c"/>',
  bayas: `<path d="M17 11C17 6 20 3 26 3c0 6-3 9-9 8z" fill="#4f8f3c"/><path d="M16 11C14 6 10 5 6 6c1 5 5 7 10 5z" fill="#76b14e"/>${baya(10, 16)}${baya(22, 16)}${baya(16, 15, 4.5)}${baya(12, 23)}${baya(20, 23)}${baya(16, 28, 3.5)}`,
  otro: '<path d="M12 9h8c6 5 8 10 7 15-1 4-4 5-11 5S6 28 5 24c-1-5 1-10 7-15z" fill="#b99a5c"/><path d="M12 9h4c-6 6-8 12-5 19-4-1-5-2-6-4-1-5 1-10 7-15z" fill="#d9be84"/><path d="M11 4c3 2 7 2 10 0l-1 5h-8z" fill="#d9be84"/><rect x="11" y="8" width="10" height="2.400" rx="1.200" fill="#7c5426"/>',
  // Grupos de lo guardado.
  primas: roca(12, 3, 0.75) + tronco(3, 18) + tronco(8, 23),
  alimentos: `<path d="M4 27l7-8" stroke="#f3ead6" stroke-width="4" stroke-linecap="round"/><circle cx="3.600" cy="25" r="2.400" fill="#f3ead6"/><circle cx="6" cy="28" r="2.400" fill="#f3ead6"/><path d="M9 21C7 12 13 3 21 4c7 1 9 9 4 14-4 4-9 6-16 3z" fill="#8f4520"/><path d="M11 17C11 10 15 5.500 21 6c4 .5 5 5 2 8-4 3-7 5-12 3z" fill="#c8733a"/><path d="M14 12c1-2 3-4 6-4" stroke="#f0b070" stroke-width="1.800" fill="none" stroke-linecap="round"/>${baya(20, 25, 3.6)}${baya(26, 23.500, 3.6)}`,
  // Personas.
  gente: '<circle cx="22" cy="12" r="5.500" fill="#4a2918"/><path d="M13 31c0-8 4-12 9-12s9 4 9 12z" fill="#b5552f"/><circle cx="22" cy="12.500" r="4" fill="#e2b083"/><path d="M17.500 11c1-4 8-4 9 0-3 .5-6 0-7-1.500z" fill="#4a2918"/><path d="M1 31c0-9 4-13 10-13s10 4 10 13z" fill="#8f7a4c"/><path d="M6 31c0-7 2-11 5-13 3 2 5 6 5 13z" fill="#cbb98a"/><circle cx="11" cy="11" r="5.500" fill="#d39a6c"/><path d="M5 11c-1-8 13-9 12 0-1-3-3-4-6-4s-5 1-6 4z" fill="#2e1c12"/><path d="M6 13c1 6 9 6 10 0-2 2-8 2-10 0z" fill="#3b2417"/>',
  descanso: '<path d="M20 4A12.500 12.500 0 1 0 28 21 10.500 10.500 0 0 1 20 4z" fill="#f2d680"/>',
  libre: '<circle cx="13" cy="10" r="5.500" fill="currentColor"/><path d="M2 29c0-8 4-12 11-12s11 4 11 12z" fill="currentColor"/><path d="M22 4h7l-6 7h6" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>',
  // Secciones para construir.
  caminos: '<path d="M13 2h7c-2 7 1 10 5 15 3 4 4 8 4 13H4c0-7 3-11 6-15s4-8 3-13z" fill="#5c7f35"/><path d="M15 2h4c-2 8 1 11 4 16 2 4 3 7 2 12H9c-1-6 2-10 5-15 2-4 2-8 1-13z" fill="#d1ab6c"/><path d="M17 4c-1 7 1 11 3 15 2 3 2 6 1 9M14 28c0-4 1-7 3-10" stroke="#8f6b39" stroke-width="1.300" fill="none" stroke-linecap="round"/>',
  fuego: '<path d="M16 2c1 6 9 9 9 17 0 5-4 8-9 8s-9-3-9-8c0-4 2-6 3-9 2 1 3 2 3 4 2-3 3-7 3-12z" fill="#d9461e"/><path d="M16 10c1 4 6 6 6 11 0 3-3 5-6 5s-6-2-6-5c0-2 1-4 2-5 1 1 2 1 2 3 1-2 2-5 2-9z" fill="#ff9d2e"/><path d="M16 18c1 2 3 3 3 5s-1 3-3 3-3-1-3-3 2-3 3-5z" fill="#ffe58a"/><path d="M5 25l21 5M27 25 6 30" stroke="#6d421e" stroke-width="3.200" stroke-linecap="round"/><path d="M5 24.500l21 5" stroke="#a56d35" stroke-width="1.200" stroke-linecap="round"/>',
  vivienda: '<path d="M16 5 30 29H2z" fill="#3f6a2c"/><path d="M16 5 2 29h7z" fill="#6f9c43"/><path d="M16 13l7 16H9z" fill="#2a1a10"/><path d="M16 5 9 29M16 5l7 24M13 2l3 4 3-4" stroke="#9a6a35" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M6 23l5-1M8.500 18.500l4-1M26 23l-5-1M23.500 18.500l-4-1" stroke="#a8c866" stroke-width="1.400" stroke-linecap="round"/>',
  guardar: '<path d="M5 15h22v14H5z" fill="#7d4a20"/><path d="M5 18h22M5 22h22M5 26h22" stroke="#a96f37" stroke-width="1.500"/><path d="M10 17h12v12H10z" fill="#21140c"/><path d="M12 21h8v8h-8z" fill="#c28a4c"/><path d="M12 21l8 8M20 21l-8 8" stroke="#7d4a20" stroke-width="1.500"/><path d="M16 3 31 15l-2 2H3l-2-2z" fill="#c99a3f"/><path d="M16 3 1 15l2 2 13-10z" fill="#f0cc72"/><path d="M10 11l-2 5M16 8v8M22 11l2 5" stroke="#8f6a26" stroke-width="1.300"/>',
  trabajo: `${mazo}<path d="M25 27 12 13" stroke="#a9713a" stroke-width="3" stroke-linecap="round"/><path d="M4 13C5 7 9 4 15 4c-1 2-2 3-3 4l2 3-3 3-3-2-4 1z" fill="#aab4ba"/>`,
  // De un solo color.
  martillo: '<path d="M6 27 19 12M26 27 13 13" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M14 7l4-3 10 8-3 4zM3 12c1-5 5-8 11-8l-3 4 2 3-3 3-3-2z" fill="currentColor"/>',
  derribar: '<path d="M8 28 19 11" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M8 6c8-3 16 1 20 11-5-5-12-8-20-11z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  candado: '<path d="M10 15v-4a6 6 0 0 1 12 0v4" fill="none" stroke="#cfc7b2" stroke-width="3"/><rect x="6" y="14" width="20" height="15" rx="2.500" fill="#e3d6b0"/><circle cx="16" cy="20" r="2.300" fill="#3a3020"/><path d="M15 21h2l.8 5h-3.600z" fill="#3a3020"/>',
  engranaje: `<g fill="none" stroke="currentColor"><circle cx="16" cy="16" r="8" stroke-width="3"/><circle cx="16" cy="16" r="2.500" stroke-width="2"/><path d="M${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const c = Math.cos((i * Math.PI) / 4), s = Math.sin((i * Math.PI) / 4); return `${(16 + c * 9).toFixed(1)} ${(16 + s * 9).toFixed(1)}L${(16 + c * 13).toFixed(1)} ${(16 + s * 13).toFixed(1)}`; }).join('M')}" stroke-width="4"/></g>`,
  pausa: '<path d="M8 6h5v20H8zM19 6h5v20h-5z" fill="currentColor"/>',
  andar: flecha(11),
  girar: `${linea('M25 10A11 11 0 1 0 27 18')}<path d="M29 3v10H19z" fill="currentColor"/>`,
  bien: linea('M5 17l8 8L27 7', 4), mal: linea('M7 7l18 18M25 7 7 25', 3.4),
  alerta: '<path d="M16 3 30 28H2z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M16 11v9M16 24v.500" stroke="#17141b" stroke-width="3.200" stroke-linecap="round"/>',
  arbol0: arbol('#3f7a34', '#6aa544', '#a5cf62', puntos('#ffc4d6', [[9, 10], [18, 5], [23, 17], [14, 14], [7, 17], [20, 9]])),
  arbol1: arbol('#255a26', '#3b7c31', '#6ba545'),
  arbol2: arbol('#a8481c', '#d9772a', '#f4b244', puntos('#d9772a', [[5, 27], [24, 28], [27, 25]], 1.3)),
  arbol3: '<g stroke="#8a6a4e" fill="none" stroke-linecap="round"><path d="M16 29V14" stroke-width="4"/><path d="M16 19 8 11M16 16l8-8M16 15 14 5M9 12H4M22 10l5 2" stroke-width="2.200"/></g><path d="M5 29q11-5 22 0z" fill="#f4f8fb"/><path d="M4 10.500h5M12 4h4M22 6.500h5" stroke="#f4f8fb" stroke-width="2.400" stroke-linecap="round"/>',
};
I.refugio = I.vivienda; I.almacen = I.acopio = I.guardar; I.fogata = I.fuego;
/** El dibujo, listo para poner en la página. Lo que no tiene uno propio sale como una bolsa. */
export const ico = (nombre: string, tamano = 24): string => `<svg class="ico" viewBox="0 0 32 32" width="${tamano}" height="${tamano}" aria-hidden="true">${I[nombre] ?? I.otro}</svg>`;
