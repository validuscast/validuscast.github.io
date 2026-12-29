/* ValidusCast: the two 3D panels on the home page.
   Left: gearbox cover and its die (drag to turn).
   Right: brake lever cooling for the chosen pour and mould temperature. */
import * as THREE from './vendor/three.module.min.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- shared viewer: scene, lights, drag to turn ---------- */
function viewer(box, opts) {
  const canvas = box.querySelector('canvas');
  const t = document.createElement('canvas');
  if (!(t.getContext('webgl2') || t.getContext('webgl'))) throw new Error('no WebGL');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(opts.fov || 28, 1, 0.01, 50);
  cam.position.set(0, 0, opts.dist || 4.4);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f99, 1.7));
  const key = new THREE.DirectionalLight(0xffffff, 1.9); key.position.set(-2, 3, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 0.7); rim.position.set(3, -1, -2); scene.add(rim);
  const pivot = new THREE.Group(); scene.add(pivot);
  const model = new THREE.Group(); pivot.add(model);

  let yaw = opts.yaw || 0.6, pitch = opts.pitch || 0.35, vy = 0, drag = null, idle = 0, dirty = true, visible = false;
  const apply = () => { pivot.rotation.set(pitch, yaw, 0, 'XYZ'); };
  apply();

  canvas.addEventListener('pointerdown', e => {
    drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); box.classList.add('grabbing'); vy = 0;
  });
  canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag = { x: e.clientX, y: e.clientY };
    vy = dx * 0.008; yaw += vy; pitch = Math.max(-1.2, Math.min(1.2, pitch + dy * 0.008)); apply(); idle = 0; dirty = true;
  });
  const up = () => { drag = null; box.classList.remove('grabbing'); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); cam.aspect = w / h;
    cam.position.z = (opts.dist || 4.4) * Math.max(1, 1.25 / cam.aspect); cam.updateProjectionMatrix(); dirty = true;
  }
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver(e => { visible = e[0].isIntersecting; }, { threshold: 0.05 }).observe(canvas);

  let last = performance.now();
  const self = {
    scene, model, pivot, cam, renderer, onFrame: null,
    redraw() { dirty = true; },
  };
  (function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible) return;
    if (!drag) {
      idle += dt;
      if (Math.abs(vy) > 1e-4) { yaw += vy; vy *= 0.92; apply(); dirty = true; }
      else if (!still && idle > 2.5) { yaw += dt * 0.25; apply(); dirty = true; }
    }
    if (self.onFrame && self.onFrame(dt)) dirty = true;
    if (dirty) { renderer.render(scene, cam); dirty = false; }
  })(last);
  return self;
}

async function fetchBin(base) {
  const [meta, buf] = await Promise.all([fetch(base + '.json').then(r => r.json()), fetch(base + '.bin').then(r => r.arrayBuffer())]);
  return { meta, buf };
}

