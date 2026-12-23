---
version: 1.0.2
commit: b96ab4eaf17fef7f5b56e9de85f86dbf559a74d5
source: https://github.com/yoava/obsidian-gummy-agent-panel/blob/1.0.2/RELEASE_NOTES.md
older: true
---

## 1.0.2

**A fix release: the status line no longer reports plan usage as failed
before your first message.**

### For users

- **Plan usage before your first message.** In a new conversation, with no
  Claude Code session running yet, the status line said "usage unavailable -
  click to retry", and retrying could not help. It now reads "usage after
  first message", and the figures appear once a session runs.
- **The repository is now `yoava/obsidian-gummy-agent-panel`.** Links to
  `yoava/obsidian-ai-agent-panel` and `yoava/gummy-agent-panel` redirect
  there; update a clone's remote with `git remote set-url origin
  https://github.com/yoava/obsidian-gummy-agent-panel.git`.

### For contributors

- **Codex next.** The next release is Codex support (1.1.0); the panel
  already runs on macOS, Linux and Windows, and the open platform items are
  fixes.

## 1.0.1

**A documentation release: a clearer comparison table, sharper and more
screenshots in the README, and the repository back under the name the
Obsidian directory knows.** The plugin's code is the same as 1.0.0.

### For users

- **A clearer comparison table.** `COMPARISON.md`'s feature table groups its
  rows (conversations, safety, models and usage, platform) and marks yes and
  no with symbols; the facts and their dates are unchanged.
- **Sharper README screenshots.** Both are retaken at twice the resolution
  from the restored look, with demo notes only.
- **More README screenshots:** the vault tools fixing a broken link and
  setting a property, an edit card's rendered view, and the settings page
  with a CLI profile and per-setting sync.
- **The repository is `yoava/obsidian-ai-agent-panel` again,** the name the
  Obsidian directory knows it by. Links to `yoava/gummy-agent-panel` redirect
  there; update a clone's remote with `git remote set-url origin
  https://github.com/yoava/obsidian-ai-agent-panel.git`.

### For contributors

- **Codex drafts.** PRD-006 (Codex as a second agent), ADR-020 (the agent
  boundary: a Codex client over `codex app-server` behind the existing
  client interface) and TASK-151 (the walking skeleton) are in `docs/work/`
  for review; Codex is planned for 1.1.0. In Bypass, Codex would never ask;
  what it can reach would be the profile's sandbox setting.
- **`npm test` passes on macOS.** The shell working-directory test expected
  `/tmp`, but macOS reports its real path, `/private/tmp`.
- **`make verify` still fails on macOS** in the policy-script tests, which
  set a memory limit macOS refuses; run the gate on Linux until the plan's
  backlog item lands.

## 1.0.0

**The plugin is now Gummy Agent Panel, the panel is redrawn, `/clear` keeps
your conversation on screen, and Claude Code's status commands are answered
without spending tokens.** The panel draws in its own light and dark
palettes, prompts and turns are easier to follow and to get back to,
settings sit on one page, and a round of security hardening limits what a
synced or edited file can make the panel do.
The release carries everything since 0.4.0, the last published version; a
device that ran an unpublished 0.5.0 build updates the same way.

### What's new

- **The plugin is now Gummy Agent Panel,** part of the Gummy suite. The name
  changes in the plugin list, the panel title, Settings, the command palette
  and notices. The plugin id stays `ai-agent-panel`, so settings,
  conversations and hotkeys carry over with nothing to do.
- **Plainer README and plugin description.** They say up front that the
  open note goes with each message by default, that reading never asks, and
  that Claude Code sends what it reads to Anthropic; Codex support is next.
- **Read and get around a long conversation.** Each prompt shows its send
  time and context, numbered as a card or shown as a bubble, in a prompt color
  you pick (Sand by default). The prompt of the turn you are reading stays
  pinned at the top, a rail beside the messages has a tick per prompt, and a
  long conversation reopens at once, last screen first. Rename a conversation
  from its tab or row.
