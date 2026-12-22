/**
 * Client render smoke test: evaluates client.js with a tiny React stub, then
 * renders the MCP tab (empty and populated), the skills tab (empty, populated,
 * install form, install result), the editor, and the shell. It catches missing hooks, bad element
 * types, and dictionary lookups that only fail at render time. No fetch is
 * performed because the effects are stubbed.
 *
 * Run with: node test/client.render.test.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

let source = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
assert.match(source, /return \{\n      inject: \['slots', 'locale'\]/);
source = source.replace(
  "    return {\n      inject: ['slots', 'locale'],",
  '    window.__mcpTest = { McpTab, SkillsTab, Editor, Panel, MoreMenu };\n    return {\n      inject: [\'slots\', \'locale\'],',
);

let spec = null;
const downloads = [];
const blobs = [];
const windowStub = {
  __ModuleLoader__: { load(next) { spec = next; } },
  atob: (value) => Buffer.from(value, 'base64').toString('binary'),
  confirm: () => true,
};
const documentStub = {
  body: { appendChild() {} },
  createElement(tagName) {
    return {
      tagName,
      style: {},
      click() { downloads.push({ download: this.download, href: this.href }); },
      remove() {},
    };
  },
};
class FakeBlob {
  constructor(parts, options = {}) {
    this.parts = parts;
    this.type = options.type;
    this.size = parts[0] ? parts[0].length : 0;
    blobs.push(this);
  }
}
const URLStub = {
  createObjectURL() { return 'blob:test-archive'; },
  revokeObjectURL() {},
};

let hookIndex = 0;
const requests = [];
const stateUpdates = [];
let fetchFailure = null;
const zipPayload = {
  ok: true,
  filename: 'doc-coauthoring.zip',
  fileCount: 2,
  bytes: 6,
  base64: Buffer.from('PKtest').toString('base64'),
};
const React = {
  createElement: (type, props, ...children) => ({ type, props, children }),
  Fragment: Symbol('Fragment'),
  hookStates: {},
  useState(initial) {
    const index = hookIndex;
    const value = hookIndex === 0 && React.firstState !== undefined
      ? React.firstState
      : Object.hasOwn(React.hookStates, hookIndex)
        ? React.hookStates[hookIndex]
        : (typeof initial === 'function' ? initial() : initial);
    hookIndex += 1;
    return [value, (next) => stateUpdates.push({ index, value: next })];
  },
  useEffect: () => {},
  useCallback: (fn) => fn,
  useMemo: (fn) => fn(),
  useRef: (value) => ({ current: value }),
};

runInNewContext(source, {
  window: windowStub,
  document: documentStub,
  URL: URLStub,
  Blob: FakeBlob,
  setTimeout: (callback) => { callback(); return 0; },
  console,
  fetch: async (url, init) => {
    let request = null;
    try {
      request = JSON.parse(init.body);
      requests.push(request);
    } catch {
      /* keep the render test focused on the visible tree */
    }
    if (fetchFailure && request && request.op === fetchFailure.op) {
      return { ok: false, json: async () => ({ ok: false, error: fetchFailure.error }) };
    }
    if (request && request.op === 'skill-zip') {
      return { ok: true, json: async () => zipPayload };
    }
    return { ok: true, json: async () => ({ ok: true }) };
  },
});
assert.ok(spec, 'client.js must call window.__ModuleLoader__.load');
const module = spec.factory((name) => {
  if (name === 'react') return React;
  throw new Error(`unexpected require: ${name}`);
});
assert.deepEqual([...module.inject].sort(), ['locale', 'slots']);

const components = windowStub.__mcpTest;
assert.ok(components, 'test hook must be installed');
const { McpTab, SkillsTab, Editor, Panel, MoreMenu } = components;
const zh = JSON.parse(readFileSync(new URL('../i18n/zh.json', import.meta.url), 'utf8')).client;
const en = JSON.parse(readFileSync(new URL('../i18n/en.json', import.meta.url), 'utf8')).client;
const t = (key) => key;

assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort(), 'both UI locales must define the same keys')
assert.ok(Object.values(zh).every((value) => typeof value === 'string'));
assert.ok(Object.values(en).every((value) => typeof value === 'string'));
const translateTest = (dict, key, params = {}) =>
  dict[key].replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match))
const translateFor = (dict) => (key, params = {}) => translateTest(dict, key, params)
assert.equal(translateTest(zh, 'skillsCount', { n: 3 }), '3 个');
assert.equal(translateTest(en, 'toolsCount', { n: 2 }), 'Tools: 2');
assert.equal(translateTest(zh, 'skillToggledOn', { name: 'demo' }), '已启用 demo');
assert.equal(translateTest(en, 'confirmDeleteSkill', { name: 'demo' }), 'Delete the skill "demo"? This removes its file or directory from disk.');
assert.equal(zh.nav, '技能与MCP');
assert.equal(en.nav, 'Skills & MCP');