/* ---------- left: gearbox cover and die ---------- */
async function gearbox(box) {
  const v = viewer(box, { dist: 4.6, yaw: -0.9, pitch: 0.42 });
  const { meta, buf } = await fetchBin(box.dataset.src);
  const content = new THREE.Group(); content.rotation.x = -Math.PI / 2; v.model.add(content);   // CAD is Z-up
  const mats = {
    part:  new THREE.MeshStandardMaterial({ color: 0xc9ccd1, metalness: 0.35, roughness: 0.45 }),
    gate:  new THREE.MeshStandardMaterial({ color: 0xc7202c, metalness: 0.1, roughness: 0.5 }),
    pin:   new THREE.MeshStandardMaterial({ color: 0x33363b, metalness: 0.3, roughness: 0.55 }),
    die:   new THREE.MeshStandardMaterial({ color: 0x9aa2ad, metalness: 0.1, roughness: 0.6, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }),
    slide: new THREE.MeshStandardMaterial({ color: 0x3a62d8, metalness: 0.1, roughness: 0.6, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }),
  };
  const lineMat = { die: new THREE.LineBasicMaterial({ color: 0x4b5058, transparent: true, opacity: 0.5 }),
                    slide: new THREE.LineBasicMaterial({ color: 0x2747a8, transparent: true, opacity: 0.55 }) };
  const dieParts = [];
  for (const m of meta.meshes) {
    const pos = new Int16Array(buf, m.off, m.nv * 3);
    let o = m.off + m.nv * 6; o += (4 - o % 4) % 4;
    const nrm = new Int8Array(buf, o, m.nv * 3); o += m.nv * 3; o += (4 - o % 4) % 4;
    const idx = new Uint32Array(buf, o, m.nf * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3, true));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3, true));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const mesh = new THREE.Mesh(g, mats[m.group]);
    if (m.group === 'die' || m.group === 'slide') { mesh.renderOrder = 2; }
    content.add(mesh);
    if (m.group !== 'part') {
      mesh.visible = false; dieParts.push(mesh);
      if (lineMat[m.group]) {
        const l = new THREE.LineSegments(new THREE.EdgesGeometry(g, 28), lineMat[m.group]);
        l.visible = false; l.renderOrder = 3; content.add(l); dieParts.push(l);
      }
    }
  }
  // frame: part fills the view, die is shown smaller around it
  const partView = 2.0, dieView = 0.95;
    // part view: centred on the part; die view: centred on the whole die
  const box3 = o => new THREE.Box3().setFromObject(o);
  const rot = v.pivot.rotation.clone(); v.pivot.rotation.set(0, 0, 0); v.scene.updateMatrixWorld(true);
  const cPart = box3(content.children[0]).getCenter(new THREE.Vector3());
  dieParts.forEach(p => p.visible = true); v.scene.updateMatrixWorld(true);
  const cDie = box3(content).getCenter(new THREE.Vector3());
  dieParts.forEach(p => p.visible = false);
  v.pivot.rotation.copy(rot);
  let k = 0, kt = 0;                            // 0 = part view, 1 = die view
  const place = () => {
    v.model.scale.setScalar(partView + (dieView - partView) * k);
    content.position.copy(cPart).lerp(cDie, k).negate();
  };
  place(); v.redraw();
  v.onFrame = dt => {
    if (Math.abs(kt - k) < 1e-3) return false;
    k += (kt - k) * Math.min(1, dt * 6); place(); return true;
  };
  const btns = box.querySelectorAll('[data-view]');
  btns.forEach(b => b.addEventListener('click', () => {
    const die = b.dataset.view === 'die';
    btns.forEach(x => x.setAttribute('aria-pressed', x === b));
    dieParts.forEach(p => p.visible = die); box.classList.toggle('die-on', die);
    kt = die ? 1 : 0; v.redraw();
  }));
  box.classList.add('ready');
}

/* ---------- right: brake lever cooling ---------- */
const STOPS = [[0, [0.86, 0.87, 0.89]], [0.18, [0.62, 0.71, 0.86]], [0.42, [0.98, 0.80, 0.55]], [0.62, [0.95, 0.52, 0.33]], [0.82, [0.82, 0.18, 0.15]], [1, [0.55, 0.04, 0.10]]];
const LUT = new Float32Array(256 * 3);
for (let i = 0; i < 256; i++) {
  const x = i / 255; let k = 0; while (k < STOPS.length - 2 && x > STOPS[k + 1][0]) k++;
  const [a, ca] = STOPS[k], [b, cb] = STOPS[k + 1], f = (x - a) / (b - a);
  for (let j = 0; j < 3; j++) LUT[i * 3 + j] = Math.pow(ca[j] + (cb[j] - ca[j]) * f, 2.2);
}
export const HEAT_CSS = 'linear-gradient(90deg,' + STOPS.map(([x, c]) => `rgb(${c.map(v => Math.round(v * 255))}) ${x * 100}%`).join(',') + ')';

