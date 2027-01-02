import { createScene, pose } from './scene.js';
import './langs.js';

const PI = Math.PI;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

// Every stop on the page is a posture, a camera and a light level.
// sx/sy place the figure on screen; m holds the phone-sized overrides.
const base = {
  yaw: 2.7, pitch: .10, dist: 3.5, tx: 0, ty: 0, sx: .8, sy: -.05,
  bend: 0, stand: 0, reach: 0, desk: 0, phone: 0, buds: 0, dim: 0, stool: 1,
  front: 0, side: 0,
};
const stops = {
  hero:     { yaw: 2.62, sx: .78, m: { sy: .42, dist: 6.0 } },
  sharp:    { yaw: 3.74, pitch: .15, dist: 3.5, tx: .45, ty: .02, sx: -.60, sy: .04, desk: 1, bend: .08, m: { dist: 5.0, sy: .34 } },
  soft:     { yaw: 3.84, pitch: .16, dist: 3.2, tx: .50, ty: .06, sx: -.74, sy: .04, desk: 1, bend: 1, m: { dist: 4.8, sy: .34 } },
  clear:    { yaw: 3.94, pitch: .17, dist: 2.9, tx: .55, ty: .12, sx: -.74, sy: .04, desk: 1, bend: 0, m: { dist: 4.6, sy: .34 } },
  learn:    { yaw: 1.57, pitch: .05, dist: 2.9, tx: -.2, ty: .1, sx: 0, sy: -.62, m: { dist: 3.9, sy: -.42 } },
  camera:   { yaw: 1.78, pitch: .05, dist: 2.7, tx: -.2, ty: .24, sx: .68, front: 1, m: { dist: 4.4, sy: .32 } },
  airpods:  { yaw: 2.25, pitch: .06, dist: 1.5, tx: -.16, ty: .58, sx: .66, buds: 1, m: { dist: 2.8, sy: .36 } },
  iphone:   { yaw: 2.86, pitch: .07, dist: 3.5, tx: -.16, ty: .02, sx: .62, phone: 1, side: 1, bend: .55, m: { dist: 5.2, sy: .36 } },
  breaks:   { yaw: 2.45, pitch: .07, dist: 4.1, ty: .18, sx: -.66, m: { dist: 8.0, sy: .60 } },
  history:  { yaw: 2.2, pitch: .07, dist: 4.1, sx: -2.9, stool: 1, dim: .35 },
  privacy:  { yaw: 2.2, pitch: .07, dist: 4.1, sx: -2.9, dim: .35 },
  pricing:  { yaw: 2.0, pitch: .05, dist: 4.1, sx: -2.9, dim: .35 },
  close:    { yaw: 2.2, pitch: .04, dist: 4.7, tx: .0, ty: .30, sx: -.74, sy: .02, stand: 1, reach: 1, stool: 0, m: { dist: 6.0, sy: .30 } },
};

const canvas = $('#scene'), overlay = $('#lines'), copyEl = $('#screen-copy');
const scene = createScene(canvas, JSON.parse(copyEl.textContent));
if (!scene) document.documentElement.classList.add('no-gl');

