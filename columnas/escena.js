import * as THREE from 'three';
import { animar, raton, movil } from '../comun/base.js';

const r = new THREE.WebGLRenderer({ canvas: document.getElementById('escena'), antialias: true, powerPreference: 'high-performance' });
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .82;
const esc = new THREE.Scene(); esc.background = new THREE.Color('#dfe6ee'); esc.fog = new THREE.Fog('#dfe6ee', 34, 62);
const cam = new THREE.PerspectiveCamera(24, 1, 1, 120);
esc.add(new THREE.HemisphereLight('#f4f8ff', '#5f78a8', 1.25));
const sol = new THREE.DirectionalLight('#fff4e4', 3.1); sol.position.set(-16, 12, 3); sol.castShadow = true;
sol.shadow.mapSize.setScalar(movil ? 1024 : 2048); sol.shadow.radius = 5; sol.shadow.bias = -.0006; sol.shadow.normalBias = .03;
Object.assign(sol.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 55 }); esc.add(sol);

// Prisma hexagonal con canto biselado
const F = .5, hex = new THREE.Shape();
for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6, x = Math.cos(a) * (F - .045), y = Math.sin(a) * (F - .045); i ? hex.lineTo(x, y) : hex.moveTo(x, y); }
const geo = new THREE.ExtrudeGeometry(hex, { depth: 7, bevelEnabled: true, bevelThickness: .045, bevelSize: .032, bevelSegments: 2, steps: 1 }).rotateX(-Math.PI / 2).translate(0, -7, 0);
const C = movil ? 34 : 46, D = movil ? 38 : 46, n = C * D;
const malla = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: .55, metalness: .02 }), n);
malla.castShadow = malla.receiveShadow = true; malla.frustumCulled = false; esc.add(malla);
const sitio = [], alt = new Float32Array(n), vel = new Float32Array(n);
for (let i = 0; i < C; i++) for (let j = 0; j < D; j++) sitio.push([(i - C / 2 + (j % 2) / 2) * F * 1.74, (j - D / 2) * F * 1.51, Math.abs(Math.sin(i * 91.7 + j * 47.3) * 9999) % 1]);

const M = new THREE.Matrix4(), col = new THREE.Color(), claro = new THREE.Color('#f3f6fb'), medio = new THREE.Color('#7f9bd6'), azul = new THREE.Color('#1c3cff'), coral = new THREE.Color('#ff6a4d');
const rayo = new THREE.Raycaster(), plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1), pt = new THREE.Vector3(), foco = new THREE.Vector3(3, 0, 1);
const relieve = (x, z, t) => Math.sin(x * .42 + t * .22) * .95 + Math.sin(z * .5 - t * .17 + x * .2) * .85 + Math.sin((x + z) * .23 + 1.3) * 1.1;
let listo = false;
animar(r, (w, a) => {
  cam.aspect = w / a; cam.position.set(15, 21, 22).multiplyScalar(w < a ? 1.12 : .92); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
}, (t, dt) => {
  cam.position.x += ((15 + raton.sx * 1.6) * (cam.aspect < 1 ? 1.12 : .92) - cam.position.x) * .08; cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  if (raton.dentro) { rayo.setFromCamera({ x: raton.sx, y: raton.sy }, cam); if (rayo.ray.intersectPlane(plano, pt)) foco.lerp(pt, .14); }
  else foco.set((cam.aspect < 1 ? -1 : 2.5) + Math.sin(t * .35) * 4.5, 0, 1 + Math.cos(t * .27) * 3.5);
  for (let i = 0; i < n; i++) {
    const [x, z, k] = sitio[i], d = Math.hypot(x - foco.x, z - foco.z);
    const cerca = Math.exp(-d * d * .085), aro = Math.exp(-((d - 5.2) ** 2) * .5) * .35;
    const obj = relieve(x, z, t) + k * .5 + cerca * (1.7 + k * 1.5) - aro;
    if (!listo || !dt) alt[i] = obj; else { vel[i] += (obj - alt[i]) * 60 * dt; vel[i] *= Math.exp(-9 * dt); alt[i] += vel[i] * dt; }
    malla.setMatrixAt(i, M.makeTranslation(x, alt[i], z));
    col.copy(medio).lerp(claro, Math.min(1, Math.max(0, alt[i] * .26 + .42)));
    const e = Math.min(1, Math.max(0, (cerca - .16 - k * .3) * 3.2)); col.lerp(k > .86 ? coral : azul, e);
    malla.setColorAt(i, col);
  }
  listo = true; malla.instanceMatrix.needsUpdate = true; malla.instanceColor.needsUpdate = true;
  r.render(esc, cam);
});
