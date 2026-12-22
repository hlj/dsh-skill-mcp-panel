/** Tests for dependency-free skill ZIP archives. Run: node test/skill-archive.test.mjs */
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32, inflateRawSync } from 'node:zlib';
import { buildSkillArchive, safeZipSegment } from '../lib/skill-archive.js';

const results = [];
const pending = [];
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

/** Small independent reader so these tests use no platform `unzip` binary. */
function readZip(buffer) {
  let eocd = -1;
  for (let i = buffer.length - 22; i >= 0; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  assert.notEqual(eocd, -1, 'ZIP end-of-central-directory record is present');
  assert.equal(buffer.readUInt16LE(eocd + 4), 0, 'single disk');
  assert.equal(buffer.readUInt16LE(eocd + 6), 0, 'central directory starts on this disk');
  const count = buffer.readUInt16LE(eocd + 10);
  const centralSize = buffer.readUInt32LE(eocd + 12);
  const centralOffset = buffer.readUInt32LE(eocd + 16);
  assert.ok(centralOffset + centralSize <= eocd, 'central directory stays inside the archive');

  const entries = new Map();
  let cursor = centralOffset;
  for (let i = 0; i < count; i += 1) {
    assert.equal(buffer.readUInt32LE(cursor), 0x02014b50, 'central header signature');
    const flags = buffer.readUInt16LE(cursor + 8);
    const method = buffer.readUInt16LE(cursor + 10);
    const checksum = buffer.readUInt32LE(cursor + 16);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const size = buffer.readUInt32LE(cursor + 24);
    const nameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    const attributes = buffer.readUInt32LE(cursor + 38);
    const localOffset = buffer.readUInt32LE(cursor + 42);
    const name = buffer.subarray(cursor + 46, cursor + 46 + nameLength).toString('utf8');

    assert.equal(buffer.readUInt32LE(localOffset), 0x04034b50, `local header signature for ${name}`);
    assert.equal(buffer.readUInt16LE(localOffset + 6), flags, `flags agree for ${name}`);
    assert.equal(buffer.readUInt16LE(localOffset + 8), method, `method agrees for ${name}`);
    const localNameLength = buffer.readUInt16LE(localOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localOffset + 28);
    const start = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = buffer.subarray(start, start + compressedSize);
    const data = method === 8 ? inflateRawSync(compressed) : compressed;
    assert.equal(data.length, size, `uncompressed size for ${name}`);
    assert.equal(crc32(data) >>> 0, checksum, `CRC32 for ${name}`);
    entries.set(name, { flags, method, data, attributes });

    cursor += 46 + nameLength + extraLength + commentLength;
  }
  assert.equal(cursor, centralOffset + centralSize, 'central directory length is exact');
  return entries;
}

const scratch = mkdtempSync(join(tmpdir(), 'skill-archive-test-'));
try {
  const skillDir = join(scratch, 'skills', 'demo-skill');
  mkdirSync(join(skillDir, 'scripts'), { recursive: true });
  mkdirSync(join(skillDir, 'assets'), { recursive: true });
  mkdirSync(join(skillDir, 'empty'), { recursive: true });
  writeFileSync(
    join(skillDir, 'SKILL.md'),
    `---\nname: demo-skill\ndescription: archive fixture\n---\n\n# Demo\n${'line of skill text\n'.repeat(100)}`,
    'utf8',
  );
  writeFileSync(join(skillDir, 'scripts', 'run.sh'), '#!/bin/sh\necho demo\n', { encoding: 'utf8', mode: 0o755 });
  writeFileSync(join(skillDir, 'assets', '说明.txt'), '你好，世界\n', 'utf8');
  writeFileSync(join(skillDir, 'assets', '.hidden'), 'secret but inside the skill\n', 'utf8');

  await test('directory skill: root folder, nested files, empty dirs, Unicode names, permissions', async () => {
    const archive = await buildSkillArchive({ path: join(skillDir, 'SKILL.md'), name: 'demo-skill' });
    assert.equal(archive.filename, 'demo-skill.zip');
    assert.equal(archive.fileCount, 4);
    assert.equal(archive.bytes, archive.buffer.length);
    const entries = readZip(archive.buffer);
    assert.deepEqual([...entries.keys()].sort(), [
      'demo-skill/',
      'demo-skill/SKILL.md',
      'demo-skill/assets/',
      'demo-skill/assets/.hidden',
      'demo-skill/assets/说明.txt',
      'demo-skill/empty/',
      'demo-skill/scripts/',
      'demo-skill/scripts/run.sh',
    ]);
    assert.match(entries.get('demo-skill/SKILL.md').data.toString('utf8'), /name: demo-skill/);
    assert.equal(entries.get('demo-skill/assets/说明.txt').data.toString('utf8'), '你好，世界\n');
    assert.equal(entries.get('demo-skill/scripts/run.sh').data.toString('utf8'), '#!/bin/sh\necho demo\n');
    assert.ok(entries.get('demo-skill/SKILL.md').method === 8, 'repetitive text is deflated');
    assert.ok((entries.get('demo-skill/assets/说明.txt').flags & 0x0800) !== 0, 'UTF-8 flag is set');
    assert.ok(entries.get('demo-skill/').flags & 0x0800, 'directory names carry the same UTF-8 flag');
    assert.equal(entries.get('demo-skill/').method, 0);
    assert.equal(entries.get('demo-skill/scripts/run.sh').attributes >>> 16 & 0o111, 0o111, 'execute bits are preserved');
  });

  await test('flat .md skill: archive keeps the file at the root', async () => {
    const flat = join(scratch, 'skills', 'flat-skill.md');
    writeFileSync(flat, '---\nname: flat-skill\ndescription: flat fixture\n---\n', 'utf8');
    const archive = await buildSkillArchive({ path: flat, name: 'flat-skill' });
    assert.equal(archive.filename, 'flat-skill.zip');
    assert.equal(archive.fileCount, 1);
    const entries = readZip(archive.buffer);
    assert.deepEqual([...entries.keys()], ['flat-skill.md']);
    assert.match(entries.get('flat-skill.md').data.toString('utf8'), /flat-skill/);
  });

  await test('directory path can be packaged directly', async () => {
    const archive = await buildSkillArchive({ path: skillDir, name: 'demo-skill' });
    assert.equal(archive.filename, 'demo-skill.zip');
    assert.ok(readZip(archive.buffer).has('demo-skill/SKILL.md'));
  });

  await test('symlinks are skipped instead of following files outside the skill', async () => {
    if (process.platform === 'win32') return;
    const outside = join(scratch, 'outside-secret.txt');
    writeFileSync(outside, 'DO NOT PACKAGE', 'utf8');
    const linkPath = join(skillDir, 'outside-link.txt');
    symlinkSync(outside, linkPath);
    try {
      const archive = await buildSkillArchive({ path: join(skillDir, 'SKILL.md'), name: 'demo-skill' });
      const entries = readZip(archive.buffer);
      assert.ok(!entries.has('demo-skill/outside-link.txt'));
      assert.ok(!archive.buffer.includes(Buffer.from('DO NOT PACKAGE')));
    } finally {
      rmSync(linkPath, { force: true });
    }
  });

  await test('an empty skill path or missing path is rejected', async () => {
    await assert.rejects(() => buildSkillArchive({ path: '', name: 'none' }), /没有可打包/);
    await assert.rejects(
      () => buildSkillArchive({ path: join(scratch, 'missing-skill'), name: 'none' }),
      (error) => error?.code === 'ENOENT',
    );
    assert.equal(existsSync(join(scratch, 'missing-skill')), false);
  });

  await test('Windows-incompatible download names are sanitized', async () => {
    if (process.platform === 'win32') return;
    const unsafeDir = join(scratch, 'skills', 'bad:name?.skill');
    mkdirSync(unsafeDir, { recursive: true });
    writeFileSync(join(unsafeDir, 'SKILL.md'), '---\nname: unsafe\ndescription: x\n---\n', 'utf8');
    const archive = await buildSkillArchive({ path: join(unsafeDir, 'SKILL.md'), name: 'unsafe' });
    assert.equal(archive.filename, 'bad_name_.skill.zip');
    assert.ok(readZip(archive.buffer).has('bad_name_.skill/SKILL.md'));
  });

  await test('Windows-incompatible archive names are sanitized with collision suffixes', async () => {
    assert.equal(safeZipSegment('a:b?.txt'), 'a_b_.txt');
    assert.equal(safeZipSegment('back\\slash.txt'), 'back_slash.txt');
    assert.equal(safeZipSegment('CON.txt'), '_CON.txt');
    assert.equal(safeZipSegment('trail. '), 'trail');
    assert.equal(safeZipSegment(''), '_');
    if (process.platform === 'win32') return;

    const collisionDir = join(scratch, 'skills', 'collision-skill');
    mkdirSync(collisionDir, { recursive: true });
    writeFileSync(join(collisionDir, 'SKILL.md'), '---\nname: collision\ndescription: x\n---\n', 'utf8');
    writeFileSync(join(collisionDir, 'a*.txt'), 'first\n', 'utf8');
    writeFileSync(join(collisionDir, 'a?.txt'), 'second\n', 'utf8');
    writeFileSync(join(collisionDir, 'CON.txt'), 'device\n', 'utf8');
    writeFileSync(join(collisionDir, 'trail. '), 'trail\n', 'utf8');
    const archive = await buildSkillArchive({ path: join(collisionDir, 'SKILL.md'), name: 'collision' });
    const names = [...readZip(archive.buffer).keys()];
    assert.ok(names.includes('collision-skill/a_.txt'));
    assert.ok(names.includes('collision-skill/a_~2.txt'));
    assert.ok(names.includes('collision-skill/_CON.txt'));
    assert.ok(names.includes('collision-skill/trail'));
  });
} finally {
  await Promise.all(pending);
  rmSync(scratch, { recursive: true, force: true });
}

for (const line of results) console.log(line);
const failed = results.filter((line) => line.startsWith('FAIL ')).length;
if (failed === 0) console.log(`${results.length}/${results.length} passed`);
