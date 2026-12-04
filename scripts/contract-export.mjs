import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const contractDir = join(repoRoot, 'shared', 'contracts', 'admin', 'v1');
const manifestPath = join(contractDir, 'manifest.json');
const checkOnly = process.argv.includes('--check');
const patchOnly = process.argv.includes('--patch');

async function listFiles(directory) {
  const output = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const absolute = join(directory, entry.name);
    if (entry.isDirectory()) output.push(...await listFiles(absolute));
    else if (entry.name !== 'manifest.json') output.push(absolute);
  }
  return output.sort((a, b) => relative(contractDir, a).localeCompare(relative(contractDir, b)));
}

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

const artifacts = {};
for (const absolute of await listFiles(contractDir)) {
  const path = relative(contractDir, absolute).split(sep).join('/');
  const contents = await readFile(absolute);
  if (path.endsWith('.json')) JSON.parse(contents.toString('utf8'));
  artifacts[path] = { sha256: sha256(contents), size: contents.length };
}

const openapi = JSON.parse(await readFile(join(contractDir, 'openapi.json'), 'utf8'));
const permissions = JSON.parse(await readFile(join(contractDir, 'permissions.json'), 'utf8'));
const vectors = JSON.parse(await readFile(join(contractDir, 'signing-test-vectors.json'), 'utf8'));
const permissionIds = new Set(permissions.permissions.map((entry) => entry.id));
const operations = Object.values(openapi.paths).flatMap((path) => Object.entries(path).filter(([method]) => ['get', 'post', 'patch', 'put', 'delete'].includes(method)).map(([, operation]) => operation));
for (const operation of operations) {
  if (!operation['x-kt-permission'] || !permissionIds.has(operation['x-kt-permission'])) {
    throw new Error(`OpenAPI operation ${operation.operationId} is missing a declared permission.`);
  }
}
for (const vector of vectors.vectors) {
  const bodyText = vector.body === undefined ? '' : JSON.stringify(vector.body);
  const bodyHash = sha256(bodyText);
  const canonical = [vector.keyId, vector.timestamp, vector.nonce, vector.method.toUpperCase(), vector.originalUrl, vector.adminId, vector.permission, vector.app, bodyHash].join('\n');
  const signature = createHmac('sha256', vector.keySecret).update(canonical).digest('hex');
  if (bodyHash !== vector.bodySha256 || canonical !== vector.canonical || !timingSafeEqual(Buffer.from(signature), Buffer.from(vector.signatureHex))) {
    throw new Error(`Signing vector failed: ${vector.name}`);
  }
}

const fileList = Object.entries(artifacts).map(([path, item]) => `${item.sha256}  ${path}\n`).join('');
const manifest = {
  applicationId: 'arrows',
  androidPackage: 'com.arrowslogicescape.game',
  apiVersion: 'v1',
  contractVersion: '1.1.0',
  signingProtocol: 'kt-admin-hmac-v1',
  bundleDirectory: 'shared/contracts/admin/v1',
  files: artifacts,
  sha256: sha256(fileList),
};
const serialized = `${JSON.stringify(manifest, null, 2)}\n`;

if (checkOnly) {
  const current = await readFile(manifestPath, 'utf8').catch(() => '');
  if (current !== serialized) throw new Error('Contract manifest is stale. Run npm run contract:export.');
  console.log(`Contract valid: ${manifest.sha256} (${operations.length} operations, ${Object.keys(artifacts).length} artifacts).`);
} else if (patchOnly) {
  const current = await readFile(manifestPath, 'utf8').catch(() => '');
  const path = relative(repoRoot, manifestPath).split(sep).join('/');
  const oldLines = current.trimEnd().split(/\r?\n/).map((line) => `-${line}`).join('\n');
  const newLines = serialized.trimEnd().split(/\r?\n/).map((line) => `+${line}`).join('\n');
  console.log(`*** Begin Patch\n*** Update File: ${path}\n@@\n${oldLines}\n${newLines}\n*** End Patch`);
} else {
  await writeFile(manifestPath, serialized, 'utf8');
  console.log(`Contract exported to ${relative(repoRoot, contractDir)} (${manifest.sha256}).`);
}
