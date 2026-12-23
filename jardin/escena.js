import * as THREE from 'three';
import { animar, raton, movil } from '../comun/base.js';

const r = new THREE.WebGLRenderer({ canvas: document.getElementById('escena'), antialias: true, powerPreference: 'high-performance' });
const esc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, .05, 120);
const u = { t: { value: 0 }, dedo: { value: new THREE.Vector3(0, 0, -4) } };
const az = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const suelo = (x, z) => Math.sin(x * .22 + 1) * .35 + Math.sin(z * .3 + x * .1) * .3 + Math.max(0, -z - 8) * .055;

const comun = `
 uniform float t;uniform vec3 dedo;
 vec3 viento(vec3 w,vec2 b,float k){
  float a=sin(t*1.1+b.x*.5+b.y*.35)*.5+sin(t*2.3+b.x*1.7)*.16+.25;
  vec2 q=b-dedo.xz;float d=length(q);vec2 e=q/(d+.001)*exp(-d*d*.9)*.75;
  float j=k*k;w.x+=(a*.17+e.x)*j;w.z+=(a*.06+e.y)*j;w.y-=length(e)*.3*j;return w;}`;
const bruma = `
 vec3 aire(vec3 c,float d,float y){return mix(c,vec3(.165,.205,.43)+vec3(.3,.2,.26)*exp(-max(y-.4,0.)*.7)*.6,1.-exp(-d*d*.0062));}`;

// Cielo de hora azul con luna
esc.add(new THREE.Mesh(new THREE.SphereGeometry(100, 40, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: u,
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}',
  fragmentShader: `varying vec3 d;uniform float t;
  float h(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5);}
  float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
  float fb(vec2 v){return n(v)*.5+n(v*2.1)*.27+n(v*4.3)*.14+n(v*8.7)*.07;}
  void main(){vec3 q=normalize(d);float y=q.y;
   vec3 c=mix(vec3(.46,.36,.58),vec3(.16,.2,.46),smoothstep(-.02,.2,y));c=mix(c,vec3(.035,.05,.17),smoothstep(.12,.62,y));
   vec3 L=normalize(vec3(.2,.14,-1.));float s=dot(q,L),D=acos(clamp(s,-1.,1.));
   float nube=smoothstep(.45,.8,fb(vec2(q.x*3.,y*11.)+vec2(t*.008,0.)));
   c+=vec3(.55,.5,.62)*exp(-D*5.5)*.6;
   c=mix(c,vec3(.4,.36,.58)+vec3(.5,.42,.4)*exp(-D*4.),nube*.4*smoothstep(0.,.15,y));
   vec2 e=vec2(q.x-L.x,q.y-L.y)*30.;
   vec3 luna=vec3(1.,.95,.84)*(.8+.28*fb(e*1.3+3.));
   c=mix(c,luna,smoothstep(.0665,.0650,D)*(1.-nube*.35));
   vec2 g=vec2(atan(q.x,-q.z),y)*150.;vec2 id=floor(g);float k=h(id);
   c+=step(.986,k)*smoothstep(.45,0.,length(fract(g)-.5))*smoothstep(.16,.5,y)*(.5+.5*sin(t*1.5+k*900.))*.9*step(.12,D);
   gl_FragColor=vec4(c,1.);}`,
})));

// Terreno
const tg = new THREE.PlaneGeometry(90, 60, 90, 60).rotateX(-Math.PI / 2).translate(0, 0, -24);
for (let i = 0, a = tg.attributes.position; i < a.count; i++) a.setY(i, suelo(a.getX(i), a.getZ(i)));
esc.add(new THREE.Mesh(tg, new THREE.ShaderMaterial({
  vertexShader: 'varying float d,y;void main(){vec4 m=viewMatrix*vec4(position,1.);d=-m.z;y=position.y;gl_Position=projectionMatrix*m;}',
  fragmentShader: `varying float d,y;${bruma}void main(){gl_FragColor=vec4(aire(vec3(.012,.035,.055),d,y),1.);}`,
})));

