// Dibujo de la aldea. Solo lee la partida: nunca la cambia.
import { receta, definicionObra } from '../sim/datos';
import { Estado, Persona, cuantos, esAdulto, esBebe, fecha } from '../sim/estado';
import { repartirAbrigo } from '../sim/turno';

const TINTES = ['#9c4a52', '#4f6f8f', '#b98a35', '#6d5a8a', '#4f7f6b', '#b0653a'];
const ESTACION = [
  { cielo: ['#c9d6d6', '#e6e3d2'], lejos: '#93a389', medio: '#82946b', suelo: '#8f9f68', copa: '#61794b' },
  { cielo: ['#b9cfd8', '#ece5c9'], lejos: '#94a07c', medio: '#8a9458', suelo: '#a19d5c', copa: '#566f3f' },
  { cielo: ['#c9c6bb', '#e8d9bd'], lejos: '#a3957a', medio: '#9a8250', suelo: '#a48d56', copa: '#a5672f' },
  { cielo: ['#b4bfc8', '#dcdfdf'], lejos: '#aab4b6', medio: '#c3cac8', suelo: '#dcdedb', copa: '#7c857f' },
];
type Pieza = { y: number; svg: string };
const sombra = (x: number, y: number, r: number) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.22}" fill="#000" opacity=".16"/>`;

const LUGAR: Record<string, [number, number][]> = {
  cabana: [[92, 150], [306, 150], [150, 134], [250, 134], [40, 142], [360, 142], [200, 128], [100, 124], [300, 124]],
  refugio: [[140, 164], [262, 166], [64, 172], [338, 172], [30, 166], [372, 164], [122, 142], [280, 142], [176, 146], [226, 146]],
  lenador: [[34, 198], [70, 206]], caza: [[366, 196], [330, 208]], ahumadero: [[118, 186], [288, 188]],
  taller: [[222, 150]], huerta: [[52, 226], [122, 230], [280, 230], [350, 228]], fogata: [[200, 184]],
};

function arbol(x: number, y: number, s: number, copa: string, pelado: boolean) {
  const tronco = `<path d="M${x} ${y}v${-16 * s}" stroke="#5b4a38" stroke-width="${2.6 * s}"/>`;
  if (pelado) return `${tronco}<path d="M${x} ${y - 10 * s}l${-6 * s} ${-9 * s}M${x} ${y - 12 * s}l${6 * s} ${-10 * s}M${x} ${y - 15 * s}l${-1 * s} ${-12 * s}" stroke="#5b4a38" stroke-width="${1.4 * s}" fill="none"/>`;
  return `${tronco}<path d="M${x - 10 * s} ${y - 12 * s}L${x} ${y - 38 * s}L${x + 10 * s} ${y - 12 * s}Z" fill="${copa}"/><path d="M${x} ${y - 38 * s}L${x + 10 * s} ${y - 12 * s}H${x}Z" fill="#000" opacity=".14"/>`;
}

