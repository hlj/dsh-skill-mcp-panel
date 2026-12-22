/**
 * Pure patch-document editing for the MCP panel.
 *
 * Every function takes the patch file text and returns new text; nothing here
 * touches the filesystem, so the whole module is unit-tested against copies of
 * real patches. Comments and unrelated rows survive because edits go through
 * the `yaml` Document tree instead of re-serializing a JS object.
 */
import { parseDocument, isSeq } from 'yaml';
import { localizedError } from './i18n.js';

export const MCP_CLIENT = '@deepseek-ai/dsh-mcp-client';
export const MCP_MANAGER = '@deepseek-ai/dsh-mcp-manager';
export const MCP_MANAGER_SERVER = '@deepseek-ai/dsh-mcp-manager/server';
export const MANAGER_ID = 'mcp-manager';
export const SERVER_NAME_RE = /^[A-Za-z0-9_-]{1,32}$/;

const HEADER = '# edited by dsh-mcp-skill-panel\n';

/** Load a patch file text as a Document whose contents are a sequence. */
export function loadDocument(text) {
  const source = typeof text === 'string' && text.trim() !== '' ? text : '[]\n';
  const doc = parseDocument(source);
  if (doc.errors.length > 0) {
    throw localizedError('patchParseFailed', { detail: doc.errors[0].message });
  }
  if (doc.contents === null || doc.contents === undefined) {
    doc.contents = doc.createNode([]);
  }
  if (!isSeq(doc.contents)) {
    throw localizedError('patchRootNotArray');
  }
  return doc;
}

const asObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null;

/**
 * A manager row may use any id (`mcp-manager` is only the shipped default) and
 * an id-only overlay may omit `name`. Match both forms so a renamed manager is
 * still found instead of being appended a second time.
 */
function isManagerRow(value) {
  const entry = asObject(value);
  if (!entry) return false;
  if (entry.name === MCP_MANAGER) return true;
  return entry.name === undefined && entry.id === MANAGER_ID;
}

/**
 * Read the state a panel needs from one patch text.
 *
 * `layer` is supplied by the caller because the same text shape means
 * "profile" or "home"; the reader only reports what the document declares.
 */
export function readPatchState(text) {
  const doc = loadDocument(text);
  const items = Array.isArray(doc.toJS()) ? doc.toJS() : [];
  const managerEntries = [];
  const rows = [];
  const serverRows = [];
  let managerIndex = -1;
  let managerCount = 0;

  const collectManager = (entry, index) => {
    const servers = asObject(entry.config?.servers) ?? {};
    for (const [name, config] of Object.entries(servers)) {
      managerEntries.push({ name, entry: asObject(config) ?? {}, index });
    }
  };

  items.forEach((item, index) => {
    const value = asObject(item);
    if (!value) return;

    if (Array.isArray(value.insert)) {
      value.insert.forEach((child) => {
        const entry = asObject(child);
        if (!entry || typeof entry.id !== 'string' || entry.id === '') return;
        if (entry.name === MCP_CLIENT) rows.push(rowView(entry, 'insert', index, entry.config));
        else if (entry.name === MCP_MANAGER_SERVER) serverRows.push(rowView(entry, 'insert', index, entry.config));
        else if (isManagerRow(entry)) {
          managerCount += 1;
          if (managerIndex < 0) {
            managerIndex = index;
            collectManager(entry, index);
          }
        }
      });
    }

    if (typeof value.id === 'string' && value.id !== '') {
      if (value.name === MCP_CLIENT) rows.push(rowView(value, 'bare', index, value.config));
      else if (value.name === MCP_MANAGER_SERVER) serverRows.push(rowView(value, 'bare', index, value.config));
    }

    if (isManagerRow(value)) {
      managerCount += 1;
      if (managerIndex < 0) {
        managerIndex = index;
        collectManager(value, index);
      }
    }
  });

  return { items, managerIndex, managerCount, managerEntries, rows, serverRows };
}

function rowView(entry, shape, index, config) {
  const conf = asObject(config) ?? {};
  const transport = conf.transport === 'stdio' ? 'stdio' : 'streamable-http';
  return {
    id: entry.id,
    serverName: typeof conf.serverName === 'string' && conf.serverName !== '' ? conf.serverName : entry.id,
    transport,
    endpoint:
      transport === 'stdio'
        ? [conf.command, ...(Array.isArray(conf.args) ? conf.args : [])].filter(Boolean).join(' ')
        : (typeof conf.url === 'string' ? conf.url : ''),
    disabled: entry.disabled === true,
    oauth: conf.oauth !== undefined,
    shape,
    index,
    config: conf,
  };
}

