# Google and phone sign-in setup

Arrows uses Firebase Authentication for Google sign-in and phone verification. Firebase verifies the provider credentials; the Arrows API verifies Firebase ID tokens and maps each Firebase user to one cloud player.

## Firebase project

1. Create or choose a Firebase project.
2. In **Authentication → Sign-in method**, enable **Google**, **Phone**, and **Anonymous**. Anonymous sign-in is used when a guest links a provider to their current player.
3. Register an Android app with package name `com.arrows.puzzle`. Add the SHA-1 certificate fingerprints for local builds and the Play App Signing certificate. Download `google-services.json` to `android/app/google-services.json`.
4. Register a Web app and copy its public config into the project's local `.env` using the keys in `.env.example`. Set `VITE_ARROWS_API_URL` to the HTTPS Arrows API origin.
5. For web builds, add the production site hostname to Firebase Authentication's authorized domains.
6. In Firebase's phone authentication settings, configure SMS regions and add Firebase test phone numbers for development.

`google-services.json` and `.env` are ignored by Git. Do not commit service account credentials.

## Arrows API

Add these values to the server's private `secret/arrows.env` file:

```env
FIREBASE_PROJECT_ID=your-firebase-project-id
FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON={"type":"service_account", "project_id":"your-firebase-project-id", "client_email":"...", "private_key":"..."}
```

For the Render API, set the same two values in the service's private environment. The service definition already declares them as secrets. The API requires Node.js 22 or newer for the Firebase Admin SDK.

Create a Firebase service account with permission to verify Authentication tokens and store its JSON in the server secret environment. The project ID must match the client Firebase project. Keep the private key on the server only.

After adding the Android configuration, run `npx cap sync android` and rebuild the app.

## Account behavior

- **Link Google** and **Link phone** attach verified methods to the currently active Firebase identity and preserve its Arrows player save. Either method can then open that same player.
- **Sign in with Google** and **Sign in by phone** open the player associated with the verified Firebase identity on this device. A different Firebase identity has a separate player and save.
- If a provider is already linked to a different Arrows player, the API refuses to move it silently. The player must sign in to that account first.
- Account deletion removes the Firebase identity and the Arrows player data.
