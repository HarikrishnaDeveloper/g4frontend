# Radience Group 4 Mobile

React Native app built with Expo, Expo Router and TypeScript. Screens live in `src/app`.

```sh
npm install
cp .env.example .env
npm start
```

See the README in the parent folder for how to reach the backend from a phone or emulator.

## Student accounts

Accounts are optional. Students can use Google, or an email and password (`register`, `sign-in`, `check-email` and
`forgot-password` in `src/app`). Emailed links open pages on the backend, so its `PUBLIC_URL` must be reachable from
the phone. Email sign-in also works in Expo Go, and in the browser until the page is reloaded.

## Firebase and Google sign-in (Android)

The flow is Google → Firebase → Firebase ID token →
`POST /api/auth/firebase` on our backend, which returns its own tokens. The refresh token is kept in encrypted
storage (`expo-secure-store`). It does not work in Expo Go or a browser, only in an installed build.

### Set up once

1. Firebase console → Authentication → Sign-in method: enable **Google**.
2. Firebase console → Project settings → the Android app `in.radience.group4`: add the SHA-1 of every key that signs the app.
   - Local builds: `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`. This is the public debug key
     from Expo's template, so use it for development only.
   - EAS builds: shown by `npx eas-cli@latest credentials`.
   - Play Store: Play Console → App integrity → app signing key.
3. Download `google-services.json` again and put it in this folder. It must be downloaded **after** steps 1 and 2,
   because that is when it gains the OAuth client IDs. `app.config.js` reads the web client ID from it.

`google-services.json` is git-ignored. Never put a Firebase service-account key in this project; nothing here needs one.

### Build on this computer

Needs Android Studio, a JDK (Android Studio includes one, set `JAVA_HOME` to its `jbr` folder), several GB of free
memory and disk, and a phone with USB debugging or an emulator with Google Play.

```sh
npx expo run:android          # generates android/, builds and installs
npx expo start --dev-client   # later runs, when only JavaScript changed
```

Do not edit `android/` by hand; it is generated. Run `npx expo prebuild --clean` after changing `google-services.json`.

A phone cannot reach `localhost`. Set `EXPO_PUBLIC_API_URL` in `.env` to this computer's address, or with USB run
`adb reverse tcp:4000 tcp:4000` and use `http://localhost:4000/api`. Release builds need an `https://` address.

### Build with EAS

EAS does not receive git-ignored files, so upload `google-services.json` as a file variable:

```sh
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest env:set --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility sensitive --environment development --environment preview --environment production
npx eas-cli@latest env:set --name EXPO_PUBLIC_API_URL --value https://your-api.example/api --visibility plaintext --environment development
npx eas-cli@latest build --profile development --platform android
```

If `init` says it cannot edit the config, add the project ID it prints to `app.json` under `expo.extra.eas.projectId`.