function render(Component, state, props = {}, hookStates = {}) {
  hookIndex = 0;
  stateUpdates.length = 0;
  React.firstState = state;
  React.hookStates = hookStates;
  const tree = Component({ t, ...props });
  React.firstState = undefined;
  React.hookStates = {};
  return tree;
}

function allMenus(node, out = []) {
  if (Array.isArray(node)) {
    for (const child of node) allMenus(child, out);
    return out;
  }
  if (!node || typeof node !== 'object') return out;
  if (node.type === MoreMenu) out.push(node);
  for (const child of Array.isArray(node.children) ? node.children : []) allMenus(child, out);
  return out;
}

function hasType(node, type) {
  if (Array.isArray(node)) return node.some((child) => hasType(child, type));
  if (!node || typeof node !== 'object') return false;
  if (node.type === type) return true;
  return hasType(Array.isArray(node.children) ? node.children : [], type);
}

function findButton(node, predicate) {
  if (!node || typeof node !== 'object') return null;
  if (node.type === 'button' && predicate(node)) return node;
  for (const child of Array.isArray(node.children) ? node.children : []) {
    const found = findButton(child, predicate);
    if (found) return found;
  }
  return null;
}

function allButtons(node, out = []) {
  if (Array.isArray(node)) {
    for (const child of node) allButtons(child, out);
    return out;
  }
  if (!node || typeof node !== 'object') return out;
  if (node.type === 'button') out.push(node);
  for (const child of Array.isArray(node.children) ? node.children : []) allButtons(child, out);
  return out;
}

const panel = render(Panel, undefined);
assert.equal(panel.type, 'div');
assert.equal(panel.props.className, 'msp-page');
{
  const buttons = allButtons(panel);
  const skillTab = buttons.find((node) => node.props.role === 'tab' && JSON.stringify(node.children).includes('skillNav'));
  const mcpTab = buttons.find((node) => node.props.role === 'tab' && JSON.stringify(node.children).includes('mcpNav'));
  assert.ok(skillTab && mcpTab);
  assert.equal(skillTab.props['aria-selected'], 'true', 'the Skills tab is selected by default');
  assert.equal(mcpTab.props['aria-selected'], 'false');
  assert.ok(hasType(panel, SkillsTab), 'the Skills tab content renders by default');
  assert.ok(!hasType(panel, McpTab), 'the MCP tab content is not the initial view');
}

const mcpEmpty = render(McpTab, null);
assert.equal(mcpEmpty.type, 'div');
assert.ok(JSON.stringify(mcpEmpty).includes('mcpSubtitle'));

const state = {
  profile: {
    layer: 'profile',
    path: '/tmp/profile.yml',
    editable: true,
    manager: [{
      serverName: 'context7',
      entry: { transport: 'stdio', command: 'npx', args: ['-y', 'context7'] },
      enabled: true,
      oauth: false,
      status: { state: 'connected', toolCount: 2 },
    }],
    serverRows: [{
      id: 'mcp-server-internal',
      serverName: 'internal',
      transport: 'streamable-http',
      endpoint: 'https://mcp.example.test/mcp',
      disabled: false,
      oauth: true,
      status: { state: 'connected', toolCount: 1 },
    }],
    rows: [{
      id: 'mcp-rea',
      serverName: 'rea',
      transport: 'stdio',
      endpoint: 'npx rea mcp',
      disabled: false,
    }],
  },
  home: {
    layer: 'home',
    path: '/tmp/home.yml',
    editable: true,
    global: true,
    manager: [],
    serverRows: [],
    rows: [{
      id: 'mcp-home',
      serverName: 'home',
      transport: 'stdio',
      endpoint: 'echo',
      disabled: false,
    }],
  },
  others: [{
    kind: 'managed',
    name: 'inherited',
    configured: true,
    source: 'bundle',
    status: { state: 'reconnecting', attempt: 1, maxAttempts: 10, lastError: 'timeout' },
  }, {
    kind: 'managed',
    name: 'preset-github',
    serverName: 'preset-github',
    source: 'preset',
    preset: 'demo-preset',
    presetName: 'Demo Preset',
    transport: 'streamable-http',
    endpoint: 'https://preset.example.test/mcp',
  }],
  services: { manager: true, skills: true, configEditor: true, scopes: true },
  profileName: 'desktop',
};
const mcp = render(McpTab, state);
const mcpText = JSON.stringify(mcp);
assert.ok(mcpText.includes('mcpHelpLabel'));
assert.ok(mcpText.includes('mcpHelpManaged'));
assert.ok(mcpText.includes('mcpHelpIndependent'));
{
  const zhText = JSON.stringify(render(McpTab, state, { t: translateFor(zh) }));
  assert.ok(zhText.includes(zh.mcpHelpLabel));
  assert.ok(zhText.includes(zh.mcpHelpManaged));
  assert.ok(zhText.includes('Tools: 1') === false);
  assert.ok(zhText.includes('1 个工具'));
  const enText = JSON.stringify(render(McpTab, state, { t: translateFor(en) }));
  assert.ok(enText.includes(en.mcpHelpLabel));
  assert.ok(enText.includes(en.mcpHelpManaged));
  assert.ok(enText.includes('Tools: 1'));
}
assert.ok(mcpText.includes('context7'));
assert.ok(mcpText.includes('msp-server') || mcpText.includes('internal'));
assert.ok(mcpText.includes('rea'));
assert.ok(mcpText.includes('inherited'));
assert.ok(mcpText.includes('globalTag'));
assert.ok(mcpText.includes('globalNote'));
assert.ok(mcpText.includes('mcp-home'));
assert.ok(mcpText.includes('preset-github'));
assert.ok(mcpText.includes('sourcePreset'));
assert.ok(mcpText.includes('presetLabel'));

