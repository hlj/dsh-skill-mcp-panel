/**
 * HTTP boundary localization: the browser's locale header selects the language
 * for both thrown Host errors and `{ ok: false, errorKey }` results.
 */
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';

import { apply } from '../index.js';

const root = mkdtempSync(join(tmpdir(), 'mcp-panel-http-i18n-'));
const home = join(root, 'home');
const profile = join(root, 'profile');
mkdirSync(home, { recursive: true });
mkdirSync(profile, { recursive: true });
process.env.DSH_HOME = home;
process.env.DSH_PROFILE_DIR = profile;
writeFileSync(join(home, 'cordis.patch.yml'), '[]\n', 'utf8');
writeFileSync(join(profile, 'cordis.patch.yml'), '[]\n', 'utf8');

const routes = new Map();
const tools = new Map();
const ctx = {
  inject(names, callback) {
    if (names[0] === 'webServer') {
      callback({
        get: () => ({
          register(registration) {
            routes.set(registration.path, registration.handler);
            return () => {};
          },
        }),
        effect: (fn) => fn(),
      });
    }
  },
  effect(fn) {
    fn();
  },
  tools: {
    register(tool) {
      tools.set(tool.name, tool);
      return () => {};
    },
  },
};
apply(ctx);
assert.equal(typeof routes.get('/dsh-skill-mcp-panel/api'), 'function');
assert.equal(typeof routes.get('/dsh-mcp-skill-panel/api'), 'function',
  'the pre-rename API path must keep working for already-loaded clients');

function request(op, args, locale, legacy = false) {
  const body = JSON.stringify({ op, args });
  const req = Readable.from([body]);
  req.method = 'POST';
  req.headers = {
    'x-dsh-plugin': legacy ? 'dsh-mcp-skill-panel' : 'dsh-skill-mcp-panel',
    'x-dsh-locale': locale,
  };
  const handler = routes.get(legacy ? '/dsh-mcp-skill-panel/api' : '/dsh-skill-mcp-panel/api');
  return new Promise((resolve, reject) => {
    const res = {
      writeHead(status) {
        this.status = status;
      },
      end(raw) {
        try {
          resolve({ status: this.status, body: JSON.parse(raw) });
        } catch (error) {
          reject(error);
        }
      },
    };
    handler(req, res).catch(reject);
  });
}

{
  const en = await request('manager-set', {
    name: 'demo', entry: { transport: 'stdio' }, scope: 'home',
  }, 'en');
  assert.equal(en.status, 400);
  assert.equal(en.body.error, 'A stdio server requires a command');

  const zh = await request('manager-set', {
    name: 'demo', entry: { transport: 'stdio' }, scope: 'home',
  }, 'zh-CN');
  assert.equal(zh.status, 400);
  assert.equal(zh.body.error, 'stdio 服务器必须有 command');
}

{
  const en = await request('manager-probe', { name: 'missing' }, 'en');
  assert.equal(en.status, 400);
  assert.equal(en.body.error, 'This profile has no mcp-manager');

  const zh = await request('manager-probe', { name: 'missing' }, 'zh');
  assert.equal(zh.status, 400);
  assert.equal(zh.body.error, '当前 profile 没有 mcp-manager');
}

{
  const en = await request('does-not-exist', {}, 'en');
  assert.equal(en.status, 400);
  assert.equal(en.body.error, 'Unknown operation: does-not-exist');

  const zh = await request('does-not-exist', {}, 'zh');
  assert.equal(zh.status, 400);
  assert.equal(zh.body.error, '未知操作：does-not-exist');
}

{
  const state = await request('state', {}, 'en');
  assert.equal(state.status, 200);
  assert.equal(state.body.ok, true);

  const locales = await request('client-locales', {}, 'en');
  assert.equal(locales.status, 200);
  assert.equal(locales.body.dictionaries.zh.nav, '技能与MCP');
  assert.equal(locales.body.dictionaries.en.nav, 'Skills & MCP');

  const legacyState = await request('state', {}, 'zh', true);
  assert.equal(legacyState.status, 200);
  assert.equal(legacyState.body.ok, true);
}

console.log('ok   HTTP errors follow x-dsh-locale for zh and en');
