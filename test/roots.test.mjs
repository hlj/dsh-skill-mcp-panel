/** Tests for skill root discovery. Run: node test/roots.test.mjs */
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseSkillFile, scanSkillRoots, skillRoots } from '../lib/roots.js';

const results = [];
const test = (name, fn) => {
  const run = () => {
    const out = fn();
    if (out && typeof out.then === 'function') {
      return out
        .then(() => results.push(`ok   ${name}`))
        .catch((error) => {
          results.push(`FAIL ${name}: ${error.message}`);
          process.exitCode = 1;
        });
    }
    results.push(`ok   ${name}`);
    return undefined;
  };
  const settled = run();
  if (settled) pending.push(settled);
};
const pending = [];

const scratch = mkdtempSync(join(tmpdir(), 'roots-test-'));
const project = join(scratch, 'proj');
const agentsHome = join(scratch, 'agents');
const dshHome = join(scratch, 'dsh');
mkdirSync(join(project, '.git'), { recursive: true });
mkdirSync(join(agentsHome, 'skills'), { recursive: true });
mkdirSync(join(dshHome, 'skills'), { recursive: true });

test('roots follow the documented ranks', () => {
  const roots = skillRoots({ cwd: project, dshHome, agentsHome });
  const labels = roots.map((root) => root.label);
  assert.deepEqual(labels.slice(0, 4), ['project-dsh', 'project-agents', 'user-dsh', 'user-agents']);
  if (labels.includes('bundled')) {
    assert.equal(labels[labels.length - 1], 'bundled'); // bundled root, when resolvable, is last
  }
  assert.equal(roots[0].path, join(project, '.dsh', 'skills'));
  assert.equal(roots[2].path, join(dshHome, 'skills'));
});

test('project root resolves through .git ancestors', () => {
  const nested = join(project, 'a', 'b');
  mkdirSync(nested, { recursive: true });
  const roots = skillRoots({ cwd: nested, dshHome, agentsHome });
  assert.equal(roots[0].path, join(project, '.dsh', 'skills'));
});

test('scan finds flat, bundle, and user skills with state', async () => {
  {
    mkdirSync(join(project, '.dsh', 'skills'), { recursive: true });
    writeFileSync(
      join(project, '.dsh', 'skills', 'flat-one.md'),
      '---\nname: flat-one\ndescription: A flat skill.\n---\n\nbody\n',
    );
    mkdirSync(join(project, '.dsh', 'skills', 'bundle-one'));
    writeFileSync(
      join(project, '.dsh', 'skills', 'bundle-one', 'SKILL.md'),
      '---\nname: bundle-one\ndescription: A bundle skill.\ndisable-model-invocation: true\n---\n\nbody\n',
    );
    writeFileSync(
      join(agentsHome, 'skills', 'user-one.md'),
      '---\nname: user-one\ndescription: From user agents root.\n---\n\nbody\n',
    );
    writeFileSync(join(dshHome, 'skills', 'not-skill.txt'), 'nope');

    const entries = await scanSkillRoots(skillRoots({ cwd: project, dshHome, agentsHome }));
    // Only the fixture roots: the bundled root depends on the installation.
    const ours = entries.filter((entry) => !entry.readOnly);
    const names = ours.map((entry) => `${entry.root}/${entry.name}`).sort();
    assert.deepEqual(names, [
      'project-agents/flat-one',
      'project-dsh/bundle-one',
      'project-dsh/flat-one',
      'user-agents/user-one',
    ]);
    const bundle = entries.find((entry) => entry.name === 'bundle-one');
    assert.equal(bundle.disabled, true);
    assert.equal(bundle.userInvocable, true);
    assert.ok(bundle.path.endsWith('bundle-one/SKILL.md'));
    const user = entries.find((entry) => entry.name === 'user-one');
    assert.equal(user.root, 'user-agents');
    assert.equal(user.readOnly, false);
  }
});

test('parseSkillFile accepts provider boolean spellings', () => {
  const parsed = parseSkillFile('---\nname: x\ndescription: y\ndisable-model-invocation: YES\nuser-invocable: "off"\n---\nbody');
  assert.equal(parsed.disabled, true);
  assert.equal(parsed.userInvocable, false);
  assert.equal(parseSkillFile('no frontmatter'), null);
});

test('duplicate names across roots are both listed, rank-ordered', async () => {
  {
    mkdirSync(join(project, '.agents', 'skills'), { recursive: true });
    writeFileSync(
      join(project, '.agents', 'skills', 'flat-one.md'),
      '---\nname: flat-one\ndescription: Project agents copy.\n---\nbody',
    );
    const entries = await scanSkillRoots(skillRoots({ cwd: project, dshHome, agentsHome }));
    const ours = entries.filter((entry) => !entry.readOnly);
    const flat = ours.filter((entry) => entry.name === 'flat-one');
    assert.equal(flat.length, 2);
    assert.deepEqual(flat.map((entry) => entry.root), ['project-dsh', 'project-agents']);
  }
});

await Promise.all(pending);
rmSync(scratch, { recursive: true, force: true });
console.log(results.join('\n'));
console.log(`\n${results.filter((r) => r.startsWith('ok')).length}/${results.length} passed`);
