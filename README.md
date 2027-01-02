# Evenback

Website and support for [Evenback](https://okayfine996.github.io/evenback/), a posture reminder for Mac. Report problems in Issues.

## Editing the site

- The text of each of the 16 languages is in `i18n/`. `build.mjs` turns it into the home, support and privacy pages. Run `node build.mjs` after editing; do not edit the HTML files.
- Languages, their names and their order match the app. To add one, add `i18n/<code>.mjs`, a line in `LANGS` in `build.mjs`, and `img/<code>-menu.png`, `img/<code>-stats.png` and `img/og-<code>.jpg`.
- When the app is live, set `APP_STORE_URL` in `build.mjs` and build again. Every button becomes a link.
- The wooden figure is rendered ahead of time by the path tracer in `render/` (Swift and Metal, macOS). Shots and poses are in `render/shots.json`; `render/build.sh` writes `img/studio/`, or only the shots you name, such as `render/build.sh stand,cam`. It needs Xcode's command line tools and `cwebp`.
- `assets/site.js` plays those frames as people scroll, hold the button or use the reminder card. If you change a shot's `frames`, change `frames` in `build.mjs` too.
- The App Store links to `support.html`, `privacy.html`, `zh-support.html` and `zh-privacy.html`, so do not rename them.
- Preview with `python3 -m http.server`.
