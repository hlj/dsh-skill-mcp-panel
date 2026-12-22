/**
 * Localization contract: every i18n/<language>.json holds the complete client
 * and Host dictionaries, while locale/<language>.json holds only plugin
 * metadata. Adding another i18n file should require no code changes.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  CLIENT_DICTIONARIES,
  HOST_MESSAGES,
  LOCALE_IDS,
  localizeError,
  localizeResult,
  localizedError,
  normalizeLocale,
  translate,
} from '../lib/i18n.js';
import { normalizeServerEntry } from '../lib/patch.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));
const i18nFiles = readdirSync(join(root, 'i18n'))
  .filter((name) => name.endsWith('.json'))
  .map((name) => name.slice(0, -5))
  .sort();
assert.ok(i18nFiles.includes('en') && i18nFiles.includes('zh'));
assert.deepEqual([...LOCALE_IDS].sort(), i18nFiles);
assert.deepEqual(Object.keys(CLIENT_DICTIONARIES).sort(), i18nFiles);
assert.deepEqual(Object.keys(HOST_MESSAGES).sort(), i18nFiles);

const english = readJson('i18n/en.json');
const englishHostKeys = Object.keys(english.host).sort();
const englishClientKeys = Object.keys(english.client).sort();
for (const id of i18nFiles) {
  const bundle = readJson(`i18n/${id}.json`);
  assert.deepEqual(Object.keys(bundle.client).sort(), englishClientKeys, `${id} client keys must match English`);
  assert.deepEqual(Object.keys(bundle.host).sort(), englishHostKeys, `${id} Host keys must match English`);

  for (const section of ['client', 'host']) {
    for (const [key, value] of Object.entries(bundle[section])) {
      assert.equal(typeof value, 'string', `${id}.${section}.${key} must be a template string`);
      assert.ok(value.length > 0, `${id}.${section}.${key} must not be empty`);
      const placeholders = [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
      const peer = english[section][key];
      assert.deepEqual(placeholders, [...peer.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort(),
        `${id}.${section}.${key} must use the same placeholders as English`);
    }
  }
}

for (const id of ['zh', 'en']) {
  const locale = readJson(`locale/${id}.json`);
  assert.deepEqual(Object.keys(locale), ['meta'], 'locale JSON is reserved for plugin metadata');
  assert.ok(locale.meta.title);
  assert.ok(locale.meta.description);
  assert.ok(existsSync(join(root, locale.meta.detail)), `${id} detail document must exist`);
}
assert.equal(readJson('locale/zh.json').meta.title, '技能与MCP');
assert.equal(readJson('locale/en.json').meta.title, 'Skills & MCP');
assert.equal(readJson('locale/zh.json').meta.detail, 'docs/DETAIL.zh.md');
assert.equal(readJson('locale/en.json').meta.detail, 'docs/DETAIL.md');

assert.equal(normalizeLocale('zh-CN'), 'zh');
assert.equal(normalizeLocale('en-US'), 'en');
assert.equal(normalizeLocale('zz'), 'en');
assert.equal(normalizeLocale(undefined), 'en');
assert.equal(translate('zh', 'managerRowsMultiple', { count: 2 }),
  '找到 2 个 mcp-manager 行，请先合并为一个');
assert.equal(translate('en', 'managerRowsMultiple', { count: 2 }),
  'Found 2 mcp-manager rows; merge them into one first');
assert.equal(CLIENT_DICTIONARIES.zh.nav, '技能与MCP');
assert.equal(CLIENT_DICTIONARIES.en.nav, 'Skills & MCP');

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

const clientSource = readFileSync(join(root, 'client.js'), 'utf8');
assert.doesNotMatch(clientSource, /[\u4e00-\u9fff]/,
  'client UI code must not contain hard-coded Chinese; dictionaries belong in i18n/');

console.log('ok   all locale files carry complete client and Host dictionaries');
