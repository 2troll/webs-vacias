import * as THREE from 'three';
import { GLTFLoader } from '../comun/jsm/GLTFLoader.js';
import { animar, raton, movil } from '../comun/base.js';

const r = new THREE.WebGLRenderer({ canvas: document.getElementById('escena'), antialias: true, powerPreference: 'high-performance' });
const esc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, .1, 60);
const u = { t: { value: 0 }, dedo: { value: new THREE.Vector3(9, 9, 0) }, luz: { value: new THREE.Vector3(0, 1.6, .9) }, px: { value: 1 }, sale: { value: 0 } };

// Fondo: brasa detrás de la mano
esc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false, uniforms: { ...u, asp: { value: 1 }, c: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,.999,1.);}',
  fragmentShader: `varying vec2 v;uniform float asp;uniform vec2 c;
  void main(){vec2 q=(v-c)*vec2(asp,1.);float d=length(q);
   vec3 k=mix(vec3(.135,.03,.105),vec3(.05,.012,.055),smoothstep(.2,1.9,d));
   k+=vec3(.62,.2,.1)*exp(-d*d*2.6)*.55+vec3(.4,.07,.16)*exp(-d*1.5)*.32;
   k+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)-.5)/200.;
   gl_FragColor=vec4(pow(k,vec3(.72)),1.);}`,
})));
const fondo = esc.children[0]; fondo.renderOrder = -1; fondo.frustumCulled = false;
const grupo = new THREE.Group(); esc.add(grupo);

const { scene } = await new GLTFLoader().loadAsync('mano.glb');
let piel; scene.traverse(o => { if (o.isSkinnedMesh) piel = o; });
// Gesto: dedos recogidos en escala, como sosteniendo la luz
const doblar = { thumb: [.1, .1, .25], index: [.16, .3, .2], middle: [.34, .42, .3], ring: [.5, .56, .4], pinky: [.6, .66, .44] };
scene.traverse(o => {
  for (const [d, [a, b, c]] of Object.entries(doblar)) if (o.name.startsWith(d)) {
    if (o.name.includes('proximal')) o.rotateX(-a); if (o.name.includes('intermediate')) o.rotateX(-b); if (o.name.includes('distal')) o.rotateX(-c);
  }
});
scene.updateMatrixWorld(true); piel.skeleton.update();
const src = piel.geometry, nv = src.attributes.position.count, V = new THREE.Vector3(), P = new Float32Array(nv * 3);
for (let i = 0; i < nv; i++) { piel.getVertexPosition(i, V).applyMatrix4(piel.matrixWorld); V.toArray(P, i * 3); }
const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(src.index);
// Orientar: muñeca abajo, dedos arriba, palma hacia la luz
const hueso = n => scene.getObjectByName(n).getWorldPosition(new THREE.Vector3());
const mu = hueso('wrist'), me = hueso('middle-finger-phalanx-proximal'), ip = hueso('index-finger-phalanx-proximal'), pk = hueso('pinky-finger-phalanx-proximal');
const Y = me.clone().sub(mu).normalize(), X = ip.clone().sub(pk).normalize(), Z = X.clone().cross(Y).normalize(); X.crossVectors(Y, Z);
g.translate(-mu.x, -mu.y, -mu.z); g.applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, Z).invert());
g.scale(20, 20, 20); g.translate(0, -1.35, 0); g.computeVertexNormals();

// Cuerpo oscuro que tapa los puntos de detrás
grupo.add(new THREE.Mesh(g, new THREE.ShaderMaterial({
  uniforms: u, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4,
  vertexShader: 'varying vec3 n,w;varying float y;void main(){y=position.y;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*q;}',
  fragmentShader: `varying vec3 n,w;varying float y;uniform vec3 luz;void main(){vec3 N=normalize(n),V=normalize(cameraPosition-w);if(dot(N,V)<0.)N=-N;
   vec3 L=luz-w;float d=length(L),f=pow(1.-max(dot(N,V),0.),2.5);
   vec3 c=vec3(.06,.014,.05)+vec3(1.,.42,.16)*max(dot(N,L/d),0.)/(1.+d*d*1.6)*.75+vec3(.75,.2,.2)*f*.28;
   gl_FragColor=vec4(pow(c,vec3(.72)),smoothstep(-1.9,-.95,y));}`, transparent: true,
})));

