import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workspaceRoot = dirname(root);

export function generateLegalNotices() {
  const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const visited = new Set();
  const entries = [];
  function visit(name, parent = root) {
    let base = parent;
    let folder;
    while (base.startsWith(root) || base === workspaceRoot) {
      const candidate = join(base, 'node_modules', name);
      try {
        if (statSync(join(candidate, 'package.json')).isFile()) { folder = candidate; break; }
      } catch { /* Try the parent package's node_modules. */ }
      const next = dirname(base);
      if (next === base) break;
      base = next;
    }
    if (!folder) throw new Error(`Missing runtime dependency: ${name}`);
    if (visited.has(folder)) return;
    visited.add(folder);
    const pkg = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
    const notices = readdirSync(folder).filter((file) => /^(licen[cs]e|notice|copying)([.-]|$)/i.test(file) && statSync(join(folder, file)).isFile());
    if (!notices.length) throw new Error(`No license text found for ${name}`);
    const repository = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url || '';
    entries.push([
      `${pkg.name} ${pkg.version} (${pkg.license || 'See license text'})`,
      repository.replace(/^git\+/, ''),
      ...notices.map((file) => `${file}\n${readFileSync(join(folder, file), 'utf8')}`),
    ].join('\n\n'));
    for (const dependency of Object.keys(pkg.dependencies || {})) visit(dependency, folder);
  }
  for (const dependency of Object.keys(packageJson.dependencies)) visit(dependency);
  entries.sort();
  const purchases = JSON.parse(readFileSync(join(root, 'node_modules/@capgo/native-purchases/package.json'), 'utf8'));
  // AAPT expands .gz assets and strips the suffix. Use .tar so web/native paths stay identical.
  const sourceName = 'native-purchases-source.tar';
  const legalDir = join(root, 'public/legal');
  mkdirSync(legalDir, { recursive: true });
  // Redistribute the exact installed plugin source and executable-form files with its MPL license.
  // No upstream plugin files are modified by this application.
  const sourceFiles = readdirSync(join(root, 'node_modules/@capgo/native-purchases')).filter((file) =>
    ['android', 'ios', 'dist', 'LICENSE', 'package.json', 'Package.swift', 'CapgoNativePurchases.podspec'].includes(file));
  const sourceArchive = join(tmpdir(), `arrows-native-purchases-${process.pid}.tar`);
  const packagedArchive = join(legalDir, sourceName);
  execFileSync('tar', ['-cf', sourceArchive, '-C', join(root, 'node_modules/@capgo/native-purchases'), ...sourceFiles]);
  copyFileSync(sourceArchive, packagedArchive);
  rmSync(sourceArchive, { force: true });
  writeFileSync(join(legalDir, 'third-party-notices.txt'), [
    'ARROWS LOGIC ESCAPE — THIRD-PARTY LEGAL NOTICES',
    'These notices preserve the rights of the respective copyright holders. Third-party licenses apply to their components independently of the game Terms & Conditions.',
    `@capgo/native-purchases is distributed under MPL-2.0. Its exact installed source files are provided offline alongside this notice: ${sourceName}. Upstream source: https://github.com/Cap-go/capacitor-native-purchases (version ${purchases.version}). No changes have been made to these upstream files. You may obtain and use this source under the accompanying MPL-2.0 license.`,
    ...entries,
  ].join('\n\n' + '='.repeat(72) + '\n\n'), 'utf8');
  return { sourceName, count: entries.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = generateLegalNotices();
  console.log(`Bundled notices for ${result.count} runtime packages and ${result.sourceName}.`);
}