/* Anchors: where on the page each stop is fully reached. */
let anchors = [], vh = innerHeight, narrow = false, seen = '', dirty = true;
const phone = matchMedia('(max-width: 819px) and (max-aspect-ratio: 11/10)');
// Safari can report the old size when a phone turns or a tab opens in the
// background, so the frame loop compares sizes instead of trusting the event.
const size = () => `${phone.matches} ${innerWidth} ${innerHeight} ${canvas.clientWidth} ${canvas.clientHeight} ${document.documentElement.scrollHeight}`;
const marks = $$('[data-stop]');
function measure() {
  vh = innerHeight; narrow = phone.matches; seen = size(); dirty = true;
  const max = document.documentElement.scrollHeight - vh;
  anchors = [];
  for (const el of marks) {
    const r = el.getBoundingClientRect(), top = r.top + scrollY, names = el.dataset.stop.split(' ');
    names.forEach((name, i) => {
      const y = names.length > 1 ? top + (r.height - vh) * (i / (names.length - 1)) : top + (r.height - vh) / 2;
      anchors.push({ name, y: name === 'close' ? max : clamp(y, 0, max), el, i });
    });
  }
  fit();
  const g = overlay.getContext('2d'), d = Math.min(devicePixelRatio, 2);
  const w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
  if (overlay.width !== w || overlay.height !== h) { overlay.width = w; overlay.height = h; g.setTransform(d, 0, 0, d, 0, 0); }
}
// On phones the copy sits under the figure, and its height depends on the
// language. Size the figure to the space that is left above the heading.
// [figure height, height once it stands up or reaches], in units of stage / distance.
const fits = { hero: [2.75, 2.75], breaks: [2.85, 3.7], close: [4.6, 4.6] };
let fitted = {};
function fit() {
  const H = canvas.clientHeight;
  // Here the copy is on top: lower the figure until its head clears the text.
  const below = $('.learn .lede').getBoundingClientRect().bottom - $('.learn .pin').getBoundingClientRect().top + 16;
  fitted = { learn: { sy: (narrow ? stops.learn.m : stops.learn).sy - 2 * Math.max(below / H - .41, 0) } };
  if (!narrow) { if (H < 520) fitted.hero = { sx: 1.3 }; return; }
  for (const { name, y, el } of anchors) if (fits[name]) {
    const [now, tallest] = fits[name], top = $('.nav').offsetHeight + 8, bottom = el.querySelector('h1,h2').getBoundingClientRect().top + scrollY - y - 6, room = Math.max(bottom - top, 90);
    const dist = Math.max(Math.min(tallest * H / room, 14), now * H / room, stops[name].m.dist), mid = bottom - now * H / dist / 2;
    fitted[name] = { dist, sy: 1 - 2 * mid / H + (stops[name].ty || 0) * 4.4 / dist };
  }
}
const resolve = name => { const { m, ...s } = stops[name]; return { ...base, ...s, ...(narrow ? { sx: 0, ...(s.sx > 2 || s.sx < -2 ? { sx: s.sx } : {}), ...m } : {}), ...fitted[name] }; };

function at(y) {
  let i = 0; while (i < anchors.length - 2 && y > anchors[i + 1].y) i++;
  const a = anchors[i], b = anchors[i + 1], f = clamp((y - a.y) / Math.max(b.y - a.y, 1));
  // Rest at each stop, travel in between.
  const e = reduced.matches ? Math.round(f) : smooth(.16, .84, f);
  const A = resolve(a.name), B = resolve(b.name), out = {};
  for (const k in base) out[k] = A[k] + (B[k] - A[k]) * e;
  return { out, near: f < .5 ? a : b };
}

/* Things people can do to the figure. */
let held = !reduced.matches && scrollY < 40, choice = null, chosenAt = 0;
const nav = $('.nav'), plain = [$('.history'), $('.price')];
const hero = $('.hero'), learn = $('.learn'), corners = $$('.corner');
if (held) setTimeout(() => { held = false; }, 900);
for (const b of $$('[data-hold]')) {
  const set = v => { held = v; b.classList.toggle('is-held', v); $('span', b).textContent = v ? b.dataset.release : b.dataset.label; };
  b.dataset.label = $('span', b).textContent;
  b.addEventListener('pointerdown', e => { if (e.button) return; b.setPointerCapture(e.pointerId); set(true); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(t, () => set(false));
  b.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); set(true); } });
  b.addEventListener('keyup', () => set(false));
  b.addEventListener('contextmenu', e => e.preventDefault());
}
const card = $('.nudge');
function choose(v) {
  choice = v; chosenAt = performance.now(); card.dataset.state = v;
  for (const el of $$('[data-when]', card)) el.hidden = !el.dataset.when.split(' ').includes(v);
}
for (const b of $$('[data-choose]', card)) b.addEventListener('click', () => {
  choose(b.dataset.choose);
  $('button:not([hidden])', card)?.focus({ preventScroll: true });
});

