/**
 * Bilingual coverage: Host message tables, localized errors/results, and the
 * exported plugin metadata for both supported languages.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  HOST_MESSAGES,
  localizeError,
  localizeResult,
  localizedError,
  normalizeLocale,
  translate,
} from '../lib/i18n.js';
import { normalizeServerEntry } from '../lib/patch.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));

assert.deepEqual(Object.keys(HOST_MESSAGES.zh).sort(), Object.keys(HOST_MESSAGES.en).sort());
for (const locale of ['zh', 'en']) {
  for (const [key, value] of Object.entries(HOST_MESSAGES[locale])) {
    assert.equal(typeof value, 'string', `${locale}.${key} must be a template string`);
    assert.ok(value.length > 0, `${locale}.${key} must not be empty`);
    const placeholders = [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
    const peer = HOST_MESSAGES[locale === 'zh' ? 'en' : 'zh'][key];
    assert.deepEqual(placeholders, [...peer.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort(),
      `${locale}.${key} and its peer must use the same placeholders`);
  }
}

assert.equal(normalizeLocale('zh-CN'), 'zh');
assert.equal(normalizeLocale('en-US'), 'en');
assert.equal(normalizeLocale('ja'), 'en');
assert.equal(normalizeLocale(undefined), 'en');
assert.equal(translate('zh', 'managerRowsMultiple', { count: 2 }),
  '找到 2 个 mcp-manager 行，请先合并为一个');
assert.equal(translate('en', 'managerRowsMultiple', { count: 2 }),
  'Found 2 mcp-manager rows; merge them into one first');

const coded = localizedError('skillPathMissing');
assert.equal(coded.message, '缺少技能路径');
assert.equal(localizeError(coded, 'en'), 'Missing skill path');
assert.equal(localizeError(coded, 'zh'), '缺少技能路径');

const result = localizeResult({ ok: false, error: 'stub', errorKey: 'zipPathMissing' }, 'en');
assert.equal(result.error, 'This skill has no file path to package');
assert.equal(result.ok, false);

assert.throws(() => normalizeServerEntry(null), (error) => {
  assert.equal(localizeError(error, 'en'), 'Server configuration must be an object');
  assert.equal(localizeError(error, 'zh'), '服务器配置必须是对象');
  return true;
});

for (const locale of ['zh', 'en']) {
  const metadata = readJson(`locale/${locale}.json`).meta;
  assert.ok(metadata.title);
  assert.ok(metadata.description);
  assert.ok(existsSync(join(root, metadata.detail)), `${locale} detail document must exist`);
}
assert.equal(readJson('locale/zh.json').meta.title, '技能与MCP');
assert.equal(readJson('locale/en.json').meta.title, 'Skills & MCP');
assert.equal(readJson('locale/zh.json').meta.detail, 'docs/DETAIL.zh.md');
assert.equal(readJson('locale/en.json').meta.detail, 'docs/DETAIL.md');

const clientSource = readFileSync(join(root, 'client.js'), 'utf8');
const dictionaryStart = clientSource.indexOf('    const zh = {');
const dictionaryEnd = clientSource.indexOf('    const ROOT_LABEL', dictionaryStart);
assert.ok(dictionaryStart > 0 && dictionaryEnd > dictionaryStart);
const codeWithoutDictionaries = clientSource.slice(0, dictionaryStart) + clientSource.slice(dictionaryEnd);
assert.doesNotMatch(codeWithoutDictionaries, /[\u4e00-\u9fff]/,
  'client UI code outside the locale dictionaries must not contain hard-coded Chinese');

console.log('ok   zh/en Host messages, metadata, and client copy are complete');
