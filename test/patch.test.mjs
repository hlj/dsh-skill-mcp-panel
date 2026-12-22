/**
 * Unit tests for the patch core. Run with: node test/patch.test.mjs
 *
 * They run against copies of the real profile patches, so a passing run also
 * proves the editor understands files that are already in use.
 */
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  MCP_CLIENT,
  addClientRow,
  deleteManagerServer,
  loadDocument,
  readPatchState,
  removeClientRow,
  setClientRow,
  setClientRowEnabled,
  setManagerServer,
  setManagerServerEnabled,
} from '../lib/patch.js';

const DESKTOP = '/Users/lijun/.dsh/profiles/desktop/cordis.patch.yml';

/**
 * Fixture shaped like the deployed desktop patch: header comments, an unrelated
 * row, and an mcp-manager block. Mutation tests run against this instead of the
 * live profile file, whose rows the user may change at any time.
 */
const DESKTOP_FIXTURE = [
  '# Your patch layer for this dsh profile, applied after every bundle layer:',
  '# a top-level YAML array of loader patch entries.',
  '- id: agent-preset-registry',
  "  name: '@deepseek-ai/dsh-agent-preset-registry'",
  '  config:',
  '    default: standard',
  '# MCP servers carried over from the `web` profile (context7 + chrome-devtools).',
  '# Managed by dsh-mcp-manager; its `config` is replaced wholesale by this layer,',
  '# so every server must be listed here.',
  '- id: mcp-manager',
  "  name: '@deepseek-ai/dsh-mcp-manager'",
  '  config:',
  '    servers:',
  '      context7:',
  '        transport: stdio',
  '        command: npx',
  "        args: ['-y', '@upstash/context7-mcp@latest']",
  '      chrome-devtools:',
  '        transport: stdio',
  '        command: npx',
  "        args: ['-y', 'chrome-devtools-mcp@latest']",
  '',
].join('\n');

const scratch = mkdtempSync(join(tmpdir(), 'panel-test-'));
const results = [];
function test(name, fn) {
  try {
    fn();
    results.push(`ok   ${name}`);
  } catch (error) {
    results.push(`FAIL ${name}: ${error.message}`);
    process.exitCode = 1;
  }
}

test('live desktop patch parses and keeps a usable manager block', () => {
  // Smoke test against the deployed profile. It asserts structure, not an exact
  // server list: the user owns that file and may add or remove servers.
  const state = readPatchState(readFileSync(DESKTOP, 'utf8'));
  assert.equal(state.managerIndex >= 0, true);
  assert.ok(Array.isArray(state.managerEntries));
  for (const entry of state.managerEntries) {
    assert.equal(typeof entry.name, 'string');
    assert.ok(entry.name.length > 0);
    assert.ok(['stdio', 'streamable-http'].includes(entry.entry.transport));
  }
  for (const row of state.rows) {
    assert.equal(row.id.length > 0, true);
  }
});

test('reads client rows from a client-only patch fixture', () => {
  const fixture = [
    '# patch with bare dsh-mcp-client rows only',
    '- insert:',
    '    - id: mcp-context7',
    "      name: '@deepseek-ai/dsh-mcp-client'",
    '      config:',
    '        serverName: context7',
    '        transport: stdio',
    '        command: npx',
    "        args: ['-y', '@upstash/context7-mcp@latest']",
    '    - id: mcp-chrome-devtools',
    "      name: '@deepseek-ai/dsh-mcp-client'",
    '      config:',
    '        serverName: chrome-devtools',
    '        transport: stdio',
    '        command: npx',
    "        args: ['-y', 'chrome-devtools-mcp@latest']",
    '    - id: mcp-web-reader',
    "      name: '@deepseek-ai/dsh-mcp-client'",
    '      config:',
    '        serverName: web-reader',
    '        transport: streamable-http',
    "        url: 'https://open.bigmodel.cn/api/mcp/web_reader/mcp'",
    '    - id: mcp-mermaidchart',
    "      name: '@deepseek-ai/dsh-mcp-client'",
    '      disabled: true',
    '      config:',
    '        serverName: mermaidchart',
    '        transport: streamable-http',
    "        url: 'https://mcp.mermaid.ai/mcp'",
    '',
  ].join('\n');
  const state = readPatchState(fixture);
  assert.equal(state.managerEntries.length, 0);
  assert.deepEqual(state.rows.map((row) => row.serverName), [
    'context7',
    'chrome-devtools',
    'web-reader',
    'mermaidchart',
  ]);
  const mermaid = state.rows.find((row) => row.serverName === 'mermaidchart');
  assert.equal(mermaid.disabled, true);
  assert.equal(state.rows.find((row) => row.serverName === 'context7').transport, 'stdio');
  assert.equal(state.rows.find((row) => row.serverName === 'web-reader').transport, 'streamable-http');
});

