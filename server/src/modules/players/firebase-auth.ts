import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { env } from '../../config/env.js';

let firebaseApp = getApps().find((app) => app.name === 'arrows-player-auth');
if (!firebaseApp && env.FIREBASE_PROJECT_ID && env.FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON) {
  try {
    const credentials = JSON.parse(env.FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON) as {
      project_id?: string;
      client_email?: string;
      private_key?: string;
    };
    if (!credentials.client_email || !credentials.private_key) {
      throw new Error('Firebase service account JSON is missing client_email or private_key.');
    }
    const serviceAccount = {
      projectId: credentials.project_id ?? env.FIREBASE_PROJECT_ID,
      clientEmail: credentials.client_email,
      privateKey: credentials.private_key.replace(/\\n/g, '\n'),
    };
    firebaseApp = initializeApp({
      credential: cert(serviceAccount),
      projectId: env.FIREBASE_PROJECT_ID,
    }, 'arrows-player-auth');
  } catch (error) {
    throw new Error(`Firebase Admin auth configuration is invalid: ${error instanceof Error ? error.message : 'invalid credentials'}`);
  }
}

export type VerifiedPlayerIdentity = {
  uid: string;
  providers: string[];
  email: string | null;
  phoneNumber: string | null;
  displayName: string | null;
};

export function firebasePlayerAuthConfigured(): boolean {
  return Boolean(firebaseApp);
}

function auth() {
  if (!firebaseApp) throw Object.assign(new Error('Google and phone sign-in are not configured on the server.'), { status: 503, code: 'IDENTITY_AUTH_UNCONFIGURED' });
  return getAuth(firebaseApp);
}

export async function verifyPlayerIdentityToken(idToken: string): Promise<VerifiedPlayerIdentity> {
  const firebaseAuth = auth();
  let decoded: DecodedIdToken;
  try {
    decoded = await firebaseAuth.verifyIdToken(idToken, true);
  } catch {
    throw Object.assign(new Error('Sign-in could not be verified. Please try again.'), { status: 401, code: 'IDENTITY_TOKEN_INVALID' });
  }

  const user = await firebaseAuth.getUser(decoded.uid);
  if (user.disabled) throw Object.assign(new Error('This sign-in account is unavailable.'), { status: 403, code: 'IDENTITY_ACCOUNT_DISABLED' });
  const providers = [...new Set(user.providerData.map((provider) => provider.providerId))]
    .filter((providerId) => providerId === 'google.com' || providerId === 'phone');
  if (!providers.length) {
    throw Object.assign(new Error('Sign in with Google or verify a phone number before continuing.'), { status: 403, code: 'IDENTITY_PROVIDER_UNSUPPORTED' });
  }

  return {
    uid: decoded.uid,
    providers,
    email: user.email ?? null,
    phoneNumber: user.phoneNumber ?? null,
    displayName: user.displayName ?? null,
  };
}

export async function deleteFirebasePlayerIdentity(uid: string): Promise<void> {
  await auth().deleteUser(uid);
}
