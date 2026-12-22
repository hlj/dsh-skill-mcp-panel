/**
 * Locale loader for the Host side.
 *
 * Every i18n/<language>.json carries the runtime dictionaries:
 *   - client: browser UI strings registered with ctx.locale
 *   - host:   Host error messages, session titles, and other Node-side copy
 *
 * Plugin metadata remains in locale/<language>.json, where DSH reads it before
 * loading the plugin. Adding a language means adding one i18n/<language>.json
 * file (plus an optional locale/<language>.json for translated plugin metadata);
 * the Host discovers it and serves the client dictionaries through the
 * same-origin API, so no code changes are needed.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const I18N_DIR = join(dirname(fileURLToPath(import.meta.url)), '../i18n');
const LOCALE_FILE = /^([a-z]{2,8}(?:-[a-z0-9]{1,8})*)\.json$/i;

/** Read all language files from a locale directory. */
export function readLocaleBundles(directory = I18N_DIR) {
  const bundles = {};
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const match = LOCALE_FILE.exec(entry.name);
    if (!match) continue;
    const id = match[1].toLowerCase();
    bundles[id] = JSON.parse(readFileSync(join(directory, entry.name), 'utf8'));
  }
  if (!bundles.en) throw new Error('Missing i18n/en.json');
  return bundles;
}

export const LOCALE_BUNDLES = readLocaleBundles();
export const LOCALE_IDS = Object.keys(LOCALE_BUNDLES);

/** Host dictionaries, keyed by locale id. English is the fallback baseline. */
export const HOST_MESSAGES = Object.fromEntries(
  LOCALE_IDS.map((id) => [id, LOCALE_BUNDLES[id].host ?? {}]),
);

/** Browser UI dictionaries served to client.js through the plugin API. */
export const CLIENT_DICTIONARIES = Object.fromEntries(
  LOCALE_IDS.map((id) => [id, LOCALE_BUNDLES[id].client ?? {}]),
);

/** Candidate locale ids from most to least specific, ending in English. */
function localeChain(locale) {
  const raw = String(locale ?? '').trim().toLowerCase().replace(/_/g, '-');
  const chain = [];
  if (raw) {
    const parts = raw.split('-').filter(Boolean);
    for (let count = parts.length; count > 0; count -= 1) {
      chain.push(parts.slice(0, count).join('-'));
    }
  }
  if (!chain.includes('en')) chain.push('en');
  return chain;
}

/** Map DSH locale ids and browser-style tags to a loaded locale id. */
export function normalizeLocale(locale) {
  return localeChain(locale).find((id) => id in LOCALE_BUNDLES) ?? 'en';
}

/** Translate one Host message, falling back through the locale chain to English. */
export function translate(locale, key, params = {}) {
  let template;
  for (const id of localeChain(locale)) {
    const value = HOST_MESSAGES[id]?.[key];
    if (typeof value === 'string') {
      template = value;
      break;
    }
  }
  if (typeof template !== 'string') template = key;
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    name in params ? String(params[name]) : match);
}

/** An error that keeps its message key so HTTP responses can re-localize it. */
export class LocalizedError extends Error {
  constructor(key, params = {}) {
    super(translate('zh', key, params));
    this.name = 'LocalizedError';
    this.i18nKey = key;
    this.i18nParams = params;
  }
}

export function localizedError(key, params = {}) {
  return new LocalizedError(key, params);
}

/** Convert a thrown error to the requested language, avoiding mixed languages. */
export function localizeError(error, locale) {
  if (error && typeof error.i18nKey === 'string' && Object.hasOwn(HOST_MESSAGES.en, error.i18nKey)) {
    return translate(locale, error.i18nKey, error.i18nParams ?? {});
  }
  return String(error?.message ?? error);
}

/** Localize the conventional `{ ok: false, error, errorKey }` result shape. */
export function localizeResult(result, locale) {
  if (!result || result.ok !== false || typeof result.errorKey !== 'string') return result
  return { ...result, error: translate(locale, result.errorKey, result.errorParams ?? {}) }
}
