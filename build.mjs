// Writes every page in every language from the strings in i18n/. Run: node build.mjs
import { readFileSync, writeFileSync } from 'node:fs';

// Paste the App Store link here after release, then run the build again.
const APP_STORE_URL = '';
const SITE = 'https://okayfine996.github.io/evenback/';
const ISSUES = 'https://github.com/okayfine996/evenback/issues', REFUND = 'https://reportaproblem.apple.com';

// The app's languages, named and ordered as in its own settings.
const LANGS = [
  ['de', 'Deutsch'], ['en', 'English'], ['es', 'Español'], ['fr', 'Français'], ['id', 'Indonesia'], ['it', 'Italiano'],
  ['nl', 'Nederlands'], ['pl', 'Polski'], ['pt-BR', 'Português (Brasil)'], ['vi', 'Tiếng Việt'], ['tr', 'Türkçe'],
  ['ru', 'Русский'], ['ko', '한국어'], ['ja', '日本語'], ['zh-Hans', '简体中文'], ['zh-Hant', '繁體中文'],
];
// App Store Connect points at the English and zh- file names. Never rename them.
const prefix = code => code === 'en' ? '' : code === 'zh-Hans' ? 'zh' : code;
const file = (code, kind) => ([prefix(code), kind].filter(Boolean).join('-') || 'index') + '.html';
const url = name => SITE + (name === 'index.html' ? '' : name);
const size = name => { const b = readFileSync(new URL(name, import.meta.url)); return `width="${b.readUInt32BE(16)}" height="${b.readUInt32BE(20)}"`; };
const plain = s => s.replace(/<[^>]+>/g, '').replace(/"/g, '&quot;');
const links = s => s.replace(/\[\[R\]\]/g, `<a href="${REFUND}">${REFUND.slice(8)}</a>`).replace(/\[\[I\|(.+?)\]\]/g, `<a href="${ISSUES}">$1</a>`);

const alternates = kind => LANGS.map(([c]) => `<link rel="alternate" hreflang="${c}" href="${url(file(c, kind))}">`).join('\n') + `\n<link rel="alternate" hreflang="x-default" href="${url(file('en', kind))}">`;
const menu = (t, kind) => `<details class="langs"><summary aria-label="${t.nav.lang}: ${t.name}">${t.name}</summary><ul>${LANGS.map(([c, n]) => `<li><a href="${file(c, kind)}" lang="${c}" hreflang="${c}"${c === t.code ? ' aria-current="true"' : ''}>${n}</a></li>`).join('')}</ul></details>`;
const head = (t, kind, title, desc) => `<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${plain(desc)}">
<meta name="theme-color" content="#0a2fb5">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${plain(desc)}">
<meta property="og:url" content="${url(file(t.code, kind))}">
<meta property="og:image" content="${SITE}img/og-${t.code}.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${url(file(t.code, kind))}">
${alternates(kind)}
<link rel="icon" href="img/icon.png">
<link rel="stylesheet" href="assets/site.css">`;

// The app follows the system language, so the English home page does too.
// Links from this site are left alone, which keeps English one click away.
const follow = `<script>(l=>{if(document.referrer.startsWith(location.origin))return;for(const p of navigator.languages||[]){const a=p.toLowerCase(),b=a.split('-')[0],c=b==='zh'?(/hant|tw|hk|mo/.test(a)?'zh-Hant':'zh-Hans'):b==='pt'?'pt-BR':b==='in'?'id':b;if(c==='en')return;if(l[c])return location.replace(l[c]+location.hash)}})(${JSON.stringify(Object.fromEntries(LANGS.filter(([c]) => c !== 'en').map(([c]) => [c, file(c)])))})</script>`;

const store = t => APP_STORE_URL
  ? `<a class="btn btn-solid" href="${APP_STORE_URL}">${t.get}</a>`
  : `<span class="btn btn-solid">${t.soon}</span>`;
const steps = list => list.map(([h, p], i) => `<div data-step${i ? '' : ' class="is-on"'}><h3>${h}</h3><p>${p}</p></div>`).join('\n      ');

const page = t => `<!doctype html>
<html lang="${t.code}">
<head>
${t.code === 'en' ? follow + '\n' : ''}${head(t, '', t.title, `${t.lede} ${t.privacy[0]}${/^(zh|ja)/.test(t.code) ? '。' : '.'}`)}
<link rel="preload" href="assets/fonts/mona-sans-latin-wdth-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="modulepreload" href="assets/scene.js">
<script type="application/json" id="screen-copy">${JSON.stringify(t.screen)}</script>
<script type="module" src="assets/site.js"></script>
</head>
<body>
<div class="stage" aria-hidden="true"><canvas id="scene"></canvas><canvas id="lines"></canvas></div>
<nav class="nav">
  <a class="mark" href="${file(t.code)}"><img src="img/icon.png" alt="" width="34" height="34">Evenback</a>
  <a class="opt" href="#how">${t.nav.how}</a>
  <a class="opt" href="#pricing">${t.nav.price}</a>
  <a class="opt" href="${file(t.code, 'privacy')}">${t.nav.privacy}</a>
  <a class="opt" href="${file(t.code, 'support')}">${t.nav.support}</a>
  ${menu(t, '')}
</nav>
<main>
  <section class="hero" data-stop="hero">
    <h1 class="softens">${t.h1}</h1>
    <p class="lede softens">${t.lede}</p>
    <div class="acts">${store(t)}<button class="btn btn-hold" type="button" data-hold data-release="${t.release}"><span>${t.hold}</span></button></div>
  </section>

  <section class="chapter from-right" id="how" data-stop="sharp soft clear" aria-label="${t.blurTitle}">
    <div class="pin"><div class="steps">
      ${steps(t.blur)}
    </div></div>
  </section>

  <section class="learn" data-stop="learn">
    <div class="pin">
      <div><h2>${t.learn[0]}</h2><p class="lede">${t.learn[1]}</p></div>
      <i class="corner"></i><i class="corner"></i><i class="corner"></i><i class="corner"></i>
    </div>
  </section>

  <section class="chapter senses" data-stop="camera airpods iphone" aria-label="${t.senseTitle}">
    <div class="pin"><div class="steps">
      ${steps(t.sense)}
    </div></div>
  </section>

  <section class="breaks" data-stop="breaks">
    <div>
      <h2>${t.breaks[0]}</h2>
      <p class="lede">${t.breaks[1]}</p>
      <div class="nudge" data-state="sitting">
        <div aria-live="polite">
          <div data-when="sitting"><strong>${t.nudge.sitting[0]}</strong><p>${t.nudge.sitting[1]}</p></div>
          <div data-when="standing" hidden><strong>${t.nudge.standing[0]}</strong><p>${t.nudge.standing[1]}</p></div>
          <div data-when="stretch" hidden><strong>${t.nudge.stretch[0]}</strong><p>${t.nudge.stretch[1]}</p></div>
        </div>
        <div class="row">
          <button type="button" data-choose="sitting" data-when="standing stretch" hidden>${t.nudge.bSit}</button>
          <button type="button" data-choose="standing" data-when="sitting stretch">${t.nudge.bStand}</button>
          <button type="button" class="go" data-choose="stretch" data-when="sitting standing">${t.nudge.bStretch}</button>
        </div>
      </div>
    </div>
  </section>

  <section class="history" data-stop="history">
    <div><h2>${t.history[0]}</h2><p class="lede">${t.history[1]}</p></div>
    <div class="shots">
      <img src="img/${t.code}-stats.png" ${size(`img/${t.code}-stats.png`)} loading="lazy" alt="${t.altStats}">
      <img src="img/${t.code}-menu.png" ${size(`img/${t.code}-menu.png`)} loading="lazy" alt="${t.altMenu}">
    </div>
  </section>

  <section class="privacy" data-stop="privacy">
    <h2>${t.privacy[0]}</h2>
    <div class="ledger">
      ${[t.never, t.kept].map(([h, l]) => `<div><h3>${h}</h3><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul></div>`).join('\n      ')}
    </div>
    <p><a href="${file(t.code, 'privacy')}">${t.privacy[1]}</a></p>
  </section>

  <section class="price" id="pricing" data-stop="pricing">
    <h2>${t.nav.price}</h2>
    <div class="plans">
      <div class="free"><h3>${t.free[0]}</h3><ul>${t.free[1].map(x => `<li>${x}</li>`).join('')}</ul></div>
      <div class="paid"><h3>${t.paid[0]} <small>${t.paid[1]}</small></h3><ul>${t.paid[2].map(([b, x]) => `<li><b>${b}</b>${x}</li>`).join('')}</ul></div>
    </div>
  </section>

  <section class="close" data-stop="close">
    <div>
      <h2>Evenback</h2>
      <p class="lede">${t.req}</p>
      <div class="acts">${store(t)}</div>
    </div>
  </section>
</main>
<footer class="foot"><p>${t.legal}</p><a href="${file(t.code, 'support')}">${t.nav.support}</a><a href="${file(t.code, 'privacy')}">${t.nav.privacy}</a></footer>
</body>
</html>
`;

const doc = (t, kind, title, desc, body) => `<!doctype html>
<html lang="${t.code}">
<head>
${head(t, kind, 'Evenback ' + title, desc)}
<script type="module" src="assets/langs.js"></script>
</head>
<body class="doc-page">
<nav class="nav">
  <a class="mark" href="${file(t.code)}"><img src="img/icon.png" alt="" width="34" height="34">Evenback</a>
  <a class="opt" href="${file(t.code, 'support')}">${t.nav.support}</a>
  <a class="opt" href="${file(t.code, 'privacy')}">${t.nav.privacy}</a>
  ${menu(t, kind)}
</nav>
<main><div class="doc"><h1>${title}</h1>${body}</div></main>
<footer class="foot"><p>${t.legal}</p><a href="${file(t.code, 'support')}">${t.nav.support}</a><a href="${file(t.code, 'privacy')}">${t.nav.privacy}</a></footer>
</body>
</html>
`;
const items = list => list.map(([h, p]) => `\n<h2>${h}</h2><p>${links(p)}</p>`).join('');

for (const [code, name] of LANGS) {
  const t = { code, name, ...(await import(`./i18n/${code}.mjs`)).default };
  const write = (kind, html) => writeFileSync(new URL(file(code, kind), import.meta.url), html);
  write('', page(t));
  const [h, d, help] = t.help, [ph, pd, date, intro, policy] = t.policy;
  write('support', doc(t, 'support', h, d, items(help)));
  write('privacy', doc(t, 'privacy', ph, pd, `<p>${date}</p><p>${intro}</p>${items(policy)}`));
}
