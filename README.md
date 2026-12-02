# Koarc Sudoku

React Native (Expo) Sudoku app — **works on web, iOS, and Android**.

- Daily solo puzzle with timer + points
- Multiplayer rooms (race + co-op, up to 10 players)
- Google / Apple / Discord login
- Play in the browser via Vercel

---

## Authentication and multiplayer setup (required)

The repository intentionally does not contain OAuth credentials. Configure these as build-time environment variables (Vercel Project Settings → Environment Variables for the web app, and the same `EXPO_PUBLIC_*` values in the EAS build profile for native apps). Rebuild/redeploy after changing them.

Firebase Console → Project settings → Your apps → Web app provides the Firebase values:

- `EXPO_PUBLIC_FIREBASE_API_KEY`
- `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `EXPO_PUBLIC_FIREBASE_PROJECT_ID`
- `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `EXPO_PUBLIC_FIREBASE_APP_ID`
- `EXPO_PUBLIC_FIREBASE_DATABASE_URL`

In Firebase Authentication, enable Google and add the deployed Vercel hostname (for example `koarc-sudoku-6pg4.vercel.app`) under **Authorized domains**. Google login on web uses Firebase's Google provider popup. For native Google login, also configure platform OAuth clients and set `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` and `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`. Register the app redirect URI generated from the `koarcsudoku` scheme with the OAuth client as required by the provider.

Discord requires a Discord Developer Application, a registered redirect URI matching the app's `koarcsudoku://oauth` native redirect and deployed web redirect, plus the deployed `discordAuth` Cloud Function:

- `EXPO_PUBLIC_DISCORD_CLIENT_ID`
- `EXPO_PUBLIC_DISCORD_AUTH_URL` (the full deployed function URL ending in `/discordAuth`)

Set `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` as Firebase Functions secrets before deploying the function. Never put the Discord secret in an `EXPO_PUBLIC_*` variable or the app. `functions/index.js` exchanges Discord's OAuth code and returns a Firebase custom token.

Firebase Realtime Database and the rules in `firebase/database.rules.json` are required for multiplayer. Deploy the rules after reviewing them for your security requirements.

## Play on the web (Vercel)

1. Import `deathtt/koarc-sudoku` into Vercel.
2. Add the required environment variables above to the Vercel project.
3. Build command: `npx expo export --platform web`.
4. Output directory: `dist`.
5. Deploy or redeploy after setting environment variables.

The Google and Discord buttons will now give an actionable setup error instead of sending placeholder OAuth IDs to providers.

## Mobile (App Store / Play Store)

After Firebase and OAuth are configured, build with Expo EAS:

```bash
npx eas build --platform all
```
