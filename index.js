/**
 * dsh-skill-mcp-panel — Host half.
 *
 * Serves one same-origin JSON API for the browser panel and registers a small
 * set of agent tools that call the same handlers. It understands the MCP
 * configuration styles DSH ships:
 *
 *   * `mcp-manager` — `config.servers.<name>` on the manager row;
 *   * plain `@deepseek-ai/dsh-mcp-client` rows in a patch `insert:` list;
 *   * `@deepseek-ai/dsh-mcp-manager/server` rows (listed read-only here; the
 *     DSH Connectors tab owns their editing).
 *
 * The profile patch is writable; the home patch (`$DSH_HOME/cordis.patch.yml`)
 * outranks it and is listed read-only. When the config editor service is
 * available, manager edits go through it so inherited bundle values survive,
 * the manager is reconciled, and a rejected write is rolled back. Every other
 * write is atomic and preserves comments in the file it edits.
 */
import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, stat, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { parseDocument } from 'yaml';

import {
  MCP_CLIENT,
  MCP_MANAGER,
  MCP_MANAGER_SERVER,
  addClientRow,
  deleteManagerServer,
  normalizeClientRow,
  normalizeServerEntry,
  readPatchState,
  removeClientRow,
  setClientRow,
  setClientRowEnabled,
  setManagerServer,
  setManagerServerEnabled,
} from './lib/patch.js';
import { setSkillModelInvocation } from './lib/skill.js';
import { parseSkillFile, scanSkillRoots, skillRoots } from './lib/roots.js';
import { buildSkillArchive } from './lib/skill-archive.js';
import {
  CLIENT_DICTIONARIES,
  localizeError,
  localizeResult,
  localizedError,
  normalizeLocale,
  translate,
} from './lib/i18n.js';

export const name = 'dsh-skill-mcp-panel';
export const inject = ['timer', 'tools'];

const API_PATH = '/dsh-skill-mcp-panel/api';
const LEGACY_API_PATH = '/dsh-mcp-skill-panel/api';
const GATE = 'dsh-skill-mcp-panel';
const LEGACY_GATE = 'dsh-mcp-skill-panel';
const MAX_BODY = 64 * 1024 * 1024;
const INSTALL_SESSION_ID = '6f0e4b5a-7c1d-4a8e-9b2f-1c3d5e7f9a0b';

/**
 * Local replacement for `defineTool` from `@deepseek-ai/dsh-tools`.
 *
 * That package ships inside the DSH installation (inside `app.asar`), so a
 * plugin installed by `link:` cannot resolve it: Node walks up the real
 * filesystem from this file and never looks inside the App bundle. `defineTool`
 * only flattens the `parameters` map into a JSON Schema and defaults the
 * argument object, so a local copy removes the one import that tied this
 * plugin to a machine-specific path.
 *
 * `ctx.tools.register()` needs exactly: name, parameters (JSON Schema),
 * output.render (a function), and execute.
 */
function tool({ name, description, parameters = {}, output, execute }) {
  const properties = {};
  const required = [];
  for (const [key, spec] of Object.entries(parameters)) {
    const { required: isRequired, ...schema } = spec;
    properties[key] = schema;
    if (isRequired) required.push(key);
  }
  return {
    name,
    description,
    parameters: { type: 'object', properties, ...(required.length > 0 ? { required } : {}) },
    output,
    async execute(args) {
      return execute(args ?? {});
    },
  };
}

const dshHome = () => process.env.DSH_HOME ?? join(homedir(), '.dsh');
const installStatePath = () => join(dshHome(), 'mcp-skill-panel', 'install-session.json');
const installTrashDir = () => join(dshHome(), 'session-purge', 'trash');
const profileDir = () =>
  process.env.DSH_PROFILE_DIR ?? join(dshHome(), 'profiles', process.env.DSH_PROFILE ?? 'desktop');
const profilePatchPath = () => join(profileDir(), 'cordis.patch.yml');
const homePatchPath = () => join(dshHome(), 'cordis.patch.yml');

async function readText(path) {
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    if (error?.code === 'ENOENT') return '';
    throw error;
  }
}

async function writeAtomic(path, text) {
  let target = path;
  try {
    if ((await lstat(path)).isSymbolicLink()) target = await realpath(path);
  } catch {
    /* a missing path is created at the given location */
  }
  const temp = `${target}.mcp-panel.tmp`;
  await writeFile(temp, text, 'utf8');
  await rename(temp, target);
}

const asObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null;

function endpointOf(config) {
  const value = asObject(config) ?? {};
  const transport = value.transport === 'stdio' ? 'stdio' : 'streamable-http';
  if (transport === 'stdio') {
    return [value.command, ...(Array.isArray(value.args) ? value.args : [])].filter(Boolean).join(' ');
  }
  return typeof value.url === 'string' ? value.url : '';
}

function layerState(text, layer, path, editable, locale = 'en') {
  try {
    const parsed = readPatchState(text);
    return {
      global: layer === 'home',
      layer,
      path,
      editable,
      manager: parsed.managerEntries.map(({ name: serverName, entry }) => ({
        serverName,
        entry,
        enabled: entry?.enabled !== false,
        oauth: entry?.oauth !== undefined,
      })),
      rows: parsed.rows.map((row) => ({
        id: row.id,
        serverName: row.serverName,
        transport: row.transport,
        endpoint: row.endpoint,
        disabled: row.disabled,
        oauth: row.oauth,
        config: row.config,
      })),
      serverRows: parsed.serverRows.map((row) => ({
        id: row.id,
        serverName: row.serverName,
        transport: row.transport,
        endpoint: row.endpoint,
        disabled: row.disabled,
        oauth: row.oauth,
        config: row.config,
      })),
      managerCount: parsed.managerCount,
      duplicateManager: parsed.managerCount > 1,
    };
  } catch (error) {
    return {
      global: layer === 'home',
      layer,
      path,
      editable,
      error: localizeError(error, locale),
      manager: [],
      rows: [],
      serverRows: [],
      managerCount: 0,
      duplicateManager: false,
    };
  }
}

