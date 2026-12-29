# Gummy site: copy, product facts, install, pages

Checked 2026-12-20 against each product's README on `main`: agent-buddy 88b0510, agent-panel 59295a2 (tag 1.0.2, 16 commits behind), asdlc 2a1ee96, stack-guru bdb2cef, vault-mcp c4ee788 (tag v0.2.0, 2 commits behind). Re-check statuses before the site ships; they move. Checked again 2026-12-24: agent-buddy 1fba8d8, agent-panel tag 1.0.2, asdlc 8f23a46, stack-guru 0353c44, vault-mcp tag v0.4.0. Vault MCP alone checked again 2026-12-29: tag v0.5.0.

Rules for the copy:
- State what a tool does today, and where it runs. No guarantees.
- Unreleased tools say so.
- Every page carries the footer disclaimer.

## Pages (ADR-003)

| Path | Page |
| --- | --- |
| `/` | Home |
| `/together/` | How the tools fit (full scope, ADR-011; Why Gummy on the home page stands in) |
| `/about/` | About |
| `/<product>/` | Overview: what it is, why it, why not the alternatives, vision, status |
| `/<product>/install/` | Install |
| `/<product>/use/` | Usage and use cases |
| `/<product>/docs/` | Manuals |
| `/<product>/changelog/` | Changelog |

Product paths: `/agent-buddy/`, `/agent-panel/`, `/vault-mcp/`, `/asdlc/`, `/stack-guru/`.