function sembrar(geo, cuantas, tam, colores, zonas, zMax = -1.2) {
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; Object.assign(g.attributes, geo.attributes);
  const a = new Float32Array(cuantas * 4), b = new Float32Array(cuantas * 4), c = new THREE.Color();
  for (let i = 0; i < cuantas; i++) {
    let x, z, k = 0;
    do { z = zMax - Math.pow(az(), 1.6) * 27; x = (az() - .5) * (5 + -z * 1.7); k++; }
    while (zonas && k < 12 && Math.sin(x * .55 + zonas) + Math.sin(z * .7 + zonas * 2.3) < az() * 1.6 - .5);
    a.set([x, suelo(x, z), z, tam * (.7 + az() * .65)], i * 4);
    c.set(colores[Math.floor(az() * colores.length)]).offsetHSL((az() - .5) * .03, 0, (az() - .5) * .08);
    b.set([c.r, c.g, c.b, az() * 6.283], i * 4);
  }
  g.setAttribute('sitio', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('tono', new THREE.InstancedBufferAttribute(b, 4));
  g.instanceCount = cuantas;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: u,
    vertexShader: `attribute vec4 sitio,tono;attribute vec3 pinta;varying float vy;varying vec3 n,w,k,pi;${comun}
    void main(){float c=cos(tono.w),s=sin(tono.w);mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c);
     vec3 q=R*position*sitio.w;w=viento(q+sitio.xyz,sitio.xz,position.y*sitio.w);n=R*normal;k=tono.rgb;pi=pinta;vy=sitio.y;
     gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `varying float vy;varying vec3 n,w,k,pi;${bruma}
    void main(){vec3 V=normalize(cameraPosition-w),N=normalize(n);if(dot(N,V)<0.)N=-N;
     vec3 L=normalize(vec3(.2,.34,-1.));float d=length(cameraPosition-w);
     vec3 base=pi.x>.5?k:mix(vec3(.01,.04,.04),vec3(.05,.15,.11),pi.y);
     if(pi.x>1.5)base=vec3(1.,.66,.18);
     float dif=max(dot(N,L),0.),tras=pow(max(dot(-V,L),0.),2.)*.9+max(dot(-N,L),0.)*.55;
     vec3 c=base*(vec3(.13,.17,.36)+max(N.y,0.)*vec3(.16,.19,.34)+dif*vec3(.62,.56,.56)+tras*vec3(1.05,.8,.66));
     c*=mix(.1,1.2,pi.y*pi.y);c*=smoothstep(-.1,.95,w.y-vy);
     c+=pow(1.-max(dot(N,V),0.),3.)*vec3(.4,.42,.65)*.22*step(.5,pi.x);c=pow(c/(1.+c*.3),vec3(.66));
     gl_FragColor=vec4(aire(c,d,w.y),1.);}`,
  }));
  m.frustumCulled = false; esc.add(m);
}
// Constructor de flores: pinta = (0 hoja | 1 pétalo | 2 centro, luz)
function flor(piezas) {
  const p = [], q = [], ix = [];
  for (const { nu, nv, f, tipo, luz } of piezas) {
    const b = p.length / 3;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const x = f(i / nu, j / nv); p.push(...x); q.push(tipo, luz(i / nu, j / nv), 0);
      if (i < nu && j < nv) { const a = b + i * (nv + 1) + j; ix.push(a, a + 1, a + nv + 1, a + 1, a + nv + 2, a + nv + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('pinta', new THREE.Float32BufferAttribute(q, 3));
  g.setIndex(ix); g.computeVertexNormals(); return g;
}
const tallo = (H, R = .007) => [0, 1].map(k => ({ nu: 4, nv: 1, tipo: 0, luz: a => .2 + a * .6, f: (a, b) => { const e = (b - .5) * 2 * R; return [k ? 0 : e, a * H, k ? e : 0]; } }));
const hoja = (H, g, l) => ({ nu: 5, nv: 2, tipo: 0, luz: a => .3 + a * .6, f: (a, b) => { const an = Math.sin(a * Math.PI) * .028 * (b - .5) * 2, R = a * l; return [Math.cos(g) * R - Math.sin(g) * an, H + a * .2 - a * a * .14, Math.sin(g) * R + Math.cos(g) * an]; } });
const cabeza = (H, n, L, ancho, abre, copa) => Array.from({ length: n }, (_, k) => {
  const g = k / n * 6.283 + (k % 2) * .12, sube = (k % 2) * .008;
  return { nu: 6, nv: 4, tipo: 1, luz: a => .42 + a * .6, f: (a, b) => {
    const e = (b - .5) * 2, an = ancho * Math.pow(Math.sin(Math.min(1, a * .86 + .1) * Math.PI), .62) * e;
    const R = L * (abre * a - copa * a * a * .55), y = H + sube + L * (copa * a * 1.15 + (1 - copa) * Math.sin(a * 2.4) * .2) - Math.abs(e) * an * 0 + e * e * .02 * (1 + copa * 2);
    return [Math.cos(g) * R - Math.sin(g) * an, y, Math.sin(g) * R + Math.cos(g) * an];
  } };
});
const centro = (H, R) => ({ nu: 4, nv: 8, tipo: 2, luz: a => 1.1 - a * .3, f: (a, b) => { const A = a * 1.5, g = b * 6.283; return [Math.sin(A) * Math.cos(g) * R, H + .012 + Math.cos(A) * R * .7, Math.sin(A) * Math.sin(g) * R]; } });
const cosmos = flor([...tallo(.8), hoja(.2, 1, .16), hoja(.36, 4, .13), ...cabeza(.8, 8, .098, .034, 1, .2), centro(.8, .022)]);
const amapola = flor([...tallo(.68, .008), hoja(.05, 2, .24), hoja(.09, 5, .22), ...cabeza(.68, 6, .1, .056, .95, .62), centro(.69, .02)]);
const espiga = flor([...tallo(.7), hoja(.05, .5, .2), hoja(.08, 3.4, .2), ...Array.from({ length: 34 }, (_, k) => {
  const g = k * 2.4, y = .72 + k * .0125, l = .055 * (1 - k / 44); return { nu: 2, nv: 2, tipo: 1, luz: () => .55 + k / 60, f: (a, b) => { const e = (b - .5) * .034 * Math.sin((a * .8 + .15) * Math.PI), R = a * l; return [Math.cos(g) * R - Math.sin(g) * e, y + a * .02, Math.sin(g) * R + Math.cos(g) * e]; } };
})]);
const brizna = flor([0, 1, 2].map(k => ({ nu: 5, nv: 1, tipo: 0, luz: a => a * .95, f: (a, b) => { const g = k * 2.1 + .4, e = (b - .5) * .022 * (1 - a), R = .02 + a * a * .17; return [Math.cos(g) * R - Math.sin(g) * e, a * (.42 + k * .07), Math.sin(g) * R + Math.cos(g) * e]; } })));
const q = movil ? .5 : 1;
sembrar(brizna, 30000 * q | 0, 1.5, ['#fff'], 0);
sembrar(cosmos, 3000 * q | 0, 1.05, ['#ff7a8c', '#ff9d86', '#fff0dd', '#e06a9c'], 1);
sembrar(amapola, 2400 * q | 0, 1.0, ['#ffd27a', '#fff3d9', '#f7a37c'], 4);
sembrar(espiga, 1700 * q | 0, 1.0, ['#a58bff', '#7fa2ff', '#d7a2f5'], 7.5);

// Luciérnagas
const K = 240, fp = new Float32Array(K * 3);
for (let i = 0; i < K; i++) { const z = -1.5 - az() * 15, x = (az() - .5) * (4 - z * 1.4); fp.set([x, suelo(x, z) + .5 + az() * 1.3, z], i * 3); }
const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
const luces = new THREE.Points(fg, new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u,
  vertexShader: `uniform float t;varying float o;void main(){vec3 p=position;float k=p.x*13.+p.z*7.;p+=vec3(sin(t*.4+k),sin(t*.55+k*1.7)*.5,cos(t*.33+k))*.35;vec4 m=viewMatrix*vec4(p,1.);
   gl_PointSize=min(150./-m.z,60.);o=pow(.5+.5*sin(t*1.2+k*3.),3.)*smoothstep(18.,4.,-m.z);gl_Position=projectionMatrix*m;}`,
  fragmentShader: 'varying float o;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.82,.42)*(exp(-d*d*26.)*1.3+exp(-d*d*5.)*.22*(1.-d))*o,1.);}',
})); esc.add(luces);

const rayo = new THREE.Raycaster(), plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.45), pt = new THREE.Vector3();
animar(r, (w, a) => { cam.aspect = w / a; cam.fov = w < a ? 58 : 42; cam.updateProjectionMatrix(); }, t => {
  u.t.value = t;
  cam.position.set(raton.sx * .55, 1.62 + raton.sy * .12, .9);
  cam.lookAt(raton.sx * .9, 1.22 + raton.sy * .12, -6);
  cam.updateMatrixWorld();
  rayo.setFromCamera({ x: raton.sx, y: Math.min(raton.sy, -.12) }, cam);
  if (raton.dentro && rayo.ray.intersectPlane(plano, pt)) u.dedo.value.lerp(pt, .12);
  r.render(esc, cam);
});