- **See what Claude is doing.** A turn reads *Working*, *Writing* or *Waiting
  for you* with its time; a working line stays at the end while Claude works;
  thinking sits behind a toggle; replies stream as formatted Markdown.
  Consecutive tool calls form one card of steps, each opening to its input,
  result or diff; subagents are rows that open to their own replies; background
  tasks are listed with Stop. MCP tools are named readably and images a tool
  returns are shown. A finished turn's footer holds *Restore files*, *Branch*,
  copy, duration and the turn's own cost.
- **`/clear` clears Claude's context and keeps your conversation.** A
  "Context cleared" divider marks the point; the messages above stay, dimmed
  and folded when long. *Undo* on the divider brings the cleared session back
  until you send another message; the permission mode and model the clear
  dropped are set again. A `/clear` typed during a turn waits for the turn,
  and one with agents running asks before stopping them. Compaction shows
  the same way, as a divider with the token counts and a *Summary* button.
- **Claude Code's info commands, answered in the panel.** `/context`, `/mcp`,
  `/status`, `/memory`, `/hooks`, `/permissions`, `/skills`, `/chrome`,
  `/sandbox`, `/cost` and `/help` render as cards with no turn and no tokens.
  `/mcp` can reconnect, enable and disable servers. `/` autocomplete says what
  each command does.
- **One status line under the composer.** Model, effort, permissions, profile,
  the context meter and plan usage share one line; each opens a popover. The
  context segment counts down the prompt cache's estimated time left, offers
  *Compact* and tints while Claude compacts; plan usage lists every limit
  with its reset time.
- **Tabs drawn as Obsidian tabs**, with a hover card per tab, a list of every
  open conversation when they no longer fit, equal widths, and a conversation
  column on wide panels (automatic by width on new installs).
- **A new look.** The panel, its popovers and dialogs draw in their own light
  and dark palettes with your Obsidian accent, set in Geist and Geist Mono
  (bundled, about 70 KB, no download). *Theme* is *Auto*, *Light* or *Dark*;
  Obsidian's own menus, notices and settings window keep Obsidian's look.
  Light-mode text meets 4.5:1 contrast. The panel works down to a 300 px
  pane. A changes chip, `N files +x -y`, opens
  the files the conversation changed.
- **Settings on one page.** Sections under a bar of links, a search field, a
  *Modified* filter showing each changed setting with its default, and reset
  per setting, per section or for everything, with Undo. Tab placement is
  picked from picture cards. CLI profiles are
  stacked with their own *Run via WSL*, path, *Claude in Chrome*, *Sandbox*,
  extra arguments and *Use for new conversations*; a profile whose Claude Code
  is not found is flagged with *Fix it*.
- **Claude in Chrome, the sandbox and your own CLI arguments, per profile.**
  Turn Claude Code's browser integration on for a
  profile, switch its Bash sandbox on or off (macOS, Linux and WSL2), and add
  arguments such as `--add-dir`; flags the panel sets itself are refused with
  a reason. Changes reach open conversations when you close settings.
- **Smaller things you will notice.** The prompt box grows with its text;
  images open large in a viewer with Left and Right between a message's
  images; a selection sent with a message names its note and line range, and
  the note chip reads "N lines selected"; a new conversation offers starters
  (*Summarize*, *Find notes that should link here*, *Draft a follow-up from
  the selection*); commands to bind to keys: *Focus prompt box*, *Stop
  Claude's turn*, *Next* and *Previous conversation tab*; a *Show tooltips*
  setting; *GitHub Sponsors* and *Buy Me a Coffee* at the foot of settings.

### Improvements and fixes

- **Code in tables shows as text.** With a plugin that redraws tables, such
  as TableBase, inline code, math and images in a reply's table showed as
  random tokens such as `i5a1105fz7yzq2z`. They now show as their text.
- **A focused tab's ring is whole.** The active tab's feet no longer paint
  over the keyboard focus ring.
- **Security: what a synced or edited file may do.** The default permission
  mode, Bypass, vault instructions, the `!` shell escape and the vault tools
  are now per device, so a synced settings file cannot switch them on, start
  conversations in Bypass, add CLI profiles or fill the model picker. Stored
  conversation files are checked field by field: ids, models, efforts,
  profiles, paths and times that could act as flags or point outside the
  vault are ignored, and a conversation resumes only a session this device
  recorded. Nothing to do; a value that fails a check is dropped.