Pending Yoav: a page with no content yet is either shown with a "nothing yet" note (current ADR-003) or left out (Codex's proposal). For mockups, use the overview and install pages, which every product can fill.

## Home

- Nav: Tools, Why Gummy, About, GitHub
- H1: AI tools you'll actually like.
- Lead: Five small tools for working with AI coding agents. Each does one job. See what your agents do. Answer them in a click. Enjoy the work.
- Buttons: Pick a tool / See how they fit together
- Under the tool list: Each stands alone. Every tool is being made to run on macOS, Linux and Windows; each page says where it runs today.

### Tools (one line and status each)

| Product | Flavor | Line | Status |
| --- | --- | --- | --- |
| Gummy Agent Buddy | Berry | A little character on your screen, being built to watch your AI agents and let you answer them on the spot. | In development (Phase 0; nothing usable runs yet) |
| Gummy Agent Panel | Mint | Your AI agents, right inside Obsidian. | 1.0.2 |
| Gummy Vault MCP | Blueberry | Lets your AI agents read and use your Obsidian notes. | 0.5.0, Linux and WSL 2 |
| Gummy ASDLC | Apricot | A calm, step-by-step way to build software with AI agents. | No public release yet |
| Gummy Stack Guru | Lemon | Picks a technology stack for your use case and shows the reason for every package. | No public release yet |

The current mockups still say Agent Panel "1.0.0 released", Vault MCP "0.1.0 on Linux" and Stack Guru "Release 2, preview". Use the statuses in this table. Stack Guru's README does not say "preview".

### Why Gummy: "Yummier together"

| Field | Copy A | Copy B |
| --- | --- | --- |
| Lead | Each tool does one job well. Put them together and they cover more of your day with agents. | One small tool is a treat. The whole bag is better. |
| Suite heading | Better as a set | Made to work as a suite |
| Suite line | Use one, or pair them. | One look, one way of working, and tools that pass work to one another. |
| Safety heading | The heavy lifting is done for you | Careful by default |
| Safety line | Careful defaults are built in, so there is less for you to set up. | Each tool ships with safe defaults and good practice already set, so you get to the fun part sooner. |

Yoav has not picked between A and B; the pick is on hold for the redesign.

Pairs (suite column):
- **Pick the stack, then build on it** (Stack Guru + ASDLC): Stack Guru picks a stack and explains every package. ASDLC is for building on it, one reviewed step at a time.
- **Your notes, wherever your agents run** (Agent Panel + Vault MCP): Agent Panel runs an agent inside Obsidian; Vault MCP lets agents elsewhere use the same notes, within rules you set.
- **Every session in view** (Agent Buddy): Agent Buddy is being built to watch your agent sessions and let you answer a question without switching windows.

Built in (safety column):
- **Agents ask first** (Agent Panel): In Agent Panel, edits and commands ask first, unless you have already allowed them in Claude Code or switched to a mode that asks less. Supported file edits can show a diff.
- **What goes to Anthropic** (Agent Panel): Agent Panel makes no network requests of its own and keeps no credentials or telemetry. Claude Code, which it runs, sends your prompts, attached context and anything it reads to Anthropic. By default that includes the open note's path and the text selected in it.
- **Access you decide** (Vault MCP): Vault MCP sits behind Cloudflare Access, and per-action rules say which notes an agent may read or change. Writes are off by default.
- **Choices you can check** (Stack Guru): Stack Guru shows the reason for every package; code ranks the options, and AI only explains them.

Closing line: Each tool's page lists what it does today and where it runs.

### Footer

Gummy tools work with Claude Code, ChatGPT and Obsidian. Unofficial: not affiliated with or endorsed by Anthropic, OpenAI or Obsidian. Links: GitHub, Contact, Licenses.

## Agent Panel overview (product page mockup)

- Tabs: Overview, Install, Use, Docs, Changelog
- H1: Claude Code in a side panel in Obsidian.
- Lead: It reads, edits and reorganizes your notes. Edits, renames and commands ask first, unless you have already allowed them in Claude Code or switched to a mode that asks less; by default, reading files does not ask. It works with Claude Code only.
- Buttons: Install from Community plugins / Source on GitHub
- Facts: Version 1.0.2 · Runs on Obsidian desktop 1.8.7 or later (the README names no operating systems except Windows; not mobile) · Needs Claude Code, installed and logged in · Free, MIT

Why this one:
- Intro: Most agent plugins hand the agent your vault as a folder of text files, so a rename breaks every link to the note. This one was built for a vault used as a second brain.
- **Works on the vault, not a folder:** Six tools run inside Obsidian: rename or move a note (links update as your Obsidian setting directs), list links and backlinks, search by tag, property, heading or folder, read and set properties, see the active note and selection, open a note.
- **Edits are cards you answer:** When a request needs your answer, a card shows what it is about: a command shows what will run, and supported file edits can show a diff. The permission mode is one click away. By default, reading files needs no card; the vault tools ask even to read, unless you have allowed them or switched to a mode that asks less.
- **A conversation you can read later:** Prompts are numbered, turns show their steps, duration and cost, and conversations are saved in the vault's plugin folder. Uninstalling the plugin deletes that folder. Conversations you exported as notes, and the sessions and file checkpoints Claude Code keeps, can remain.
- **What goes to Anthropic:** The plugin itself makes no network requests and has no credentials or telemetry. Claude Code, which it runs, sends your prompts, attached context, pasted images, anything it reads and plan-usage lookups to Anthropic. By default, the open note's path and the text selected in it go with a prompt; click the note's chip to leave them out. Usage counts on your Claude plan; if ANTHROPIC_API_KEY is set when Obsidian starts, that key is billed instead.

When another plugin fits better (intro: "It is one of a dozen such plugins. Install another if one of these is you."):

| If you… | Pick |
| --- | --- |
| want the most-supported choice | Claudian or Copilot: millions of downloads, more agents and features. |
| use Gemini CLI, Kiro or OpenCode | Agent Client: any agent that speaks ACP works without a plugin update. |
| only use Codex | Codex Panel is built around it, with good rate-limit and spend meters. |
| want semantic search over the vault | Smart Connections, Copilot or Companion for Claude. This plugin has none. |

The comparison is dated, with download counts, in COMPARISON.md in the repo.

Where it runs:
- **Requirements:** Obsidian desktop 1.8.7 or later, and Claude Code installed and logged in: `claude` must work in your terminal. The vault tools need Claude Code 2.1.210 or later. The vault must be on the local file system.
- **Windows:** A native `claude.exe` or `claude.cmd` works as is (a `claude.cmd` path containing `&`, `^`, `%`, `!` or a quote is refused: use the native build). For Claude Code inside WSL, Detect in settings turns on Run via WSL.
- **Mobile:** not supported. No plugin that drives a local command-line agent can run there.

Trademark line: Unofficial: not affiliated with, endorsed by, or sponsored by Anthropic, OpenAI or Obsidian. "Claude" and "Claude Code" are trademarks of Anthropic, PBC; "Codex" and "ChatGPT" of OpenAI; "Obsidian" of Dynalist Inc.

## Install (per product, from each README)

### Agent Panel

- Community plugins: Settings > Community plugins > Browse, search **Gummy Agent Panel**, install, enable.
- BRAT: add `yoava/obsidian-gummy-agent-panel`.
- From source:
  ```bash
  git clone --branch 1.0.2 https://github.com/yoava/obsidian-gummy-agent-panel.git
  cd obsidian-gummy-agent-panel
  npm ci
  npm run build
  ```
  Copy `manifest.json`, `main.js` and `styles.css` to `<vault>/.obsidian/plugins/ai-agent-panel/` and enable the plugin.
- Verify a release: `gh attestation verify main.js --repo yoava/obsidian-gummy-agent-panel` (and the same for the other two files).

### Vault MCP (0.5.0, Linux and WSL 2)

Needs Node 26.15.0 on Linux, or on Windows through WSL 2; it refuses to start on macOS. The full steps are in `src/content/products/vault-mcp.json`.

```sh
npm ci && npm run build
node dist/cli.js dry-run --config config.yaml   # what would be served
node dist/cli.js serve --config config.yaml     # MCP at /mcp
```

By default it has no public listener, and it authenticates every request with a Cloudflare Access assertion. Deploy it behind Cloudflare Tunnel and Access. Works with Claude and ChatGPT.

### Stack Guru (no public release yet; macOS, Linux, Windows)

A local web app: one Go binary serving a React UI at http://127.0.0.1:8484. Explanations need `claude` on PATH. The build needs Go, and the UI build needs the Node in `.node-version` with Corepack enabled.

```sh
cd web && pnpm install --frozen-lockfile && pnpm build && cd ..
go run ./cmd/gummy-stack-guru
```

Claude Code skill (put the binary on PATH as `gummy-stack-guru`; rerun the last line after each upgrade):

```sh
make install
mkdir -p ~/.claude/skills/gummy-stack-guru
gummy-stack-guru skill > ~/.claude/skills/gummy-stack-guru/SKILL.md
```

The repository is private, so the install page says that and shows none of these steps yet.

`make install` needs a POSIX shell and Python 3.9 or later (on Windows: WSL, or Git Bash with the python.org Python). On Windows, use Command Prompt:

```bat
cd web && pnpm install --frozen-lockfile && pnpm build && cd ..
go install ./cmd/gummy-stack-guru
mkdir "%USERPROFILE%\.claude\skills\gummy-stack-guru"
gummy-stack-guru skill > "%USERPROFILE%\.claude\skills\gummy-stack-guru\SKILL.md"
```

The embedded data is a fictional sample.

### Agent Buddy, ASDLC

Nothing to install from here: Agent Buddy is in Phase 0 ("Nothing usable runs yet"), and ASDLC 2.8.7 is finished but its repository is not public. Their install page says so.
