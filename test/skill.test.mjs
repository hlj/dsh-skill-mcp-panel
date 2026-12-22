/** Unit tests for the skill frontmatter editor. Run: node test/skill.test.mjs */
import assert from 'node:assert/strict';
import {
  hasFrontmatter,
  setSkillModelInvocation,
  skillModelInvocationDisabled,
} from '../lib/skill.js';

const SAMPLE = [
  '---',
  'name: my-skill',
  'description: Does a thing.',
  'whenToUse: When a thing is needed.',
  '---',
  '',
  '# Heading',
  '',
  'Body text stays byte-identical.',
  '',
].join('\n');

const results = [];
const test = (name, fn) => {
  try {
    fn();
    results.push(`ok   ${name}`);
  } catch (error) {
    results.push(`FAIL ${name}: ${error.message}`);
    process.exitCode = 1;
  }
};

test('detects frontmatter', () => {
  assert.equal(hasFrontmatter(SAMPLE), true);
  assert.equal(hasFrontmatter('# no frontmatter\n'), false);
});

test('disables model invocation and keeps the body', () => {
  const next = setSkillModelInvocation(SAMPLE, true);
  assert.equal(skillModelInvocationDisabled(next), true);
  assert.match(next, /^disable-model-invocation: true$/m);
  assert.ok(next.endsWith('Body text stays byte-identical.\n'));
  assert.match(next, /^name: my-skill$/m);
});

test('re-enables by removing the key and leaves other keys alone', () => {
  const disabled = setSkillModelInvocation(SAMPLE, true);
  const enabled = setSkillModelInvocation(disabled, false);
  assert.equal(skillModelInvocationDisabled(enabled), false);
  assert.doesNotMatch(enabled, /disable-model-invocation/);
  assert.match(enabled, /^whenToUse: When a thing is needed\.$/m);
  assert.ok(enabled.endsWith('Body text stays byte-identical.\n'));
});

test('toggling twice returns the original text', () => {
  assert.equal(setSkillModelInvocation(setSkillModelInvocation(SAMPLE, true), false), SAMPLE);
});

test('updates an existing false value instead of adding a second key', () => {
  const withFalse = SAMPLE.replace('---\n\n', 'disable-model-invocation: false\n---\n\n');
  const next = setSkillModelInvocation(withFalse, true);
  assert.equal(next.match(/disable-model-invocation/g).length, 1);
  assert.equal(skillModelInvocationDisabled(next), true);
});

test('rejects a file without frontmatter', () => {
  assert.throws(() => setSkillModelInvocation('plain markdown\n', true));
});

test('reads boolean spellings the provider accepts', () => {
  const yes = SAMPLE.replace('---\n\n', 'disable-model-invocation: YES\n---\n\n');
  assert.equal(skillModelInvocationDisabled(yes), true);
  const off = SAMPLE.replace('---\n\n', 'disable-model-invocation: off\n---\n\n');
  assert.equal(skillModelInvocationDisabled(off), false);
});

console.log(results.join('\n'));
console.log(`\n${results.filter((r) => r.startsWith('ok')).length}/${results.length} passed`);