function edificioSvg(clave: string, x: number, y: number, e: Estado, nieve: boolean): string {
  const techoNieve = (d: string) => (nieve ? `<path d="${d}" fill="#eef0ef"/>` : '');
  switch (clave) {
    case 'cabana':
      return `${sombra(x, y, 27)}<path d="M${x - 21} ${y}v-17h42v17z" fill="#7b5d41"/><path d="M${x - 21} ${y - 4}h42M${x - 21} ${y - 8.5}h42M${x - 21} ${y - 13}h42" stroke="#58412c" stroke-width="1"/>
        <path d="M${x - 5} ${y}v-11h9v11z" fill="#36281c"/><path d="M${x - 25} ${y - 16}L${x - 14} ${y - 33}H${x + 14}L${x + 25} ${y - 16}Z" fill="#54452f"/><path d="M${x + 14} ${y - 33}L${x + 25} ${y - 16}H${x + 6}Z" fill="#000" opacity=".15"/>
        ${techoNieve(`M${x - 21} ${y - 22}L${x - 14} ${y - 33}H${x + 14}L${x + 21} ${y - 22}Z`)}<rect x="${x + 8}" y="${y - 38}" width="5" height="9" fill="#87837a"/>${e.fuego > 0 ? humo(x + 10, y - 40, 0.6) : ''}`;
    case 'refugio':
      return `${sombra(x, y, 17)}<path d="M${x - 16} ${y}L${x} ${y - 21}L${x + 16} ${y}Z" fill="#7d8049"/><path d="M${x} ${y - 21}L${x + 16} ${y}H${x + 5}Z" fill="#000" opacity=".16"/><path d="M${x - 5} ${y}L${x} ${y - 11}L${x + 5} ${y}Z" fill="#3a3323"/>
        <path d="M${x - 11} ${y - 6}l3 4M${x - 7} ${y - 12}l3 5M${x + 8} ${y - 9}l-2 5" stroke="#5d6035" stroke-width="1.2"/><path d="M${x - 3} ${y - 24}L${x} ${y - 20}L${x + 3} ${y - 24}" stroke="#5b4a38" stroke-width="1.6" fill="none"/>${techoNieve(`M${x - 6} ${y - 13}L${x} ${y - 21}L${x + 6} ${y - 13}Z`)}`;
    case 'lenador':
      return `${sombra(x, y, 18)}<path d="M${x - 15} ${y}v-14M${x + 10} ${y}v-18" stroke="#5b4a38" stroke-width="2"/><path d="M${x - 18} ${y - 12}L${x + 13} ${y - 20}v4L${x - 18} ${y - 8}Z" fill="#6a5438"/>
        ${[0, 1, 2].map((i) => `<circle cx="${x - 9 + i * 6}" cy="${y - 3}" r="3" fill="#b08a5b" stroke="#6a5035"/>`).join('')}${[0, 1].map((i) => `<circle cx="${x - 6 + i * 6}" cy="${y - 8}" r="3" fill="#b08a5b" stroke="#6a5035"/>`).join('')}`;
    case 'caza':
      return `${sombra(x, y, 15)}<path d="M${x - 13} ${y}v-20M${x + 13} ${y}v-20M${x - 15} ${y - 19}h30" stroke="#5b4a38" stroke-width="2" fill="none"/><path d="M${x - 8} ${y - 18}h9l2 5-3 8h-7l-3-8z" fill="#8f6643"/><path d="M${x + 5} ${y - 18}h5v9h-5z" fill="#a37b55"/>`;
    case 'ahumadero':
      return `${sombra(x, y, 12)}<path d="M${x - 8} ${y}v-20h16v20z" fill="#7a7468"/><path d="M${x - 8} ${y - 7}h16M${x - 8} ${y - 14}h16M${x} ${y}v-7M${x - 3} ${y - 7}v-7" stroke="#5c574d" stroke-width=".9"/><path d="M${x - 11} ${y - 19}L${x} ${y - 28}L${x + 11} ${y - 19}Z" fill="#54452f"/>${techoNieve(`M${x - 6} ${y - 23}L${x} ${y - 28}L${x + 6} ${y - 23}Z`)}${humo(x, y - 29, 0.8)}`;
    case 'taller':
      return `${sombra(x, y, 20)}<path d="M${x - 16} ${y}v-15M${x + 16} ${y}v-15" stroke="#5b4a38" stroke-width="2.4"/><path d="M${x - 20} ${y - 14}L${x - 12} ${y - 25}H${x + 12}L${x + 20} ${y - 14}Z" fill="#6b5a3b"/>${techoNieve(`M${x - 16} ${y - 19}L${x - 12} ${y - 25}H${x + 12}L${x + 16} ${y - 19}Z`)}<path d="M${x - 9} ${y - 6}h18v2h-18zM${x - 7} ${y - 4}v4M${x + 7} ${y - 4}v4" fill="#8a6d49" stroke="#8a6d49"/>`;
    case 'huerta': {
      const verde = e.cultivo > 1; const alto = Math.min(7, 2 + e.cultivo / 25);
      const color = fecha(e.turno).estacion === 2 ? '#b08c3a' : '#5f7a3c';
      return `<path d="M${x - 25} ${y}l8 -13h34l8 13z" fill="${nieve ? '#c5c3ba' : '#6e5839'}"/>${[0, 1, 2].map((i) => { const yy = y - 2.5 - i * 4; const w = 21 - i * 2.6; return `<path d="M${x - w} ${yy}h${2 * w}" stroke="${nieve ? '#aaa79c' : '#57442b'}" stroke-width="1.2"/>${verde ? Array.from({ length: 9 }, (_, k) => `<path d="M${x - w + 2 + (k * (2 * w - 4)) / 8} ${yy}v${-alto}" stroke="${color}" stroke-width="2"/>`).join('') : ''}`; }).join('')}`;
    }
    case 'fogata': {
      const n = e.fuego;
      return `${n ? `<ellipse cx="${x}" cy="${y}" rx="${16 + n * 7}" ry="${5 + n * 2}" fill="#e39a3f" opacity=".2"/>` : ''}<path d="M${x - 6} ${y}l12 -4M${x + 6} ${y}l-12 -4" stroke="#4b3826" stroke-width="2.6"/>${[-8, -4, 0, 4, 8].map((d) => `<circle cx="${x + d}" cy="${y + 2 - Math.abs(d) / 5}" r="2.3" fill="#85817a"/>`).join('')}
        ${n ? `<path d="M${x - 3 - n} ${y - 2}Q${x - 4 - n} ${y - 6 - n * 3} ${x} ${y - 7 - n * 5}Q${x + 5 + n} ${y - 6 - n * 2} ${x + 3 + n} ${y - 2}Z" fill="#c9652c"/><path d="M${x - 1 - n / 2} ${y - 2}Q${x - 2} ${y - 4 - n * 2} ${x + 1} ${y - 4 - n * 3}Q${x + 3} ${y - 5} ${x + 2} ${y - 2}Z" fill="#edbd5c"/>${humo(x + 1, y - 10 - n * 5, 0.8)}` : ''}`;
    }
  }
  return '';
}
const humo = (x: number, y: number, s: number) =>
  `<path d="M${x} ${y}q${-5 * s} ${-7 * s} 0 ${-13 * s}t${2 * s} ${-14 * s}" stroke="#f4f2ec" stroke-width="${3 * s}" fill="none" opacity=".5" stroke-linecap="round"/>`;

