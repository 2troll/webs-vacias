import * as THREE from 'three';
import { animar, paso, raton, movil } from '../comun/base.js';

const r = new THREE.WebGLRenderer({ canvas: document.getElementById('escena'), antialias: true, powerPreference: 'high-performance' });
const esc = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(62, 1, .1, 300);
const curva = new THREE.CatmullRomCurve3([
  [0, 0, 0], [3, .5, -16], [-4, -1, -34], [-6, -2.5, -54], [3, -1.5, -74], [5, 1, -94], [0, 3, -116],
].map(a => new THREE.Vector3(...a)));

// Pared: tubo con cazoletas, como las que talla el agua en el hielo
const h = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function celda(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); let a = 9, b = 9;
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) {
    const cx = ix + i, cy = iy + j, cz = iz + k;
    const d = (cx + h(cx, cy, cz) - x) ** 2 + (cy + h(cx + 7, cy, cz) - y) ** 2 + (cz + h(cx, cy + 9, cz) - z) ** 2;
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return [Math.sqrt(a), Math.sqrt(b)];
}
const onda = (x, y, z) => Math.sin(x * .31 + z * .17) + Math.sin(y * .43 - z * .23 + 2) + Math.sin(z * .37 + x * .2 + 4);
const N = movil ? 420 : 620, M = movil ? 130 : 190;
const pos = new Float32Array((N + 1) * (M + 1) * 3), arista = new Float32Array((N + 1) * (M + 1)), idx = [];
const marcos = curva.computeFrenetFrames(N, false), P = new THREE.Vector3();
const arriba = new THREE.Vector3(0, 1, 0), lado = new THREE.Vector3(), sube = new THREE.Vector3();
for (let i = 0, v = 0; i <= N; i++) {
  curva.getPointAt(i / N, P);
  lado.crossVectors(marcos.tangents[i], arriba).normalize(); sube.crossVectors(lado, marcos.tangents[i]);
  for (let j = 0; j <= M; j++, v++) {
    const a = (j % M) / M * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const x = P.x + lado.x * c * 5 + sube.x * s * 5, y = P.y + sube.y * s * 5, z = P.z + lado.z * c * 5 + sube.z * s * 5;
    const [d1, d2] = celda(x * .62, y * .72, z * .4), [e1] = celda(x * 1.7, y * 1.7, z * 1.2);
    const suelo = Math.max(0, -s);
    let R = 5 + onda(x, y, z) * .55 + (1 - d1 * d1) * 1.15 * (1 - suelo * .6) + (1 - e1) * .22;
    if (s < -.42) R = Math.min(R, 2.55 / -s + (1 - e1) * .12);
    arista[v] = 1 - Math.min(1, (d2 - d1) * 2.4);
    pos[v * 3] = P.x + (lado.x * c + sube.x * s) * R; pos[v * 3 + 1] = P.y + sube.y * s * R; pos[v * 3 + 2] = P.z + (lado.z * c + sube.z * s) * R;
    if (i < N && j < M) { const q = v + M + 1; idx.push(v, v + 1, q, v + 1, q + 1, q); }
  }
}
const g = new THREE.BufferGeometry();
g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
g.setAttribute('arista', new THREE.BufferAttribute(arista, 1));
g.setIndex(idx); g.computeVertexNormals();
const u = { t: { value: 0 }, foco: { value: new THREE.Vector3() }, fin: { value: curva.getPointAt(1) } };
esc.add(new THREE.Mesh(g, new THREE.ShaderMaterial({
  side: THREE.DoubleSide, uniforms: u,
  vertexShader: `attribute float arista;varying vec3 w,n;varying float a;
  void main(){w=position;n=normal;a=arista;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec3 w,n;varying float a;uniform vec3 foco,fin;uniform float t;
  float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float r(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
   return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
  float f(vec3 p){return r(p)*.5+r(p*2.1)*.27+r(p*4.3)*.15+r(p*9.)*.08;}
  void main(){
   vec3 V=normalize(cameraPosition-w),N=normalize(n);if(dot(N,V)<0.)N=-N;
   vec3 q=w*vec3(2.2,3.,1.1);float e=.05,b=f(q);
   N=normalize(N-.42*vec3(f(q+vec3(e,0,0))-b,f(q+vec3(0,e,0))-b,f(q+vec3(0,0,e))-b)/e*.35);
   float d=length(cameraPosition-w),df=length(w-fin);
   float boca=exp(-df*.036);
   vec3 LF=normalize(fin-w);
   float hueco=1.-smoothstep(.0,.9,a);
   float dif=max(dot(N,LF),0.),env=pow(1.-max(dot(N,V),0.),3.);
   // luz que atraviesa el hielo desde arriba
   float cielo=smoothstep(-.6,1.,-N.y)*(.45+.55*f(w*.18+4.));
   float vetas=smoothstep(.42,.75,f(w*vec3(.5,1.6,.5)+3.));
   vec3 hondo=vec3(.004,.05,.115),azul=vec3(.01,.27,.5),claro=vec3(.28,.78,.9),blanco=vec3(.93,.99,1.);
   vec3 c=mix(hondo,azul,cielo*1.1+.08);
   c*=mix(1.,.62,hueco);c=mix(c,claro,pow(max(a,0.),2.2)*(.28+.55*cielo)+vetas*.16*cielo);
   c+=claro*dif*boca*1.1;
   c+=blanco*pow(max(dot(reflect(-V,N),LF),0.),34.)*(.25+boca*1.6);
   vec3 LM=normalize(foco-w);float dm=length(foco-w);
   c+=vec3(.55,.9,1.)*(max(dot(N,LM),0.)*.5+pow(max(dot(reflect(-V,N),LM),0.),40.)*1.3)/(1.+dm*dm*.05);
   c+=env*azul*.6;
   c+=blanco*step(.988,r(w*34.))*pow(max(dot(N,V),0.),2.)*.6;
   vec3 niebla=mix(vec3(.008,.11,.2),vec3(.82,.96,1.),smoothstep(.15,.95,boca));
   c=mix(c,niebla,1.-exp(-d*d*.0006));
   c=max(c,0.);gl_FragColor=vec4(pow(c/(1.+c*.28),vec3(.8)),1.);}`,
})));
// Salida al exterior
const salida = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: 'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec2 v;void main(){float d=length(v)*2.;gl_FragColor=vec4(mix(vec3(1.),vec3(.72,.93,1.),d),smoothstep(1.,.05,d));}',
}));
salida.position.copy(curva.getPointAt(1)).add(new THREE.Vector3(0, 0, -8)); esc.add(salida);
esc.background = new THREE.Color('#c9eefa');
// Cristales de nieve en el aire
const K = 1400, np = new Float32Array(K * 3);
for (let i = 0; i < K; i++) { curva.getPointAt(Math.random(), P); np[i * 3] = P.x + (Math.random() - .5) * 8; np[i * 3 + 1] = P.y + (Math.random() - .4) * 6; np[i * 3 + 2] = P.z + (Math.random() - .5) * 4; }
const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.BufferAttribute(np, 3));
esc.add(new THREE.Points(ng, new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: u,
  vertexShader: `uniform float t;varying float o;void main(){vec3 p=position;p.x+=sin(t*.3+p.z*3.)*.4;p.y+=sin(t*.23+p.x*5.)*.35;vec4 m=viewMatrix*vec4(p,1.);
   gl_PointSize=clamp(26./-m.z,1.,9.);o=smoothstep(30.,4.,-m.z)*smoothstep(.4,2.,-m.z);gl_Position=projectionMatrix*m;}`,
  fragmentShader: 'varying float o;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.9,.98,1.,smoothstep(.5,.05,d)*o*.6);}',
})));
const A = new THREE.Vector3(), B = new THREE.Vector3(), dir = new THREE.Vector3();
animar(r, (w, a) => { cam.aspect = w / a; cam.fov = w < a ? 78 : 62; cam.updateProjectionMatrix(); }, t => {
  const s = .015 + paso.p * .86;
  curva.getPointAt(s, A); curva.getPointAt(Math.min(1, s + .075), B);
  cam.position.copy(A).add(P.set(raton.sx * .5, -.35 + Math.sin(t * .5) * .06 + raton.sy * .25, 0));
  cam.lookAt(B.x + raton.sx * 1.6, B.y + raton.sy * .9, B.z);
  dir.set(raton.sx, raton.sy, .5).unproject(cam).sub(cam.position).normalize();
  u.foco.value.copy(cam.position).addScaledVector(dir, 6); u.t.value = t;
  salida.lookAt(cam.position);
  r.render(esc, cam);
});