async function cooling(box) {
  const v = viewer(box, { dist: 3.6, yaw: 0.25, pitch: 0.9, fov: 26 });
  const { meta, buf } = await fetchBin(box.dataset.src);
  const nv = meta.nv, nf = meta.nf, F = meta.times_s.length;
  const pos = new Int16Array(buf, 0, nv * 3), idx = new Uint16Array(buf, nv * 6, nf * 3);
  const theta = new Uint8Array(buf, meta.theta_offset);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3, true));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
  const col = new Float32Array(nv * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.05, roughness: 0.55 }));
  // lever lies flat in x-y; scale up and lay it on the table
  mesh.scale.setScalar(0.92); mesh.rotation.x = -Math.PI / 2; v.model.add(mesh);

  const P = meta.pour_C, M = meta.mould_C;   // colour scale: coldest to hottest point at each instant
  const ui = {
    pour: box.querySelector('[name=pour]'), mould: box.querySelector('[name=mould]'),
    pv: box.querySelector('[data-out=pour]'), mv: box.querySelector('[data-out=mould]'),
    go: box.querySelector('[data-go]'), time: box.querySelector('[name=time]'), tv: box.querySelector('[data-out=time]'),
    lo: box.querySelector('[data-out=lo]'), hi: box.querySelector('[data-out=hi]'),
  };
  for (const [el, a] of [[ui.pour, P], [ui.mould, M]]) { const v0 = el.getAttribute('value'); el.min = a[0]; el.max = a[a.length - 1]; el.value = v0; }
  const field = new Float32Array(F * nv);     // temperature °C for the current setting
  let frame = 0, playing = false, acc = 0;

  function weights(x, a) {                    // linear weights between grid values
    let i = 0; while (i < a.length - 2 && x > a[i + 1]) i++;
    const f = Math.max(0, Math.min(1, (x - a[i]) / (a[i + 1] - a[i]))); return [i, f];
  }
  function compute() {
    const tp = +ui.pour.value, tm = +ui.mould.value;
    const [i, fi] = weights(tp, P), [j, fj] = weights(tm, M), nm = M.length;
    const base = (a, b) => ((a * nm + b) * F) * nv;
    const w = [[base(i, j), (1 - fi) * (1 - fj)], [base(i + 1, j), fi * (1 - fj)], [base(i, j + 1), (1 - fi) * fj], [base(i + 1, j + 1), fi * fj]];
    for (let k = 0; k < F * nv; k++) {
      let s = 0; for (const [b, ww] of w) s += theta[b + k] * ww;
      field[k] = tm + (s / 255) * (tp - tm);
    }
  }
  function show(f) {
    frame = f; const o = f * nv;
    let lo = Infinity, hi = -Infinity;
    for (let k = 0; k < nv; k++) { const t = field[o + k]; if (t < lo) lo = t; if (t > hi) hi = t; }
    if (hi - lo < 10) { const m = (hi + lo) / 2; lo = m - 5; hi = m + 5; }
    ui.lo.textContent = Math.round(lo) + '\u00a0°C'; ui.hi.textContent = Math.round(hi) + '\u00a0°C';
    for (let k = 0; k < nv; k++) {
      const c = Math.max(0, Math.min(255, Math.round((field[o + k] - lo) / (hi - lo) * 255))) * 3;
      col[k * 3] = LUT[c]; col[k * 3 + 1] = LUT[c + 1]; col[k * 3 + 2] = LUT[c + 2];
    }
    g.attributes.color.needsUpdate = true;
    ui.time.value = f;
    const t = meta.times_s[f];
    ui.tv.textContent = t < 10 ? t.toFixed(2) + ' s' : t < 120 ? t.toFixed(0) + ' s' : (t / 60).toFixed(0) + ' min';
    v.redraw();
  }
  function labels() { ui.pv.textContent = ui.pour.value + ' °C'; ui.mv.textContent = ui.mould.value + ' °C'; }
  function run() {
    ui.go.disabled = true; ui.go.textContent = 'Loading…';
    setTimeout(() => {                        // let the label paint first
      compute(); show(0); playing = !still; acc = 0;
      if (still) show(F - 1);
      ui.go.disabled = false; ui.go.textContent = 'Show cooling';
      box.classList.add('has-result'); box.classList.remove('stale');
    }, 30);
  }
  ui.time.max = F - 1;
  ui.pour.addEventListener('input', () => { labels(); box.classList.add('stale'); });
  ui.mould.addEventListener('input', () => { labels(); box.classList.add('stale'); });
  ui.go.addEventListener('click', run);
  ui.time.addEventListener('input', () => { playing = false; show(+ui.time.value); });
  v.onFrame = dt => {
    if (!playing) return false;
    acc += dt; if (acc < 0.16) return false; acc = 0;
    if (frame >= F - 1) { playing = false; return false; }
    show(frame + 1); return true;
  };
  labels(); compute(); show(Math.round(F * 0.62));
  box.classList.add('ready');
}

document.querySelectorAll('[data-viewer=gearbox]').forEach(b => gearbox(b).catch(e => { b.classList.add('failed'); console.error(e); }));
document.querySelectorAll('[data-viewer=cooling]').forEach(b => cooling(b).catch(e => { b.classList.add('failed'); console.error(e); }));
document.querySelectorAll('.heat-bar').forEach(el => el.style.background = HEAT_CSS);
