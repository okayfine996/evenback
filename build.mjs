// Writes index.html and zh.html from one template. Run: node build.mjs
import { writeFileSync } from 'node:fs';

// Paste the App Store link here after release, then run the build again.
const APP_STORE_URL = '';
const SITE = 'https://okayfine996.github.io/evenback/';

const en = {
  file: 'index.html', lang: 'en', img: 'en', other: ['zh.html', '中文', 'zh-Hans'], support: 'support.html', privacyPage: 'privacy.html',
  title: 'Evenback: posture reminders for Mac',
  desc: 'A Mac menu bar app that learns your good posture and softly blurs the screen when you drift from it. Video stays on your Mac.',
  nav: { how: 'How it works', price: 'Pricing', support: 'Support', privacy: 'Privacy' },
  soon: 'Coming to the Mac App Store', get: 'Get it on the Mac App Store',
  h1: 'Sit up, and the screen clears.',
  lede: 'Evenback is a Mac menu bar app. It learns your good posture, then softly blurs the display when you drift from it.',
  hold: 'Hold to slouch', release: 'Let go to sit up',
  blurTitle: 'How the blur works',
  blur: [
    ['Small movements are fine', 'Breathe, shift your weight, glance around. The screen stays sharp.'],
    ['Lean in, and it softens', 'The blur follows your posture. The further you drift, the stronger it gets.'],
    ['Sit back, and it’s gone', 'Nothing to dismiss and nothing to click. If you’d rather keep a clear screen, choose notifications instead.'],
  ],
  learn: ['It learns how you sit', 'Get comfortable, hold still for three seconds, then look at each corner of the screen. That’s your reference, and every display can have its own.'],
  senseTitle: 'What Evenback looks at',
  sense: [
    ['Your Mac’s camera is enough', 'It sees how close you are, whether your head tilts and if your shoulders are level.'],
    ['AirPods add head angle', 'Wear supported AirPods and Evenback can measure how far your head is tipped.'],
    ['An iPhone sees your side', 'Stand one next to you to catch a forward head or a rounded back. <span class="pro">Included in Pro.</span>'],
  ],
  breaks: ['Get up now and then', 'Sitting and standing have separate limits, 45 and 30 minutes unless you change them. Evenback stays quiet during calls, recordings and full-screen video.'],
  nudge: {
    sitting: ['You’ve been sitting for 45 minutes', 'Stand up and move around for 2 minutes.'],
    standing: ['You’re standing', 'The next reminder comes after 30 minutes.'],
    stretch: ['Arms overhead', 'Reach up, hold, then lower slowly.'],
    bStand: 'I’m standing', bStretch: 'Stretch', bSit: 'I’m sitting',
  },
  history: ['See when you drift', 'Today’s upright time is always in the menu bar. Pro adds seven days of history, down to the hour.'],
  altStats: 'Evenback Pro showing upright time for the last seven days', altMenu: 'The Evenback menu showing today’s upright time',
  privacy: ['The video never leaves your Mac', 'Each frame is analyzed in memory and thrown away. Nothing is saved or uploaded, and there’s no account. Only numbers such as angles and times are kept.', 'Read the privacy policy'],
  price: ['Free to use, and Pro is one payment'],
  free: ['Free', ['Posture checks with your Mac’s camera', 'Screen blur or notifications', 'Sitting and standing reminders', 'AirPods support', 'Live pose and today’s summary']],
  paid: ['Pro', '$7.99 once', [['iPhone side view', 'See your profile while you work.'], ['Guided stretches', 'Full-screen, with a voice to follow.'], ['Posture snapshots', 'Compare over time, or save a PDF report.'], ['7-day history', 'By day and by hour.']]],
  close: 'Work as usual, sitting a little better', req: 'Requires macOS 14 or later.',
  legal: 'Evenback is a posture reminder. It is not a medical device and does not diagnose or treat any condition.',
  screen: ['Notes for Thursday', 'The draft is nearly there. Three things are left before', 'we can send it out:', '', 'Shorten the opening. It takes too long to reach the point.', 'Check the figures in section two against the new report.', 'Ask Mina whether the photos are ready to use.', '', 'If all of that is done by lunch, we can read it through', 'together in the afternoon and send it before five.'],
};
const zh = {
  file: 'zh.html', lang: 'zh-Hans', img: 'zh-Hans', other: ['index.html', 'English', 'en'], support: 'zh-support.html', privacyPage: 'zh-privacy.html',
  title: 'Evenback：Mac 坐姿提醒',
  desc: '常驻 Mac 菜单栏，记住你自己的好坐姿，坐歪时慢慢模糊屏幕，坐正就恢复。画面只在本机处理。',
  nav: { how: '工作原理', price: '价格', support: '支持', privacy: '隐私' },
  soon: '即将上架 Mac App Store', get: '前往 Mac App Store 下载',
  h1: '坐直，<wbr>屏幕就清晰',
  lede: 'Evenback 常驻 Mac 菜单栏。它先记住你的好坐姿，你一坐歪，屏幕就慢慢变模糊。',
  hold: '按住，弯腰试试', release: '松开，坐直',
  blurTitle: '屏幕怎么变模糊',
  blur: [
    ['小动作，不打扰', '呼吸、挪一挪、四处看看，屏幕都保持清晰。'],
    ['越往前探，越模糊', '模糊程度跟着你的姿势走。偏得越多，屏幕越模糊。'],
    ['坐回来，就清晰', '不用关弹窗，也不用点任何按钮。想让屏幕一直清晰，可以改成只发通知。'],
  ],
  learn: ['它学的是你的坐姿', '按舒服的姿势坐好，保持 3 秒，再看一看屏幕四角，这就是你的基准。每块显示器都可以单独校准。'],
  senseTitle: 'Evenback 怎么判断坐姿',
  sense: [
    ['有 Mac 摄像头，<wbr>就够了', '它能看出你离屏幕多近、头有没有歪、两肩平不平。'],
    ['AirPods 测头部角度', '戴上支持的 AirPods，就能测出头低了多少。'],
    ['iPhone 看你的侧面', '把它立在身旁，头前伸和驼背都看得到。<span class="pro">包含在 Pro 里。</span>'],
  ],
  breaks: ['隔一会儿，站起来', '久坐和久站分开提醒，默认坐 45 分钟、站 30 分钟，都可以改。开会、录屏和全屏看视频时不打扰。'],
  nudge: {
    sitting: ['已经连续坐了 45 分钟', '站起来活动 2 分钟吧。'],
    standing: ['现在站着', '30 分钟后再提醒你。'],
    stretch: ['双手上举', '向上伸展，停一停，再慢慢放下。'],
    bStand: '我站起来了', bStretch: '拉伸一下', bSit: '我坐下了',
  },
  history: ['什么时候坐歪，<wbr>一看就知道', '今天坐正了多久，菜单栏里随时能看。Pro 还有最近 7 天的记录，细到每个小时。'],
  altStats: 'Evenback Pro 显示最近 7 天坐正的时间', altMenu: 'Evenback 菜单，显示今天坐正的时间',
  privacy: ['画面只留在你的 Mac 上', '每一帧都在内存里分析，用完即丢，不保存也不上传，也不用注册账号。留下的只有角度、时长这类数字。', '查看隐私政策'],
  price: ['基础功能免费，Pro 一次买断'],
  free: ['免费', ['用 Mac 摄像头检测坐姿', '屏幕模糊或只发通知', '久坐、久站提醒', '支持 AirPods', '实时姿态和今日概况']],
  paid: ['Pro', '$7.99，一次付费', [['iPhone 侧面检测', '工作时也能看到自己的侧面。'], ['拉伸跟练', '全屏示范，有语音带着做。'], ['体态快照', '对比前后变化，也能存成 PDF 报告。'], ['7 天统计', '按天看，也按小时看。']]],
  close: '照常工作，坐得更好一点', req: '需要 macOS 14 或更新版本。',
  legal: 'Evenback 是坐姿提醒工具，不是医疗器械，不提供诊断或治疗。',
  screen: ['周四要做的事', '稿子差不多了，发出去之前还剩三件事：', '', '开头再短一点，现在太久才说到重点。', '第二部分的数字，和新报告再核对一遍。', '问问小满，照片能不能用了。', '', '如果午饭前都能弄完，下午就一起通读一遍，', '五点前发出去。'],
};

