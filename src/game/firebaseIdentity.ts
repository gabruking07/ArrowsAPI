import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import type { RecaptchaVerifier } from 'firebase/auth';
import { createCloudFirebaseSession, linkCloudFirebaseIdentity } from './cloud';
import type { CloudIdentityInfo, CloudIdentitySession } from './cloud';

const firebaseConfig = {
  apiKey: (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined)?.trim() || '',
  authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined)?.trim() || '',
  projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined)?.trim() || '',
  appId: (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined)?.trim() || '',
  messagingSenderId: (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined)?.trim() || '',
};

const clientConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.appId);

type PhoneAction = 'link' | 'sign-in';
export type FirebasePhoneResult = { verificationRequired: boolean; identity?: CloudIdentityInfo; session?: CloudIdentitySession };
type FirebaseAuthSdk = typeof import('firebase/auth');

let pendingVerificationId: string | null = null;
let pendingPhoneAction: PhoneAction | null = null;
let webRecaptchaVerifier: RecaptchaVerifier | null = null;
let firebaseAuthSdkPromise: Promise<FirebaseAuthSdk> | null = null;

export function firebaseIdentityConfigured(): boolean {
  return clientConfigured;
}

export async function clearFirebaseIdentitySession(): Promise<void> {
  try {
    await FirebaseAuthentication.signOut();
  } catch {
    // The server account deletion already succeeded; a missing local session is harmless.
  }
}

function assertConfigured() {
  if (!clientConfigured) throw new Error('Firebase sign-in is not configured for this app yet.');
}

async function prepareFirebaseClient(): Promise<void> {
  assertConfigured();
  if (Capacitor.isNativePlatform()) return;
  if (!firebaseAuthSdkPromise) {
    firebaseAuthSdkPromise = Promise.all([import('firebase/app'), import('firebase/auth')]).then(([firebaseApp, authSdk]) => {
      if (firebaseApp.getApps().length === 0) firebaseApp.initializeApp(firebaseConfig);
      return authSdk;
    });
  }
  await firebaseAuthSdkPromise;
}

async function ensureFirebaseUserForLink() {
  const { user: currentUser } = await FirebaseAuthentication.getCurrentUser();
  if (currentUser) return currentUser;
  return (await FirebaseAuthentication.signInAnonymously()).user;
}

async function getFirebaseIdToken(): Promise<string> {
  const result = await FirebaseAuthentication.getIdToken({ forceRefresh: true });
  if (!result.token) throw new Error('Could not verify the sign-in. Please try again.');
  return result.token;
}

async function completeFirebaseAccountAction(action: PhoneAction, idToken: string): Promise<FirebasePhoneResult> {
  if (action === 'link') {
    const identity = await linkCloudFirebaseIdentity(idToken);
    return { verificationRequired: false, identity };
  }
  const session = await createCloudFirebaseSession(idToken);
  return { verificationRequired: false, identity: session, session };
}

export async function signInWithGoogleAccount(): Promise<CloudIdentitySession> {
  await prepareFirebaseClient();
  await FirebaseAuthentication.signInWithGoogle();
  return createCloudFirebaseSession(await getFirebaseIdToken());
}

export async function linkGoogleToCurrentPlayer(): Promise<CloudIdentityInfo> {
  await prepareFirebaseClient();
  const currentUser = await ensureFirebaseUserForLink();
  if (!currentUser) throw new Error('A sign-in session could not be started. Please try again.');
  if (!currentUser.providerData.some((provider) => provider.providerId === 'google.com')) {
    await FirebaseAuthentication.linkWithGoogle();
  }
  return linkCloudFirebaseIdentity(await getFirebaseIdToken());
}

async function getWebRecaptchaVerifier(): Promise<RecaptchaVerifier> {
  await prepareFirebaseClient();
  if (webRecaptchaVerifier) return webRecaptchaVerifier;
  const authSdk = await firebaseAuthSdkPromise!;
  const container = document.getElementById('auth-recaptcha-container');
  if (!container) throw new Error('Phone verification is not ready. Reopen the account screen and try again.');
  webRecaptchaVerifier = new authSdk.RecaptchaVerifier(authSdk.getAuth(), container, { size: 'invisible' });
  return webRecaptchaVerifier;
}