const toggleState = {
  ...state,
  profile: {
    ...state.profile,
    manager: [],
    serverRows: [],
    rows: [{
      id: 'mcp-rea',
      serverName: 'rea',
      transport: 'stdio',
      endpoint: 'npx rea mcp',
      disabled: true,
    }],
  },
  home: { ...state.home, manager: [], serverRows: [], rows: [], editable: false },
  others: [],
};
const toggleTree = render(McpTab, toggleState);
const enableButton = findButton(toggleTree, (node) => Array.isArray(node.children) && node.children.includes('enable'));
assert.ok(enableButton, 'a disabled standalone client row should show the enable button');
requests.length = 0;
await enableButton.props.onClick();
const enableCall = requests.find((request) => request.op === 'row-toggle');
assert.ok(enableCall);
assert.equal(enableCall.args.id, 'mcp-rea');
assert.equal(enableCall.args.enabled, true);

const disableState = {
  ...toggleState,
  profile: {
    ...toggleState.profile,
    rows: [{ ...toggleState.profile.rows[0], disabled: false }],
  },
};
const disableTree = render(McpTab, disableState);
const disableButton = findButton(disableTree, (node) => Array.isArray(node.children) && node.children.includes('disable'));
assert.ok(disableButton, 'an enabled standalone client row should show the disable button');
requests.length = 0;
await disableButton.props.onClick();
const disableCall = requests.find((request) => request.op === 'row-toggle');
assert.ok(disableCall);
assert.equal(disableCall.args.enabled, false);

const skillsEmpty = render(SkillsTab, null);
assert.equal(skillsEmpty.type, 'div');
assert.ok(JSON.stringify(skillsEmpty).includes('skillSubtitle'));
assert.ok(JSON.stringify(skillsEmpty).includes('installSkill'));

const skillsData = {
  skills: [
    { name: 'doc-coauthoring', description: 'docs', whenToUse: 'write docs', path: '/tmp/doc.md', root: 'user-dsh', rootPath: '/tmp', disabled: false, readOnly: false },
    { name: 'bundled-skill', description: 'bundled', path: '/bundled/b.md', root: 'bundled', rootPath: '/bundled', disabled: false, readOnly: true },
    { name: 'registry-skill', description: 'registry', provider: 'dsh-office', path: '', root: 'dsh-office', disabled: true, readOnly: true },
  ],
  registryAvailable: true,
  registryComplete: true,
};
const skills = render(SkillsTab, skillsData);
const skillsText = JSON.stringify(skills);
assert.ok(skillsText.includes('doc-coauthoring'));
assert.ok(skillsText.includes('bundled-skill'));
assert.ok(skillsText.includes('registry-skill'));
assert.ok(!allButtons(skills).some((node) => node.children.includes('skillOpenDir')));
assert.ok(!allButtons(skills).some((node) => node.children.includes('skillZip')));

const menus = allMenus(skills);
assert.equal(menus.length, 3, 'every skill row has an overflow menu');
const openedMenus = menus.map((menu) => render(menu.type, true, menu.props));
const menuOpenButtons = openedMenus.map((tree) =>
  allButtons(tree).find((node) => node.children.includes('skillOpenDir')));