function personaSvg(p: Persona, x: number, y: number, ropa: string): string {
  if (esBebe(p)) return `<ellipse cx="${x}" cy="${y - 2.5}" rx="4" ry="2.6" fill="${ropa}"/><circle cx="${x + 3.4}" cy="${y - 4}" r="1.9" fill="#c99b7a"/>`;
  const s = 1.45 * (esAdulto(p) ? 1 : 0.55 + ((p.edad - 8) / 16) * 0.35);
  const u = (n: number) => (n * s).toFixed(1);
  const falda = p.sexo === 'mujer';
  const pelo = ['#3d2e22', '#5a3d25', '#7a5a35', '#2b2623'][p.id % 4];
  return `<g transform="translate(${x} ${y})"${p.salud < 40 ? ' opacity=".62"' : ''}>${sombra(0, 0, 5 * s)}
    <path d="M${u(-1.6)} 0V${u(-6)}M${u(1.6)} 0V${u(-6)}" stroke="#4d4033" stroke-width="${u(1.9)}"/>
    <path d="M${u(-3)} ${u(-13)}H${u(3)}L${u(falda ? 4.4 : 3.2)} ${u(falda ? -3 : -5)}H${u(falda ? -4.4 : -3.2)}Z" fill="${ropa}"/>${p.embarazo ? `<circle cx="${u(2.6)}" cy="${u(-7.6)}" r="${u(2.7)}" fill="${ropa}"/>` : ''}
    <path d="M${u(-3)} ${u(-12)}L${u(-4.4)} ${u(-7)}M${u(3)} ${u(-12)}L${u(4.4)} ${u(-7)}" stroke="#c0906e" stroke-width="${u(1.5)}"/>
    <circle cy="${u(-15.6)}" r="${u(2.7)}" fill="#c99b7a"/><path d="M${u(-2.9)} ${u(-15.4)}a${u(2.9)} ${u(2.9)} 0 0 1 ${u(5.8)} 0${falda ? `l${u(0.4)} ${u(3.4)}l${u(-1.6)} ${u(-3.8)}h${u(-3.4)}l${u(-1.6)} ${u(3.8)}` : ''}z" fill="${pelo}"/></g>`;
}

const PUESTO_GENTE: [number, number][] = [
  [172, 192], [228, 192], [154, 202], [246, 202], [184, 208], [216, 208], [136, 193], [264, 193], [166, 217], [234, 217], [200, 220], [142, 214],
  [258, 214], [150, 228], [250, 228], [182, 231], [218, 231], [122, 205], [278, 205], [200, 236], [166, 237], [234, 237],
];