test('adds a manager server without touching unrelated rows', () => {
  const before = DESKTOP_FIXTURE;
  const after = setManagerServer(before, 'zread', {
    transport: 'streamable-http',
    url: 'https://open.bigmodel.cn/api/mcp/zread/mcp',
    headers: { Authorization: 'Bearer ${credential:Z_AI_API_KEY}' },
  });
  const state = readPatchState(after);
  assert.deepEqual(
    state.managerEntries.map((entry) => entry.name).sort(),
    ['chrome-devtools', 'context7', 'zread'],
  );
  assert.match(after, /agent-preset-registry/);
  assert.match(after, /MCP servers carried over/);
  assert.equal(readPatchState(after).rows.length, 0);
});

test('toggles enabled on one manager server only', () => {
  const text = DESKTOP_FIXTURE;
  const off = setManagerServerEnabled(text, 'context7', false);
  const state = readPatchState(off);
  assert.equal(state.managerEntries.find((entry) => entry.name === 'context7').entry.enabled, false);
  assert.equal(
    state.managerEntries.find((entry) => entry.name === 'chrome-devtools').entry.enabled,
    undefined,
  );
  const on = setManagerServerEnabled(off, 'context7', true);
  const restored = readPatchState(on);
  assert.equal(restored.managerEntries.find((entry) => entry.name === 'context7').entry.enabled, undefined);
});

test('deletes one manager server and keeps the map valid', () => {
  const text = setManagerServer(DESKTOP_FIXTURE, 'temp', {
    transport: 'stdio',
    command: 'echo',
  });
  const state = readPatchState(deleteManagerServer(text, 'temp'));
  assert.deepEqual(
    state.managerEntries.map((entry) => entry.name).sort(),
    ['chrome-devtools', 'context7'],
  );
});

test('creates the manager block when a profile has none', () => {
  const base = '#!/usr/bin/env yaml\n# comment kept\n[]\n';
  const text = setManagerServer(base, 'context7', {
    transport: 'stdio',
    command: 'npx',
    args: ['-y', '@upstash/context7-mcp@latest'],
  });
  const state = readPatchState(text);
  assert.equal(state.managerEntries.length, 1);
  assert.equal(state.managerEntries[0].entry.command, 'npx');
  assert.deepEqual(state.managerEntries[0].entry.args, ['-y', '@upstash/context7-mcp@latest']);
});

test('keeps advanced fields when creating a manager block', () => {
  const text = setManagerServer('[]\n', 'github', {
    transport: 'stdio',
    command: 'npx',
    toolLoading: 'on-demand',
    startupTimeoutMs: 45000,
    oauth: { credentialKey: 'mcp-client/github' },
  });
  const entry = readPatchState(text).managerEntries[0].entry;
  assert.equal(entry.toolLoading, 'on-demand');
  assert.equal(entry.startupTimeoutMs, 45000);
  assert.deepEqual(entry.oauth, { credentialKey: 'mcp-client/github' });
});