const menuZipButtons = openedMenus.map((tree) =>
  allButtons(tree).find((node) => node.children.includes('skillZip')));
assert.equal(menuOpenButtons.length, 3);
assert.equal(menuZipButtons.length, 3);
assert.deepEqual(menuOpenButtons.map((node) => !!node.props.disabled), [false, false, true]);
assert.deepEqual(menuZipButtons.map((node) => !!node.props.disabled), [false, false, true]);
assert.ok(allButtons(openedMenus[0]).some((node) => node.children.includes('deleteSkill')));
assert.ok(!allButtons(openedMenus[1]).some((node) => node.children.includes('deleteSkill')));
assert.ok(!allButtons(openedMenus[2]).some((node) => node.children.includes('deleteSkill')));

requests.length = 0;
stateUpdates.length = 0;
await new Promise((resolve) => setImmediate(resolve));
stateUpdates.length = 0;
await menuOpenButtons[0].props.onClick();
const openDirCall = requests.find((request) => request.op === 'skill-open-dir');
assert.ok(openDirCall);
assert.equal(openDirCall.args.path, '/tmp/doc.md');
assert.equal(openDirCall.args.cwd, '');
assert.equal(stateUpdates.filter((update) => update.index === 2 && update.value).length, 0,
  'a successful folder open does not show a notice');

requests.length = 0;
downloads.length = 0;
blobs.length = 0;
stateUpdates.length = 0;
await menuZipButtons[0].props.onClick();
const zipCall = requests.find((request) => request.op === 'skill-zip');
assert.ok(zipCall);
assert.equal(zipCall.args.path, '/tmp/doc.md');
assert.equal(zipCall.args.cwd, '');
assert.equal(downloads.length, 1, 'a successful ZIP response triggers one browser download');
assert.equal(downloads[0].download, 'doc-coauthoring.zip');
assert.equal(downloads[0].href, 'blob:test-archive');
assert.equal(blobs.length, 1);
assert.equal(blobs[0].type, 'application/zip');
assert.equal(blobs[0].size, 6);
assert.equal(Buffer.from(blobs[0].parts[0]).toString('utf8'), 'PKtest');
assert.equal(stateUpdates.filter((update) => update.index === 2 && update.value).length, 0,
  'a successful ZIP does not show a notice');

fetchFailure = { op: 'skill-zip', error: 'zip could not be created' };
requests.length = 0;
downloads.length = 0;
stateUpdates.length = 0;
await menuZipButtons[0].props.onClick();
assert.ok(stateUpdates.some((update) => update.index === 1 && update.value === 'zip could not be created'),
  'a failed ZIP still shows an error');
assert.equal(downloads.length, 0);
fetchFailure = null;

const zipBusyTree = render(SkillsTab, skillsData, {}, { 3: true, 9: '/tmp/doc.md' });
const zipBusyMenu = allMenus(zipBusyTree)[0];
assert.equal(zipBusyMenu.props.busy, true);
assert.equal(zipBusyMenu.props.busyLabel, 'skillZipping');
assert.equal(zipBusyMenu.props.disabled, true);
const zipBusyTrigger = findButton(render(MoreMenu, false, zipBusyMenu.props),
  (node) => node.props.className === 'msp-btn msp-moreBtn');
assert.ok(zipBusyTrigger, 'the row being packaged shows a spinner in its overflow trigger');
assert.equal(zipBusyTrigger.props.disabled, true);
assert.equal(zipBusyTrigger.props['aria-label'], 'skillZipping');
assert.ok(JSON.stringify(zipBusyTrigger).includes('msp-btnSpin'));

const openBusyTree = render(SkillsTab, skillsData, {}, { 3: true, 10: '/tmp/doc.md' });
const openBusyMenu = allMenus(openBusyTree)[0];
assert.equal(openBusyMenu.props.busy, true);
assert.equal(openBusyMenu.props.busyLabel, 'skillOpening');
assert.equal(openBusyMenu.props.disabled, true);

const asarSkillsData = {
  ...skillsData,
  skills: [{
    name: 'bundled-in-app',
    description: 'bundled in the application package',
    path: '/Applications/Test.app/Contents/Resources/app.asar/dsh/skills/demo/SKILL.md',
    root: 'bundled',
    rootPath: '/Applications/Test.app/Contents/Resources/app.asar/dsh/skills',
    disabled: false,
    readOnly: true,
  }],
};
const asarTree = render(SkillsTab, asarSkillsData);
const asarMenuTree = render(allMenus(asarTree)[0].type, true, allMenus(asarTree)[0].props);
const asarOpenButton = allButtons(asarMenuTree).find((node) => node.children.includes('skillOpenDir'));
const asarZipButton = allButtons(asarMenuTree).find((node) => node.children.includes('skillZip'));
assert.equal(asarOpenButton.props.disabled, true, 'an app.asar skill cannot open a file-manager folder');
assert.equal(asarOpenButton.props.title, 'skillInternalPath');
assert.equal(asarZipButton.props.disabled, false, 'an app.asar skill can still be packaged');

