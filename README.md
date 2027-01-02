# Evenback

Website and support for [Evenback](https://okayfine996.github.io/evenback/), a posture reminder for Mac. Report problems in Issues.

## Editing the site

- The text of each of the 16 languages is in `i18n/`. `build.mjs` turns it into the home, support and privacy pages. Run `node build.mjs` after editing; do not edit the HTML files.
- Languages, their names and their order match the app. To add one, add `i18n/<code>.mjs`, a line in `LANGS` in `build.mjs`, and `img/<code>-menu.png`, `img/<code>-stats.png` and `img/og-<code>.jpg`.
- When the app is live, set `APP_STORE_URL` in `build.mjs` and build again. Every button becomes a link.
- `assets/scene.js` draws the figure (WebGL2, no dependencies). `assets/site.js` maps scrolling to postures and cameras.
- The App Store links to `support.html`, `privacy.html`, `zh-support.html` and `zh-privacy.html`, so do not rename them.
- Preview with `python3 -m http.server`.
