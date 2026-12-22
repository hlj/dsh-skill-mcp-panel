/**
 * Build a portable ZIP archive for one skill without external dependencies.
 *
 * Only regular files and directories inside the selected skill root are read.
 * Symlinks and special files are skipped so an archive cannot escape the skill
 * directory. Archive entry names always use forward slashes; UTF-8 names are
 * flagged in both local and central headers for cross-platform extraction.
 */
import { lstat, readdir, readFile, stat } from 'node:fs/promises';
import { basename, dirname, extname, join } from 'node:path';
import { crc32, deflateRaw } from 'node:zlib';
import { localizedError } from './i18n.js';

const UTF8_FLAG = 0x0800;
const ZIP_VERSION = 20;
const ZIP_VERSION_MADE_BY = (3 << 8) | ZIP_VERSION;
const MAX_UINT32 = 0xffffffff;

function deflate(data) {
  return new Promise((resolve, reject) => {
    deflateRaw(data, { level: 6 }, (error, result) => (error ? reject(error) : resolve(result)));
  });
}

/**
 * Make one archive path segment safe to extract on Windows as well as POSIX:
 * drop separator/control characters Windows cannot represent, trim trailing
 * dots/spaces, and prefix reserved device names. Colons and question marks
 * are legal in POSIX file names but not in a Windows ZIP extraction path.
 */
export function safeZipSegment(value) {
  let name = String(value ?? '')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    .replace(/[. ]+$/g, '')
    .trim();
  if (!name) name = '_';
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) name = `_${name}`;
  return name;
}

function numberedZipName(name, number) {
  const dot = name.lastIndexOf('.');
  return dot > 0
    ? `${name.slice(0, dot)}~${number}${name.slice(dot)}`
    : `${name}~${number}`;
}

function zipDownloadName(stem, fallback) {
  return `${safeZipSegment(stem || fallback || 'skill')}.zip`;
}

function dosDateTime(mtime) {
  const value = mtime instanceof Date ? mtime : new Date(mtime ?? Date.now());
  const date = Number.isNaN(value.getTime()) ? new Date() : value;
  const year = Math.min(2107, Math.max(1980, date.getFullYear()));
  const month = Math.min(12, Math.max(1, date.getMonth() + 1));
  const day = Math.min(31, Math.max(1, date.getDate()));
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    date: ((year - 1980) << 9) | (month << 5) | day,
  };
}

function assertZip32(value) {
  if (value > MAX_UINT32) throw localizedError('zipContentTooLarge');
}

function centralDirectorySize(entries) {
  return entries.reduce((total, entry) => total + 46 + entry.nameLength, 0);
}

async function collectDirectory(root, prefix, entries) {
  const info = await lstat(root);
  entries.push({
    name: `${prefix}/`,
    directory: true,
    data: Buffer.alloc(0),
    mode: info.mode,
    mtime: info.mtime,
  });

  const children = await readdir(root, { withFileTypes: true });
  children.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const used = new Set();
  for (const child of children) {
    const fullPath = join(root, child.name);
    const childInfo = await lstat(fullPath);
    if (childInfo.isSymbolicLink()) continue;
    const baseName = safeZipSegment(child.name);
    let archiveName = baseName;
    let suffix = 2;
    while (used.has(archiveName.toLowerCase())) {
      archiveName = numberedZipName(baseName, suffix);
      suffix += 1;
    }
    used.add(archiveName.toLowerCase());
    const entryName = `${prefix}/${archiveName}`;
    if (childInfo.isDirectory()) {
      await collectDirectory(fullPath, entryName, entries);
    } else if (childInfo.isFile()) {
      entries.push({
        name: entryName,
        directory: false,
        data: await readFile(fullPath),
        mode: childInfo.mode,
        mtime: childInfo.mtime,
      });
    }
  }
}

/**
 * Return the archive metadata and bytes for one skill from `skillsList()`.
 * @param {{path: string, name?: string}} skill
 */
export async function buildSkillArchive(skill) {
  if (typeof skill?.path !== 'string' || skill.path === '') {
    throw localizedError('zipPathMissing');
  }

  const source = skill.path;
  const info = await stat(source);
  const entries = [];
  let stem;

  if (info.isDirectory()) {
    stem = basename(source) || skill.name || 'skill';
    await collectDirectory(source, safeZipSegment(stem), entries);
  } else if (info.isFile()) {
    if (basename(source) === 'SKILL.md') {
      const root = dirname(source);
      stem = basename(root) || skill.name || 'skill';
      await collectDirectory(root, safeZipSegment(stem), entries);
    } else {
      stem = basename(source, extname(source)) || skill.name || 'skill';
      entries.push({
        name: safeZipSegment(basename(source)),
        directory: false,
        data: await readFile(source),
        mode: info.mode,
        mtime: info.mtime,
      });
    }
  } else {
    throw localizedError('zipPathUnsupported');
  }

  const filename = zipDownloadName(stem, skill.name);
  const fileCount = entries.filter((entry) => !entry.directory).length;
  const buffer = await createZip(entries);
  return { filename, buffer, fileCount, bytes: buffer.length };
}

/**
 * Encode entries (already rooted at a safe relative name) as a ZIP 2.0 file.
 * Unicode names use the UTF-8 flag, and Unix permission bits are preserved.
 */
export async function createZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  let addedEntries = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const raw = entry.directory ? Buffer.alloc(0) : Buffer.from(entry.data ?? []);
    let method = 0;
    let data = raw;
    if (!entry.directory && raw.length > 0) {
      const compressed = await deflate(raw);
      if (compressed.length < raw.length) {
        method = 8;
        data = compressed;
      }
    }

    const checksum = entry.directory ? 0 : (crc32(raw) >>> 0);
    const time = dosDateTime(entry.mtime);
    assertZip32(offset);
    assertZip32(name.length);
    assertZip32(data.length);
    assertZip32(raw.length);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(ZIP_VERSION, 4);
    local.writeUInt16LE(UTF8_FLAG, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(time.time, 10);
    local.writeUInt16LE(time.date, 12);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, name, data);

    const attributes = ((entry.directory ? 0o040000 : 0o100000) | ((entry.mode ?? 0o644) & 0o777)) << 16;
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(ZIP_VERSION_MADE_BY, 4);
    central.writeUInt16LE(ZIP_VERSION, 6);
    central.writeUInt16LE(UTF8_FLAG, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(time.time, 12);
    central.writeUInt16LE(time.date, 14);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(attributes >>> 0, 38);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, name);

    offset += local.length + name.length + data.length;
    addedEntries += 1;
  }

  assertZip32(offset);
  const centralSize = centralDirectorySize(
    entries.map((entry) => ({ nameLength: Buffer.byteLength(entry.name, 'utf8') })),
  );
  assertZip32(centralSize);
  if (addedEntries > 0xffff) throw localizedError('zipTooManyFiles');

  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(addedEntries, 8);
  eocd.writeUInt16LE(addedEntries, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);
  return Buffer.concat([...localParts, ...centralParts, eocd]);
}
