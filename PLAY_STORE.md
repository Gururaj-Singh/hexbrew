# Publishing Hexbrew to Google Play

## Prerequisites

1. **Node.js** 18+ and npm
2. **Android Studio** (latest stable) with Android SDK 34+
3. **JDK 17** (bundled with Android Studio)
4. A **Google Play Developer** account ($25 one-time fee)

## One-time setup

```bash
npm install
npm run build
npx cap add android    # only if android/ folder does not exist yet
npm run build:mobile   # build web assets + sync to android/
```

Open the native project:

```bash
npm run cap:android
```

In Android Studio:

1. Wait for Gradle sync to finish.
2. Set **applicationId** in `android/app/build.gradle` if you need a different package (default: `com.hexbrew.game`).
3. Create a signing key (see below).

## App icons & splash

Replace placeholder assets before release:

- `android/app/src/main/res/mipmap-*` — launcher icons (48–192 px)
- Optional: use [capacitor-assets](https://github.com/ionic-team/capacitor-assets) with a 1024×1024 source icon

Splash background colour is `#0b0713` (configured in `capacitor.config.ts`).

## Signing key (release)

```bash
keytool -genkey -v -keystore hexbrew-release.keystore -alias hexbrew -keyalg RSA -keysize 2048 -validity 10000
```

In `android/app/build.gradle`, add a `signingConfigs` block (or use Android Studio **Build → Generate Signed Bundle**).

**Never commit the keystore or passwords to git.**

## Build release AAB (required by Play Store)

```bash
npm run build:mobile
cd android
./gradlew bundleRelease
```

On Windows:

```powershell
cd android
.\gradlew.bat bundleRelease
```

Output: `android/app/build/outputs/bundle/release/app-release.aab`

Upload this file in [Google Play Console](https://play.google.com/console) → **Create app** → **Production** → **Create new release**.

## Play Console checklist

| Item | Notes |
|------|--------|
| App name | Hexbrew |
| Category | Games → Puzzle |
| Content rating | Complete IARC questionnaire |
| Privacy policy | Required if you collect data; local-only saves need a simple policy URL |
| Data safety | Declare: local storage only, no account, no analytics (unless you add them) |
| Screenshots | Phone 1080×1920 or higher, min 2 |
| Feature graphic | 1024×500 |
| Short description | Match-3 roguelike alchemy adventure |
| Target API | 34+ (set in `android/variables.gradle`) |

## Testing on device

```bash
npm run build:mobile
npx cap run android
```

Or run from Android Studio with a connected device / emulator.

## Version bumps

Before each Play Store upload:

1. Increment `versionCode` and `versionName` in `android/app/build.gradle`.
2. Run `npm run build:mobile`.
3. Build a new AAB.

## Troubleshooting

- **White screen on launch** — run `npm run build:mobile` so `dist/` is copied into the Android asset folder.
- **Gradle fails** — open Android Studio and use **File → Sync Project with Gradle Files**.
- **Back button** — handled via `@capacitor/app` in `src/mobile/init.ts` (minimizes app).
