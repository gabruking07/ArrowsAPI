import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: process.env.ARROWS_ENV_FILE || 'secret/arrows.env' });

const parsed = z.object({
  NODE_ENV: z.enum(['development','test','production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4100),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  PLAYER_TOKEN_PEPPER: z.string().min(32, 'PLAYER_TOKEN_PEPPER must be at least 32 characters'),
  CONFIG_ENCRYPTION_KEY: z.string().min(32, 'CONFIG_ENCRYPTION_KEY must be at least 32 characters'),
  ADMIN_SERVICE_SECRET: z.string().min(32).optional(),
  ADMIN_SERVICE_KEYS: z.string().default(''),
  GOOGLE_PLAY_PACKAGE_NAME: z.string().default('com.arrows.puzzle'),
  GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: z.string().optional(),
  RESEND_API_KEY: z.string().trim().optional(),
  EMAIL_OTP_FROM: z.string().trim().optional(),
  SMS_GATEWAY_URL: z.preprocess(
    (value) => typeof value === 'string' && !value.trim() ? undefined : value,
    z.string().trim().url().refine((value) => new URL(value).protocol === 'https:', 'SMS_GATEWAY_URL must use HTTPS').optional(),
  ),
  SMS_GATEWAY_API_KEY: z.string().trim().optional(),
  SMS_GATEWAY_SENDER_ID: z.string().trim().optional(),
  PLAYER_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(3650).default(365),
  CORS_ORIGINS: z.string().default(''),
}).safeParse(process.env);
if (!parsed.success) throw new Error(`Invalid Arrows API environment: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
export const env = parsed.data;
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
export const corsOrigins = env.CORS_ORIGINS.split(',').map((v) => v.trim()).filter(Boolean);
