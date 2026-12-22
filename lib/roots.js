/**
 * Skill root discovery and frontmatter parsing.
 *
 * The host-level `ctx.skills` registry sees only host-mounted providers
 * (dsh-office etc.). Filesystem skills live in roots the skill-filesystem
 * provider would scan, but that provider is mounted per agent preset, so a
 * host-level panel enumerates the documented roots directly:
 *
 *   100  <projectRoot>/.dsh/skills
 *   200  <projectRoot>/.agents/skills
 *   300  customSkillDirs (preset-owned; not enumerable from the host)
 *   400  <dshHome>/skills
 *   500  <agentsHome>/skills
 *   600  bundled agent-preset skills (read-only, inside the installation)
 *
 * Each skill is a `<name>/SKILL.md` bundle or a flat `<name>.md` file.
 */
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { parse as parseYaml } from 'yaml';

export function skillRoots({ cwd, dshHome, agentsHome }) {
  const home = dshHome ?? process.env.DSH_HOME ?? join(homedir(), '.dsh');
  const agents = agentsHome ?? process.env.DSH_AGENTS_HOME ?? join(homedir(), '.agents');
  const projectRoot = nearestProjectRoot(cwd) ?? cwd;
  const roots = [
    { rank: 100, label: 'project-dsh', path: join(projectRoot, '.dsh', 'skills'), scope: 'project', projectRoot },
    { rank: 200, label: 'project-agents', path: join(projectRoot, '.agents', 'skills'), scope: 'project', projectRoot },
    { rank: 400, label: 'user-dsh', path: join(home, 'skills'), scope: 'user' },
    { rank: 500, label: 'user-agents', path: join(agents, 'skills'), scope: 'user' },
  ];
  const bundled = bundledSkillDir();
  if (bundled) roots.push({ rank: 600, label: 'bundled', path: bundled, scope: 'bundled', readOnly: true });
  return roots;
}

function nearestProjectRoot(cwd) {
  let current = cwd;
  for (let i = 0; i < 40 && current && current !== '/'; i += 1) {
    if (existsSync(join(current, '.git'))) return current;
    const parent = join(current, '..');
    if (parent === current) break;
    current = parent;
  }
  return undefined;
}

function bundledSkillDir() {
  try {
    const require = createRequire(import.meta.url);
    const preset = require.resolve('@deepseek-ai/dsh-agent-preset/package.json');
    if (!preset) return undefined;
    return join(require('node:path').dirname(preset), 'skills');
  } catch {
    return undefined;
  }
}

/** Parse one skill file's frontmatter. */
export function parseSkillFile(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!match) return null;
  let data;
  try {
    data = parseYaml(match[1]) ?? {};
  } catch {
    return null;
  }
  const booleanOf = (value) => {
    if (value === true || value === false) return value;
    if (typeof value === 'string') {
      const v = value.trim().toLowerCase();
      if (['true', 'yes', 'on', '1'].includes(v)) return true;
      if (['false', 'no', 'off', '0'].includes(v)) return false;
    }
    return undefined;
  };
  const disableModel = booleanOf(data['disable-model-invocation']);
  return {
    name: typeof data.name === 'string' ? data.name : '',
    description: typeof data.description === 'string' ? data.description : '',
    whenToUse: typeof data.whenToUse === 'string' ? data.whenToUse : '',
    metadata: data.metadata && typeof data.metadata === 'object' ? data.metadata : undefined,
    disabled: disableModel === true,
    modelInvocable: disableModel !== true,
    userInvocable: booleanOf(data['user-invocable']) !== false,
  };
}

async function readSkillFile(path) {
  try {
    const text = await readFile(path, 'utf8');
    const parsed = parseSkillFile(text);
    return parsed ? { path, parsed } : null;
  } catch {
    return null;
  }
}

/**
 * Enumerate every skill in the given roots. One entry per file; duplicates
 * across roots are kept because rank order decides which one wins in a real
 * session — the panel shows all of them with their origin.
 */
export async function scanSkillRoots(roots) {
  const entries = [];
  for (const root of roots) {
    let dirents;
    try {
      dirents = await readdir(root.path, { withFileTypes: true });
    } catch {
      continue; // a root that does not exist is skipped, not an error
    }
    for (const dirent of dirents) {
      if (dirent.name.startsWith('.') || dirent.name.startsWith('_')) continue;
      const fullPath = join(root.path, dirent.name);
      if (dirent.isFile() && dirent.name.endsWith('.md')) {
        const read = await readSkillFile(fullPath);
        if (read) entries.push(entryOf(root, read.parsed, fullPath, dirent.name.replace(/\.md$/, '')));
      } else if (dirent.isDirectory()) {
        const skillPath = join(fullPath, 'SKILL.md');
        if (!existsSync(skillPath)) continue;
        const read = await readSkillFile(skillPath);
        if (read) entries.push(entryOf(root, read.parsed, skillPath, dirent.name));
      }
    }
  }
  entries.sort((a, b) => (a.rank - b.rank) || a.name.localeCompare(b.name));
  return entries;
}

function entryOf(root, parsed, path, fallbackName) {
  return {
    name: parsed.name || fallbackName,
    description: parsed.description,
    whenToUse: parsed.whenToUse,
    disabled: parsed.disabled,
    userInvocable: parsed.userInvocable,
    metadata: parsed.metadata,
    path,
    root: root.label,
    rootPath: root.path,
    rank: root.rank,
    scope: root.scope,
    readOnly: root.readOnly === true || root.scope === 'bundled',
  };
}
