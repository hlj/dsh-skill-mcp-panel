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

## Development notes

- `yaml` is the only third-party runtime dependency. It is used to read and edit `cordis.patch.yml`, parse MCP rows in agent presets, and parse `SKILL.md` frontmatter.
- If a fork changes the package name, update it consistently in `package.json`, the `cordis.patch.yml` plugin row, the `client.js` module loader `id`, the `index.js` export `name`, and related tests.
- `package.json` declares the supported DSH version in `engines.dsh`. The currently verified version is `0.3.0-rc.4`.
