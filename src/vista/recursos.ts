import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import cuerpos from '../recursos/cuerpos.glb?url';
import modelos from '../recursos/modelos.glb?url';

const imagenes = import.meta.glob('../recursos/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export interface Recursos { tex: Record<string, THREE.Texture>; geo: Record<string, THREE.BufferGeometry> }

/** Fotos que solo usan los gráficos altos: se bajan la primera vez que se eligen. Mientras tanto se ve un gris liso. */
const SOLO_FINAS = new Set(['paja', 'paja_n', 'veta', 'piedra', 'piedra_n']); let pedidas = false;
export async function traerFinas(r: Recursos): Promise<void> {
  if (pedidas) return; pedidas = true;
  await Promise.all(Object.entries(imagenes).map(async ([ruta, url]) => { const n = ruta.split('/').pop()!.replace('.webp', ''); if (!SOLO_FINAS.has(n)) return; try { const t = await new THREE.TextureLoader().loadAsync(url); r.tex[n].image = t.image; r.tex[n].dispose(); r.tex[n].needsUpdate = true; } catch { pedidas = false; } }));
}
const gris = () => { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d')!; x.fillStyle = '#8080ff'; x.fillRect(0, 0, 1, 1); return new THREE.Texture(c); };
export async function cargar(avance: (parte: number) => void): Promise<Recursos> {
  const nombres = Object.keys(imagenes); let listos = 0;
  const paso = () => avance(++listos / (nombres.length + 2));
  const tex: Recursos['tex'] = {}, geo: Recursos['geo'] = {};
  const cargador = new THREE.TextureLoader();
  await Promise.all([
    ...nombres.map(async (ruta) => {
      const n = ruta.split('/').pop()!.replace('.webp', '');
      const t = SOLO_FINAS.has(n) ? gris() : await cargador.loadAsync(imagenes[ruta]); t.needsUpdate = true;
      t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
      if (!n.endsWith('_n')) t.colorSpace = THREE.SRGBColorSpace;
      tex[n] = t; paso();
    }),
    ...[modelos, cuerpos].map((url) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url).then((g) => {
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh || o instanceof THREE.Points)) return;
        const b = o.geometry as THREE.BufferGeometry;
        // El archivo guarda números comprimidos: se deshace la escala para poder repetir cada modelo.
        const p = b.getAttribute('position'), f = new Float32Array(p.count * 3), v = new THREE.Vector3();
        for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(f, i * 3);
        b.setAttribute('position', new THREE.BufferAttribute(f, 3)); b.computeBoundingSphere();
        geo[o.name || o.parent!.name] = b;
      });
      paso();
    })),
  ]);
  return { tex, geo };
}