/**
 * Normalize a server entry coming from the client before writing it.
 *
 * Known transport fields are validated and normalized, while every other key
 * (`oauth`, `toolLoading`, `reconnect`, `startupTimeoutMs`, `expandTemplates`,
 * …) is preserved. The panel's editor is a raw JSON view; silently dropping
 * fields the editor did not understand would change a working server.
 */
export function normalizeServerEntry(input, { client = false } = {}) {
  const value = asObject(input);
  if (!value) throw localizedError('serverConfigObject');
  const transport = value.transport === 'stdio' ? 'stdio' : 'streamable-http';
  const out = { ...value, transport };

  if (transport === 'stdio') {
    if (typeof value.command !== 'string' || value.command.trim() === '') {
      throw localizedError('stdioCommandRequired');
    }
    out.command = value.command.trim();
    const args = Array.isArray(value.args)
      ? value.args.map((arg) => String(arg)).filter((arg) => arg !== '')
      : [];
    if (args.length > 0) out.args = args;
    else delete out.args;
    const env = asObject(value.env);
    if (env && Object.keys(env).length > 0) {
      out.env = Object.fromEntries(Object.entries(env).map(([k, v]) => [k, String(v)]));
    } else delete out.env;
    if (typeof value.cwd === 'string' && value.cwd.trim() !== '') out.cwd = value.cwd.trim();
    else delete out.cwd;
    delete out.url;
    delete out.headers;
  } else {
    if (typeof value.url !== 'string' || !/^https?:\/\//i.test(value.url.trim())) {
      throw localizedError('httpUrlRequired');
    }
    out.url = value.url.trim();
    const headers = asObject(value.headers);
    if (headers && Object.keys(headers).length > 0) {
      out.headers = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k, String(v)]));
    } else delete out.headers;
    delete out.command;
    delete out.args;
    delete out.env;
    delete out.cwd;
  }

  if (Number.isFinite(value.toolCallTimeoutMs) && value.toolCallTimeoutMs > 0) {
    out.toolCallTimeoutMs = Math.trunc(value.toolCallTimeoutMs);
  } else delete out.toolCallTimeoutMs;

  if (client) {
    // A bare dsh-mcp-client row is switched by the Loader's `disabled` flag,
    // not by an `enabled` config field, and its name is added below.
    delete out.enabled;
    delete out.serverName;
  } else {
    // The manager's servers map uses the key as the name; `enabled: true` is
    // the default and is removed so enabling a server leaves the key absent.
    delete out.serverName;
    if (value.enabled === false) out.enabled = false;
    else delete out.enabled;
  }
  return out;
}

/** Client rows carry their namespace in config.serverName, defaulting to the row id. */
export function normalizeClientRow(config, fallbackName) {
  const entry = normalizeServerEntry(config, { client: true });
  const name = typeof config?.serverName === 'string' && config.serverName !== ''
    ? config.serverName
    : fallbackName;
  if (!SERVER_NAME_RE.test(String(name ?? ''))) {
    throw localizedError('serverNameInvalid');
  }
  return { ...entry, serverName: name };
}

function writer(doc) {
  // lineWidth: 0 — never fold a long scalar across lines. Default 80-column
  // wrapping splits paths and URLs under deep nesting, which still parses to
  // the same value but reads as broken config and is easy to mis-edit.
  const text = doc.toString({ lineWidth: 0 });
  const body = text.startsWith('#') ? text : HEADER + text;
  return body.endsWith('\n') ? body : `${body}\n`;
}

/** All manager rows, at top level or inside an `insert:` list. */
function managerRefs(doc) {
  const items = Array.isArray(doc.toJS()) ? doc.toJS() : [];
  const refs = [];
  items.forEach((item, index) => {
    const value = asObject(item);
    if (!value) return;
    if (Array.isArray(value.insert)) {
      value.insert.forEach((child, childIndex) => {
        if (isManagerRow(child)) refs.push({ index, childIndex });
      });
    }
    if (isManagerRow(value)) refs.push({ index });
  });
  return refs;
}

function managerPath(doc) {
  const refs = managerRefs(doc);
  if (refs.length > 1) throw localizedError('managerRowsMultiple', { count: refs.length });
  if (refs.length === 0) return null;
  const ref = refs[0];
  const base = ref.childIndex === undefined ? [ref.index] : [ref.index, 'insert', ref.childIndex];
  const value = doc.getIn(base);
  if (!value || typeof value.get !== 'function' || !value.get('config')) {
    doc.setIn([...base, 'config'], { servers: {} });
  }
  return [...base, 'config', 'servers'];
}