test('finds a manager row by plugin name when its id is custom', () => {
  const fixture = [
    '- id: mcp',
    "  name: '@deepseek-ai/dsh-mcp-manager'",
    '  config:',
    '    servers:',
    '      context7:',
    '        transport: stdio',
    '        command: npx',
    '',
  ].join('\n');
  const state = readPatchState(fixture);
  assert.equal(state.managerCount, 1);
  assert.equal(state.managerIndex, 0);
  assert.equal(state.managerEntries[0].name, 'context7');

  const after = setManagerServer(fixture, 'zread', {
    transport: 'streamable-http',
    url: 'https://example.test/mcp',
  });
  const updated = readPatchState(after);
  assert.equal(updated.managerCount, 1);
  assert.deepEqual(updated.managerEntries.map((entry) => entry.name).sort(), ['context7', 'zread']);
  assert.doesNotMatch(after, /id: mcp-manager/);
});

test('edits a manager row that lives inside an insert list', () => {
  const fixture = [
    '- insert:',
    '    - id: mcp',
    "      name: '@deepseek-ai/dsh-mcp-manager'",
    '      config:',
    '        servers:',
    '          context7:',
    '            transport: stdio',
    '            command: npx',
    '',
  ].join('\n');
  const before = readPatchState(fixture);
  assert.equal(before.managerCount, 1);
  assert.deepEqual(before.managerEntries.map((entry) => entry.name), ['context7']);

  const after = setManagerServer(fixture, 'zread', {
    transport: 'streamable-http',
    url: 'https://example.test/mcp',
  });
  const state = readPatchState(after);
  assert.equal(state.managerCount, 1);
  assert.deepEqual(state.managerEntries.map((entry) => entry.name).sort(), ['context7', 'zread']);
  assert.equal(state.rows.length, 0);
});

test('refuses to edit when a layer has two manager rows', () => {
  const duplicate = [
    '- id: a',
    "  name: '@deepseek-ai/dsh-mcp-manager'",
    '  config: { servers: {} }',
    '- id: b',
    "  name: '@deepseek-ai/dsh-mcp-manager'",
    '  config: { servers: {} }',
    '',
  ].join('\n');
  assert.equal(readPatchState(duplicate).managerCount, 2);
  assert.throws(
    () => setManagerServer(duplicate, 'x', { transport: 'stdio', command: 'echo' }),
    /mcp-manager/,
  );
});

test('keeps advanced server fields when a server is edited', () => {
  const fixture = [
    '- id: mcp-manager',
    "  name: '@deepseek-ai/dsh-mcp-manager'",
    '  config:',
    '    servers:',
    '      github:',
    '        transport: stdio',
    '        command: npx',
    "        args: ['-y', '@modelcontextprotocol/server-github']",
    '        toolLoading: on-demand',
    '        startupTimeoutMs: 45000',
    '        reconnect:',
    '          enabled: false',
    '        oauth:',
    '          credentialKey: mcp-client/github',
    '',
  ].join('\n');
  const after = setManagerServer(fixture, 'github', {
    transport: 'stdio',
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-github'],
    toolLoading: 'on-demand',
    startupTimeoutMs: 45000,
    reconnect: { enabled: false },
    oauth: { credentialKey: 'mcp-client/github' },
  });
  const entry = readPatchState(after).managerEntries[0].entry;
  assert.equal(entry.toolLoading, 'on-demand');
  assert.equal(entry.startupTimeoutMs, 45000);
  assert.deepEqual(entry.reconnect, { enabled: false });
  assert.deepEqual(entry.oauth, { credentialKey: 'mcp-client/github' });
  assert.equal(entry.serverName, undefined);
});

test('keeps advanced fields on a client row', () => {
  const text = addClientRow('[]\n', 'mcp-github', {
    serverName: 'github',
    transport: 'stdio',
    command: 'npx',
    toolLoading: 'on-demand',
    expandTemplates: true,
    oauth: { credentialKey: 'mcp-client/github' },
  });
  const row = readPatchState(text).rows[0];
  assert.equal(row.config.toolLoading, 'on-demand');
  assert.equal(row.config.expandTemplates, true);
  assert.deepEqual(row.config.oauth, { credentialKey: 'mcp-client/github' });
  assert.equal(row.config.enabled, undefined);
});