function clearWebRecaptchaVerifier() {
  webRecaptchaVerifier?.clear();
  webRecaptchaVerifier = null;
}

export async function sendFirebasePhoneCode(phoneNumber: string, action: PhoneAction): Promise<FirebasePhoneResult> {
  await prepareFirebaseClient();
  const normalizedPhone = phoneNumber.trim().replace(/[\s()-]/g, '');
  if (!/^\+[1-9]\d{7,14}$/.test(normalizedPhone)) {
    throw new Error('Enter a valid phone number with country code, for example +919876543210.');
  }
  if (action === 'link') {
    const currentUser = await ensureFirebaseUserForLink();
    if (!currentUser) throw new Error('A sign-in session could not be started. Please try again.');
    if (currentUser.providerData.some((provider) => provider.providerId === 'phone')) {
      if (currentUser.phoneNumber !== normalizedPhone) throw new Error('This sign-in account already has a different phone number linked.');
      const identity = await linkCloudFirebaseIdentity(await getFirebaseIdToken());
      return { verificationRequired: false, identity };
    }
  }
  pendingVerificationId = null;
  pendingPhoneAction = null;

  return new Promise<FirebasePhoneResult>((resolve, reject) => {
    let settled = false;
    const handles: Array<{ remove: () => Promise<void> }> = [];
    const finish = async (result?: FirebasePhoneResult, error?: Error) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      await Promise.all(handles.map((handle) => handle.remove().catch(() => {})));
      clearWebRecaptchaVerifier();
      if (error) reject(error);
      else resolve(result ?? { verificationRequired: true });
    };
    const timeout = window.setTimeout(() => { void finish(undefined, new Error('Phone verification timed out. Please try again.')); }, 45_000);

    void (async () => {
      try {
        handles.push(await FirebaseAuthentication.addListener('phoneCodeSent', (event) => {
          pendingVerificationId = event.verificationId;
          pendingPhoneAction = action;
          void finish({ verificationRequired: true });
        }));
        handles.push(await FirebaseAuthentication.addListener('phoneVerificationFailed', (event) => {
          void finish(undefined, new Error(event.message || 'The SMS code could not be sent. Check the number and try again.'));
        }));
        handles.push(await FirebaseAuthentication.addListener('phoneVerificationCompleted', async () => {
          try {
            const idToken = await getFirebaseIdToken();
            const result = await completeFirebaseAccountAction(action, idToken);
            pendingVerificationId = null;
            pendingPhoneAction = null;
            void finish(result);
          } catch (error) {
            void finish(undefined, error instanceof Error ? error : new Error('Phone verification could not be completed.'));
          }
        }));

        const options = Capacitor.isNativePlatform()
          ? { phoneNumber: normalizedPhone }
          : { phoneNumber: normalizedPhone, recaptchaVerifier: await getWebRecaptchaVerifier() };
        if (action === 'link') await FirebaseAuthentication.linkWithPhoneNumber(options);
        else await FirebaseAuthentication.signInWithPhoneNumber(options);
      } catch (error) {
        void finish(undefined, error instanceof Error ? error : new Error('The SMS code could not be sent.'));
      }
    })();
  });
}

export async function confirmFirebasePhoneCode(code: string, action: PhoneAction): Promise<FirebasePhoneResult> {
  await prepareFirebaseClient();
  const verificationCode = code.trim();
  if (!pendingVerificationId || pendingPhoneAction !== action) throw new Error('Request a new SMS code before verifying.');
  if (!/^\d{6}$/.test(verificationCode)) throw new Error('Enter the 6-digit SMS code.');
  const verificationId = pendingVerificationId;
  const expectedAction = pendingPhoneAction;
  await FirebaseAuthentication.confirmVerificationCode({ verificationId, verificationCode });
  pendingVerificationId = null;
  pendingPhoneAction = null;
  return completeFirebaseAccountAction(expectedAction, await getFirebaseIdToken());
}
