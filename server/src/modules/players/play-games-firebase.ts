import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { env } from '../../config/env.js';

export const playGamesConfiguration = env.ARROWS_PLAY_GAMES_PILOT || env.ARROWS_PLAY_GAMES_SIGN_IN ? {
  applicationId: env.PLAY_GAMES_APPLICATION_ID!,
  clientId: env.PLAY_GAMES_SERVER_CLIENT_ID!,
  clientSecret: env.PLAY_GAMES_SERVER_CLIENT_SECRET!,
  androidFirebaseAppId: env.FIREBASE_ANDROID_APP_ID!,
  projectId: env.FIREBASE_PROJECT_ID,
} : null;

export const playGamesFirebase = playGamesConfiguration
  ? initializeApp({ projectId: playGamesConfiguration.projectId, ...(process.env.FIREBASE_AUTH_EMULATOR_HOST ? {} : { credential: applicationDefault() }) }, 'arrows-play-games')
  : null;

export function playGamesIdentityStore() {
  const firestore = getFirestore(playGamesFirebase!);
  const namespace = env.ARROWS_PLAY_GAMES_PILOT ? firestore.collection('migrationPilots').doc('arrows') : firestore;
  return { firestore, namespace };
}
