/**
 * Host-handler wiring test: imports the plugin's `apply()` with a minimal
 * Cordis-like context and calls the registered agent tools. It exercises the
 * file fallback, the ConfigEditor path (inherited servers kept), live statuses,
 * probes, and OAuth actions without starting a real DSH app.
 *
 * Run with: node test/host.test.mjs
 */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { apply } from '../index.js';
import { readPatchState } from '../lib/patch.js';

const root = mkdtempSync(join(tmpdir(), 'mcp-panel-host-'));
const home = join(root, 'home');
const profile = join(root, 'profile');
mkdirSync(home, { recursive: true });
mkdirSync(profile, { recursive: true });
process.env.DSH_HOME = home;
process.env.DSH_PROFILE_DIR = profile;

const profilePatch = join(profile, 'cordis.patch.yml');
const homePatch = join(home, 'cordis.patch.yml');
writeFileSync(homePatch, '[]\n', 'utf8');

const manager = {
  list: () => [{ name: 'inherited', configured: true, status: { state: 'connected', toolCount: 3 } }],
  restart: async () => {},
  probe: async () => ({
    ok: true,
    serverInfo: { name: 'demo', version: '1.0' },
    toolNames: ['ping', 'pong'],
    durationMs: 12,
    closeConfirmed: true,
  }),
  startAuthorization: async () => ({
    id: 'attempt-1',
    phase: 'waiting-browser',
    authorizationUrl: 'https://example.test/auth',
  }),
  cancelAuthorization: async () => {},
  signOut: async () => {},
};

const presetDocument = [
  '- id: mcp-preset-github',
  "  name: '@deepseek-ai/dsh-mcp-client'",
  '  config:',
  '    serverName: preset-github',
  '    transport: streamable-http',
  '    url: https://preset.example.test/mcp',
  '',
].join('\n');

let mountCalls = 0;
const agentPresets = {
  list: async () => [{ id: 'demo-preset', name: 'Demo Preset' }],
  readDocument: async () => ({ agentPreset: 'demo-preset', content: presetDocument }),
  mount: async () => { mountCalls += 1; },
};

const created = [];
const createdAgents = [];
let liveAgent = null;
const agents = {
  get: () => liveAgent,
  resume: async () => { throw new Error('no stored session'); },
  create: async (options) => {
    const ctx = { get: (name) => (name === 'agentPresets' ? agentPresets : undefined) };
    await options.setup(ctx);
    created.push(options);
    const agent = { id: options.sessionId, session: { id: options.sessionId } };
    createdAgents.push(agent);
    liveAgent = agent;
    return {
      agent,
      dispose: async () => {},
    };
  },
};

const titleRenames = [];
const sessionTitle = {
  rename: (session, title) => {
    titleRenames.push({ sessionId: session.id, title });
    return { title };
  },
};

const agentDefaultModel = {
  currentSelection: () => ({ provider: 'deepseek', model: 'flash', reasoningEffort: 'high' }),
};

const installs = [];
const subagents = {
  getProvider: (name) => name === 'spawn'
    ? {
        name: 'spawn',
        capabilities: { agentOptions: false, agentPreset: false, outputSchema: false, depthLimit: false },
        inheritsParentContext: false,
      }
    : undefined,
  startActivation: async (spec) => {
    installs.push(spec);
    const installedDir = join(home, 'skills', 'demo-worker');
    mkdirSync(installedDir, { recursive: true });
    writeFileSync(
      join(installedDir, 'SKILL.md'),
      '---\nname: demo-worker\ndescription: A concise demo skill.\n---\n',
      'utf8',
    );
    return {
      childId: 'child-1',
      name: 'installer',
      result: Promise.resolve({
        output: [{
          type: 'text',
          text: `STATUS: success\nPATH: ${installedDir}\nDESCRIPTION: A concise demo skill.`,
        }],
        stopReason: 'completed',
      }),
      dispose: async () => {},
    };
  },
};

