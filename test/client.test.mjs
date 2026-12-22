/**
 * Client-module wiring test: loads client.js the way the module loader does and
 * checks that it registers both settings sections. Run: node test/client.test.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

let source = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
source = source.replace(
  "    return {\n      inject: ['slots', 'locale'],",
  '    window.__mcpTest = { api };\n    return {\n      inject: [\'slots\', \'locale\'],',
);

let spec = null;
const windowStub = {
  __ModuleLoader__: {
    load(next) {
      spec = next;
    },
  },
};
const fetched = [];
const clientLocales = {
  zh: JSON.parse(readFileSync(new URL('../i18n/zh.json', import.meta.url), 'utf8')).client,
  en: JSON.parse(readFileSync(new URL('../i18n/en.json', import.meta.url), 'utf8')).client,
};
runInNewContext(source, {
  window: windowStub,
  console,
  fetch: async (url, init) => {
    const request = JSON.parse(init.body);
    fetched.push({ url, init, op: request.op });
    if (request.op === 'client-locales') {
      return { ok: true, json: async () => ({ ok: true, dictionaries: clientLocales }) };
    }
    return { ok: true, json: async () => ({ ok: true }) };
  },
});

assert.ok(spec, 'client.js must call window.__ModuleLoader__.load');
assert.equal(spec.id, '@hlj/dsh-skill-mcp-panel');

const React = {
  createElement: (type, props, ...children) => ({ type, props, children }),
  useState: (value) => [value, () => {}],
  useEffect: () => {},
  useCallback: (fn) => fn,
  useMemo: (fn) => fn(),
  useRef: (value) => ({ current: value }),
  Fragment: Symbol('Fragment'),
};

const registrations = [];
const registeredLocales = [];
const localeState = { active: 'en' };
let localeSubscriber = null;
const ctx = {
  locale: {
    bind: () => (key) => key,
    register: (ns, dictionaries) => {
      registeredLocales.push({ ns, dictionaries });
      return () => {};
    },
    getLocale: () => localeState,
    subscribe: (fn) => {
      localeSubscriber = fn;
      return () => {};
    },
  },
  slots: {
    inject: (_name, register) => register(),
    register: (options, component) => {
      registrations.push({ options, component });
      return { options, component };
    },
  },
  effect: (fn) => {
    fn();
  },
};

const module = spec.factory((name) => {
  if (name === 'react') return React;
  throw new Error(`unexpected require: ${name}`);
});

assert.deepEqual([...module.inject].sort(), ['locale', 'slots']);
await module.apply(ctx);
assert.equal(fetched[0].op, 'client-locales');
assert.equal(registeredLocales.length, 1);
assert.deepEqual(registeredLocales[0].dictionaries, clientLocales);
await windowStub.__mcpTest.api('state', {});
assert.equal(fetched.at(-1).init.headers['x-dsh-locale'], 'en');
localeState.active = 'zh-CN';
localeSubscriber();
await windowStub.__mcpTest.api('state', {});
assert.equal(fetched.at(-1).init.headers['x-dsh-locale'], 'zh-CN',
  'the API locale header follows the active DSH locale');

const names = registrations.map((entry) => entry.options.name).sort();
assert.deepEqual(names, ['main', 'sidebar.panellist']);

const main = registrations.find((entry) => entry.options.name === 'main');
assert.equal(main.options.key, 'mcp-skill-panel');
assert.equal(typeof main.component, 'function');

const sidebar = registrations.find((entry) => entry.options.name === 'sidebar.panellist');
assert.equal(sidebar.options.id, 'mcp-skill-panel');
assert.equal(typeof sidebar.options.label, 'function');
assert.equal(typeof sidebar.options.order, 'number');
assert.equal(typeof sidebar.component, 'function');

// Render the panel shell once: two tabs must exist before data arrives.
// The registered component may be a thin wrapper, so expand function types.
const expand = (node) => (typeof node.type === 'function' ? expand(node.type(node.props)) : node);
const tree = expand(main.component({ t: (key) => key }));
assert.equal(typeof tree, 'object');
assert.equal(tree.props.className, 'msp-page');
const content = tree.children[0].children[0];
const tabBar = content.children[0];
const tabLabels = tabBar.children.map((tab) => expand(tab).children[0]);
assert.deepEqual(tabLabels, ['skillNav', 'mcpNav']);
assert.equal(tabBar.children[0].props['aria-selected'], 'true');
assert.equal(tabBar.children[1].props['aria-selected'], 'false');
assert.equal(tabBar.children[0].props['data-on'], '1');
assert.equal(tabBar.children[1].props['data-on'], '0');

// The sidebar entry renders an icon at the requested size.
const icon = sidebar.component({ size: 18, active: true });
assert.equal(icon.props.width, 18);
assert.equal(icon.props.height, 18);

console.log('ok   client registers one main panel + one sidebar entry and renders both');
