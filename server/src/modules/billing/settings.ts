import { env } from '../../config/env.js';
import { SystemSetting } from '../../database/models/SystemSetting.js';
import { decryptConfigurationSecret, encryptConfigurationSecret } from '../../security/configuration-crypto.js';

type BillingSettingKey = 'GOOGLE_PLAY_PACKAGE_NAME' | 'GOOGLE_PLAY_SERVICE_ACCOUNT_JSON';
const definitions: Record<BillingSettingKey, { secret: boolean }> = {
  GOOGLE_PLAY_PACKAGE_NAME: { secret: false },
  GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: { secret: true },
};

async function getSetting(key: BillingSettingKey): Promise<string> {
  const record = await SystemSetting.findOne({ key }).select('+value').lean();
  if (record) {
    if (record.disabled) return '';
    const value = record.value || '';
    return record.secret ? decryptConfigurationSecret(value) : value;
  }
  return env[key] || '';
}

export async function getGooglePlayConfiguration() {
  const [packageName, serviceAccountJson] = await Promise.all([
    getSetting('GOOGLE_PLAY_PACKAGE_NAME'),
    getSetting('GOOGLE_PLAY_SERVICE_ACCOUNT_JSON'),
  ]);
  let credentials: { client_email?: string; private_key?: string } | undefined;
  try { credentials = JSON.parse(serviceAccountJson) as { client_email?: string; private_key?: string }; }
  catch { /* Invalid or missing credentials keep billing disabled. */ }
  return { packageName, serviceAccountJson, credentials };
}

export async function getBillingSettingsSummary() {
  const [configuration, packageRecord, credentialsRecord] = await Promise.all([
    getGooglePlayConfiguration(),
    SystemSetting.findOne({ key: 'GOOGLE_PLAY_PACKAGE_NAME' }).select('_id disabled').lean(),
    SystemSetting.findOne({ key: 'GOOGLE_PLAY_SERVICE_ACCOUNT_JSON' }).select('_id disabled').lean(),
  ]);
  const configured = Boolean(configuration.packageName && configuration.credentials?.client_email && configuration.credentials.private_key);
  const environmentConfigured = Boolean(env.GOOGLE_PLAY_PACKAGE_NAME && env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON);
  const source = packageRecord || credentialsRecord ? (packageRecord && credentialsRecord ? 'dashboard' : 'mixed') : environmentConfigured ? 'environment' : 'unset';
  return {
    configured,
    packageName: configuration.packageName,
    serviceAccountEmail: configuration.credentials?.client_email || null,
    source,
  };
}

async function saveSetting(key: BillingSettingKey, value: string, adminId: string) {
  const definition = definitions[key];
  await SystemSetting.findOneAndUpdate(
    { key },
    { $set: { value: definition.secret ? encryptConfigurationSecret(value) : value, secret: definition.secret, disabled: false, updatedBy: adminId } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  );
}

export async function updateBillingSettings(input: { packageName?: string; serviceAccountJson?: string }, adminId: string) {
  if (input.packageName !== undefined) await saveSetting('GOOGLE_PLAY_PACKAGE_NAME', input.packageName, adminId);
  if (input.serviceAccountJson !== undefined) await saveSetting('GOOGLE_PLAY_SERVICE_ACCOUNT_JSON', input.serviceAccountJson, adminId);
}

export async function removeBillingSettings(adminId: string) {
  await Promise.all((Object.keys(definitions) as BillingSettingKey[]).map(async (key) => {
    await SystemSetting.findOneAndUpdate(
      { key },
      { $set: { value: '', secret: definitions[key].secret, disabled: true, updatedBy: adminId } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    );
  }));
}