function boot(services = {}) {
  const tools = new Map();
  const ctx = {
    inject(names, callback) {
      const key = names[0];
      if (key === 'mcpManager' && services.manager) {
        callback({ mcpManager: services.manager, effect: () => () => {} });
      } else if (key === 'skills' && services.skills) {
        callback({ skills: services.skills, effect: () => () => {} });
      } else if (key === 'configEditor' && services.configEditor) {
        callback({ configEditor: services.configEditor, effect: () => () => {} });
      } else if (key === 'agentPresets' && services.agentPresets) {
        callback({ agentPresets: services.agentPresets, effect: () => () => {} });
      } else if (key === 'agents' && services.agents) {
        callback({ agents: services.agents, effect: () => () => {} });
      } else if (key === 'subagents' && services.subagents) {
        callback({ subagents: services.subagents, effect: () => () => {} });
      } else if (key === 'agentDefaultModel' && services.agentDefaultModel) {
        callback({ agentDefaultModel: services.agentDefaultModel, effect: () => () => {} });
      } else if (key === 'sessionTitle' && services.sessionTitle) {
        callback({ sessionTitle: services.sessionTitle, effect: () => () => {} });
      } else if (key === 'desktopFiles' && services.desktopFiles) {
        callback({ desktopFiles: services.desktopFiles, effect: () => () => {} });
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
    get() {
      return undefined;
    },
  };
  apply(ctx);
  return tools;
}

async function callApply(tools, op, json) {
  const raw = await tools.get('mcp_panel_apply').execute({ op, json: JSON.stringify(json) });
  return JSON.parse(raw);
}

const fixture = [
  '- id: mcp-manager',
  "  name: '@deepseek-ai/dsh-mcp-manager'",
  '  config:',
  '    servers:',
  '      context7:',
  '        transport: stdio',
  '        command: npx',
  '',
].join('\n');

// ---------------------------------------------------------------- file path
writeFileSync(profilePatch, fixture, 'utf8');
{
  const tools = boot({ manager });
  const result = await callApply(tools, 'manager-set', {
    name: 'zread',
    entry: { transport: 'streamable-http', url: 'https://example.test/mcp' },
  });
  assert.equal(result.ok, true);
  const state = readPatchState(readFileSync(profilePatch, 'utf8'));
  assert.deepEqual(state.managerEntries.map((entry) => entry.name).sort(), ['context7', 'zread']);
  assert.equal(state.managerCount, 1);
}

// ------------------------------------------------------- ConfigEditor path
writeFileSync(profilePatch, '[]\n', 'utf8');
{
  const edits = [];
  const inserts = [];
  const rowEdits = [];
  const configEditor = {
    configuration: () => [
      {
        entry: {
          options: {
            id: 'mcp-manager',
            name: '@deepseek-ai/dsh-mcp-manager',
            config: { servers: { inherited: { transport: 'stdio', command: 'echo' } } },
          },
        },
        inherited: { servers: { inherited: { transport: 'stdio', command: 'echo' } } },
        override: {},
        inserted: false,
      },
      {
        entry: {
          options: {
            id: 'mcp-demo',
            name: '@deepseek-ai/dsh-mcp-client',
            config: { serverName: 'demo', transport: 'stdio', command: 'echo' },
          },
        },
        inherited: {},
        override: {},
        inserted: true,
      },
      {
        entry: {
          options: {
            id: 'mcp-bundle',
            name: '@deepseek-ai/dsh-mcp-client',
            config: { serverName: 'bundle-client', transport: 'stdio', command: 'echo' },
          },
        },
        inherited: {},
        override: {},
        inserted: false,
      },
    ],
    async edit(entry, change) {
      const next = change(entry.options.config, {
        servers: { inherited: { transport: 'stdio', command: 'echo' } },
      });
      edits.push(next);
    },
    async editRow(entry, change) {
      rowEdits.push({ id: entry.options.id, config: change(entry.options.config, {}) });
    },
    async insert(row) {
      inserts.push(row);
    },
  };
  const tools = boot({ manager, configEditor, agentPresets });

  const set = await callApply(tools, 'manager-set', {
    name: 'zread',
    entry: { transport: 'streamable-http', url: 'https://example.test/mcp' },
  });
  assert.equal(set.ok, true);
  assert.equal(edits.length, 1);
  assert.equal(edits[0].servers.inherited.command, 'echo');
  assert.equal(edits[0].servers.zread.url, 'https://example.test/mcp');
  assert.equal(readFileSync(profilePatch, 'utf8'), '[]\n');

  const added = await callApply(tools, 'row-add', {
    id: 'mcp-demo',
    config: { transport: 'stdio', command: 'echo' },
  });
  assert.equal(added.ok, true);
  assert.equal(inserts.length, 1);
  assert.equal(inserts[0].id, 'mcp-demo');
  assert.equal(inserts[0].name, '@deepseek-ai/dsh-mcp-client');

  const edited = await callApply(tools, 'row-set', {
    id: 'mcp-demo',
    config: { serverName: 'demo', transport: 'streamable-http', url: 'https://example.test/mcp' },
  });
  assert.equal(edited.ok, true);
  assert.equal(rowEdits.length, 1);
  assert.equal(rowEdits[0].config.serverName, 'demo');
  assert.equal(rowEdits[0].config.url, 'https://example.test/mcp');

  const probed = await callApply(tools, 'manager-probe', { name: 'inherited' });
  assert.equal(probed.ok, true);
  assert.equal(probed.probe.toolCount, 2);

  const authorized = await callApply(tools, 'manager-authorize', { name: 'inherited' });
  assert.equal(authorized.ok, true);
  assert.equal(authorized.attempt.authorizationUrl, 'https://example.test/auth');

  const text = await tools.get('mcp_panel_state').execute({ includeSkills: false });
  assert.match(text, /other effective servers/);
  assert.match(text, /inherited \(bundle\) status=connected/);
  assert.match(text, /bundle-client \(bundle\) status=unknown/);
  assert.match(text, /preset-github \(preset:Demo Preset\) status=unknown/);
  assert.match(text, /services: manager=true skills=false configEditor=true/);
}

// ------------------------------------------------------------ skill install
{
  const tools = boot({ agents, subagents, sessionTitle, agentDefaultModel });
  const fixedSessionId = '6f0e4b5a-7c1d-4a8e-9b2f-1c3d5e7f9a0b';
  mkdirSync(join(home, 'session-purge', 'trash'), { recursive: true });
  writeFileSync(
    join(home, 'session-purge', 'trash', 't-fixed.json'),
    JSON.stringify({ id: fixedSessionId, status: 'trashed' }),
    'utf8',
  );
  const uploaded = await callApply(tools, 'skill-source', {
    kind: 'archive',
    name: 'demo.zip',
    files: [{ path: 'demo.zip', base64: Buffer.from('hello').toString('base64') }],
  });
  assert.equal(uploaded.ok, true);
  assert.equal(readFileSync(uploaded.path, 'utf8'), 'hello');

  const installed = await callApply(tools, 'skill-install', {
    kind: 'url',
    url: 'https://example.test/skill',
    label: 'demo',
  });
  assert.equal(installed.ok, true);
  assert.match(installed.output, /STATUS: success/);
  assert.equal(installed.path, join(home, 'skills', 'demo-worker'));
  assert.equal(installed.description, 'A concise demo skill.');
  assert.equal(installs.length, 1);
  assert.equal(created.length, 1);
  assert.notEqual(created[0].sessionId, fixedSessionId);
  assert.equal(installs[0].parent, createdAgents[0]);
  assert.equal(created[0].agentOptions.model, 'flash');
  assert.equal(mountCalls, 1);
  assert.equal(titleRenames.length, 1);
  assert.equal(titleRenames[0].title, 'Skills & MCP · Install');
  assert.match(installs[0].prompt[0].text, /https:\/\/example\.test\/skill/);
  assert.match(installs[0].prompt[0].text, /User skill root/);
  assert.match(installs[0].prompt[0].text, /STATUS: success or failed/);

  const again = await callApply(tools, 'skill-install', {
    kind: 'url',
    url: 'https://example.test/second',
    label: 'second',
  });
  assert.equal(again.ok, true);
  assert.equal(created.length, 1);
  assert.equal(installs.length, 2);
  assert.equal(installs[1].parent, createdAgents[0]);

  // Simulate the user deleting the dedicated session in the sidebar.
  liveAgent = null;
  const recreated = await callApply(tools, 'skill-install', {
    kind: 'url',
    url: 'https://example.test/after-delete',
    label: 'after-delete',
  });
  assert.equal(recreated.ok, true);
  assert.equal(created.length, 2);
  assert.equal(installs.length, 3);
  assert.equal(installs[2].parent, createdAgents[1]);
}

// ------------------------------------------------------------- skill delete
{
  const skillDir = join(home, 'skills', 'delete-me');
  mkdirSync(skillDir, { recursive: true });
  writeFileSync(
    join(skillDir, 'SKILL.md'),
    '---\nname: delete-me\ndescription: temporary delete test\n---\n',
    'utf8',
  );
  const tools = boot();
  const deleted = await callApply(tools, 'skill-delete', {
    path: join(skillDir, 'SKILL.md'),
    cwd: process.cwd(),
  });
  assert.equal(deleted.ok, true);
  assert.equal(existsSync(skillDir), false);
  await assert.rejects(
    callApply(tools, 'skill-delete', { path: '/tmp/not-a-managed-skill.md', cwd: process.cwd() }),
    /not inside a manageable skills directory/,
  );
}

// ------------------------------------------- skill open directory and ZIP
{
  const skillDir = join(home, 'skills', 'archive-me');
  mkdirSync(join(skillDir, 'assets'), { recursive: true });
  writeFileSync(
    join(skillDir, 'SKILL.md'),
    '---\nname: archive-me\ndescription: archive fixture\n---\n\n# Archive me\n',
    'utf8',
  );
  writeFileSync(join(skillDir, 'assets', 'note.txt'), 'inside the skill\n', 'utf8');
  const flatPath = join(home, 'skills', 'flat-one.md');
  writeFileSync(flatPath, '---\nname: flat-one\ndescription: flat fixture\n---\n', 'utf8');

  const opens = [];
  const desktopFiles = {
    canOpen: () => true,
    open: async (request, signal) => {
      opens.push({ request, signal });
      return { opened: true };
    },
  };
  const tools = boot({ desktopFiles });

  const opened = await callApply(tools, 'skill-open-dir', {
    path: join(skillDir, 'SKILL.md'),
    cwd: process.cwd(),
  });
  assert.equal(opened.ok, true);
  assert.equal(opened.directory, skillDir);
  assert.equal(opens[0].request.path, skillDir);
  assert.equal(opens[0].request.action, undefined, 'opens the directory itself, not a parent selection');
  assert.ok(opens[0].signal instanceof AbortSignal);

  const openedFlat = await callApply(tools, 'skill-open-dir', {
    path: flatPath,
    cwd: process.cwd(),
  });
  assert.equal(openedFlat.directory, join(home, 'skills'));

  const zipped = await callApply(tools, 'skill-zip', {
    path: join(skillDir, 'SKILL.md'),
    cwd: process.cwd(),
  });
  assert.equal(zipped.ok, true);
  assert.equal(zipped.filename, 'archive-me.zip');
  assert.equal(zipped.fileCount, 2);
  const zipBytes = Buffer.from(zipped.base64, 'base64');
  assert.equal(zipBytes.length, zipped.bytes);
  assert.equal(zipBytes.readUInt32LE(0), 0x04034b50);
  assert.ok(zipBytes.includes(Buffer.from('archive-me/assets/note.txt')));

  await assert.rejects(
    callApply(tools, 'skill-open-dir', { path: join(home, 'not-a-skill'), cwd: process.cwd() }),
    /not in the current skill list/,
  );
  await assert.rejects(
    callApply(tools, 'skill-zip', { path: join(home, 'not-a-skill'), cwd: process.cwd() }),
    /not in the current skill list/,
  );

  const withoutDesktop = boot();
  await assert.rejects(
    callApply(withoutDesktop, 'skill-open-dir', {
      path: join(skillDir, 'SKILL.md'),
      cwd: process.cwd(),
    }),
    /does not provide a local file open service/,
  );

  const blockedDesktop = boot({ desktopFiles: { canOpen: () => false, open: async () => {} } });
  await assert.rejects(
    callApply(blockedDesktop, 'skill-open-dir', {
      path: join(skillDir, 'SKILL.md'),
      cwd: process.cwd(),
    }),
    /cannot open directories in the system file manager/,
  );
}

// --------------------------------------------------------------- global layer
writeFileSync(profilePatch, fixture, 'utf8');
writeFileSync(homePatch, '[]\n', 'utf8');
{
  const tools = boot({ manager });
  const managerAdded = await callApply(tools, 'manager-set', {
    name: 'global-demo',
    entry: { transport: 'stdio', command: 'echo' },
    scope: 'home',
  });
  assert.equal(managerAdded.ok, true);
  assert.equal(managerAdded.scope, 'home');
  const homeState = readPatchState(readFileSync(homePatch, 'utf8'));
  assert.deepEqual(homeState.managerEntries.map((entry) => entry.name), ['global-demo']);
  const profileState = readPatchState(readFileSync(profilePatch, 'utf8'));
  assert.deepEqual(profileState.managerEntries.map((entry) => entry.name), ['context7']);

  const rowAdded = await callApply(tools, 'row-add', {
    id: 'mcp-global',
    config: { transport: 'stdio', command: 'echo' },
    scope: 'home',
  });
  assert.equal(rowAdded.ok, true);
  assert.ok(readPatchState(readFileSync(homePatch, 'utf8')).rows.some((row) => row.id === 'mcp-global'));

  const toggled = await callApply(tools, 'row-toggle', {
    id: 'mcp-global',
    enabled: false,
    scope: 'home',
  });
  assert.equal(toggled.ok, true);
  assert.equal(
    readPatchState(readFileSync(homePatch, 'utf8')).rows.find((row) => row.id === 'mcp-global').disabled,
    true,
  );

  const rowSet = await callApply(tools, 'row-set', {
    id: 'mcp-global',
    config: { transport: 'streamable-http', url: 'https://example.test/mcp' },
    scope: 'home',
  });
  assert.equal(rowSet.ok, true);
  assert.equal(
    readPatchState(readFileSync(homePatch, 'utf8')).rows.find((row) => row.id === 'mcp-global').transport,
    'streamable-http',
  );

  const rowDeleted = await callApply(tools, 'row-delete', { id: 'mcp-global', scope: 'home' });
  assert.equal(rowDeleted.ok, true);
  assert.equal(readPatchState(readFileSync(homePatch, 'utf8')).rows.length, 0);

  const text = await tools.get('mcp_panel_state').execute({ includeSkills: false });
  assert.match(text, /home layer \(global, editable/);
}

// --------------------------------------------------------------- skills path
{
  const skills = {
    snapshot: async () => ({
      skills: [
        {
          name: 'registry-demo',
          description: 'registry skill',
          invocation: { modelInvocable: true, userInvocable: true },
          provider: 'demo-plugin',
          path: '/tmp/registry-demo.md',
        },
      ],
      complete: true,
    }),
  };
  const tools = boot({ skills });
  const text = await tools.get('mcp_panel_state').execute({ includeSkills: true });
  assert.match(text, /registry-demo \(demo-plugin\)/);
  assert.match(text, /services: manager=false skills=true configEditor=false/);
}

// ------------------------------------------------------------- row fallback
writeFileSync(profilePatch, '[]\n', 'utf8');
{
  const tools = boot();
  const added = await callApply(tools, 'row-add', {
    id: 'mcp-local',
    config: { transport: 'stdio', command: 'echo' },
  });
  assert.equal(added.ok, true);
  const state = readPatchState(readFileSync(profilePatch, 'utf8'));
  assert.equal(state.rows.length, 1);
  assert.equal(state.rows[0].id, 'mcp-local');
}

console.log('ok   host handlers cover file fallback, ConfigEditor, status, probe, and OAuth');
