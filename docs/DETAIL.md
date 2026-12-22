# Skills & MCP

A local DSH bundle that adds an entry to the **left sidebar**. It opens a full-page panel in the main area with two tabs — **Skills** and **MCP servers** — and opens on the Skills tab by default.

Verified on **DSH 0.3.0-rc.4**.

## What it solves

MCP servers can be declared in several ways in DSH, and there is no single everyday management page:

| Form | Where it lives | What this panel can do |
|---|---|---|
| **Managed server** | `config.servers` on `mcp-manager` | Add, edit, enable/disable, delete; restart, test connection; OAuth authorization / sign-out |
| **Manager server row** | Each `@deepseek-ai/dsh-mcp-manager/server` | Read-only display and status; restart, test connection, and OAuth actions are available, but its configuration is not edited here |
| **Independent server** | Each `@deepseek-ai/dsh-mcp-client` | Add, edit, enable/disable, delete |
| **Bundle / agent preset / plugin provided** | bundle, agent preset, plugin `register()` | Read-only display under “Other active servers”, so servers are not mysteriously missing |

### Managed vs. independent

- **Managed servers** are loaded and managed together by DSH's built-in `mcp-manager`. The manager knows each server's connection state, so the panel can restart and test it; `config.servers` is one shared list.
- **Independent servers** use one `dsh-mcp-client` row per server, loaded directly by the DSH plugin loader without the manager. They can be enabled, disabled, and edited here, but do not have the manager's restart / test connection actions.
- **Manager server rows** are still managed by `mcp-manager`, but use one row per server; the DSH Connectors page owns their configuration and this panel shows them read-only.

The top of the MCP tab also has a short visible note explaining the difference between managed and independent servers. Group labels show the matching hint as a tooltip.

> Use **managed** for everyday management; use **independent** when each server should stand alone or is fixed in a deployment composition.
> Both expose the same tool names to the model (`mcp__<serverName>__<tool>`), so converting between them does not rename tools.

## MCP tab

- **Current configuration / global configuration**: both layers are editable. The current configuration affects only this profile; the global configuration comes from `$DSH_HOME/cordis.patch.yml`, is **shared by every profile**, and overrides same-named entries in the current configuration. The global area has a clear badge and save confirmation. Adding an `mcp-manager` row globally replaces the current configuration's whole `servers` list.
- **Live status**: connected (hover for the tool count), connecting, reconnecting, waiting for credentials, authorization needed, failed, disconnected, and disabled. The panel refreshes every 15 seconds.
- **Row actions**: edit, enable/disable. Managed entries also support restart, test connection (tool count, server name and version), OAuth authorize / cancel / sign out, and “Convert to manual”.
- **Other active servers**: servers from bundles, agent presets, and plugin registrations appear here read-only; preset rows include the preset name. Edit them at their source.
- **Advanced fields preserved**: saving keeps `oauth`, `toolLoading`, `reconnect`, `expandTemplates`, `startupTimeoutMs`, and other fields instead of rewriting only the basics.
- **Manager row identified by plugin name**: it is found whether its `id` is `mcp-manager` or `mcp`; multiple `mcp-manager` rows in one layer are reported and writes are refused.
- **Inherited values preserved**: writes to manager configurations use DSH's config editor, merging `servers` provided by lower bundle layers when adding or deleting entries. Failed writes roll back.
- **Global-layer protection**: if a manager entry in the current configuration is overridden globally, the panel does not silently write the global layer and instead points to the Global configuration area. Editing, enabling/disabling, or deleting in the global area warns that all profiles are affected and asks for confirmation.

## Skills tab

- **Complete sources**: project `.dsh/skills`, project `.agents/skills`, user `~/.dsh/skills`, `~/.agents/skills`, skills bundled with the app, and the skill registry.
- **Disable / delete file-backed skills**: disabling writes `disable-model-invocation: true` to frontmatter; deleting removes the skill directory or `.md` file from disk after confirmation. Built-in and registry skills are read-only and cannot be deleted.
- **Open containing folder / package as ZIP**: both actions live in each skill row's “⋯” overflow menu; deletable file-backed skills also keep “Delete” there. Open containing folder uses DSH's `desktopFiles` service to open the folder that contains the skill (the skill directory, or the skill root for a single `.md` skill). Package as ZIP builds a standard ZIP in Host memory and sends it to the browser. A directory skill becomes `<directory>.zip` with that directory as its top-level folder; a single `.md` skill becomes `<name>.zip` and keeps the `.md` file at the archive root. Registry skills without a file path have both actions disabled. Successful actions show no notice; only failures show an error.
- **Search and filters**: search by name, description, when-to-use, path, and provider; filter by All / Enabled / Disabled / Read-only, with counts.
- **Details**: expand to see “When to use”, file path, provider, and source directory.
- **Registry status**: a message appears when the registry is unavailable or only partially loaded instead of silently showing half a list.
- **Project directory**: specify a workspace directory for project-skill discovery, or clear it to use the default.
- **Install a skill**: choose one of three source types — **Network URL**, **Local directory** (contains `SKILL.md`), or **Archive file**. The panel only hands the source to a **DSH subagent**; extraction, copying, frontmatter validation, and conflict reporting are handled by the subagent, normally under the user skills root. Installs use one dedicated ungrouped parent conversation owned by this plugin (`技能与MCP · 安装` in Chinese, `Skills & MCP · Install` in English), reused for later installs; it is never attached to the current conversation or another workspace. When finished, the panel shows only **success/failure, install directory, and skill description (up to 200 characters)**. The subagent's final reply is constrained to the three lines `STATUS / PATH / DESCRIPTION`, with an optional `NOTE` only when needed. “Show details” reveals the raw output. The panel switches to a result view that no longer offers “Install”.