/* Lines drawn over the figure: what each sensor looks at. */
function drawLines(s, j) {
  const g = overlay.getContext('2d');
  g.clearRect(0, 0, innerWidth, overlay.clientHeight);
  if (Math.max(s.front, s.side) < .01) return;
  const P = p => scene.project(p), flip = p => [p[0], p[1], -p[2]];
  const signal = `rgb(${[255, 255, 255].map((v, i) => Math.round(v + ([255, 149, 46][i] - v) * smooth(.25, .6, s.bend))).join()})`;
  const line = (pts, w = 1.5, dash = []) => { g.setLineDash(dash); g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.stroke(); g.setLineDash([]); };
  const dotAt = (p, r = 4.5) => { g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fill(); };
  g.lineCap = g.lineJoin = 'round';
  if (s.front > .01) {
    g.globalAlpha = s.front; g.strokeStyle = g.fillStyle = '#0a46e6';
    const l = P(j.shoulder), r = P(flip(j.shoulder)), h = P(j.head), e = P([j.head[0], j.head[1] + .27, 0]), c = P([j.chest[0] + .1, j.chest[1], 0]);
    line([l, r], 2); dotAt(l); dotAt(r); dotAt(h); line([e, h, c], 1.5, [3, 7]);
    const a = P([j.head[0] + .2, j.head[1] + .23, .23]), b = P([j.head[0] + .2, j.head[1] - .23, -.23]);
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = a[1], y1 = b[1], k = 16;
    g.strokeStyle = '#fff'; g.lineWidth = 2;
    for (const [x, y, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) line([[x + dx*k, y], [x, y], [x, y + dy*k]], 2);
  }
  if (s.side > .01) {
    g.globalAlpha = s.side; const z = -.2;
    const ear = P([j.head[0] - .02, j.head[1], z]), sh = P([j.shoulder[0], j.shoulder[1], -.29]), hip = P([j.hip[0], j.hip[1], -.22]);
    const top = P([j.hip[0], 1.78, z]);
    g.strokeStyle = 'rgba(255,255,255,.75)'; line([hip, top], 1.5, [3, 7]);
    g.strokeStyle = g.fillStyle = smooth(.25, .6, s.bend) > .5 ? '#ff7a1a' : '#0a46e6';
    line([hip, sh, ear], 3); [hip, sh, ear].forEach(p => dotAt(p, 6));
  }
  g.globalAlpha = 1;
}

/* One clock for scroll, figure, page blur and captions. */
let cur = null, last = 0, near = null, quality = Math.min(devicePixelRatio || 1, 1.75), slow = 0, fast = 0, tick = 0, asleep = false;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, .1), raw = now - last; last = now; tick++;
  if (tick % 6 === 0 && size() !== seen) measure();
  const { out: want, near: n } = at(scrollY);
  if (held) want.bend = Math.max(want.bend, 1);
  if (n.name === 'breaks') {
    if (!choice) choose('sitting');
    if (choice !== 'sitting') want.stand = 1;
    if (choice === 'stretch') want.reach = .5 - .5 * Math.cos(Math.min(((now - chosenAt) % 5200) / 5200 * 1.35, 1) * 2 * PI);
  }
  if (!cur) { cur = { ...want }; if (held) cur.bend = 1; }
  let moving = 0;
  for (const k in want) {
    const rate = k === 'bend' ? 5.5 : k === 'stand' || k === 'reach' ? 4.5 : 8;
    const step = (want[k] - cur[k]) * (reduced.matches ? 1 : 1 - Math.exp(-dt * rate));
    cur[k] += step; moving = Math.max(moving, Math.abs(step));
  }
  if (near !== n) {
    near = n;
    for (const el of marks) {
      el.classList.toggle('is-near', el === n.el);
      if (el === n.el) $$('[data-step]', el).forEach((s, i) => s.classList.toggle('is-on', i === n.i));
    }
  }
  const soft = smooth(.12, 1, cur.bend);
  hero.style.setProperty('--soft', n.el === hero ? soft.toFixed(3) : 0);

  const r = learn.getBoundingClientRect(), run = -r.top / Math.max(r.height - vh, 1);
  corners.forEach((c, i) => c.classList.toggle('is-lit', run > .12 + i * .17));

  // Past the figure, text and screenshots scroll under the menu, so it gets a solid ground.
  nav.classList.toggle('is-solid', plain[0].getBoundingClientRect().top < 0 && plain[1].getBoundingClientRect().bottom > nav.offsetHeight);

  if (!scene) return;
  const hidden = Math.abs(cur.sx) > 2.6;
  // Nothing but breathing: half the frames are enough. Off screen: none.
  if (!dirty && moving < .0004 && (hidden || tick % 2)) return;
  dirty = false;
  const breath = reduced.matches ? 0 : Math.sin(now / 1900) * .0045;
  const joints = pose({ ...cur, breath });
  scene.resize(quality);
  scene.draw(cur, joints);
  drawLines(cur, joints);
  if (!canvas.classList.contains('is-ready')) canvas.classList.add('is-ready');

  // Trade resolution for smoothness on slower GPUs.
  if (moving > .0004 && raw < 200) {
    slow = raw > 24 ? slow + 1 : Math.max(0, slow - .5);
    if (slow > 10 && quality > .6) { quality *= .82; slow = 0; }
  }
}

measure();
addEventListener('resize', measure); phone.addEventListener('change', measure); addEventListener('load', measure); document.fonts?.ready.then(measure);
requestAnimationFrame(t => { last = t; frame(t); });
