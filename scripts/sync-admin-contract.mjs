import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const contract = join(root, 'shared/contracts/admin/v1');
const json = async (path) => JSON.parse(await readFile(path, 'utf8'));
const save = async (path, value) => writeFile(path, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
const openapi = await json(join(contract, 'openapi.json'));
const requestFile = join(contract, 'schemas/requests.json');
const requests = await json(requestFile);
const permissionFile = join(contract, 'permissions.json');
const permissions = await json(permissionFile);
const capabilityFile = join(contract, 'capabilities.json');

const reason = { type: 'string', minLength: 8, maxLength: 500 };
const addReason = (properties = {}) => ({ type: 'object', additionalProperties: false, required: ['reason'], properties: { ...properties, reason } });
Object.assign(requests.$defs.GameConfiguration.properties, {
  rewardedAdUnitId: { type: 'string', maxLength: 200, default: '' },
  campaignLevelCoins: { type: 'integer', minimum: 0, maximum: 10000, default: 15 },
  dailyChallengeCoins: { type: 'integer', minimum: 0, maximum: 10000, default: 50 },
  challengeCoins: { type: 'integer', minimum: 0, maximum: 10000, default: 40 },
});
for (const name of ['CosmeticCreate', 'CosmeticUpdate', 'RedeemCodeCreate', 'RedeemCodeUpdate', 'BillingSettings']) {
  const schema = requests.$defs[name];
  schema.properties.reason = reason;
  schema.required = [...new Set([...(schema.required ?? []), 'reason'])];
}
requests.$defs.CosmeticUpdate.anyOf = ['name', 'description', 'category', 'assetRef', 'rarity', 'coinPrice', 'available', 'releaseAt', 'expiresAt', 'limitedEdition', 'displayOrder'].map((key) => ({ required: [key] }));
requests.$defs.ConfigurationPublish = {
  type: 'object', additionalProperties: false,
  required: [...requests.$defs.GameConfiguration.required, 'reason'],
  properties: { ...requests.$defs.GameConfiguration.properties, reason },
};
requests.$defs.ConfigurationDraftSave = {
  type: 'object', additionalProperties: false, required: ['configuration', 'reason'],
  properties: { configuration: { $ref: '#/$defs/GameConfiguration' }, reason },
};
requests.$defs.ReasonRequest = addReason();
requests.$defs.CoinPackageUpdate = {
  type: 'object', additionalProperties: false, required: ['reason'],
  properties: {
    coins: { type: 'integer', minimum: 1, maximum: 1000000000 }, bonusCoins: { type: 'integer', minimum: 0, maximum: 1000000000 },
    description: { type: 'string', maxLength: 500 }, enabled: { type: 'boolean' }, displayOrder: { type: 'integer', minimum: 0, maximum: 100000 }, reason,
  },
  anyOf: ['coins', 'bonusCoins', 'description', 'enabled', 'displayOrder'].map((key) => ({ required: [key] })),
};
requests.$defs.AchievementDefinition = {
  type: 'object', additionalProperties: false, required: ['achievementId', 'name', 'description', 'rule', 'reason'],
  properties: {
    achievementId: { type: 'string', pattern: '^[a-z0-9_-]{1,80}$' }, name: { type: 'string', minLength: 1, maxLength: 120 },
    description: { type: 'string', maxLength: 1000 },
    rule: { type: 'object', additionalProperties: false, required: ['kind', 'threshold'], properties: { kind: { enum: ['campaign_levels', 'daily_completions', 'challenge_completions'] }, threshold: { type: 'integer', minimum: 1, maximum: 100000 }, rewardCoins: { type: 'integer', minimum: 0, maximum: 100000, default: 0 } } },
    active: { type: 'boolean', default: true }, reason,
  },
};
requests.$defs.AchievementUpdate = {
  type: 'object', additionalProperties: false, required: ['reason'],
  properties: {
    name: { type: 'string', minLength: 1, maxLength: 120 }, description: { type: 'string', maxLength: 1000 },
    rule: requests.$defs.AchievementDefinition.properties.rule, active: { type: 'boolean' }, reason,
  }, anyOf: ['name', 'description', 'rule', 'active'].map((key) => ({ required: [key] })),
};
requests.$defs.GiveawayCreate = {
  type: 'object', additionalProperties: false,
  required: ['giveawayId', 'title', 'rewardType', 'rewardAmount', 'cosmeticId', 'startsAt', 'endsAt', 'maxWinners', 'status', 'reason'],
  properties: {
    giveawayId: { type: 'string', pattern: '^[a-z0-9_-]{1,80}$' }, title: { type: 'string', minLength: 1, maxLength: 120 },
    rewardType: { enum: ['coins', 'cosmetic'] }, rewardAmount: { type: 'integer', minimum: 0, maximum: 1000000000 }, cosmeticId: { type: 'string', maxLength: 80 },
    startsAt: { type: 'string', format: 'date-time' }, endsAt: { type: 'string', format: 'date-time' },
    maxWinners: { type: 'integer', minimum: 1, maximum: 1000 }, maxEntries: { type: 'integer', minimum: 1, maximum: 10000, default: 10000 },
    minimumVerifiedLevel: { type: 'integer', minimum: 1, maximum: 2001, default: 1 }, status: { enum: ['draft', 'scheduled', 'active', 'closed'] }, reason,
  },
};
requests.$defs.GiveawayUpdate = {
  type: 'object', additionalProperties: false, required: ['reason'],
  properties: {
    title: { type: 'string', minLength: 1, maxLength: 120 }, rewardAmount: { type: 'integer', minimum: 0, maximum: 1000000000 },
    cosmeticId: { type: 'string', maxLength: 80 }, startsAt: { type: 'string', format: 'date-time' }, endsAt: { type: 'string', format: 'date-time' },
    maxWinners: { type: 'integer', minimum: 1, maximum: 1000 }, maxEntries: { type: 'integer', minimum: 1, maximum: 10000 },
    minimumVerifiedLevel: { type: 'integer', minimum: 1, maximum: 2001 }, status: { enum: ['draft', 'scheduled', 'active', 'cancelled'] }, reason,
  }, anyOf: ['title', 'rewardAmount', 'cosmeticId', 'startsAt', 'endsAt', 'maxWinners', 'maxEntries', 'minimumVerifiedLevel', 'status'].map((key) => ({ required: [key] })),
};

const newPermissions = [
  ['arrows.health.read', 'Read protected API health diagnostics.'],
  ['arrows.purchases.manage', 'Retry failed Google Play purchase finalization with a reason.'],
  ['arrows.gameplay.read', 'Read gameplay risk signals.'],
  ['arrows.gameplay.manage', 'Review a gameplay risk signal with a reason.'],
  ['arrows.achievements.read', 'Read achievement definitions.'],
  ['arrows.achievements.manage', 'Create or update achievement definitions with a reason.'],
  ['arrows.analytics.read', 'Read consented, minimized analytics summaries.'],
  ['arrows.giveaways.read', 'Read giveaway configuration and participant lists.'],
  ['arrows.giveaways.manage', 'Create, update, cancel, and draw giveaways with a reason.'],
];
const permissionIds = new Set(permissions.permissions.map((item) => item.id));
for (const [id, description] of newPermissions) if (!permissionIds.has(id)) permissions.permissions.push({ id, description });

const operations = [
  ['/health/diagnostics', 'get', 'readHealthDiagnostics', 'Read protected runtime health and job diagnostics.', 'arrows.health.read', null],
  ['/purchases/fulfillment', 'get', 'listPurchaseFulfillment', 'List purchase finalization jobs.', 'arrows.purchases.read', null],
  ['/purchases/refunds', 'get', 'listVoidedPurchases', 'List Google Play voided purchase records.', 'arrows.purchases.read', null],
  ['/purchases/notifications', 'get', 'listPlayNotifications', 'List processed Google Play notifications.', 'arrows.purchases.read', null],
  ['/purchases/fulfillment/{id}/retry', 'post', 'retryPurchaseFulfillment', 'Retry a failed purchase finalization job.', 'arrows.purchases.manage', 'ReasonRequest'],
  ['/gameplay/risk', 'get', 'listGameplayRiskSignals', 'List gameplay risk signals for review.', 'arrows.gameplay.read', null],
  ['/gameplay/risk/{id}/review', 'patch', 'reviewGameplayRiskSignal', 'Review a gameplay risk signal.', 'arrows.gameplay.manage', 'ReasonRequest'],
  ['/coin-packages', 'get', 'listCoinPackages', 'Read the coin package catalog.', 'arrows.coins.read', null],
  ['/coin-packages/{productId}', 'patch', 'updateCoinPackage', 'Update an audited coin package value.', 'arrows.coins.manage', 'CoinPackageUpdate'],
  ['/configuration/draft', 'get', 'getConfigurationDraft', 'Read the pending configuration draft.', 'arrows.config.read', null],
  ['/configuration/draft', 'put', 'saveConfigurationDraft', 'Save a validated configuration draft.', 'arrows.config.manage', 'ConfigurationDraftSave'],
  ['/configuration/draft/publish', 'post', 'publishConfigurationDraft', 'Publish a configuration draft after checking its base version.', 'arrows.config.manage', 'ReasonRequest'],
  ['/configuration/rollback/{version}', 'post', 'rollbackConfiguration', 'Publish a previous validated configuration version.', 'arrows.config.manage', 'ReasonRequest'],
  ['/achievements', 'get', 'listAchievements', 'Read achievement definitions.', 'arrows.achievements.read', null],
  ['/achievements', 'post', 'createAchievement', 'Create an audited achievement definition.', 'arrows.achievements.manage', 'AchievementDefinition'],
  ['/achievements/{achievementId}', 'patch', 'updateAchievement', 'Update an audited achievement definition.', 'arrows.achievements.manage', 'AchievementUpdate'],
  ['/analytics/summary', 'get', 'getAnalyticsSummary', 'Read the consented analytics event summary.', 'arrows.analytics.read', null],
  ['/giveaways', 'get', 'listGiveaways', 'List giveaways with pagination.', 'arrows.giveaways.read', null],
  ['/giveaways', 'post', 'createGiveaway', 'Create an audited giveaway.', 'arrows.giveaways.manage', 'GiveawayCreate'],
  ['/giveaways/{giveawayId}', 'patch', 'updateGiveaway', 'Update giveaway rules or title.', 'arrows.giveaways.manage', 'GiveawayUpdate'],
  ['/giveaways/{giveawayId}/draw', 'post', 'drawGiveaway', 'Select giveaway winners using the recorded server draw algorithm.', 'arrows.giveaways.manage', 'ReasonRequest'],
  ['/giveaways/{giveawayId}/participants', 'get', 'listGiveawayParticipants', 'List giveaway participants with pagination.', 'arrows.giveaways.read', null],
];
openapi.paths['/configuration'].patch['x-requires-reason'] = true;
openapi.paths['/configuration'].patch.requestBody.content['application/json'].schema = { $ref: './schemas/requests.json#/$defs/ConfigurationPublish' };
for (const [path, method] of [['/cosmetics', 'post'], ['/cosmetics/{cosmeticId}', 'patch'], ['/redeem-codes', 'post'], ['/redeem-codes/{codeId}', 'patch'], ['/billing-settings', 'patch']]) openapi.paths[path][method]['x-requires-reason'] = true;
openapi.paths['/billing-settings'].delete['x-requires-reason'] = true;
openapi.paths['/billing-settings'].delete.requestBody = { required: true, content: { 'application/json': { schema: { $ref: './schemas/requests.json#/$defs/ReasonRequest' } } } };
const tags = new Set(openapi.tags.map((item) => item.name));
for (const [name, description] of [['Health', 'Protected health and background job diagnostics.'], ['Purchases', 'Purchase fulfillment and reconciliation.'], ['Gameplay', 'Gameplay risk review.'], ['Achievements', 'Achievement administration.'], ['Analytics', 'Minimized, consented analytics summaries.'], ['Giveaways', 'Giveaway lifecycle and participant operations.']]) {
  if (!tags.has(name)) openapi.tags.push({ name, description });
}
const tagFor = (path) => path.startsWith('/purchases') ? 'Purchases' : path.startsWith('/gameplay') ? 'Gameplay' : path.startsWith('/achievements') ? 'Achievements' : path.startsWith('/analytics') ? 'Analytics' : path.startsWith('/giveaways') ? 'Giveaways' : path.startsWith('/health') ? 'Health' : path.startsWith('/coin-packages') ? 'Wallet' : 'Configuration';
const errorResponse = { $ref: '#/components/responses/Error' };
for (const [path, method, operationId, summary, permission, requestName] of operations) {
  const pathItem = openapi.paths[path] ?? (openapi.paths[path] = {});
  const parameters = [...path.matchAll(/\{([A-Za-z0-9_]+)\}/g)].map((match) => ({ name: match[1], in: 'path', required: true, schema: { type: match[1] === 'version' ? 'integer' : 'string' } }));
  if (parameters.length) pathItem.parameters = [...(pathItem.parameters ?? []), ...parameters.filter((item) => !(pathItem.parameters ?? []).some((old) => old.name === item.name))];
  const requestBody = requestName ? { required: true, content: { 'application/json': { schema: { $ref: `./schemas/requests.json#/$defs/${requestName}` } } } } : undefined;
  const operation = {
    operationId, tags: [tagFor(path)], summary, 'x-kt-permission': permission,
    ...(requestBody ? { 'x-requires-reason': true, requestBody } : {}),
    responses: {
      '200': { $ref: '#/components/responses/Json' }, '400': errorResponse, '401': errorResponse, '403': errorResponse,
      '404': errorResponse, '409': errorResponse, '429': errorResponse, '500': errorResponse,
    },
  };
  pathItem[method] = operation;
}

const caps = await json(capabilityFile);
const replacements = {
  purchases_and_entitlements: { status: 'supported', operations: ['GET /purchases', 'GET /purchases/fulfillment', 'GET /purchases/refunds', 'GET /purchases/notifications', 'POST /purchases/fulfillment/{id}/retry', 'GET /players/{playerId}'], limitations: ['Google Play verification and financial reporting require external provider configuration.'] },
  remote_configuration: { status: 'supported', operations: ['GET|PATCH /configuration', 'GET|PUT /configuration/draft', 'POST /configuration/draft/publish', 'POST /configuration/rollback/{version}'], limitations: ['Client adoption status is not reported.'] },
  coin_package_management: { status: 'supported', operations: ['GET /coin-packages', 'PATCH /coin-packages/{productId}'] },
  achievements_administration: { status: 'supported', operations: ['GET|POST /achievements', 'PATCH /achievements/{achievementId}', 'GET /players/{playerId}'] },
  giveaways: { status: 'supported', operations: ['GET|POST /giveaways', 'PATCH /giveaways/{giveawayId}', 'POST /giveaways/{giveawayId}/draw', 'GET /giveaways/{giveawayId}/participants'] },
  analytics_and_revenue_reporting: { status: 'partial', operations: ['GET /analytics/summary', 'GET /overview'], limitations: ['Analytics only includes minimized events from accounts that opted in; Google Play revenue and AdMob reporting are not configured.'] },
  integration_health: { status: 'supported', operations: ['GET /health/diagnostics', 'GET /overview'], limitations: ['External provider status depends on deployment configuration.'] },
};
caps.contractVersion = '1.1.0';
caps.capabilities = caps.capabilities.map((item) => ({ ...item, ...(replacements[item.id] ?? {}) }));
openapi.info.version = '1.1.0';
openapi.info.description = 'Arrows Admin API contract v1.1.0. Includes health diagnostics, audited coin packages and achievements, configuration drafts and rollback, gameplay risk review, consented analytics, and giveaway operations.';

const typesFile = join(contract, 'types.ts');
let types = await readFile(typesFile, 'utf8');
const missingPermissionTypes = newPermissions.filter(([id]) => !types.includes(`'${id}'`)).map(([id]) => `  | '${id}'`);
if (missingPermissionTypes.length) types = types.replace("  | 'arrows.config.manage';", `  | 'arrows.config.manage'\n${missingPermissionTypes.join('\n')};`);
const routeLines = operations.map(([path, method, operationId, _summary, permission]) => `  | { method: '${method.toUpperCase()}'; path: '${path}'; permission: '${permission}' }`);
const routeEnd = "  | { method: 'DELETE'; path: '/billing-settings'; permission: 'arrows.config.manage' };";
if (!types.includes("path: '/health/diagnostics'")) types = types.replace(routeEnd, `  | { method: 'DELETE'; path: '/billing-settings'; permission: 'arrows.config.manage' }\n${routeLines.join('\n')};`);

const outputFiles = [
  [join(contract, 'openapi.json'), `${JSON.stringify(openapi, null, 2)}\n`],
  [requestFile, `${JSON.stringify(requests, null, 2)}\n`],
  [permissionFile, `${JSON.stringify(permissions, null, 2)}\n`],
  [capabilityFile, `${JSON.stringify(caps, null, 2)}\n`],
  [typesFile, types],
];
if (process.argv.includes('--patch')) {
  const selected = process.argv.find((arg) => arg.startsWith('--only='))?.slice('--only='.length);
  const files = selected ? outputFiles.filter(([path]) => path.endsWith(selected)) : outputFiles;
  let patch = '*** Begin Patch\n';
  for (const [path, nextText] of files) {
    const oldText = await readFile(path, 'utf8');
    const relativePath = path.slice(root.length).replace(/^[/\\]/, '').replaceAll('\\', '/');
    patch += `*** Update File: ${relativePath}\n@@\n${oldText.trimEnd().split(/\r?\n/).map((line) => `-${line}`).join('\n')}\n${nextText.trimEnd().split(/\r?\n/).map((line) => `+${line}`).join('\n')}\n`;
  }
  console.log(`${patch}*** End Patch`);
} else {
  await Promise.all(outputFiles.map(([path, contents]) => writeFile(path, contents, 'utf8')));
  console.log(`Synchronized ${operations.length} additional Admin operations and ${newPermissions.length} permissions.`);
}
