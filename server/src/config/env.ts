import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

dotenv.config({
  path: process.env.ARROWS_ENV_FILE || fileURLToPath(new URL('../../../secret/server/arrows.env', import.meta.url)),
});

const parsed = z.object({
  NODE_ENV: z.enum(['development','test','production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4100),
  ARROWS_DATA_NAMESPACE: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/).default(process.env.NODE_ENV === 'production' ? 'production' : 'development'),
  PLAYER_TOKEN_PEPPER: z.string().min(32, 'PLAYER_TOKEN_PEPPER must be at least 32 characters'),
  CONFIG_ENCRYPTION_KEY: z.string().min(32, 'CONFIG_ENCRYPTION_KEY must be at least 32 characters'),
  ADMIN_SERVICE_SECRET: z.string().min(32).optional(),
  ADMIN_SERVICE_LEGACY_PERMISSIONS: z.string().default(''),
  ADMIN_SERVICE_KEYS: z.string().default(''),
  GOOGLE_PLAY_PACKAGE_NAME: z.string().default('com.arrowslogicescape.game'),
  ARROWS_PAID_PURCHASES_ENABLED: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  ARROWS_PLAY_GAMES_PILOT: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  ARROWS_PLAY_GAMES_SIGN_IN: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  ARROWS_EMAIL_SIGN_IN_ENABLED: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  PLAY_GAMES_APPLICATION_ID: z.string().regex(/^\d{1,30}$/).optional(),
  PLAY_GAMES_SERVER_CLIENT_ID: z.string().endsWith('.apps.googleusercontent.com').optional(),
  PLAY_GAMES_SERVER_CLIENT_SECRET: z.string().min(1).optional(),
  FIREBASE_PROJECT_ID: z.string().default('kenoratech-gaming'),
  FIREBASE_ANDROID_APP_ID: z.string().regex(/^1:\d+:android:[a-f0-9]+$/).optional(),
  GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: z.string().optional(),
  GOOGLE_PUBSUB_PUSH_AUDIENCE: z.string().url().optional(),
  GOOGLE_PUBSUB_SERVICE_ACCOUNT_EMAIL: z.string().email().optional(),
  RESEND_API_KEY: z.string().trim().optional(),
  EMAIL_OTP_FROM: z.string().trim().optional(),
  PLAYER_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(3650).default(365),
  CORS_ORIGINS: z.string().default(''),
}).safeParse(process.env);
if (!parsed.success) throw new Error(`Invalid Arrows API environment: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
export const env = parsed.data;
if (env.NODE_ENV === 'production' && !env.ARROWS_EMAIL_SIGN_IN_ENABLED && !env.ARROWS_PLAY_GAMES_PILOT && !env.ARROWS_PLAY_GAMES_SIGN_IN) {
  throw new Error('Enable Play Games before disabling email sign-in.');
}
if (env.ARROWS_PLAY_GAMES_PILOT || env.ARROWS_PLAY_GAMES_SIGN_IN) {
  if (!env.PLAY_GAMES_APPLICATION_ID || !env.PLAY_GAMES_SERVER_CLIENT_ID || !env.PLAY_GAMES_SERVER_CLIENT_SECRET || !env.FIREBASE_ANDROID_APP_ID) {
    throw new Error('Play Games sign-in requires the Play Games and Firebase app credentials.');
  }
  if (env.ARROWS_PLAY_GAMES_PILOT && (env.NODE_ENV === 'production' || env.ARROWS_DATA_NAMESPACE === 'production')) {
    throw new Error('The Play Games pilot requires an isolated test or development database.');
  }
}
if (env.NODE_ENV === 'production' && (env.ARROWS_DATA_NAMESPACE !== 'production' || process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST)) {
  throw new Error('Production must use the production namespace and deployed Firebase services.');
}
type AdminServiceKey = { secret: string; permissions: string[] };
let adminServiceKeys: Record<string, AdminServiceKey> = {};
if (env.ADMIN_SERVICE_KEYS) {
  try {
    const raw = JSON.parse(env.ADMIN_SERVICE_KEYS) as Record<string, unknown>;
    for (const [keyId, value] of Object.entries(raw)) {
      const entry = value as { secret?: unknown; permissions?: unknown };
      if (!/^[a-zA-Z0-9_-]{1,80}$/.test(keyId) || typeof entry?.secret !== 'string' || entry.secret.length < 32 || !Array.isArray(entry.permissions) || !entry.permissions.every((permission) => typeof permission === 'string' && /^arrows\.[a-z_]+\.(read|manage|suspend|create)$/.test(permission))) {
        throw new Error('Each admin service key needs a 32+ character secret and a list of Arrows permissions.');
      }
      adminServiceKeys[keyId] = { secret: entry.secret, permissions: entry.permissions as string[] };
    }
  } catch (error) {
    throw new Error(`Invalid ADMIN_SERVICE_KEYS: ${error instanceof Error ? error.message : 'invalid JSON'}`);
  }
}
if (!Object.keys(adminServiceKeys).length && !env.ADMIN_SERVICE_SECRET) throw new Error('Configure ADMIN_SERVICE_KEYS for scoped portal integration authentication.');
export { adminServiceKeys };
export const legacyAdminPermissions = new Set(env.ADMIN_SERVICE_LEGACY_PERMISSIONS.split(',').map((value) => value.trim()).filter((value) => {
  if (!value) return false;
  if (!/^arrows\.[a-z_]+\.(read|manage|suspend|create)$/.test(value)) throw new Error('ADMIN_SERVICE_LEGACY_PERMISSIONS contains an invalid permission.');
  return true;
}));
export const corsOrigins = env.CORS_ORIGINS.split(',').map((v) => v.trim()).filter(Boolean);
