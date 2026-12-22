# Development guide

English | [简体中文](DEVELOPMENT.zh.md)

## Requirements

- DSH `^0.3.0-rc.4`
- Node.js `^24.22.3` or `>=26.13.1`
- npm

## Local checks

```sh
npm ci
npm test
npm pack --dry-run
```

`npm pack --dry-run` checks that the published package contains the runtime files, docs, icon, README, and LICENSE, without including `node_modules`.

## Local installation

```sh
npm ci
dsh plugin --profile <profile> add .
```

A local `link:` installation keeps the checkout's own `node_modules`; pnpm does not install dependencies for a linked package, so run `npm ci` first. The `desktop` profile is managed by the DSH Desktop app; install the plugin from its Plugins page instead.

## Internationalization

- `locale/<language>.json` stores only plugin metadata (`title`, `description`, and optional `detail`), which DSH reads before activating the plugin.
- `i18n/<language>.json` stores runtime copy in two sections: `client` for the browser UI and `host` for Host errors and session titles.
- To add a language, copy `i18n/en.json` to `i18n/<language>.json` and translate both sections. Add `locale/<language>.json` if translated plugin metadata is available. If DSH does not already know that locale id (built-in or via a language pack), register it there as well. No code changes are required: the Host discovers language files and the Client receives their dictionaries through the plugin API.

## Development notes

- `yaml` is the only third-party runtime dependency. It is used to read and edit `cordis.patch.yml`, parse MCP rows in agent presets, and parse `SKILL.md` frontmatter.
- If a fork changes the package name, update it consistently in `package.json`, the `cordis.patch.yml` plugin row, the `client.js` module loader `id`, the `index.js` export `name`, and related tests.
- `package.json` declares the supported DSH version in `engines.dsh`. The currently verified version is `0.3.0-rc.4`.
