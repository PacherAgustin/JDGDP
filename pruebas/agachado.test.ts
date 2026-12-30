import { describe, expect, it } from 'vitest';
import datos from '../src/datos/juego.json';
import { FUERZAS, Juego } from '../src/sim/juego';
import { Mundo } from '../src/sim/mundo';
import { abrir, guardar } from '../src/sim/partida';

const mundo = new Mundo(7), nuevo = (modo: 'normal' | 'paseo' = 'normal') => new Juego(7, 'mujer', mundo, modo), G = datos.agachado, P = datos.persona;
/** Anda en círculos para no salir al agua ni chocar siempre lo mismo. Devuelve la mejor velocidad y los segundos hasta quedarse sin aire. */
function andar(paso: 1 | 2 | 3, bajo: boolean, segundos: number, fuerza = FUERZAS, preparar?: (j: Juego) => void) {
  const j = nuevo(), p = j.persona; j.inv.barra.fill(null); preparar?.(j); if (bajo) j.ordenar({ tipo: 'agachar' }); let v = 0, aire = -1; const e = p.este, s = p.sur;
  for (let i = 0; i < segundos * 30; i++) { if (i % 6 === 0) j.ordenar({ tipo: 'mover', rumbo: Math.floor(i / 6) % 128, paso, fuerza }); if (i % 90 === 0) Object.assign(p, { este: e, sur: s, antesEste: e, antesSur: s }); j.avanzar(); v = Math.max(v, Math.hypot(p.ve, p.vs)); if (j.cuerpo.jadea && aire < 0) aire = i / 30; } return { v, aire, energia: j.cuerpo.energia, aliento: j.cuerpo.aliento };
}
describe('agacharse', () => {
  it('se agacha y se para con el mismo botón, y queda agachado al frenar', () => {
    const j = nuevo(), p = j.persona; j.ordenar({ tipo: 'agachar' }); j.avanzar(); expect(p.agachado).toBe(true); j.ordenar({ tipo: 'mover', rumbo: 0, paso: 1, fuerza: 4 }); for (let i = 0; i < 40; i++) j.avanzar(); j.ordenar({ tipo: 'mover', rumbo: null, paso: 1, fuerza: 0 }); for (let i = 0; i < 40; i++) j.avanzar(); expect(p.agachado).toBe(true); j.ordenar({ tipo: 'agachar' }); j.avanzar(); expect(p.agachado).toBeUndefined();
  });
  it('camina, trota y esprinta, siempre más despacio que parado', () => {
    for (const paso of [1, 2, 3] as const) { const bajo = andar(paso, true, 4).v, alto = andar(paso, false, 4).v, tope = [G.caminar, G.trotar, G.esprintar][paso - 1][1]; expect(bajo).toBeLessThan(alto * 0.75); expect(bajo).toBeGreaterThan(tope * 0.8); expect(bajo).toBeLessThan(tope * 1.08); }
    expect(P.caminar[1]).toBeGreaterThan(G.caminar[1]);
  });
  it('gasta más aire que parado al esprintar y al trotar, y caminando no se cansa', () => {
    const bajo = andar(3, true, 70), alto = andar(3, false, 70); expect(bajo.aire).toBeGreaterThan(14); expect(bajo.aire).toBeLessThan(alto.aire < 0 ? 70 : alto.aire * 0.85);
    expect(andar(2, true, 60).aliento).toBeLessThan(andar(2, false, 60).aliento); const camina = andar(1, true, 60); expect(camina.aire).toBe(-1); expect(camina.aliento).toBeGreaterThan(80);
  });
  it('cansa más que andar parado al mismo paso', () => { for (const paso of [1, 2] as const) expect(andar(paso, true, 60).energia).toBeLessThan(andar(paso, false, 60).energia); });
  it('si salta, salta y queda parado', () => {
    const j = nuevo(), p = j.persona; j.ordenar({ tipo: 'agachar' }); j.avanzar(); j.ordenar({ tipo: 'saltar' }); let volo = false; for (let i = 0; i < 60; i++) { j.avanzar(); volo ||= p.vuela; } expect(volo).toBe(true); expect(p.vuela).toBe(false); expect(p.agachado).toBeUndefined();
  });
  it('sentado, primero se para y después se agacha; y para sentarse deja de estar agachado', () => {
    const j = nuevo(), p = j.persona; j.ordenar({ tipo: 'agachar' }); j.avanzar(); j.ordenar({ tipo: 'gesto', cual: 'sentarse' }); for (let i = 0; i < 90; i++) j.avanzar(); expect(p.sentado).toBeTruthy(); expect(p.agachado).toBeUndefined(); j.ordenar({ tipo: 'agachar' }); for (let i = 0; i < 90; i++) j.avanzar(); expect(p.sentado).toBeFalsy(); expect(p.agachado).toBe(true);
    j.ordenar({ tipo: 'gesto', cual: 'acostarse' }); for (let i = 0; i < 200; i++) j.avanzar(); expect(j.echado).toBe(true); j.ordenar({ tipo: 'agachar' }); for (let i = 0; i < 200; i++) j.avanzar(); expect(j.echado).toBe(false); expect(p.agachado).toBe(true);
  });
  it('en el agua honda se para, y se guarda con la partida', () => {
    const j = nuevo(), p = j.persona; j.ordenar({ tipo: 'agachar' }); j.avanzar(); const r = abrir(guardar(j)); expect((r as { persona?: { agachado?: boolean } } & Juego).persona.agachado).toBe(true);
    for (let r = 4; r < 200; r += 2) for (let g = 0; g < 6.28; g += 0.2) { const e = j.inicio.este + Math.sin(g) * r, s = j.inicio.sur + Math.cos(g) * r; if (mundo.altura(e, s) < -0.5) { Object.assign(p, { este: e, sur: s, antesEste: e, antesSur: s }); j.avanzar(); expect(p.agachado).toBeUndefined(); return; } } throw new Error('sin agua');
  });
});