export function dibujar(e: Estado): string {
  const { estacion } = fecha(e.turno); const c = ESTACION[estacion]; const nieve = estacion === 3;
  const piezas: Pieza[] = [];
  for (const [x, y, s] of [[14, 122, 1], [36, 114, 0.8], [386, 120, 1], [364, 112, 0.8], [66, 110, 0.7], [336, 109, 0.7], [16, 158, 1.3], [390, 160, 1.25], [128, 106, 0.6], [268, 106, 0.6]] as const) {
    piezas.push({ y, svg: arbol(x, y, s, c.copa, nieve && s > 0.9) });
  }
  const usados: Record<string, number> = {};
  const poner = (clave: string, obra?: number) => {
    const i = usados[clave] ?? 0; usados[clave] = i + 1;
    const sitio = LUGAR[clave]?.[i]; if (!sitio) return;
    const [x, y] = sitio;
    if (obra === undefined) piezas.push({ y: clave === 'huerta' ? y - 12 : y, svg: edificioSvg(clave, x, y, e, nieve) });
    else piezas.push({ y, svg: `<g opacity="${0.28 + 0.4 * obra}">${edificioSvg(clave, x, y, e, nieve)}</g><path d="M${x - 19} ${y}v-24M${x + 19} ${y}v-24M${x - 21} ${y - 11}h42M${x - 21} ${y - 22}h42" stroke="#8c7148" stroke-width="1.5" fill="none"/>` });
  };
  for (const clave of Object.keys(LUGAR)) for (let i = 0; i < cuantos(e, clave); i++) poner(clave);
  for (const o of e.obras) if (o.tipo === 'edificio') poner(o.clave, o.avance / definicionObra(o.tipo, o.clave).trabajo);
  const abrigo = repartirAbrigo(e);
  e.gente.forEach((p, i) => {
    const o = e.objetos[abrigo.get(p.id)?.objeto ?? -1];
    const ropa = !o ? '#8d8373' : o.color !== undefined ? TINTES[o.color % TINTES.length] : (receta(o.receta).da as { calor: number }).calor > 1 ? '#7a5236' : '#a89c60';
    const [x, y] = PUESTO_GENTE[i % PUESTO_GENTE.length];
    piezas.push({ y, svg: personaSvg(p, x + Math.floor(i / PUESTO_GENTE.length) * 5, y, ropa) });
  });
  piezas.sort((a, b) => a.y - b.y);
  const bichos = Array.from({ length: Math.min(8, Math.round(e.animales / 5)) }, (_, i) => {
    const x = 96 + i * 29 + (i % 2) * 7; const y = 99 + ((i * 5) % 7);
    return `<path d="M${x} ${y}v-3h7v3M${x + 7} ${y - 3}l2 -3h2" stroke="#6b5139" stroke-width="1.7" fill="none"/>`;
  }).join('');
  const copos = nieve || e.climaActual === 'frio' ? Array.from({ length: 34 }, (_, i) => `<circle cx="${(i * 73) % 400}" cy="${(i * 47) % 236}" r="${1 + (i % 3) * 0.4}" fill="#fff" opacity=".8"/>`).join('') : '';
  return `<svg viewBox="0 0 400 240" role="img" aria-label="Dibujo de la aldea: ${e.gente.length} habitantes">
    <defs><linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.cielo[0]}"/><stop offset="1" stop-color="${c.cielo[1]}"/></linearGradient></defs>
    <rect width="400" height="240" fill="url(#cielo)"/><circle cx="320" cy="34" r="12" fill="#f5ecd0" opacity="${nieve ? 0.5 : 0.9}"/>
    <path d="M0 86Q60 54 124 78T250 66T400 82V130H0Z" fill="${c.lejos}"/><path d="M0 104Q90 82 190 97T400 98V150H0Z" fill="${c.medio}"/><path d="M0 118Q120 102 220 112T400 113V240H0Z" fill="${c.suelo}"/>
    ${bichos}<ellipse cx="200" cy="198" rx="104" ry="36" fill="#7a6845" opacity="${Math.min(0.34, 0.05 + e.gente.length * 0.025)}"/>${piezas.map((p) => p.svg).join('')}${copos}</svg>`;
}
