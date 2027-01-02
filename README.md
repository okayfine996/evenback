# Evenback

Website and support for [Evenback](https://okayfine996.github.io/evenback/), a posture reminder for Mac. Report problems in Issues.

## Editing the site

- `build.mjs` holds the English and Chinese text and writes `index.html` and `zh.html`. Run `node build.mjs` after editing it.
- When the app is live, set `APP_STORE_URL` in `build.mjs` and build again. Every button becomes a link.
- `assets/scene.js` draws the figure (WebGL2, no dependencies). `assets/site.js` maps scrolling to postures and cameras.
- Support and privacy pages are plain HTML. Their addresses are used by the App Store, so do not rename them.
- Preview with `python3 -m http.server`.