const store = t => APP_STORE_URL
  ? `<a class="btn btn-solid" href="${APP_STORE_URL}">${t.get}</a>`
  : `<span class="btn btn-solid">${t.soon}</span>`;
const steps = list => list.map(([h, p], i) => `<div data-step${i ? '' : ' class="is-on"'}><h3>${h}</h3><p>${p}</p></div>`).join('\n      ');

const page = t => `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${t.title}</title>
<meta name="description" content="${t.desc}">
<meta name="theme-color" content="#0a2fb5">
<meta property="og:type" content="website">
<meta property="og:title" content="${t.title}">
<meta property="og:description" content="${t.desc}">
<meta property="og:url" content="${SITE}${t.file === 'index.html' ? '' : t.file}">
<meta property="og:image" content="${SITE}img/og-${t.img}.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${SITE}${t.file === 'index.html' ? '' : t.file}">
<link rel="alternate" hreflang="en" href="${SITE}">
<link rel="alternate" hreflang="zh-Hans" href="${SITE}zh.html">
<link rel="icon" href="img/icon.png">
<link rel="preload" href="assets/fonts/mona-sans-latin-wdth-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="modulepreload" href="assets/scene.js">
<link rel="stylesheet" href="assets/site.css">
<script type="application/json" id="screen-copy">${JSON.stringify(t.screen)}</script>
<script type="module" src="assets/site.js"></script>
</head>
<body>
<div class="stage" aria-hidden="true"><canvas id="scene"></canvas><canvas id="lines"></canvas></div>
<nav class="nav">
  <a class="mark" href="${t.file}"><img src="img/icon.png" alt="" width="34" height="34">Evenback</a>
  <a class="opt" href="#how">${t.nav.how}</a>
  <a class="opt" href="#pricing">${t.nav.price}</a>
  <a class="opt" href="${t.privacyPage}">${t.nav.privacy}</a>
  <a href="${t.support}">${t.nav.support}</a>
  <a href="${t.other[0]}" lang="${t.other[2]}" hreflang="${t.other[2]}">${t.other[1]}</a>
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

  <section class="chapter" data-stop="camera airpods iphone" aria-label="${t.senseTitle}">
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
      <img src="img/${t.img}-stats.png" width="1258" height="1300" loading="lazy" alt="${t.altStats}">
      <img src="img/${t.img}-menu.png" width="794" height="1300" loading="lazy" alt="${t.altMenu}">
    </div>
  </section>

  <section class="privacy" data-stop="privacy">
    <div><h2>${t.privacy[0]}</h2><p class="lede">${t.privacy[1]}</p><p class="lede"><a href="${t.privacyPage}">${t.privacy[2]}</a></p></div>
  </section>

  <section class="price" id="pricing" data-stop="pricing">
    <h2>${t.price[0]}</h2>
    <div class="plans">
      <div class="free"><h3>${t.free[0]}</h3><ul>${t.free[1].map(x => `<li>${x}</li>`).join('')}</ul></div>
      <div class="paid"><h3>${t.paid[0]} <small>${t.paid[1]}</small></h3><ul>${t.paid[2].map(([b, x]) => `<li><b>${b}</b>${x}</li>`).join('')}</ul></div>
    </div>
  </section>

  <section class="close" data-stop="close">
    <h2>${t.close}</h2>
    <div class="acts">${store(t)}</div>
    <p class="lede">${t.req}</p>
  </section>
</main>
<footer class="foot"><p>${t.legal}</p><a href="${t.support}">${t.nav.support}</a><a href="${t.privacyPage}">${t.nav.privacy}</a></footer>
</body>
</html>
`;
for (const t of [en, zh]) writeFileSync(new URL(t.file, import.meta.url), page(t));