## Agent tools

The panel actions are also registered as agent tools for reproducible workflows:

- `mcp_panel_state`: read the current / global configuration, managed and independent servers, live status, other active servers, and the skill catalog.
- `mcp_panel_apply`: `manager-set|manager-delete|manager-toggle|row-add|row-set|row-toggle|row-delete|manager-restart|manager-probe|manager-authorize|manager-authorize-cancel|manager-signout|skill-source|skill-install|skill-delete|skill-toggle|skill-open-dir|skill-zip`; write operations accept `scope=profile|home`. `skill-open-dir` accepts `path/cwd`; `skill-zip` returns the filename, file count, byte count, and base64 ZIP data.

## Write behavior and safety

- Both the current profile's and the global home's `cordis.patch.yml` can be written; global writes affect every profile.
- Manager entries and independent server rows in the current configuration prefer DSH's `configEditor`, which preserves inherited values and comments, validates configuration, and rolls back failed writes.
- The global layer uses read → pure text transform → temp file → atomic rename; this path is also used when the current configuration has no `configEditor`. Both paths preserve comments and unrelated rows.
- API requests require the `x-dsh-plugin: dsh-mcp-skill-panel` header and same-origin access; cross-origin requests are rejected.
- `serverName` must be 1–32 characters from `[A-Za-z0-9_-]`; stdio requires `command`, and streamable-http requires an http(s) URL.

## Known limitations

- The panel reads and writes only the profile and home layers; bundle-, preset-, and plugin-registered servers can only be viewed read-only under “Other active servers”.
- Agent-preset MCP rows are shown from the preset's declared YAML; servers registered by preset plugin code with `register()` may not be enumerable at the Host layer.
- The global configuration is shared by all profiles; changing it affects other profiles and overrides same-named entries in the current configuration. The panel warns and asks for confirmation, but cannot know whether other profiles rely on it.
- Adding an `mcp-manager` row globally replaces the entire `servers` list in the current configuration; make sure every other profile's servers are present before saving.
- `mcp-manager/server` rows are read-only here; edit them in DSH's Connectors page or at their source configuration.
- Skill disabling works only on file-backed skills: it changes frontmatter, not names or folders; registry and built-in skills are read-only.
- Skill deletion works only on file-backed skills and removes the whole skill directory or `.md` file; the skills root, built-in skills, and registry skills cannot be deleted.
- “Open containing folder” depends on DSH's `desktopFiles` service and an available local graphical desktop. Built-in skills inside `app.asar` cannot be opened in a file manager, and the menu action is disabled with an explanation. The action also returns an error when the service or desktop is unavailable.
- ZIP packaging skips symbolic links and special files; all other files (including hidden files) are included as-is, preserving Unix execute bits, with `/` separators and UTF-8 names. Download names and archive entries are sanitized for Windows rules (illegal characters replaced, trailing dots/spaces trimmed, reserved device names avoided), and collisions after sanitization get `~2`, `~3`, … suffixes. Exceeding standard ZIP (ZIP32) size or entry limits returns an error. Archives are built in Host memory and returned as base64 over the same-origin API, so large archives consume memory and the final save location depends on the browser.
- The Skills tab lists skills visible to the Host layer; skills registered only inside a particular agent preset may not appear.
- OAuth authorization / sign-out relies on `mcp-manager`'s authorization service; sign-out clears local authorization but does not revoke the remote token.
- Multiple `mcp-manager` rows in one layer block writes until they are merged.
- Skill installation depends on the `agents` / `agentPresets` / `subagents` services and a default model. The first use creates a dedicated ungrouped session; installation location, extraction, and conflict handling are still performed by the subagent from its prompt.
- Installation leaves a dedicated ungrouped plugin conversation plus a subagent in the sidebar. If that conversation is moved to trash, the next install creates a fresh session id; it **does not restore or reuse a trashed session**. Old sessions can be permanently deleted in Trash. Avoiding sessions altogether would require a deterministic Host-side installer (download/extract/validate in Host).
- Uploaded archives/directories are written to a system temporary directory with a 32 MB per-source limit; URL installs depend on the subagent's network access.
- Installation waits synchronously for the subagent; during a long install the panel stays in the installing state without streaming progress.
- Depends on `yaml`: when installed via `link:`, pnpm does not install package dependencies for a linked package, so `node_modules/yaml` is bundled in this directory.

## Languages

- UI text follows the DSH language setting. Simplified Chinese (`zh`) and English (`en`) are currently implemented; other languages fall back to English.
- The panel, error messages, plugin name, explanations, detail document, and installation conversation title all have both languages. Browser requests carry the active DSH language to the Host, so Host-returned errors follow the selected language.

## Platform compatibility

- **Open containing folder** does not construct shell commands; it calls the host platform's file manager through DSH's `desktopFiles` service (Finder on macOS, Explorer on Windows, the desktop environment on Linux), after validating the path against the Host skill catalog.
- **Package as ZIP** uses Node's built-in `zlib` standard library, with no dependency on system `zip` / PowerShell commands. Paths use Node's `path` API, archive entries always use forward slashes, and ZIP filenames and attributes follow cross-platform readers.
- Skill-list error feedback is sticky at the top of the scroll viewport, so it remains visible while scrolling down the list; successful actions show no notice.
- **Windows paths**: install-result parsing uses `path.isAbsolute()` and supports Windows drive letters and backslashes rather than only POSIX paths starting with `/`.
- Automated tests and UI verification are performed on macOS; Windows and Linux path branches have code-level compatibility handling but have not been run on those systems.