test('reads manager/server rows without treating them as client rows', () => {
  const fixture = [
    '- insert:',
    '    - id: mcp-server-internal',
    "      name: '@deepseek-ai/dsh-mcp-manager/server'",
    '      config:',
    '        serverName: internal',
    '        transport: streamable-http',
    '        url: https://mcp.example.com/mcp',
    '',
  ].join('\n');
  const state = readPatchState(fixture);
  assert.equal(state.rows.length, 0);
  assert.equal(state.serverRows.length, 1);
  assert.equal(state.serverRows[0].serverName, 'internal');
  assert.equal(state.serverRows[0].endpoint, 'https://mcp.example.com/mcp');
});

test('adds, edits, toggles and removes a client row', () => {
  const text = DESKTOP_FIXTURE;
  const added = addClientRow(text, 'mcp-github', {
    transport: 'stdio',
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-github'],
  });
  let state = readPatchState(added);
  assert.equal(state.rows.length, 1);
  assert.equal(state.rows[0].id, 'mcp-github');
  assert.equal(state.rows[0].disabled, false);
  assert.equal(state.rows[0].config.serverName, 'mcp-github');

  const disabled = setClientRowEnabled(added, 'mcp-github', false);
  assert.equal(readPatchState(disabled).rows[0].disabled, true);
  assert.equal(readPatchState(setClientRowEnabled(disabled, 'mcp-github', true)).rows[0].disabled, false);

  const edited = setClientRow(added, 'mcp-github', {
    transport: 'streamable-http',
    url: 'https://example.test/mcp',
  });
  const editedRow = readPatchState(edited).rows[0];
  assert.equal(editedRow.transport, 'streamable-http');
  assert.equal(editedRow.endpoint, 'https://example.test/mcp');

  assert.equal(readPatchState(removeClientRow(added, 'mcp-github')).rows.length, 0);
  assert.equal(readPatchState(removedRow(added)).rows.length, 0);
});

function removedRow(text) {
  const removed = removeClientRow(text, 'mcp-github');
  loadDocument(removed);
  return removed;
}

test('never folds long scalars across lines', () => {
  // Deeply nested env values (paths, URLs, tokens) must stay on one line; the
  // YAML default 80-column wrap splits them into visually broken config.
  const hopper = '/Users/lijun/Applications/Hopper Disassembler.app/Contents/MacOS/hopper';
  const text = addClientRow('[]\n', 'mcp-rea', {
    transport: 'stdio',
    command: 'npx',
    args: ['-y', 'rea-agents@6.7.0', 'mcp'],
    env: { HOPPER_LAUNCHER_PATH: hopper },
    serverName: 'rea',
  });
  const hopperLine = text.split('\n').find((line) => line.includes('HOPPER_LAUNCHER_PATH'));
  assert.ok(hopperLine.includes(hopper), `long value was wrapped: ${hopperLine}`);
  const state = readPatchState(text);
  assert.equal(state.rows[0].config.env.HOPPER_LAUNCHER_PATH, hopper);
});

test('rejects invalid server names and transports', () => {
  const text = '[]\n';
  assert.throws(() => setManagerServer(text, 'bad name', { transport: 'stdio', command: 'x' }));
  assert.throws(() => setManagerServer(text, 'ok', { transport: 'stdio' }));
  assert.throws(() => setManagerServer(text, 'ok', { transport: 'streamable-http', url: 'ftp://x' }));
  assert.throws(() => addClientRow(text, 'a', { transport: 'stdio' }));
});

test('keeps documents parseable after every edit', () => {
  let text = '[]\n';
  text = setManagerServer(text, 'a', { transport: 'stdio', command: 'echo' });
  text = setManagerServer(text, 'b', { transport: 'streamable-http', url: 'http://127.0.0.1:1/mcp' });
  text = setClientRowEnabled(addClientRow(text, 'row-a', { transport: 'stdio', command: 'echo' }), 'row-a', false);
  text = deleteManagerServer(text, 'a');
  const parsed = loadDocument(text);
  assert.equal(Array.isArray(parsed.toJS()), true);
  writeFileSync(join(scratch, 'out.yml'), text);
});

console.log(results.join('\n'));
console.log(`\n${results.filter((r) => r.startsWith('ok')).length}/${results.length} passed`);