// Puntos repartidos por la superficie según su área
const N = movil ? 32000 : 70000, ix = g.index.array, np = g.attributes.position.array, nn = g.attributes.normal.array;
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), ac = []; let S = 0;
for (let i = 0; i < ix.length; i += 3) { A.fromArray(np, ix[i] * 3); B.fromArray(np, ix[i + 1] * 3).sub(A); C.fromArray(np, ix[i + 2] * 3).sub(A); ac.push(S += B.cross(C).length()); }
const pp = new Float32Array(N * 3), pn = new Float32Array(N * 3), al = new Float32Array(N * 3);
for (let i = 0; i < N; i++) {
  const k = Math.random() * S; let a = 0, b = ac.length - 1; while (a < b) { const m = a + b >> 1; ac[m] < k ? a = m + 1 : b = m; }
  let p = Math.random(), q = Math.random(); if (p + q > 1) { p = 1 - p; q = 1 - q; } const s = 1 - p - q;
  for (let j = 0; j < 3; j++) { const f = z => z[ix[a * 3] * 3 + j] * s + z[ix[a * 3 + 1] * 3 + j] * p + z[ix[a * 3 + 2] * 3 + j] * q; pp[i * 3 + j] = f(np); pn[i * 3 + j] = f(nn); al[i * 3 + j] = Math.random(); }
}
const pg = new THREE.BufferGeometry();
pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('normal', new THREE.BufferAttribute(pn, 3)); pg.setAttribute('al', new THREE.BufferAttribute(al, 3));
const puntos = new THREE.Points(pg, new THREE.ShaderMaterial({
  uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `attribute vec3 al;uniform float t,px,sale;uniform vec3 dedo,luz;varying vec3 c;
  void main(){vec3 N=normalize(mat3(modelMatrix)*normal);vec4 q=modelMatrix*vec4(position,1.);vec3 w=q.xyz;
   // una parte se desprende y sube hacia la luz
   float suelta=step(.9,al.x)*smoothstep(-.9,1.1,w.y),v=fract(t*(.05+al.y*.07)+al.z);
   vec3 e=mix(w,luz+(al-.5)*1.1,v*v*.85)+N*v*.5+vec3(sin(t*.7+al.z*40.),cos(t*.6+al.y*40.),sin(t*.5+al.x*40.))*.12*v;
   w=mix(w,e,suelta);
   vec3 D=w-dedo;float dd=length(D.xy);w+=(normalize(D+N*.4)+(al-.5))*exp(-dd*dd*9.)*.34;
   w+=(al-.5)*(1.-sale)*4.;
   vec3 L=luz-w,V=normalize(cameraPosition-w);float d=length(L);
   float dif=max(dot(N,L/d),0.)/(1.+d*d*.75),f=pow(1.-max(dot(N,V),0.),2.);
   float b=.05+dif*1.5+f*.3+suelta*(1.-v)*.55;
   c=mix(vec3(.95,.22,.2),vec3(1.,.74,.46),clamp(dif*2.2+suelta*.6,0.,1.))*b*smoothstep(-1.9,-.9,position.y)*sale;
   c*=.65+.35*sin(t*2.+al.y*60.);
   vec4 m=viewMatrix*vec4(w,1.);gl_PointSize=px*(1.5+al.z*1.9+suelta*2.)*7./-m.z;gl_Position=projectionMatrix*m;}`,
  fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(c*(1.-d*d),1.);}',
})); puntos.frustumCulled = false; puntos.renderOrder = 1; grupo.add(puntos);

// La luz: esfera de puntos
const M = movil ? 2600 : 5200, lp = new Float32Array(M * 3), la = new Float32Array(M * 3);
for (let i = 0; i < M; i++) { const y = 1 - 2 * (i + .5) / M, R = Math.sqrt(1 - y * y), a = i * 2.39996; lp.set([Math.cos(a) * R, y, Math.sin(a) * R], i * 3); la.set([Math.random(), Math.random(), Math.random()], i * 3); }
const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('al', new THREE.BufferAttribute(la, 3));
const orbe = new THREE.Points(lg, new THREE.ShaderMaterial({
  uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `attribute vec3 al;uniform float t,px,sale;varying float b;void main(){vec3 p=position;
   float o=sin(p.x*4.+t*.9)+sin(p.y*5.-t*.7)+sin(p.z*4.5+t*1.1);float R=.36+o*.035+step(.82,al.x)*al.y*.28;
   float a=t*.25;p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;vec4 m=modelViewMatrix*vec4(p*R*sale,1.);
   b=(.5+o*.17)*(1.-step(.82,al.x)*.4)*sale;gl_PointSize=px*(1.7+al.z*1.8)*7./-m.z;gl_Position=projectionMatrix*m;}`,
  fragmentShader: 'varying float b;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(vec3(1.,.82,.58)*b*(1.-d*d),1.);}',
})); orbe.frustumCulled = false; orbe.renderOrder = 2; esc.add(orbe);
const halo = new THREE.Sprite(new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: 'varying vec2 v;void main(){v=uv-.5;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=position.xy*3.4;gl_Position=projectionMatrix*m;}',
  fragmentShader: 'varying vec2 v;void main(){float d=length(v)*2.;float k=(exp(-d*d*14.)*.5+exp(-d*4.)*.34)*smoothstep(1.,.5,d);gl_FragColor=vec4(vec3(1.,.55,.28)*k,1.);}',
})); esc.add(halo);

const rayo = new THREE.Raycaster(), plano = new THREE.Plane(new THREE.Vector3(0, 0, 1), -.2), pt = new THREE.Vector3();
const G = 2.8;
let ox = -1.5, oy = 0;
animar(r, (w, a, dpr) => {
  cam.aspect = w / a; const alto = w < a; cam.position.z = alto ? 11 : 7.6; cam.updateProjectionMatrix();
  ox = alto ? .15 : -Math.min(1.75, w / a * .95); oy = alto ? .45 : -.1; u.px.value = dpr * a / 900;
  fondo.material.uniforms.asp.value = w / a; fondo.material.uniforms.c.value.set(ox / (Math.tan(.2967) * cam.position.z * w / a), (oy + .8) / (Math.tan(.2967) * cam.position.z));
}, (t, dt) => {
  u.t.value = t; u.sale.value = dt ? Math.min(1, u.sale.value + dt * .7) : 1;
  grupo.position.set(ox, oy, 0);
  grupo.rotation.set(-.62 + raton.sy * .12, G + Math.sin(t * .3) * .1 + raton.sx * .3, -.16);
  u.luz.value.set(ox + .16 + raton.sx * .12, oy + 1.42 + Math.sin(t * .8) * .06, 1.0);
  orbe.position.copy(u.luz.value); halo.position.copy(u.luz.value);
  rayo.setFromCamera({ x: raton.sx, y: raton.sy }, cam);
  if (raton.dentro && rayo.ray.intersectPlane(plano, pt)) u.dedo.value.lerp(pt, .15);
  r.render(esc, cam);
});