const noticeTree = render(SkillsTab, skillsData, {}, { 2: 'zip ready' });
assert.ok(JSON.stringify(noticeTree).includes('msp-statusDock'));
assert.match(source, /\.msp-statusDock \{ position: sticky; top: 0;/);
assert.match(source, /\.msp-list \{[^}]*overflow: visible;/);

const installerFormState = {
  mode: 'url',
  files: [],
  url: '',
  busy: false,
  notice: '',
  error: '',
  result: null,
  done: false,
  success: false,
  detailsOpen: false,
};
const installFormTree = render(SkillsTab, skillsData, {}, { 8: installerFormState });
const installFormText = JSON.stringify(installFormTree);
assert.equal((installFormText.match(/"type":"radio"/g) || []).length, 3);
assert.ok(installFormText.includes('installUrl'));
assert.ok(installFormText.includes('installDirectory'));
assert.ok(installFormText.includes('installArchive'));
assert.ok(!installFormText.includes('installPath'));

const installDirectoryTree = render(SkillsTab, skillsData, {}, {
  8: {
    ...installerFormState,
    mode: 'directory',
    files: [{ name: 'SKILL.md', webkitRelativePath: 'my-skill/SKILL.md' }],
  },
});
const installDirectoryText = JSON.stringify(installDirectoryTree);
assert.ok(installDirectoryText.includes('my-skill'));
assert.ok(installDirectoryText.includes('installSelected'));
assert.ok(!installDirectoryText.includes('installFileCount'));

const installResultState = {
  ...installerFormState,
  done: true,
  success: true,
  result: {
    output: 'installed /tmp/skill',
    path: '/Users/lijun/.dsh/skills/demo-skill',
    description: 'A concise demo skill.',
  },
};
const installResultTree = render(SkillsTab, skillsData, {}, { 8: installResultState });
const installResultText = JSON.stringify(installResultTree);
assert.ok(installResultText.includes('installDone'));
assert.ok(installResultText.includes('installShowDetails'));
assert.ok(installResultText.includes('installAnother'));
assert.ok(installResultText.includes('installClose'));
assert.ok(installResultText.includes('installPathLabel'));
assert.ok(installResultText.includes('/Users/lijun/.dsh/skills/demo-skill'));
assert.ok(installResultText.includes('installDescriptionLabel'));
assert.ok(installResultText.includes('A concise demo skill.'));
assert.ok(!installResultText.includes('installStart'));
assert.ok(!installResultText.includes('installed /tmp/skill'));

const installOpenTree = render(SkillsTab, skillsData, {}, {
  8: { ...installResultState, detailsOpen: true },
});
assert.ok(JSON.stringify(installOpenTree).includes('installed /tmp/skill'));
assert.ok(JSON.stringify(installOpenTree).includes('installHideDetails'));

const editor = render(Editor, undefined, {
  editor: { kind: 'manager', entry: { serverName: 'demo', entry: { transport: 'stdio', command: 'echo' } } },
  onCancel: () => {},
  run: () => Promise.resolve(null),
});
assert.equal(editor.type, 'div');
assert.equal(editor.props.className, 'msp-editor');
assert.ok(JSON.stringify(editor).includes('demo'));
assert.ok(JSON.stringify(editor).includes('configLabel'));

const rowEditor = render(Editor, undefined, {
  editor: { kind: 'row', entry: { id: 'mcp-demo', config: { serverName: 'demo', transport: 'stdio', command: 'echo' } } },
  onCancel: () => {},
  run: () => Promise.resolve(null),
});
assert.equal(rowEditor.type, 'div');
assert.ok(JSON.stringify(rowEditor).includes('demo'));

const globalEditor = render(Editor, undefined, {
  editor: { kind: 'manager-new', entry: null, scope: 'home' },
  allowGlobal: true,
  onCancel: () => {},
  run: () => Promise.resolve(null),
});
assert.equal(globalEditor.type, 'div');
assert.ok(JSON.stringify(globalEditor).includes('scopeLabel'));
assert.ok(JSON.stringify(globalEditor).includes('globalManagerNote'));

console.log('ok   client renders populated MCP/skills tabs, install form/result, and editor kinds');