/** Add a manager row when the layer has none yet. */
function appendManagerBlock(text, name, entry) {
  const value = normalizeServerEntry(entry);
  const doc = loadDocument(text);
  // A fresh profile patch may hold only the empty `[]` document. Keeping that
  // node in flow style would serialize the manager row as a single flow line;
  // switch the sequence to block style first so the appended row is readable.
  if (isSeq(doc.contents) && doc.contents.items.length === 0) doc.contents.flow = false;
  doc.add(doc.createNode({
    id: MANAGER_ID,
    name: MCP_MANAGER,
    inject: ['credentials'],
    config: { servers: { [name]: value } },
  }));
  return writer(doc);
}

/** Create or replace one `mcp-manager.config.servers.<name>` entry. */
export function setManagerServer(text, name, entry) {
  if (!SERVER_NAME_RE.test(String(name ?? ''))) {
    throw localizedError('serverNameInvalid');
  }
  const doc = loadDocument(text);
  const root = managerPath(doc);
  if (root === null) return appendManagerBlock(text, name, entry);
  doc.setIn([...root, name], normalizeServerEntry(entry));
  return writer(doc);
}

/** Remove one manager entry; leaves an empty `servers` map behind. */
export function deleteManagerServer(text, name) {
  const doc = loadDocument(text);
  const root = managerPath(doc);
  if (root === null) throw localizedError('managerProfileMissing');
  doc.deleteIn([...root, name]);
  return writer(doc);
}

/** Toggle `enabled` for a manager entry (true removes the key, false writes it). */
export function setManagerServerEnabled(text, name, enabled) {
  const doc = loadDocument(text);
  const root = managerPath(doc);
  if (root === null) throw localizedError('managerProfileMissing');
  const path = [...root, name];
  if (!doc.hasIn(path)) throw localizedError('managerServerMissing', { name });
  if (enabled) doc.deleteIn([...path, 'enabled']);
  else doc.setIn([...path, 'enabled'], false);
  return writer(doc);
}

function insertContainer(doc) {
  const items = Array.isArray(doc.toJS()) ? doc.toJS() : [];
  for (let index = 0; index < items.length; index += 1) {
    const value = asObject(items[index]);
    if (value && Array.isArray(value.insert)) return index;
  }
  doc.add(doc.createNode({ insert: [] }));
  return doc.toJS().length - 1;
}

/** Append a bare `dsh-mcp-client` row inside the first `insert:` list. */
export function addClientRow(text, id, config) {
  const doc = loadDocument(text);
  const index = insertContainer(doc);
  const items = Array.isArray(doc.toJS()) ? doc.toJS() : [];
  const siblings = asObject(items[index])?.insert ?? [];
  if (siblings.some((child) => asObject(child)?.id === id)) {
    throw localizedError('clientRowIdExists', { id });
  }
  doc.addIn([index, 'insert'], doc.createNode({ id, name: MCP_CLIENT, config: normalizeClientRow(config, id) }));
  return writer(doc);
}

/** Replace one row's `config`, keeping its id and position. */
export function setClientRow(text, id, config) {
  const doc = loadDocument(text);
  const located = locateRow(doc, id);
  doc.setIn([...located, 'config'], normalizeClientRow(config, id));
  return writer(doc);
}

/** Toggle a row through the loader's own `disabled` flag. */
export function setClientRowEnabled(text, id, enabled) {
  const doc = loadDocument(text);
  const located = locateRow(doc, id);
  if (enabled) doc.deleteIn([...located, 'disabled']);
  else doc.setIn([...located, 'disabled'], true);
  return writer(doc);
}

/** Remove a row from the `insert:` list that owns it, pruning an emptied list. */
export function removeClientRow(text, id) {
  return removeNamedRow(text, id, MCP_CLIENT);
}

function removeNamedRow(text, id, name) {
  const doc = loadDocument(text);
  const located = locateRow(doc, id, name);
  doc.deleteIn(located);
  if (located.length === 3) {
    const container = doc.getIn([located[0]]);
    const insert = container && typeof container.get === 'function' ? container.get('insert') : null;
    const empty = insert && Array.isArray(insert.items) && insert.items.length === 0;
    const onlyInsert = container && typeof container.items === 'object' && container.items.length === 1;
    if (empty && onlyInsert) doc.deleteIn([located[0]]);
  }
  return writer(doc);
}

function locateRow(doc, id, name = MCP_CLIENT) {
  const items = Array.isArray(doc.toJS()) ? doc.toJS() : [];
  for (let index = 0; index < items.length; index += 1) {
    const value = asObject(items[index]);
    if (!value) continue;
    if (Array.isArray(value.insert)) {
      const childIndex = value.insert.findIndex((child) => {
        const entry = asObject(child);
        return entry && entry.id === id && entry.name === name;
      });
      if (childIndex >= 0) return [index, 'insert', childIndex];
    }
    if (value.id === id && value.name === name) return [index];
  }
  throw localizedError('clientRowMissing', { id });
}