export function apply(ctx) {
  /** Live services; all optional so the plugin survives a profile swap. */
  let manager = null;
  let skills = null;
  let configEditor = null;
  let agentPresets = null;
  let agents = null;
  let subagents = null;
  let agentDefaultModel = null;
  let sessionTitle = null;
  let desktopFiles = null;

  ctx.inject(['mcpManager'], (child) => {
    manager = child.mcpManager;
    child.effect(() => () => {
      manager = null;
    });
  });
  ctx.inject(['skills'], (child) => {
    skills = child.skills;
    child.effect(() => () => {
      skills = null;
    });
  });
  ctx.inject(['configEditor'], (child) => {
    configEditor = child.configEditor;
    child.effect(() => () => {
      configEditor = null;
    });
  });
  ctx.inject(['agentPresets'], (child) => {
    agentPresets = child.agentPresets;
    child.effect(() => () => {
      agentPresets = null;
    });
  });
  ctx.inject(['agents'], (child) => {
    agents = child.agents;
    child.effect(() => () => {
      agents = null;
    });
  });
  ctx.inject(['subagents'], (child) => {
    subagents = child.subagents;
    child.effect(() => () => {
      subagents = null;
    });
  });
  ctx.inject(['agentDefaultModel'], (child) => {
    agentDefaultModel = child.agentDefaultModel;
    child.effect(() => () => {
      agentDefaultModel = null;
    });
  });
  ctx.inject(['sessionTitle'], (child) => {
    sessionTitle = child.sessionTitle;
    child.effect(() => () => {
      sessionTitle = null;
    });
  });
  ctx.inject(['desktopFiles'], (child) => {
    desktopFiles = child.desktopFiles;
    child.effect(() => () => {
      desktopFiles = null;
    });
  });

  /** The plugin's dedicated, workspace-less install worker. */
  let installAgent = null;
  let installSessionId = null;
  let installHandle = null;
  let installPromise = null;
  ctx.effect(() => () => {
    const handle = installHandle;
    installHandle = null;
    installAgent = null;
    installSessionId = null;
    if (handle && typeof handle.dispose === 'function') {
      void handle.dispose().catch(() => {});
    }
  }, 'dsh-skill-mcp-panel: install worker');

  const readProfile = () => readText(profilePatchPath());
  const readHome = () => readText(homePatchPath());

  function managerViews() {
    if (!manager) return [];
    try {
      return manager.list() ?? [];
    } catch {
      return [];
    }
  }

  function decorate(entry, views) {
    const view = views.get(entry.serverName);
    if (!view) return entry;
    return { ...entry, status: view.status, authorization: view.authorization };
  }

  function configurationRows() {
    if (!configEditor) return [];
    try {
      return configEditor.configuration() ?? [];
    } catch {
      return [];
    }
  }

  function transportOf(config) {
    return config?.transport === 'stdio' ? 'stdio' : 'streamable-http';
  }

  function rowDetails(config, extra) {
    const value = asObject(config) ?? {};
    return {
      transport: transportOf(value),
      endpoint: endpointOf(value),
      oauth: value.oauth !== undefined,
      entry: value,
      ...extra,
    };
  }

  function walkPresetRows(value, visit, depth = 0) {
    if (depth > 8 || value === null || typeof value !== 'object') return;
    if (Array.isArray(value)) {
      for (const item of value) walkPresetRows(item, visit, depth + 1);
      return;
    }
    visit(value);
    for (const key of ['insert', 'plugins']) {
      if (Array.isArray(value[key])) walkPresetRows(value[key], visit, depth + 1);
    }
  }

  /**
   * MCP rows declared by an agent preset. The preset registry exposes the
   * declared child plugin list as Loader YAML; parse it without loading the
   * preset and surface only the MCP-shaped rows.
   */
  async function presetOtherRows() {
    if (!agentPresets) return [];
    let presets = [];
    try {
      presets = (await agentPresets.list()) ?? [];
    } catch {
      return [];
    }
    const out = [];
    for (const preset of presets) {
      if (!preset || typeof preset.id !== 'string' || preset.id === '') continue;
      let document;
      try {
        document = await agentPresets.readDocument(preset.id);
      } catch {
        continue;
      }
      if (!document || typeof document.content !== 'string') continue;
      let parsed;
      try {
        const yaml = parseDocument(document.content);
        if (yaml.errors.length > 0) continue;
        parsed = yaml.toJS();
      } catch {
        continue;
      }
      const presetName = preset.name || preset.id;
      walkPresetRows(parsed, (row) => {
        const rowId = typeof row.id === 'string' && row.id !== '' ? row.id : undefined;
        if (row.name === MCP_CLIENT) {
          const config = asObject(row.config) ?? {};
          const serverName = typeof config.serverName === 'string' && config.serverName !== ''
            ? config.serverName
            : rowId;
          if (!serverName) return;
          out.push(rowDetails(config, {
            key: `preset:${preset.id}:client:${rowId || serverName}`,
            kind: 'client',
            name: serverName,
            serverName,
            id: rowId,
            source: 'preset',
            preset: preset.id,
            presetName,
            disabled: row.disabled === true,
          }));
        } else if (row.name === MCP_MANAGER) {
          const servers = asObject(row.config?.servers) ?? {};
          for (const [serverName, config] of Object.entries(servers)) {
            out.push(rowDetails(config, {
              key: `preset:${preset.id}:managed:${serverName}`,
              kind: 'managed',
              name: serverName,
              serverName,
              source: 'preset',
              preset: preset.id,
              presetName,
              disabled: asObject(config)?.enabled === false,
            }));
          }
        } else if (row.name === MCP_MANAGER_SERVER) {
          const config = asObject(row.config) ?? {};
          const serverName = typeof config.serverName === 'string' && config.serverName !== ''
            ? config.serverName
            : rowId;
          if (!serverName) return;
          out.push(rowDetails(config, {
            key: `preset:${preset.id}:server-row:${rowId || serverName}`,
            kind: 'managed-row',
            name: serverName,
            serverName,
            id: rowId,
            source: 'preset',
            preset: preset.id,
            presetName,
            disabled: row.disabled === true,
          }));
        }
      });
    }
    return out;
  }

  /**
   * MCP rows that the composed profile gets from a bundle (or another lower
   * layer). The profile and home rows are already rendered separately, so only
   * names/ids that are not in either patch are returned.
   */
  function configOtherRows(known, knownRowIds, views) {
    const out = [];
    for (const row of configurationRows()) {
      const options = row.entry?.options ?? {};
      const name = options.name;
      const id = options.id;
      if (!name) continue;

      if (name === MCP_MANAGER) {
        const base = asObject(row.inherited) ?? {};
        const current = asObject(options.config) ?? {};
        const servers = {
          ...(asObject(base.servers) ?? {}),
          ...(asObject(current.servers) ?? {}),
        };
        for (const [serverName, config] of Object.entries(servers)) {
          if (known.has(serverName)) continue;
          const view = views.get(serverName);
          out.push(rowDetails(config, {
            key: `managed:${serverName}`,
            kind: 'managed',
            name: serverName,
            serverName,
            source: 'bundle',
            disabled: asObject(config)?.enabled === false,
            configured: view?.configured,
            status: view?.status,
            authorization: view?.authorization,
          }));
        }
      } else if (name === MCP_MANAGER_SERVER) {
        if (!id || knownRowIds.has(id) || row.inserted) continue;
        const config = asObject(options.config) ?? {};
        const serverName = typeof config.serverName === 'string' && config.serverName !== ''
          ? config.serverName
          : id;
        if (!serverName || known.has(serverName)) continue;
        const view = views.get(serverName);
        out.push(rowDetails(config, {
          key: `server-row:${id}`,
          kind: 'managed-row',
          name: serverName,
          serverName,
          id,
          source: 'bundle',
          disabled: options.disabled === true || row.entry?.disabled === true,
          status: view?.status,
          authorization: view?.authorization,
        }));
      } else if (name === MCP_CLIENT) {
        if (!id || knownRowIds.has(id) || row.inserted) continue;
        const config = asObject(options.config) ?? {};
        const serverName = typeof config.serverName === 'string' && config.serverName !== ''
          ? config.serverName
          : id;
        if (!serverName || known.has(serverName)) continue;
        out.push(rowDetails(config, {
          key: `client:${id}`,
          kind: 'client',
          name: serverName,
          serverName,
          id,
          source: 'bundle',
          disabled: options.disabled === true || row.entry?.disabled === true,
        }));
      }
    }
    return out;
  }

  async function state(locale = 'en') {
    const [profileText, homeText] = await Promise.all([readProfile(), readHome()]);
    const profile = layerState(profileText, 'profile', profilePatchPath(), true, locale);
    const home = layerState(homeText, 'home', homePatchPath(), true, locale);
    const views = managerViews();
    const byName = new Map(views.map((view) => [view.name, view]));

    for (const layer of [profile, home]) {
      layer.manager = layer.manager.map((entry) => decorate(entry, byName));
      layer.serverRows = layer.serverRows.map((row) => decorate(row, byName));
    }

    const known = new Set([
      ...profile.manager.map((entry) => entry.serverName),
      ...home.manager.map((entry) => entry.serverName),
      ...profile.serverRows.map((row) => row.serverName),
      ...home.serverRows.map((row) => row.serverName),
      ...profile.rows.map((row) => row.serverName),
      ...home.rows.map((row) => row.serverName),
    ]);

    const knownRowIds = new Set([
      ...profile.rows.map((row) => row.id),
      ...home.rows.map((row) => row.id),
      ...profile.serverRows.map((row) => row.id),
      ...home.serverRows.map((row) => row.id),
    ]);

    const others = [];
    const seen = new Set();
    const byOtherName = new Map();
    const appendOther = (entry) => {
      if (!entry || seen.has(entry.key)) return;
      seen.add(entry.key);
      others.push(entry);
      if (entry.kind !== 'client' && entry.serverName && !byOtherName.has(entry.serverName)) {
        byOtherName.set(entry.serverName, entry);
      }
    };

    for (const entry of configOtherRows(known, knownRowIds, byName)) appendOther(entry);

    for (const view of views) {
      if (known.has(view.name)) continue;
      const existing = byOtherName.get(view.name);
      if (existing) {
        existing.status = view.status;
        existing.authorization = view.authorization;
        existing.configured = view.configured;
        continue;
      }
      appendOther({
        key: `view:${view.name}`,
        kind: view.configured ? 'managed' : 'registered',
        name: view.name,
        serverName: view.name,
        configured: view.configured,
        status: view.status,
        authorization: view.authorization,
        source: view.configured ? 'bundle' : 'plugin',
      });
    }

    for (const entry of await presetOtherRows()) appendOther(entry);

    return {
      profile,
      home,
      others,
      services: {
        manager: manager !== null,
        skills: skills !== null,
        configEditor: configEditor !== null,
        scopes: true,
      },
      profileName: process.env.DSH_PROFILE ?? 'desktop',
    };
  }

  const scopeOf = (value) => (value === 'home' ? 'home' : 'profile');
  const scopePath = (scope) => (scope === 'home' ? homePatchPath() : profilePatchPath());
  const scopeText = (scope) => (scope === 'home' ? readHome() : readProfile());

  /** Apply a pure text transform to one patch layer and persist it. */
  async function mutate(scope, transform) {
    const path = scopePath(scope);
    const text = await scopeText(scope);
    const next = transform(text);
    if (next !== text) await writeAtomic(path, next);
    return { ok: true, path, scope };
  }

  function managerTarget() {
    if (!configEditor) return null;
    const rows = configurationRows();
    return rows.find((row) => row.entry?.options?.name === MCP_MANAGER) ?? null;
  }

  /** The home patch is listed read-only; refuse writes the editor would send there. */
  async function assertManagerWriteTarget(target) {
    const homeText = await readHome();
    let parsed;
    try {
      parsed = readPatchState(homeText);
    } catch {
      return;
    }
    if (parsed.managerCount > 0) {
      throw localizedError('managerProvidedGlobally');
    }
    if (target && parsed.items.some((item) => {
      const value = asObject(item);
      return value && value.id === target.entry.options.id && value.config !== undefined;
    })) {
      throw localizedError('managerOverriddenGlobally');
    }
  }

  /**
   * Edit one manager entry through ConfigEditor when available. The callback
   * receives the merged inherited + current servers map. Returning a complete
   * config keeps bundle-provided servers that the profile override would
   * otherwise replace wholesale.
   */
  async function editManager(mutator) {
    if (!configEditor) return false;
    const target = managerTarget();
    if (!target) return false;
    let parsedProfile = null;
    try {
      parsedProfile = readPatchState(await readProfile());
    } catch {
      parsedProfile = null;
    }
    if (parsedProfile && parsedProfile.managerCount > 1) {
      throw localizedError('managerRowsDuplicateProfile');
    }
    await assertManagerWriteTarget(target);
    await configEditor.edit(target.entry, (current, inherited) => {
      const cur = asObject(current) ?? {};
      const base = asObject(inherited) ?? {};
      const servers = { ...(asObject(base.servers) ?? {}), ...(asObject(cur.servers) ?? {}) };
      mutator(servers);
      return { ...base, ...cur, servers };
    });
    return true;
  }

  async function homeRowIds() {
    try {
      const parsed = readPatchState(await readHome());
      return new Set([
        ...parsed.rows.map((row) => row.id),
        ...parsed.serverRows.map((row) => row.id),
      ]);
    } catch {
      return new Set();
    }
  }

  async function profileManagerCount() {
    try {
      return readPatchState(await readProfile()).managerCount;
    } catch {
      return 0;
    }
  }

  async function addRow(scope, id, config) {
    if (scope === 'home') {
      await mutate('home', (text) => addClientRow(text, id, config));
      return;
    }
    if ((await homeRowIds()).has(id)) {
      throw localizedError('serverProvidedGlobally');
    }
    if (configEditor) {
      await configEditor.insert({ id, name: MCP_CLIENT, config: normalizeClientRow(config, id) });
      return;
    }
    await mutate('profile', (text) => addClientRow(text, id, config));
  }

  async function editRow(scope, id, config) {
    if (scope === 'home') {
      await mutate('home', (text) => setClientRow(text, id, config));
      return;
    }
    if ((await homeRowIds()).has(id)) {
      throw localizedError('serverProvidedGlobally');
    }
    if (configEditor) {
      const target = configurationRows().find(
        (row) => row.entry?.options?.name === MCP_CLIENT && row.entry.options.id === id,
      );
      if (target) {
        await configEditor.editRow(target.entry, () => normalizeClientRow(config, id));
        return;
      }
    }
    await mutate('profile', (text) => setClientRow(text, id, config));
  }

  async function toggleRow(scope, id, enabled) {
    if (scope === 'home') {
      await mutate('home', (text) => setClientRowEnabled(text, id, enabled));
      return;
    }
    if ((await homeRowIds()).has(id)) {
      throw localizedError('serverProvidedGlobally');
    }
    await mutate('profile', (text) => setClientRowEnabled(text, id, enabled));
  }

  async function removeRow(scope, id) {
    if (scope === 'home') {
      await mutate('home', (text) => removeClientRow(text, id));
      return;
    }
    if ((await homeRowIds()).has(id)) {
      throw localizedError('serverProvidedGlobally');
    }
    if (configEditor) {
      const target = configurationRows().find(
        (row) => row.entry?.options?.name === MCP_CLIENT && row.entry.options.id === id,
      );
      if (target?.inserted) {
        await configEditor.remove(target.entry);
        return;
      }
    }
    await mutate('profile', (text) => removeClientRow(text, id));
  }

  async function skillsList(args) {
    const cwd =
      typeof args?.cwd === 'string' && args.cwd !== ''
        ? args.cwd
        : (process.env.DSH_WORKSPACE ?? process.env.PWD ?? process.cwd());

    // Filesystem skills: enumerate the documented roots directly, because the
    // skill-filesystem provider mounts per agent preset and is invisible to a
    // host-level panel. Registry skills (dsh-office etc.) merge in below.
    const roots = skillRoots({ cwd, dshHome: dshHome(), agentsHome: join(homedir(), '.agents') });
    const entries = await scanSkillRoots(roots);
    const byPath = new Map(entries.map((entry) => [entry.path, entry]));
    const seen = new Set(entries.map((entry) => `${entry.provider ?? ''}|${entry.name}`));

    let registry = [];
    let registryComplete = true;
    if (skills) {
      try {
        const snapshot =
          typeof skills.snapshot === 'function'
            ? await skills.snapshot({ cwd })
            : { skills: await skills.list({ cwd }), complete: true };
        registryComplete = snapshot.complete !== false;
        for (const item of snapshot.skills ?? []) {
          const path = item.path ?? item.locator?.path ?? '';
          if (typeof path === 'string' && path !== '' && byPath.has(path)) continue; // already enumerated from a root
          const key = `${item.provider ?? ''}|${item.name}`;
          if (seen.has(key)) continue;
          seen.add(key);
          registry.push({
            name: item.name,
            description: item.description ?? '',
            whenToUse: item.whenToUse ?? item['when-to-use'] ?? '',
            provider: item.provider ?? '',
            source: item.source ?? 'runtime',
            path,
            root: item.provider ?? 'registry',
            rank: 900,
            disabled: item.invocation?.modelInvocable === false,
            userInvocable: item.invocation?.userInvocable !== false,
            editable: false,
            readOnly: true,
          });
        }
      } catch {
        registryComplete = false;
        /* registry unavailable: filesystem roots still listed */
      }
    }

    return {
      ok: true,
      cwd,
      roots: roots.map((root) => ({ label: root.label, path: root.path, scope: root.scope, readOnly: root.readOnly === true })),
      skills: [...entries, ...registry],
      registryAvailable: skills !== null,
      registryComplete,
    };
  }

  /**
   * Restrict file operations to a skill returned by the same catalog the panel
   * shows. The request never gets to name an arbitrary Host path.
   */
  async function listedSkill(args) {
    if (typeof args?.path !== 'string' || args.path === '') throw localizedError('skillPathMissing');
    const listed = await skillsList({ cwd: args.cwd });
    const target = resolve(args.path);
    const samePath = (candidate) =>
      typeof candidate === 'string' && candidate !== ''
      && (process.platform === 'win32'
        ? resolve(candidate).toLowerCase() === target.toLowerCase()
        : resolve(candidate) === target);
    const skill = listed.skills.find((item) => samePath(item.path));
    if (!skill) throw localizedError('skillNotListed');
    return skill;
  }

  async function openSkillDirectory(args) {
    const skill = await listedSkill(args);
    if (/(^|[\\/])[^\\/]+\.asar([\\/]|$)/i.test(skill.path)) {
      throw localizedError('bundledSkillOpenBlocked');
    }
    const source = await stat(skill.path);
    const directory = source.isDirectory() ? skill.path : dirname(skill.path);
    if (!(await stat(directory)).isDirectory()) throw localizedError('skillDirectoryMissing', { directory });
    if (!desktopFiles) throw localizedError('desktopFilesUnavailable');
    if (typeof desktopFiles.canOpen === 'function' && !desktopFiles.canOpen()) {
      throw localizedError('desktopOpenUnsupported');
    }
    try {
      await desktopFiles.open({ path: directory }, new AbortController().signal);
    } catch (error) {
      throw localizedError('desktopOpenFailed', { detail: String(error?.message ?? error) });
    }
    return { ok: true, directory };
  }

  /** Store uploaded archive/directory bytes under a temporary source path. */
  async function storeSkillSource({ kind, name, files }) {
    const list = Array.isArray(files) ? files : [];
    if (list.length === 0) throw localizedError('uploadFilesEmpty');
    const sourceRoot = join(dshHome(), 'mcp-skill-panel', 'sources');
    await mkdir(sourceRoot, { recursive: true });
    const root = await mkdtemp(join(sourceRoot, 'source-'));
    let total = 0;
    let firstTarget = null;
    for (const file of list) {
      const raw = typeof file?.base64 === 'string' ? file.base64.replace(/^data:[^,]*,/, '') : '';
      const data = Buffer.from(raw, 'base64');
      total += data.length;
      if (total > 32 * 1024 * 1024) throw localizedError('uploadTooLarge');
      const relative = String(file?.path || file?.name || 'source').replace(/\\/g, '/');
      const parts = relative.split('/').filter((part) => part !== '' && part !== '.' && part !== '..');
      if (parts.length === 0) continue;
      const target = join(root, ...parts);
      if (!target.startsWith(root + sep)) continue;
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, data);
      if (!firstTarget) firstTarget = target;
    }
    if (!firstTarget) throw localizedError('uploadTargetEmpty');
    return {
      root,
      path: kind === 'archive' ? firstTarget : root,
      fileCount: list.length,
      ...(name ? { name: String(name) } : {}),
    };
  }

  function currentAgentOptions() {
    try {
      const selection = agentDefaultModel?.currentSelection?.();
      if (!selection || typeof selection !== 'object') return undefined;
      return {
        ...(selection.provider ? { provider: selection.provider } : {}),
        ...(selection.model ? { model: selection.model } : {}),
        ...(selection.reasoningEffort ? { reasoningEffort: selection.reasoningEffort } : {}),
      };
    } catch {
      return undefined;
    }
  }

  async function readInstallSessionId() {
    try {
      const data = JSON.parse(await readFile(installStatePath(), 'utf8'));
      if (data && typeof data.sessionId === 'string' && data.sessionId !== '') return data.sessionId;
    } catch {
      /* no state yet */
    }
    return INSTALL_SESSION_ID;
  }

  async function writeInstallSessionId(sessionId) {
    try {
      await mkdir(dirname(installStatePath()), { recursive: true });
      await writeFile(installStatePath(), JSON.stringify({
        sessionId,
        updatedAt: new Date().toISOString(),
      }, null, 2));
    } catch {
      /* the session id is advisory; the live agent still wins */
    }
  }

  async function isSessionTrashed(sessionId) {
    if (!sessionId) return false;
    let names = [];
    try {
      names = await readdir(installTrashDir());
    } catch {
      return false;
    }
    for (const name of names) {
      if (!name.endsWith('.json')) continue;
      try {
        const data = JSON.parse(await readFile(join(installTrashDir(), name), 'utf8'));
        if (data && (data.id === sessionId || data.sessionId === sessionId)) return true;
      } catch {
        /* an unreadable trash entry does not identify this session */
      }
    }
    return false;
  }

  /**
   * Lazily create (or resume) one dedicated worker session for every install
   * this plugin starts. Its cwd is the DSH home, which is normally outside every
   * registered Workspace, so the worker and its subagent children live under
   * "Ungrouped" instead of the user's current conversation.
   */
  async function ensureInstallAgent(locale = 'en') {
    if (installPromise) return installPromise;
    if (!agents || typeof agents.create !== 'function') throw localizedError('agentsUnavailable');
    installPromise = (async () => {
      const agentOptions = currentAgentOptions();
      const nameInstallSession = (agent) => {
        try {
          sessionTitle?.rename?.(agent.session, translate(locale, 'installSessionTitle'));
        } catch {
          /* the title service is optional */
        }
      };
      const setup = async (agentCtx) => {
        const presets = agentCtx?.get?.('agentPresets') ?? agentPresets;
        if (!presets || typeof presets.mount !== 'function') {
          throw localizedError('agentPresetsUnavailable');
        }
        await presets.mount(agentCtx);
      };

      let sessionId = installSessionId ?? await readInstallSessionId();
      const trashed = await isSessionTrashed(sessionId);
      const stale = installHandle;
      installHandle = null;
      installAgent = null;
      if (trashed && stale && typeof stale.dispose === 'function') {
        try {
          await stale.dispose();
        } catch {
          /* the trashed session may already be detached */
        }
      }
      if (trashed) {
        sessionId = randomUUID();
        installSessionId = sessionId;
        await writeInstallSessionId(sessionId);
      } else if (typeof agents.get === 'function') {
        try {
          const live = agents.get(sessionId);
          if (live) {
            installAgent = live;
            installSessionId = sessionId;
            nameInstallSession(live);
            await writeInstallSessionId(sessionId);
            return live;
          }
        } catch {
          /* fall through to resume/create */
        }
      }

      let handle = null;
      if (!trashed && typeof agents.resume === 'function') {
        try {
          handle = await agents.resume({
            resumeSessionId: sessionId,
            ...(agentOptions ? { agentOptions } : {}),
            setup,
          });
        } catch {
          handle = null;
        }
      }
      if (!handle) {
        // A created session always gets a fresh id; never resurrect a deleted one.
        if (!trashed) {
          sessionId = randomUUID();
          installSessionId = sessionId;
          await writeInstallSessionId(sessionId);
        }
        handle = await agents.create({
          sessionId,
          meta: { cwd: dshHome() },
          ...(agentOptions ? { agentOptions } : {}),
          setup,
        });
      }
      nameInstallSession(handle.agent);
      installSessionId = sessionId;
      await writeInstallSessionId(sessionId);
      installHandle = handle;
      installAgent = handle.agent;
      return installAgent;
    })();
    try {
      return await installPromise;
    } finally {
      installPromise = null;
    }
  }

  function extractInstallPath(output) {
    const text = String(output || '');
    const candidates = [];
    const labelled = /\b(?:PATH|Installed path|安装路径)\s*:\s*`?([^\n`]+?)`?\s*$/im.exec(text);
    if (labelled) candidates.push(labelled[1]);
    for (const match of text.match(/\/[^\s`"'）)]*\/skills\/[^\s`"'）)]+/g) || []) {
      candidates.push(match);
    }
    for (const raw of candidates) {
      let value = String(raw).trim().replace(/[.,;:]+$/, '');
      if (value.startsWith('~')) value = join(homedir(), value.slice(1));
      if (!isAbsolute(value)) continue;
      if (basename(value) === 'SKILL.md' || /\.md$/i.test(value)) value = dirname(value);
      return value;
    }
    return undefined;
  }

  async function readInstalledSkill(target) {
    let file = target;
    try {
      const info = await lstat(target);
      if (info.isDirectory()) file = join(target, 'SKILL.md');
    } catch {
      return {};
    }
    const parsed = parseSkillFile(await readText(file));
    if (!parsed) return {};
    return {
      name: parsed.name,
      description: String(parsed.description || '').replace(/\s+/g, ' ').trim().slice(0, 200),
    };
  }

  async function summarizeInstall(output, beforeNames) {
    const skillsRoot = join(dshHome(), 'skills');
    let path = extractInstallPath(output);
    if (!path) {
      const names = await readdir(skillsRoot).catch(() => []);
      const fresh = names.filter((name) => !beforeNames.has(name));
      if (fresh.length === 1) path = join(skillsRoot, fresh[0]);
    }
    if (!path) return {};
    const info = await readInstalledSkill(path);
    const line = /\bDESCRIPTION\s*:\s*([^\n]+)/i.exec(String(output || ''));
    const description = info.description
      || (line ? String(line[1]).replace(/^`|`$/g, '').trim().slice(0, 200) : '');
    return { path, ...info, description };
  }

  /**
   * Hand the install to a DSH subagent. The panel only resolves the source and
   * writes the prompt; extraction, copying, validation, and reporting stay in
   * the child agent.
   */
  async function installSkill({ kind, path, url, label }, locale = 'en') {
    const sourceKind = ['archive', 'directory', 'url', 'path'].includes(kind) ? kind : 'path';
    const source = sourceKind === 'url' ? String(url || '') : String(path || '');
    if (!source) throw localizedError('skillSourceMissing');
    if (sourceKind === 'url' && !/^https?:\/\//i.test(source)) throw localizedError('skillUrlInvalid');
    if (!subagents) throw localizedError('subagentsUnavailable');

    const parent = await ensureInstallAgent(locale);

    const services = [];
    try {
      const scoped = agentPresets?.serviceFor?.(parent, 'subagents');
      if (scoped) services.push(scoped);
    } catch {
      /* the host-level subagents service is the fallback */
    }
    if (subagents) services.push(subagents);

    let service = null;
    let provider = null;
    for (const candidate of services) {
      if (typeof candidate?.startActivation !== 'function') continue;
      for (const name of ['spawn', 'fork', 'local', 'acp']) {
        if (candidate.getProvider?.(name)) {
          service = candidate;
          provider = name;
          break;
        }
      }
      if (service) break;
    }
    if (!service || !provider) throw localizedError('subagentUnavailable');

    const prompt = [
      'Install a DeepSeek Harness skill from the source below.',
      '',
      `Source type: ${sourceKind}`,
      `Source: ${source}`,
      `User skill root: ${join(dshHome(), 'skills')}`,
      '',
      'Requirements:',
      '1. Resolve the source into a directory that contains a SKILL.md.',
      '   - archive: extract it into a temporary directory.',
      '   - directory: locate the SKILL.md inside it.',
      '   - path: treat the local path as an archive or a skill directory.',
      '   - url: download it; support a zip/tar archive, a raw SKILL.md, or a repository directory.',
      '2. Install it under the user skill root as <root>/<skill-name>/SKILL.md, preserving the rest of the skill directory.',
      '3. Do not overwrite an existing skill without reporting the conflict; do not modify unrelated files.',
      '4. Validate that the frontmatter has non-empty name and description.',
      '5. Your final answer must be exactly these lines and nothing else:',
      '   STATUS: success or failed',
      '   PATH: <absolute installed directory, or empty on failure>',
      '   DESCRIPTION: <one sentence describing the skill, at most 200 characters>',
      '   If something needs user attention, add one extra line: NOTE: <short reason>.',
      'Do not include source paths, validation steps, command output, evidence, or conflict details unless they are essential to that NOTE.',
      'Do not ask the user questions; choose the safest interpretation.',
    ].join('\n');

    const beforeNames = new Set(await readdir(join(dshHome(), 'skills')).catch(() => []));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10 * 60 * 1000);
    let activation;
    try {
      activation = await service.startActivation({
        provider,
        label: String(label || translate(locale, 'installDefaultLabel')).slice(0, 80),
        prompt: [{ type: 'text', text: prompt }],
        parent,
        signal: controller.signal,
        delivery: 'parent',
      });
      const result = await activation.result;
      const output = (result?.output ?? [])
        .filter((block) => block?.type === 'text')
        .map((block) => block.text)
        .join('\n')
        .trim();
      const ok = result?.stopReason === 'completed';
      const summary = ok ? await summarizeInstall(output, beforeNames) : {};
      const reason = result?.stopReason ?? 'unknown';
      const fallbackError = result?.diagnostic
        ? undefined
        : { errorKey: 'subagentStopped', errorParams: { reason } };
      return {
        ok,
        childId: activation.childId,
        stopReason: result?.stopReason,
        output: output.slice(0, 8000),
        path: summary.path,
        name: summary.name,
        description: summary.description,
        diagnostic: result?.diagnostic,
        error: ok ? undefined : (result?.diagnostic || translate(locale, 'subagentStopped', { reason })),
        ...(ok ? {} : fallbackError),
      };
    } finally {
      clearTimeout(timer);
      if (activation && typeof activation.dispose === 'function') {
        try {
          await activation.dispose();
        } catch {
          /* the result was already delivered */
        }
      }
    }
  }

  const handlers = {
    'client-locales': async () => ({ ok: true, dictionaries: CLIENT_DICTIONARIES }),

    state: async (_args, locale = 'en') => ({ ok: true, ...(await state(locale)) }),

    'manager-set': async ({ name: serverName, entry, scope: rawScope }) => {
      const scope = scopeOf(rawScope);
      if (scope === 'home') {
        await mutate('home', (text) => setManagerServer(text, serverName, entry));
        return { ok: true, serverName, scope };
      }
      const normalized = normalizeServerEntry(entry);
      const viaEditor = await editManager((servers) => {
        servers[serverName] = normalized;
      });
      if (!viaEditor) {
        if (manager && (await profileManagerCount()) === 0) {
          throw localizedError('managerRowUneditable');
        }
        await mutate('profile', (text) => setManagerServer(text, serverName, entry));
      }
      return { ok: true, serverName, scope };
    },

    'manager-delete': async ({ name: serverName, scope: rawScope }) => {
      const scope = scopeOf(rawScope);
      if (scope === 'home') {
        await mutate('home', (text) => deleteManagerServer(text, serverName));
        return { ok: true, serverName, scope };
      }
      const viaEditor = await editManager((servers) => {
        delete servers[serverName];
      });
      if (!viaEditor) {
        if ((await profileManagerCount()) === 0) {
          throw localizedError('profileManagerMissing');
        }
        await mutate('profile', (text) => deleteManagerServer(text, serverName));
      }
      return { ok: true, serverName, scope };
    },

    'manager-toggle': async ({ name: serverName, enabled, scope: rawScope }) => {
      const scope = scopeOf(rawScope);
      if (scope === 'home') {
        await mutate('home', (text) => setManagerServerEnabled(text, serverName, enabled !== false));
        return { ok: true, serverName, enabled: enabled !== false, scope };
      }
      const next = enabled !== false;
      const viaEditor = await editManager((servers) => {
        const current = asObject(servers[serverName]);
        if (!current) throw localizedError('managerServerMissing', { name: serverName });
        if (next) delete current.enabled;
        else current.enabled = false;
        servers[serverName] = current;
      });
      if (!viaEditor) {
        if ((await profileManagerCount()) === 0) {
          throw localizedError('profileManagerMissing');
        }
        await mutate('profile', (text) => setManagerServerEnabled(text, serverName, next));
      }
      return { ok: true, serverName, enabled: next, scope };
    },

    'row-add': async ({ id, config, scope: rawScope }) => {
      const scope = scopeOf(rawScope);
      await addRow(scope, id, config);
      return { ok: true, id, scope };
    },

    'row-set': async ({ id, config, scope: rawScope }) => {
      const scope = scopeOf(rawScope);
      await editRow(scope, id, config);
      return { ok: true, id, scope };
    },

    'row-toggle': async ({ id, enabled, scope: rawScope }) => {
      const scope = scopeOf(rawScope);
      await toggleRow(scope, id, enabled !== false);
      return { ok: true, id, enabled: enabled !== false, scope };
    },

    'row-delete': async ({ id, scope: rawScope }) => {
      const scope = scopeOf(rawScope);
      await removeRow(scope, id);
      return { ok: true, id, scope };
    },

    'manager-restart': async ({ name: serverName }) => {
      if (!manager) throw localizedError('profileHasNoManager');
      await manager.restart(serverName);
      return { ok: true, restarted: serverName };
    },

    'manager-probe': async ({ name: serverName }) => {
      if (!manager) throw localizedError('profileHasNoManager');
      const result = await manager.probe(serverName);
      const probe = {
        ok: result?.ok === true,
        stage: result?.stage,
        message: result?.message,
        durationMs: result?.durationMs,
        toolCount: Array.isArray(result?.toolNames) ? result.toolNames.length : undefined,
        toolNames: Array.isArray(result?.toolNames) ? result.toolNames : undefined,
        serverInfo: result?.serverInfo ?? null,
        truncated: result?.truncated === true,
        closeConfirmed: result?.closeConfirmed,
        cleanupError: result?.cleanupError,
      };
      const errorKey = probe.ok || probe.message ? undefined : 'connectionFailed';
      return {
        ok: probe.ok,
        error: probe.ok ? undefined : (probe.message || translate('en', 'connectionFailed')),
        ...(errorKey ? { errorKey } : {}),
        serverName,
        probe,
      };
    },

    'manager-authorize': async ({ name: serverName }) => {
      if (!manager) throw localizedError('profileHasNoManager');
      const attempt = await manager.startAuthorization(serverName);
      return { ok: true, serverName, attempt };
    },

    'manager-authorize-cancel': async ({ name: serverName, id }) => {
      if (!manager) throw localizedError('profileHasNoManager');
      await manager.cancelAuthorization(serverName, id);
      return { ok: true, serverName, cancelled: id };
    },

    'manager-signout': async ({ name: serverName }) => {
      if (!manager) throw localizedError('profileHasNoManager');
      await manager.signOut(serverName);
      return { ok: true, serverName, signedOut: true };
    },

    skills: skillsList,

    'skill-source': async ({ kind, name, files }) => ({
      ok: true,
      ...(await storeSkillSource({ kind, name, files })),
    }),

    'skill-install': async ({ kind, path, url, label }, locale = 'en') =>
      installSkill({ kind, path, url, label }, locale),

    'skill-delete': async ({ path, cwd }) => {
      if (typeof path !== 'string' || path === '') throw localizedError('skillPathMissing');
      const target = resolve(path);
      const project = typeof cwd === 'string' && cwd !== ''
        ? cwd
        : (process.env.DSH_WORKSPACE ?? process.env.PWD ?? process.cwd());
      const roots = skillRoots({
        cwd: project,
        dshHome: dshHome(),
        agentsHome: join(homedir(), '.agents'),
      });
      const root = roots.find((item) => target === item.path || target.startsWith(item.path + sep));
      if (!root) throw localizedError('skillNotManaged');
      if (root.readOnly) throw localizedError('readOnlySkillDelete');

      const info = await lstat(target);
      if (!info.isDirectory() && !target.endsWith('.md')) {
        throw localizedError('unremovableSkillPath');
      }
      const skillFile = info.isDirectory() ? join(target, 'SKILL.md') : target;
      const removeTarget = info.isDirectory()
        ? target
        : (basename(target) === 'SKILL.md' ? dirname(target) : target);
      const text = await readText(skillFile);
      if (text === '' || !parseSkillFile(text)) throw localizedError('invalidSkillFile');
      if (removeTarget === root.path) throw localizedError('skillRootDeleteBlocked');

      await rm(removeTarget, { recursive: true, force: true });
      return { ok: true, path: removeTarget, root: root.label };
    },

    'skill-toggle': async ({ path, disabled }) => {
      if (typeof path !== 'string' || !path.endsWith('.md')) {
        throw localizedError('skillFilePathInvalid');
      }
      const text = await readText(path);
      if (text === '') throw localizedError('skillFileMissing', { path });
      const next = setSkillModelInvocation(text, disabled !== false);
      await writeAtomic(path, next);
      return { ok: true, path, disabled: disabled !== false };
    },

    'skill-open-dir': openSkillDirectory,

    'skill-zip': async (args) => {
      const skill = await listedSkill(args);
      const archive = await buildSkillArchive(skill);
      return {
        ok: true,
        filename: archive.filename,
        bytes: archive.bytes,
        fileCount: archive.fileCount,
        base64: archive.buffer.toString('base64'),
      };
    },
  };

  // ---------------------------------------------------------------------
  // Agent-facing tools (same handlers, so a panel action is reproducible)
  // ---------------------------------------------------------------------
  const text = (value) => [{ type: 'text', text: value }];
  ctx.effect(() =>
    ctx.tools.register(
      tool({
        name: 'mcp_panel_state',
        description:
          'List MCP configuration and live status: the current profile layer and the global home layer (editable, affects every profile), mcp-manager servers, bare dsh-mcp-client rows, manager/server rows, bundle- and agent-preset-provided servers, inherited/plugin-registered servers, and every skill the panel can see.',
        parameters: {
          includeSkills: {
            type: 'boolean',
            description: 'Also list the skill catalog (default true).',
          },
        },
        output: { schema: { type: 'string' }, render: (_a, value) => text(value) },
        async execute(args) {
          const result = await state();
          const lines = [];
          for (const source of [result.profile, result.home]) {
            const kind = source.global
              ? 'global, editable — affects every profile'
              : (source.editable ? 'editable' : 'read-only');
            lines.push(`## ${source.layer} layer (${kind}) — ${source.path}`);
            if (source.error) lines.push(`! ${source.error}`);
            if (source.duplicateManager) lines.push('! multiple mcp-manager rows in this layer');
            if (source.manager.length === 0) lines.push('mcp-manager: (none)');
            else {
              lines.push('mcp-manager servers:');
              for (const entry of source.manager) {
                const detail =
                  entry.entry?.transport === 'stdio'
                    ? [entry.entry.command, ...(entry.entry.args ?? [])].filter(Boolean).join(' ')
                    : entry.entry?.url;
                const status = entry.status?.state ?? (entry.enabled ? 'enabled' : 'disabled');
                lines.push(`  - ${entry.serverName} [${entry.entry?.transport ?? '?'}] ${detail ?? ''} ${entry.enabled ? '' : '(disabled)'} status=${status}`);
              }
            }
            if (source.serverRows.length > 0) {
              lines.push('mcp-manager server rows (read-only in the panel):');
              for (const row of source.serverRows) {
                lines.push(`  - ${row.id} → ${row.serverName} [${row.transport}] ${row.endpoint} ${row.disabled ? '(disabled)' : ''} status=${row.status?.state ?? 'unknown'}`);
              }
            }
            if (source.rows.length > 0) {
              lines.push('client rows:');
              for (const row of source.rows) {
                lines.push(`  - ${row.id} → ${row.serverName} [${row.transport}] ${row.endpoint} ${row.disabled ? '(disabled)' : ''}`);
              }
            }
          }
          if (result.others.length > 0) {
            lines.push('## other effective servers (read-only)');
            for (const other of result.others) {
              const status = other.status?.state ?? 'unknown';
              const source = other.source === 'preset'
                ? `preset:${other.presetName || other.preset || '?'}`
                : other.source;
              lines.push(`  - ${other.name} (${source}) status=${status}`);
            }
          }
          if (args?.includeSkills !== false) {
            const listed = await skillsList({});
            if (listed.ok) {
              lines.push(`## skills (${listed.skills.length}) — ${listed.cwd}`);
              if (!listed.registryAvailable) lines.push('! skills registry unavailable');
              else if (!listed.registryComplete) lines.push('! skills registry incomplete');
              for (const skill of listed.skills) lines.push(`  - ${skill.name}${skill.provider ? ` (${skill.provider})` : ''}`);
            } else {
              lines.push(`## skills: ${listed.error}`);
            }
          }
          lines.push(`services: manager=${result.services.manager} skills=${result.services.skills} configEditor=${result.services.configEditor} profile=${result.profileName}`);
          return lines.join('\n');
        },
      }),
    ),
  );

  ctx.effect(() =>
    ctx.tools.register(
      tool({
        name: 'mcp_panel_apply',
        description:
          'Change MCP configuration, manage an MCP OAuth grant, install/delete/toggle/package a skill through the panel. op=manager-set|manager-delete|manager-toggle|row-add|row-set|row-toggle|row-delete|manager-restart|manager-probe|manager-authorize|manager-authorize-cancel|manager-signout|skill-source|skill-install|skill-delete|skill-toggle|skill-open-dir|skill-zip; json carries the payload object (name/entry, id/config, enabled, scope=profile|home, kind/files/url/path/label for skill install, path for skill-delete/toggle/open-dir/zip, cwd selects the project skill catalog; skill-zip returns base64 ZIP bytes and its filename).',
        parameters: {
          op: { type: 'string', required: true, description: 'Operation name.' },
          json: {
            type: 'string',
            description: 'Operation payload as a JSON object string; omit for no arguments.',
          },
        },
        output: { schema: { type: 'string' }, render: (_a, value) => text(value) },
        async execute(args) {
          const handler = handlers[args.op];
          if (!handler) throw new Error(translate('en', 'unknownOperation', { op: args.op }));
          let payload = {};
          if (typeof args.json === 'string' && args.json.trim() !== '') {
            try {
              payload = JSON.parse(args.json);
            } catch (error) {
              throw new Error(translate('en', 'invalidJsonPayload', { detail: error.message }));
            }
          }
          try {
            const result = await handler(payload, 'en');
            return JSON.stringify(localizeResult(result, 'en'));
          } catch (error) {
            throw new Error(localizeError(error, 'en'));
          }
        },
      }),
    ),
  );

  // ---------------------------------------------------------------------
  // Same-origin HTTP API for the client half
  // ---------------------------------------------------------------------
  ctx.inject(['webServer'], (child) => {
    const server = child.get('webServer');
    if (!server) return;
    child.effect(() => {
      const handleApi = async (req, res) => {
          const header = (key) => {
            const value = req.headers?.[key];
            return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
          };
          const json = (status, payload) => {
            res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(payload));
          };
          const locale = normalizeLocale(header('x-dsh-locale'));
          if (String(req.method ?? 'POST').toUpperCase() !== 'POST') {
            return json(405, { ok: false, error: translate(locale, 'methodNotAllowed') });
          }
          const gate = header('x-dsh-plugin');
          if (gate !== GATE && gate !== LEGACY_GATE) {
            return json(403, { ok: false, error: translate(locale, 'missingGate') });
          }

          const origin = header('origin');
          if (origin) {
            const isLoopback = (host) => /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(host);
            let sameOrigin = false;
            try {
              const url = new URL(origin);
              const expected = typeof server.getOrigin === 'function' ? server.getOrigin() : '';
              if (expected) {
                const want = new URL(expected);
                sameOrigin =
                  url.origin === want.origin ||
                  (url.protocol === want.protocol && url.port === want.port && isLoopback(url.hostname) && isLoopback(want.hostname));
              } else {
                sameOrigin = isLoopback(url.hostname) || url.host === header('host');
              }
            } catch {
              /* an unparseable origin is rejected below */
            }
            if (!sameOrigin) {
              return json(403, { ok: false, error: translate(locale, 'crossOriginRejected') });
            }
          }

          try {
            const body = await new Promise((resolve, reject) => {
              const chunks = [];
              let size = 0;
              req.on('data', (chunk) => {
                const value = String(chunk ?? '');
                size += Buffer.byteLength(value, 'utf8');
                if (size > MAX_BODY) {
                  reject(localizedError('requestTooLarge'));
                  return;
                }
                chunks.push(value);
              });
              req.on('end', () => resolve(chunks.join('')));
              req.on('error', reject);
            });

            const payload = JSON.parse(body || '{}');
            const handler = handlers[payload.op];
            if (!handler) {
              return json(400, { ok: false, error: translate(locale, 'unknownOperation', { op: payload.op }) });
            }
            const result = await handler(payload.args ?? {}, locale);
            return json(result.ok === false ? 400 : 200, localizeResult(result, locale));
          } catch (error) {
            const message = error instanceof SyntaxError
              ? translate(locale, 'invalidJsonPayload', { detail: error.message })
              : localizeError(error, locale);
            return json(400, { ok: false, error: message });
          }
      };
      const disposers = [API_PATH, LEGACY_API_PATH].map((path) =>
        server.register({ kind: 'exact', path, handler: handleApi }));
      return () => {
        for (const dispose of disposers) {
          if (typeof dispose === 'function') dispose();
        }
      };
    });
  });
}
