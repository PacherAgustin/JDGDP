import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import modelos from '../recursos/modelos.glb?url';

const imagenes = import.meta.glob('../recursos/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export interface Recursos { tex: Record<string, THREE.Texture>; geo: Record<string, THREE.BufferGeometry> }

export async function cargar(avance: (parte: number) => void): Promise<Recursos> {
  const nombres = Object.keys(imagenes); let listos = 0;
  const paso = () => avance(++listos / (nombres.length + 1));
  const tex: Recursos['tex'] = {}, geo: Recursos['geo'] = {};
  const cargador = new THREE.TextureLoader();
  await Promise.all([
    ...nombres.map(async (ruta) => {
      const n = ruta.split('/').pop()!.replace('.webp', '');
      const t = await cargador.loadAsync(imagenes[ruta]);
      t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
      if (!n.endsWith('_n')) t.colorSpace = THREE.SRGBColorSpace;
      tex[n] = t; paso();
    }),
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(modelos).then((g) => {
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const b = o.geometry as THREE.BufferGeometry;
        // El archivo guarda números comprimidos: se deshace la escala para poder repetir cada modelo.
        const p = b.getAttribute('position'), f = new Float32Array(p.count * 3), v = new THREE.Vector3();
        for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(f, i * 3);
        b.setAttribute('position', new THREE.BufferAttribute(f, 3)); b.computeBoundingSphere();
        geo[o.name || o.parent!.name] = b;
      });
      paso();
    }),
  ]);
  return { tex, geo };
}
