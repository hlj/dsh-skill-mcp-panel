/**
 * Public package contract: the manifest, bundle patch, module loader id, and
 * repository metadata must agree so `dsh plugin add` can resolve and load it.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parseDocument } from 'yaml';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const clientSource = readFileSync(join(root, 'client.js'), 'utf8');
const bundlePatch = readFileSync(join(root, 'cordis.patch.yml'), 'utf8');

assert.equal(pkg.name, '@hlj/dsh-skill-mcp-panel');
assert.equal(pkg.private, undefined, 'a public package must not be private');
assert.equal(pkg.license, 'MIT');
assert.match(pkg.engines?.dsh ?? '', /^(\^|>=)/, 'the supported DSH range must be declared');
assert.ok(pkg.engines?.node, 'the supported Node.js range must be declared');
assert.equal(pkg.repository?.type, 'git');
assert.match(pkg.repository?.url ?? '', /github\.com\/hlj\/dsh-skill-mcp-panel/);
assert.match(pkg.homepage ?? '', /github\.com\/hlj\/dsh-skill-mcp-panel/);
assert.match(pkg.bugs?.url ?? '', /github\.com\/hlj\/dsh-skill-mcp-panel\/issues/);
assert.equal(pkg.publishConfig?.access, 'public');
assert.equal(pkg.publishConfig?.registry, 'https://registry.npmjs.org/');
assert.ok(Array.isArray(pkg.keywords) && pkg.keywords.includes('dsh-plugin'));

for (const file of [
  'LICENSE',
  'README.md',
  'README.zh.md',
  'CHANGELOG.md',
  'docs/DEVELOPMENT.md',
  'docs/DEVELOPMENT.zh.md',
  'client.js',
  'index.js',
  'cordis.patch.yml',
  'icon.svg',
  '.github/workflows/ci.yml',
]) {
  assert.ok(existsSync(join(root, file)), `${file} must exist`);
}
for (const file of ['index.js', 'lib', 'client.js', 'cordis.patch.yml', 'locale/*.json', 'i18n', 'docs', 'icon.svg']) {
  assert.ok(pkg.files.includes(file), `package files must include ${file}`);
}

assert.ok(clientSource.includes(`id: '${pkg.name}'`), 'the Client loader id must equal the package name');
const document = parseDocument(bundlePatch);
assert.deepEqual(document.errors, []);
const patch = document.toJS();
const rows = patch.flatMap((entry) => entry.insert ?? []);
assert.ok(rows.some((row) => row.name === pkg.name), 'the bundle patch must name the package');

console.log('ok   package manifest, bundle patch, and loader id agree');
