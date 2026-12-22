/**
 * Skill frontmatter editing.
 *
 * DSH's filesystem skill provider reads `disable-model-invocation` and
 * `user-invocable` from each skill's YAML frontmatter. The panel toggles model
 * invocation by editing that one key in place, so the rest of the file — the
 * body and any other keys — keeps its bytes and formatting.
 */

import { localizedError } from './i18n.js';

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
const KEY_LINE = /^disable-model-invocation\s*:/;

/** Whether `text` starts with a YAML frontmatter block. */
export function hasFrontmatter(text) {
  return FRONTMATTER.test(text);
}

/**
 * Return `text` with `disable-model-invocation` set to `disabled` (true) or
 * removed (false). Throws when the file has no frontmatter.
 */
export function setSkillModelInvocation(text, disabled) {
  const match = FRONTMATTER.exec(text);
  if (!match) throw localizedError('skillFrontmatterMissing');
  const body = text.slice(match[0].length);
  const lines = match[1].split(/\r?\n/);
  const index = lines.findIndex((line) => KEY_LINE.test(line));
  if (disabled) {
    if (index >= 0) lines[index] = 'disable-model-invocation: true';
    else lines.push('disable-model-invocation: true');
  } else if (index >= 0) {
    lines.splice(index, 1);
  }
  return `---\n${lines.join('\n')}\n---\n${body}`;
}

/** Read the current model-invocation state from a frontmatter block. */
export function skillModelInvocationDisabled(text) {
  const match = FRONTMATTER.exec(text);
  if (!match) return undefined;
  for (const line of match[1].split(/\r?\n/)) {
    const m = /^disable-model-invocation\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const value = m[1].trim().replace(/^["']|["']$/g, '').toLowerCase();
    if (['true', 'yes', 'on', '1'].includes(value)) return true;
    if (['false', 'no', 'off', '0'].includes(value)) return false;
    return undefined;
  }
  return false;
}
