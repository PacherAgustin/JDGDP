import * as THREE from 'three';
import type { Mapa } from '../sim/mapa';
import type { Recursos } from './recursos';
import type { Campo } from './terreno';
import { RUIDO, U } from './ambiente';

export const NIVEL = 0;
/** El río: transparente en la orilla, oscuro en lo hondo, con reflejo de los árboles y el cielo. */
export class Agua {
  readonly malla: THREE.Mesh;
  private destino = new THREE.WebGLRenderTarget(768, 384, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  private espejo = new THREE.PerspectiveCamera();
  private matriz = { value: new THREE.Matrix4() };
  constructor(m: Mapa, c: Campo, r: Recursos) {
    const pos: number[] = [], prof: number[] = [], idx: number[] = [], indice = new Map<number, number>(), P = 0.75;
    const v = (i: number, j: number) => {
      const k = j * c.nx + i; let n = indice.get(k);
      if (n === undefined) { n = pos.length / 3; indice.set(k, n); pos.push(i * P - m.borde, NIVEL, j * P - m.borde); prof.push(NIVEL - c.d[k * 4]); }
      return n;
    };
    for (let j = 0; j < c.ny - 1; j++) for (let i = 0; i < c.nx - 1; i++) {
      const h = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => c.d[((j + b) * c.nx + i + a) * 4]);
      if (Math.min(...h) > NIVEL + 0.02) continue;
      const a = v(i, j), b = v(i + 1, j), d = v(i, j + 1), e = v(i + 1, j + 1); idx.push(a, d, b, b, d, e);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('prof', new THREE.Float32BufferAttribute(prof, 1)); g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { ...U, tOndas: { value: r.tex.ondas_n }, tReflejo: { value: this.destino.texture }, uEspejo: this.matriz, uFog: { value: new THREE.Vector2(60, 200) } },
      vertexShader: /* glsl */ `attribute float prof; varying float vProf; varying vec3 vP; varying vec4 vR; varying float vZ; uniform mat4 uEspejo;
        void main(){ vProf = prof; vP = position; vR = uEspejo*vec4(position,1.0); vec4 mv = modelViewMatrix*vec4(position,1.0); vZ = -mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: /* glsl */ `varying float vProf; varying vec3 vP; varying vec4 vR; varying float vZ;
        uniform sampler2D tOndas, tReflejo; uniform float uTiempo, uNieve; uniform vec3 uAgua, uAguaBaja, uCielo, uBruma, uSol, uDirSol; uniform vec2 uFog; ${RUIDO}
        void main(){
          vec2 p = vP.xz; float t = uTiempo;
          vec3 a = texture2D(tOndas, p*vec2(0.16,0.10) + vec2(0.0,-t*0.045)).xyz*2.0-1.0;
          vec3 b = texture2D(tOndas, p*vec2(0.37,0.27) + vec2(t*0.012,-t*0.085)).xyz*2.0-1.0;
          float hondo = smoothstep(0.0, 1.15, vProf);
          vec3 n = normalize(vec3(a.x*0.6+b.x*0.5, 5.2, a.y*0.6+b.y*0.5));
          vec3 ojo = normalize(cameraPosition - vP);
          float fr = 0.035 + 0.965*pow(1.0 - max(dot(ojo, n), 0.0), 5.0); fr = clamp(fr*2.4 + 0.34*smoothstep(0.02, 0.5, vProf), 0.0, 0.85);
          vec2 uvR = vR.xy/vR.w + n.xz*vec2(0.10, 0.16);
          vec4 re = texture2D(tReflejo, uvR, 1.6);
          vec3 cielo = mix(uBruma, uCielo*0.75, 0.6)*(0.42 + 0.085*a.x + 0.06*b.y);
          vec3 reflejo = cielo*(1.0-re.a) + re.rgb*0.9; // el reflejo guarda cobertura, no un borde duro
          vec3 cuerpo = mix(uAguaBaja, uAgua, hondo) * (0.55 + 0.09*(a.x+b.y) + 0.45*ruido2(p*vec2(0.22,0.09)));
          vec3 col = mix(cuerpo, reflejo, fr);
          float brillo = pow(max(dot(reflect(-uDirSol, normalize(n*vec3(1.25,1.0,1.25))), ojo), 0.0), 420.0);
          col += uSol*brillo*0.55*(1.0-re.a);
          float borde = vProf + (ruido2(p*2.6 + vec2(0.0,-t*0.5))-0.5)*0.12;
          float espuma = smoothstep(0.075, 0.015, borde)*0.30;
          col = mix(col, vec3(0.72,0.76,0.76), espuma);
          float hielo = uNieve*smoothstep(0.34, 0.16, vProf + (ruido2(p*0.5)-0.45)*0.7 + (ruido2(p*2.1)-0.5)*0.16);
          col = mix(col, vec3(0.42,0.52,0.60)*(0.8+0.4*ruido2(p*3.0)), hielo*0.8);
          float alfa = mix(smoothstep(-0.02, 0.10, vProf)*mix(0.42, 0.94, hondo), 0.85, hielo) + fr*0.25;
          gl_FragColor = vec4(col, clamp(alfa*smoothstep(-0.03,0.05,vProf), 0.0, 1.0));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb = mix(gl_FragColor.rgb, sRGBTransferOETF(vec4(uBruma, 1.0)).rgb, smoothstep(uFog.x, uFog.y, vZ));
        }`,
    });
    this.malla = new THREE.Mesh(g, mat); this.malla.renderOrder = 1;
  }
  /** Dibuja el paisaje dado vuelta para el reflejo. */
  reflejar(gl: THREE.WebGLRenderer, escena: THREE.Scene, cam: THREE.PerspectiveCamera, bruma: THREE.Fog) {
    const e = this.espejo; e.copy(cam);
    const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
    const ojo = cam.position.clone(); const mira = ojo.clone().add(dir); ojo.y = 2 * NIVEL - ojo.y; mira.y = 2 * NIVEL - mira.y;
    e.position.copy(ojo); e.up.set(0, 1, 0); e.lookAt(mira); e.updateMatrixWorld(); e.projectionMatrix.copy(cam.projectionMatrix);
    // Al mirar desde abajo se recorta lo que está bajo el agua (plano cercano inclinado).
    const plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), -NIVEL - 0.05).applyMatrix4(e.matrixWorldInverse);
    const c = new THREE.Vector4(plano.normal.x, plano.normal.y, plano.normal.z, plano.constant), p = e.projectionMatrix.elements, q = new THREE.Vector4();
    q.x = (Math.sign(c.x) + p[8]) / p[0]; q.y = (Math.sign(c.y) + p[9]) / p[5]; q.z = -1; q.w = (1 + p[10]) / p[14];
    c.multiplyScalar(2 / c.dot(q)); p[2] = c.x; p[6] = c.y; p[10] = c.z + 1; p[14] = c.w;
    this.matriz.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(e.matrixWorldInverse);
    ((this.malla.material as THREE.ShaderMaterial).uniforms.uFog.value as THREE.Vector2).set(bruma.near, bruma.far);
    const fondo = escena.background, tono = gl.toneMapping; escena.background = null; gl.toneMapping = THREE.NoToneMapping;
    gl.setClearColor(0x000000, 0); gl.setRenderTarget(this.destino); gl.clear(); gl.render(escena, e); gl.setRenderTarget(null);
    escena.background = fondo; gl.toneMapping = tono;
  }
}
