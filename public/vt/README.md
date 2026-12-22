# Vendored velocity-widget assets

`velocity-widget.js` and `velocity-widget.css` are byte-for-byte copies of
`https://highlevelthrowingleaderboard.com/embed/<file>`, committed here on
2026-12-22.

They used to be proxied live through `app/vt/[file]/route.ts`, which refetched
upstream whenever the edge cache expired. On a cold miss that fetch measured
**4.4s**, and nothing on /leaderboard renders until this script lands.

Serving them from `public/` removes that fetch entirely, and is also the safer
option: `/leaderboard` and `/velocity-tracker` pin these files with SRI
`integrity` hashes, so if upstream ever changed a byte the integrity check
would fail and the leaderboard would silently stop rendering. Refetching hourly
bought nothing and risked exactly that.

## Updating

Updating the widget is deliberate, because the hash must change with it:

    curl -s https://highlevelthrowingleaderboard.com/embed/velocity-widget.js -o public/vt/velocity-widget.js
    openssl dgst -sha384 -binary public/vt/velocity-widget.js | openssl base64 -A

Put the printed value in the `integrity` attribute in BOTH
`src/app/leaderboard/page.tsx` and `src/app/velocity-tracker/page.tsx`, same
for the `.css`. The API and the submit endpoint are NOT proxied and must keep
pointing at the leaderboard host directly.