- **Security: permissions.** Auto-approve shows a card for every request
  Claude Code meant you to see: escalated by your rules or hooks, flagged by
  its safety checks, an MCP tool set to always ask, or a command asking to run
  outside the sandbox (also from a CLI that sends no reason fields). The
  permission control shows the mode Claude Code reports.
- **Security: rendering and export.** Replies, thinking and exports can no
  longer run other plugins' code (`dataviewjs`, inline `$=`, Templater `<%`,
  Dataview `::`) or load remote images, percent-encoded addresses included;
  raw HTML shows as text; links open
  only for `http`, `https`, `mailto` and `obsidian`; a stored context path
  that is no vault path is left out of exported notes.
- **Security: vault tools and launch.** `obsidian_rename` refuses targets
  outside the vault, in the configuration folder, hidden (`.claude/`,
  `.mcp.json`), shaped like a Windows short name (`MCP~1.JSO`) or holding a
  character Obsidian forbids (`* " < > : | ?`). A `claude.cmd` path cmd.exe
  would misread is refused and always quoted; a WSL path and `!` command no
  longer pass through the distro's default shell, so `$(...)` and `'$HOME'`
  behave as in a terminal.
- **Conversation and history.** Branch starts at the chosen turn, leaves
  the source's cost out and is disabled on turns a compaction summarized
  away; a reopened conversation keeps its model, effort,
  profile and cost; `/compact` and other slash commands are sent as typed; a
  model change or a manual `/compact` no longer counts as your message; a
  model Claude Code refused stays refused; a permission card no longer
  outlives a restart; conversation files that cannot be read or saved say so,
  and a malformed entry is skipped; titles, pins and deletes behave.
- **Edits and restores.** *Restore files* uses Claude Code's own
  checkpoints after listing the files it would change. Edit cards place a
  reported path as spelled, keep vault bounds after `..`, follow subagent
  edits and, on macOS, compare the vault root in NFC, so an accented vault
  path no longer puts every edit outside the vault. Diffs
  show three lines of context with folded gaps that open in place, draw in
  batches, and "Review changes" opens at once however many files changed.
- **Panel and settings.** Settings of the wrong type load as defaults; a
  setting switched between device-only and synced is kept even when saving
  fails; the first device to update from an older version keeps its security
  settings;
  the composer, cards and question forms are reachable by keyboard; the
  commands list stays open; `/usage` runs the exact command and is saved in
  order; closed tabs release their embeds; one usage timer serves every
  panel; only PNG, JPEG, GIF and WebP attach, and other files are named.
- **Vault tools.** `obsidian_search` takes `limit` as a whole number from 1
  to 200; `obsidian_active` finds the editor you last focused; a vault-tool
  card names the note it acts on; a rename's reply no longer claims to have
  updated links (Obsidian does, as your link-update setting directs).

### Upgrade notes

- **Update every device.** The `!` shell escape, the vault tools, the
  default permission mode and the vault instructions move out of the synced
  settings file to each device. The first device to update keeps its own
  values (`!` and the vault tools stay off if they were, instructions carry
  over, Plan or Claude Code default stays). A device that updates after
  another gets `!` and the vault tools off and needs its default mode and
  instructions set again. A device still on the old version after another
  has updated runs with `!` and the vault tools on and no instructions until
  it updates.
- **CLI profiles are device-only again.** A device with none of its own
  starts with one auto-detect profile; add yours again.
- **Restore before you update if you still need it.** *Restore files* now
  uses Claude Code's checkpoints under `~/.claude/file-history/`; turns from
  before the update offer no restore, and the panel deletes its old copies
  folder.
- **Sessions resume only where this device ran them.** A conversation copied
  or synced from another machine opens with all its messages, starts a fresh
  session on its next message, and has *Branch* disabled.
- **Conversations with a clear or a fresh start need this release**; an
  older version leaves them out of its list. A conversation saved in Auto-approve asks
  before reopening in it.
- **Codex is not in this release.** The panel drives Claude Code only; a
  second agent is planned for a later release.

