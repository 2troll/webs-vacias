// Textos: cada página lee su archivo textos.js. Lo que esté vacío no se ve.
// Con #guia al final de la dirección se ve el nombre de cada hueco.
const T = window.TEXTOS || {}, L = window.ENLACES || {};
function pintar() {
  const guia = location.hash === '#guia';
  document.documentElement.classList.toggle('guia', guia);
  document.querySelectorAll('[data-t]').forEach(e => {
    const k = e.dataset.t;
    e.textContent = T[k] || (guia ? k : '');
    if (L[k]) e.href = L[k];
  });
}
pintar();
addEventListener('hashchange', pintar);
if (T.pestana) document.title = T.pestana;

export const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const movil = matchMedia('(max-width:760px)').matches;
export const raton = { x: 0, y: 0, sx: 0, sy: 0, dentro: false };
addEventListener('pointermove', e => {
  raton.x = e.clientX / innerWidth * 2 - 1;
  raton.y = 1 - e.clientY / innerHeight * 2;
  raton.dentro = true;
}, { passive: true });

let meta = 0;
export const paso = { p: 0 };
const leer = () => {
  const h = document.documentElement.scrollHeight - innerHeight;
  meta = h > 0 ? Math.min(1, Math.max(0, scrollY / h)) : 0;
};
addEventListener('scroll', leer, { passive: true });
document.querySelectorAll('[data-ir]').forEach(b => b.addEventListener('click', e => {
  if (b.getAttribute('href') && b.getAttribute('href') !== '#') return;
  e.preventDefault();
  document.getElementById(b.dataset.ir)?.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth' });
}));
document.querySelectorAll('a[href="#"]:not([data-ir])').forEach(a => a.addEventListener('click', e => {
  if (a.getAttribute('href') === '#') e.preventDefault();
}));

// Bucle: ajusta tamaño, suaviza scroll y ratón, y baja la resolución si el equipo va justo.
export function animar(renderer, alMedir, alPintar) {
  let dpr = Math.min(devicePixelRatio, movil ? 1.5 : 1.75), t = 0, antes = 0, lentos = 0;
  const medir = () => {
    renderer.setPixelRatio(dpr);
    renderer.setSize(innerWidth, innerHeight, false);
    alMedir(innerWidth, innerHeight, dpr);
    leer();
  };
  addEventListener('resize', medir);
  medir(); paso.p = meta;
  const cuadro = (dt) => {
    t += quieto ? 0 : dt;
    const k = 1 - Math.exp(-dt * 5);
    paso.p += (meta - paso.p) * (quieto ? 1 : k);
    raton.sx += (raton.x - raton.sx) * k;
    raton.sy += (raton.y - raton.sy) * k;
    alPintar(t, dt);
  };
  window.__cuadro = (s, p) => { if (p != null) { meta = p; paso.p = p; } t = s; cuadro(0); };
  if (location.search === '?prueba') return;
  requestAnimationFrame(function bucle(ms) {
    const dt = Math.min(.05, (ms - antes) / 1000 || 0);
    if (ms - antes > 30 && ms - antes < 200) lentos++; else lentos = Math.max(0, lentos - 1);
    if (lentos > 40 && dpr > .8) { dpr = Math.max(.75, dpr * .8); lentos = 0; medir(); }
    antes = ms;
    cuadro(dt);
    requestAnimationFrame(bucle);
  });
}
