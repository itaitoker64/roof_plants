# Android app (Google Play)

The plant log is wrapped in [Capacitor](https://capacitorjs.com/).
`scripts/build-www.mjs` assembles the static page into `www/`, and Capacitor
packages that into a native WebView served from `https://localhost`.

> **This repo contains two separate apps.** `plantgrower/` is a full Expo /
> React Native project that is *already* configured for Android — adaptive icon,
> monochrome layer, splash screen, camera and photo-library permissions. It does
> not need Capacitor and is not touched by anything here. To ship it, run
> `npx expo prebuild --platform android` (or configure EAS Build) inside
> `plantgrower/`. It is the stronger Play candidate of the two.

## Prerequisites

Node 20+ · JDK 17 or 21 · Android SDK Platform 36 + Build-Tools 36.
Set `ANDROID_HOME`, or `android/local.properties` with `sdk.dir=...` (gitignored).

## Commands

```bash
npm run android:sync     # rebuild www/ and copy it into the native project
npm run android:apk      # debug APK
npm run android:bundle   # signed release AAB
npm run android:open     # open in Android Studio
```

Output: `android/app/build/outputs/bundle/release/app-release.aab`.

## Configure the analysis endpoint

On the web, the page and `/api/analyze` share an origin, so a relative fetch
works. In the app the origin is `https://localhost`, which has no `/api` route.
Set the deployment origin in [`native-config.js`](native-config.js):

```js
window.RG_API_BASE = "https://your-deployment.vercel.app";
```

Leaving it empty is valid — the log reads from the bundled `plants.json` and
works offline. Only the photo analysis needs the endpoint.

## Signing

`android/app/build.gradle` reads `android/keystore.properties`, falling back to
`ANDROID_KEYSTORE_FILE` / `ANDROID_KEYSTORE_PASSWORD` / `ANDROID_KEY_ALIAS` /
`ANDROID_KEY_PASSWORD`. **Both are gitignored — never commit them.**

```bash
keytool -genkeypair -v -keystore ~/roofgarden-upload.jks \
  -alias roofgarden -keyalg RSA -keysize 4096 -validity 10000
```

> Back up the keystore. Losing it means you cannot update your own app.

## What is already handled

- **`targetSdk` 36** — Play's floor for new submissions from 31 Aug 2026.
- **Back button** — exits cleanly instead of appearing to hang.
- **Status bar** — dark icons, legible against the light `#E7EADF` UI.
- **Native theme** matching the page background, so no white flash on launch.
- **Adaptive icon** with a full-bleed background layer.
- **R8 + resource shrinking** on release.
- **`api/` and `plantgrower/` excluded from the bundle** by the www whitelist.

## Known gap: fonts need a network

`index.html` loads Fraunces, Spline Sans and Space Mono from Google Fonts over
the network. On a phone with no connection the app still works, but falls back to
system fonts. To make the app fully self-contained, download those three families
into the repo, add them to the `INCLUDE` list in `scripts/build-www.mjs`, and
replace the `<link>` with local `@font-face` rules.

## Play Console steps (manual)

Account ($25) · Play App Signing · privacy policy URL · Data Safety form (the
analysis feature uploads photos to a third-party model — declare it) · listing
assets (512×512 icon, 1024×500 feature graphic, ≥2 screenshots) · content rating ·
closed testing track before production.

### Minimum Functionality

Google rejects thin wrappers around a website. Emphasise in the listing that the
app keeps a local plant log that works offline and diagnoses plant health from a
photo — not that it displays a web page.