### Known issues

- **A message sent while Claude works can be lost when a setting change or a
  new effort restarts Claude Code at the end of that turn** (as before): it
  shows as sent but never runs. Wait for the turn to end before changing
  launch settings or effort.
- **Under a WSL profile, edit cards and the change list treat vault files as
  outside the vault**, since the CLI reports `/mnt/<drive>/...` paths. The
  edits themselves are fine; use a native Linux or Windows profile for the
  vault-relative view.
- **A folder symlinked or junctioned into the vault counts as inside it**
  for edit previews and `obsidian_rename`, since bounds are checked by path
  spelling. Read the card's path before approving a write into such a folder.
- **On native Windows, a `!` command containing `"` may be cut short** by
  `cmd.exe`'s quoting. Avoid double quotes there, or run `!` through a WSL
  profile.
- **On a case-insensitive file system, `obsidian_rename` can overwrite a note
  whose name differs only by case.** Pick a distinct name when a card shows
  one.

### For contributors

- **Agents run the steps the owner approves.** A phase approval, tag, push
  or merge runs on the owner's yes for that item, or on his standing yes when
  every decision-process reviewer agrees on the same commit and the step is
  cheap to undo; a step waiting on the owner never runs on its default, and
  owner decisions go to the session's live note. The constitution now lets
  an agent merge the same way (`AGENTS.md` section 6,
  `docs/current/runbooks/agent-work.md`).
- **The repository starts over as `yoava/gummy-agent-panel`,** with the
  1.0.0 tree as its first commit; the earlier history is archived and
  private. Clone it again: a clone of the old repository shares no history
  with it.
- **Node 24.** `.nvmrc` pins 24.22.3 and `@types/node` moves to 24, the
  Node of Obsidian's Electron 43; run `nvm install` in the repo once.
- **Four 1.0.0 known issues are still open:** real paths before the
  vault-bounds check, the WSL `/mnt` mapping, a `!` command passed verbatim
  to cmd.exe, and the rename existence check ignoring case. Notes:
  `docs/work/tasks/r11-bounds-and-platform-fixes/`.
- **`make verify`** is the one local and CI gate, with Node pinned in
  `.nvmrc`; ESLint warnings fail it, and the release workflow runs it before
  attesting.
- **`AGENTS.md`** is the contributor guide (it names the one shell launch,
  the `claude.cmd` shim, bounded in `docs/current/SECURITY.md`); governing
  docs live under `docs/current/`, records under `docs/records/`, and
  numbered docs start with their ID. The repository records Agentic SDLC
  scaffold 2.4.0, and edits outside the repository ask in Claude Code.
- **Dependabot** opens one pull request per runtime package update, so each
  passes the dependency screen. Its first update, `actions/setup-node` 7.1.0
  in both workflows, landed with this release.
- **PRD-001.R7** says a tab's close button shows on hover only, as the tabs
  have drawn it since 2026-10-13.
- **README and listing:** the README is written as the directory page, with
  two screenshots of a fixture conversation under `docs/images/`; the
  manifest's description names the permission card, the vault tools and the
  user's own CLI login.
- **TypeScript 6.0**, `moment` pinned to 2.31 through `overrides` (dev
  only), in-range ESLint and typescript-eslint updates.
- **The release commit reads `chore(release): <version>`**, so release
  tooling can read every commit; tags stay bare versions, pushed by name.
- **Every release asset is attested**, `manifest.json` now included, so a
  verified install checks all three files it copies.
- **The constitution** now states the two bounds SECURITY.md discloses: vault
  paths are checked as spelled, and an embedded vault note renders as
  Obsidian renders it.
- **Deferred to 1.0.x** (plan.md): the DES-003 matrix rows that need the
  real CLI, the R28 accessibility audit and the R29 profiles in Obsidian.
- **Records for this release:** the owner's real-CLI run of `/clear` and
  Undo on native Linux and WSL (task 110), the cross-review's design
  corrections, the comparison's download counts from 2026-10-17, and the
  release check of the same day: leakage sweep, byte-identical builds, the
  checklist rows a headless harness can drive, and the PRD-001.R29 profiles.
