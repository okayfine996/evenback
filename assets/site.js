import './langs.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

/* Rendered frames played on a canvas. The still image below it stays until a frame is ready. */
class Sequence {
  constructor(name) {
    this.el = $(`[data-seq="${name}"]`); this.name = name; this.count = +this.el.dataset.frames;
    this.canvas = $('canvas', this.el); this.g = this.canvas.getContext('2d');
    this.frames = []; this.at = 0; this.drawn = 0; this.ready = 0; this.visible = false; this.started = false;
    // A jump can deliver several entries at once; the last one is current.
    new IntersectionObserver(es => { this.visible = es.at(-1).isIntersecting; }).observe(this.el);
    new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); this.load(); } }, { rootMargin: '150% 0px' }).observe(this.el);
  }
  async load() {
    if (this.started) return; this.started = true;
    if (document.readyState !== 'complete') await new Promise(r => addEventListener('load', r, { once: true }));
    // Spread the order so that an early scroll already moves, only more coarsely.
    const order = [], seen = new Set();
    for (const step of [8, 4, 2, 1]) for (let i = 0; i < this.count; i += step) if (!seen.has(i)) { seen.add(i); order.push(i); }
    const next = async () => {
      for (let i; (i = order.shift()) !== undefined;) {
        const img = new Image(); img.src = `img/studio/${this.name}-${String(i).padStart(2, '0')}.webp`;
        try { await img.decode(); this.frames[i] = img; this.ready++; if (i === Math.round(this.at)) this.drawn = -1; } catch {}
      }
    };
    await Promise.all([next(), next(), next(), next()]);
  }
  /** Move to a frame, showing the closest one that has arrived. */
  show(at) {
    this.at = clamp(at, 0, this.count - 1);
    let i = Math.round(this.at);
    for (let d = 0; d < this.count && !this.frames[i]; d++) { const a = Math.round(this.at) - d, b = a + 2 * d; i = this.frames[a] ? a : b; }
    if (!this.frames[i] || i === this.drawn) return;
    this.g.drawImage(this.frames[i], 0, 0, this.canvas.width, this.canvas.height); this.drawn = i;
  }
}
const hero = new Sequence('hero'), how = new Sequence('how'), look = new Sequence('look'), stand = new Sequence('stand');

/* Hold the button and both the figure and the page do what the app does. */
const heroCopy = $('.hero');
let held = false, touched = false, demo = 0, bend = 0;
const hold = $('[data-hold]'), label = $('span', hold), idle = label.textContent;
const set = v => { if (v) { touched = true; demo = 0; } held = v; hold.classList.toggle('is-held', v); label.textContent = v ? hold.dataset.release : idle; };
hold.addEventListener('pointerdown', e => { if (e.button) return; hold.setPointerCapture(e.pointerId); set(true); });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) hold.addEventListener(t, () => set(false));
hold.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); set(true); } });
hold.addEventListener('keyup', () => set(false));
hold.addEventListener('contextmenu', e => e.preventDefault());

/* The reminder card moves the figure. */
const card = $('.nudge'); let choice = 'sitting', since = 0, pose = 0;
function choose(v) {
  choice = v; since = performance.now(); card.dataset.state = v;
  for (const el of $$('[data-when]', card)) el.hidden = !el.dataset.when.split(' ').includes(v);
}
for (const b of $$('[data-choose]', card)) b.addEventListener('click', () => { choose(b.dataset.choose); $('button:not([hidden])', card)?.focus({ preventScroll: true }); });

const progress = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(r.height - innerHeight, 1)); };
const howEl = $('.how'), lookEl = $('.look'), steps = $$('[data-step]'), corners = $$('.corner'), nav = $('.nav');
let last = 0, leanHow = 0, turn = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, .05); last = now;
  const ease = rate => reduced.matches ? 1 : 1 - Math.exp(-dt * rate);
  nav.classList.toggle('is-solid', scrollY > 24);

  if (hero.visible) {
    // Shown once, when every frame is in and nobody has started scrolling or pressing.
    if (!touched && !reduced.matches && !demo && hero.ready === hero.count && scrollY < 40) { demo = now + 500; touched = true; }
    const showing = demo && now > demo && now < demo + 1500;
    bend += ((held || showing ? 1 : 0) - bend) * ease(held || showing ? 4.2 : 5.5);
    if (bend < .002) bend = 0;
    hero.show(bend * (hero.count - 1));
    heroCopy.style.setProperty('--soft', smooth(.12, 1, bend).toFixed(3));
  }
  if (how.visible) {
    const p = progress(howEl), want = smooth(.22, .5, p) - smooth(.66, .86, p), step = p < .3 ? 0 : p < .72 ? 1 : 2;
    leanHow += (want - leanHow) * ease(12); how.show(leanHow * (how.count - 1));
    steps.forEach((s, i) => s.classList.toggle('is-on', i === step));
  }
  if (look.visible) {
    const p = clamp((progress(lookEl) - .06) / .86);
    turn += (p - turn) * ease(12); look.show(turn * (look.count - 1));
    corners.forEach((c, i) => c.classList.toggle('is-lit', turn > [.15, .36, .55, .77][i]));
  }
  if (stand.visible) {
    const mid = (stand.count - 1) / 2; let want = choice === 'sitting' ? 0 : mid;
    if (choice === 'stretch' && pose > mid * .96) want = reduced.matches ? mid * 2 : mid + mid * (.5 - .5 * Math.cos(Math.min(((now - since) % 5600) / 5600 * 1.25, 1) * 2 * Math.PI));
    else if (choice === 'stretch') since = now;
    pose += (want - pose) * ease(choice === 'stretch' && pose > mid * .96 ? 9 : 4);
    if (Math.abs(want - pose) < .03) pose = want;
    stand.show(pose);
  }
}
requestAnimationFrame(frame);
