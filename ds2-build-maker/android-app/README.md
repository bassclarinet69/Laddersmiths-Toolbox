# Android app (bundled APK)

The DS2 build maker packaged as a real Android app with [Capacitor](https://capacitorjs.com). It contains
everything in `../dist/web`, so it runs fully offline and asks for no permissions (not even internet).
Saves live in the app's own storage.

- `capacitor.config.json`: app id `io.github.bassclarinet69.laddersmith`, name "Laddersmith".
- `assets/`: icon and splash sources. Regenerate the Android sizes with `npm run icons`.
- `android/`: the generated Android project, committed so it can be adjusted. Signing reads environment
  variables (`ANDROID_KEYSTORE_FILE`, `..._PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`).

## Building

`.github/workflows/android.yml` builds it on GitHub:
- push a tag such as `v1.0.0` to get a signed APK attached to a GitHub Release (Obtainium can follow these for updates)
- run it by hand to get an APK as a workflow artifact

Locally you need Node 24, JDK 21 and the Android SDK: `npm ci && npm run sync && cd android && ./gradlew assembleDebug`.

## Differences from the web version

- No service worker: every file ships inside the APK. A new app version or new data needs a new APK.
- Export and Share write the build file to the app cache and open Android's share sheet (save to Files or Drive, or send it).
- Import uses Android's file picker.
