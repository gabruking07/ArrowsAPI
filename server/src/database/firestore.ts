import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { env } from '../config/env.js';

const emulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const appName = 'arrows-data';
const app = getApps().find((candidate) => candidate.name === appName) ?? initializeApp({
  projectId: env.FIREBASE_PROJECT_ID,
  ...(emulator ? {} : { credential: applicationDefault() }),
}, appName);

export const database = getFirestore(app);
export const gameData = database.collection('arrowsData').doc(env.ARROWS_DATA_NAMESPACE);

export async function databaseReady() {
  try {
    const namespace = await gameData.get();
    return env.NODE_ENV !== 'production' || namespace.get('schemaVersion') === 1;
  } catch {
    return false;
  }
}
