# AGENTS.md — GhostType (working name)

A Windows-first VS Code extension that **simulates a human developer at work**: typing with realistic rhythm, making and fixing typos, scrolling back to old lines, selecting and deleting blocks, rewriting sections, and occasionally running terminal commands. An optional native helper adds real OS-level mouse and keyboard actions.

This file is the single source of truth for AI coding agents working in this repo. Read it fully before changing code.

**Related docs:**
- [`CODING_STANDARDS.md`](./CODING_STANDARDS.md): naming, structure, comments, testing, Git workflow.
- [`SOURCE_REPLAY.md`](./SOURCE_REPLAY.md): importing code from other repos, folders, or file sections and replaying it as a typing session (fidelity, licensing, AI vs local planning).

---

## 1. Purpose and intended use

**Intended use:** demos, screencasts, tutorials, onboarding videos, UI/UX testing of editors, teaching material, and developer-tool testing.

**Out of scope (do not build, do not assist with):**
- Faking activity on time trackers, "active status" monitors, or productivity-surveillance software.
- Defeating proctored exams or assessments.
- Inflating commit/contribution graphs or fabricating work history.
- Anything that runs hidden or without a visible stop control.

Agents must refuse to add features whose only purpose is evading detection of automation. Randomization exists for *natural-looking playback*, not for deception.

---

## 2. Tech stack (decided)

| Layer | Choice | Why |
|---|---|---|
| Extension language | **TypeScript 5.x (strict)** | First-class VS Code API typings |
| Min VS Code | **1.93+** | Stable Terminal Shell Integration API |
| Bundler | **esbuild** | Fast, simple, recommended for extensions |
| Package manager | **pnpm** | Fast, strict dependency tree |
| Schema/validation | **zod** | Runtime validation of action scripts, infers TS types |
| Unit tests | **Vitest** | Behavior model is pure logic and tests fast without VS Code |
| Integration tests | **@vscode/test-electron + Mocha** | Real extension host |
| Lint/format | **Biome** (or ESLint + Prettier if preferred) | Single fast tool |
| Native bridge | **Rust** (`windows` crate, `SendInput`, optional UI Automation) | Single small `.exe`, no Electron ABI problems (unlike robotjs/nut.js), memory-safe |
| Bridge IPC | **Windows named pipe, newline-delimited JSON-RPC 2.0** | Local only, no ports opened, no HTTP stack involved |
| Local LLM planner (optional) | **Ollama-compatible local endpoint via Node `http` module** | Offline, private; adapter interface so other providers can plug in |
| Packaging | **@vscode/vsce** | Standard `.vsix` |
| CI | **GitHub Actions (windows-latest)** | Build, test, package |

Notes:
- Do **not** use `curl` or WinINet for any network operation. Use Node's built-in `http`/`fetch` inside the extension and `tokio`/raw pipes in Rust. The bridge does not need internet access at all.
- Do **not** use native Node modules (robotjs, nut.js, node-ffi). Native work lives in the Rust helper.
- Fallback bridge (cheaper to prototype): **AutoHotkey v2** script speaking the same JSON-RPC over stdin/stdout. Keep the protocol identical so the Rust helper can replace it.

---

## 3. Repository layout

```
ghosttype/
├─ AGENTS.md
├─ package.json                 # contributes: commands, settings, keybindings, status bar
├─ tsconfig.json
├─ esbuild.mjs
├─ src/
│  ├─ extension.ts              # activate/deactivate, command registration
│  ├─ core/
│  │  ├─ session.ts             # run lifecycle: idle→running→paused→stopped
│  │  ├─ scheduler.ts           # async queue, cancellation tokens, pause/resume
│  │  └─ events.ts              # internal event bus, telemetry for the UI
│  ├─ script/
│  │  ├─ schema.ts              # zod schemas for actions (source of truth)
│  │  ├─ loader.ts              # JSON/YAML/JSONC loading + validation
│  │  └─ compiler.ts            # high-level actions → micro-steps
│  ├─ behavior/
│  │  ├─ rng.ts                 # seeded PRNG (mulberry32 / xoshiro)
│  │  ├─ timing.ts              # log-normal keystroke delays, digraph speed table
│  │  ├─ typos.ts               # QWERTY neighbor map, typo/notice/fix model
│  │  ├─ rhythm.ts              # bursts, hesitation, thinking pauses
│  │  ├─ personas.ts            # parameter presets
│  │  └─ patterns.ts            # non-linear edit patterns (skeleton-first, revisit, rename)
│  ├─ executor/
│  │  ├─ editor.ts              # type, delete, select, move, edit ops
│  │  ├─ scroll.ts              # smooth scroll, reveal, revisit
│  │  ├─ files.ts               # open/split/close editors
│  │  ├─ terminal.ts            # createTerminal, per-char sendText, shell integration
│  │  ├─ verify.ts              # compare document vs expected text, reconcile
│  │  └─ settings.ts            # temporary setting overrides + guaranteed restore
│  ├─ planner/
│  │  ├─ diff.ts                # target file/git history → plausible edit journey
│  │  ├─ llm.ts                 # LLM adapter (interface + Ollama impl)
│  │  └─ recorder.ts            # record a real session → replayable script
│  ├─ bridge/
│  │  ├─ client.ts              # named-pipe JSON-RPC client, spawn/health/restart
│  │  ├─ protocol.ts            # shared request/response types
│  │  └─ calibration.ts         # window/caret → screen coordinate mapping
│  ├─ safety/
│  │  ├─ killswitch.ts          # global stop, user-input detection
│  │  ├─ allowlist.ts           # terminal command policy
│  │  └─ sandbox.ts             # scratch workspace management
│  └─ ui/
│     ├─ statusbar.ts           # run state, pause/stop buttons
│     └─ panel.ts               # optional webview control panel
├─ helper/                      # Rust crate (Windows bridge)
│  ├─ Cargo.toml
│  └─ src/{main.rs, pipe.rs, input.rs, curve.rs, uia.rs}
├─ scripts-examples/            # sample action scripts (*.ghost.json)
├─ test/
│  ├─ unit/                     # Vitest (behavior, compiler, schema)
│  └─ integration/              # @vscode/test-electron
└─ .github/workflows/ci.yml
```

---

## 4. Architecture

```
Source (script / diff / LLM / recording)
        │  validated by zod schema
        ▼
   Compiler  ── high-level actions → micro-steps (key, wait, move, scroll…)
        │            ▲
        │       Behavior model (rng, timing, typos, personas, patterns)
        ▼
   Scheduler  ── cancellable async queue; pause/resume; input-conflict guard
        │
        ├──► Executor (VS Code API)  → editor / terminal / files
        └──► Bridge client (JSON-RPC over named pipe) → Rust helper → SendInput
```

Principles:
1. **Pure core, impure edges.** `behavior/`, `script/`, and the compiler must not import `vscode`. They must be unit-testable in plain Node.
2. **Everything cancellable.** Every awaited step takes a cancellation token. Stop must take effect within ~50 ms.
3. **Deterministic by seed.** Same script + same seed + same persona = identical micro-step stream. Never call `Math.random()` outside `rng.ts`.
4. **Restore on exit.** Setting overrides and temp state are restored in a `finally` and also on `deactivate()`.
5. **Verify, don't trust.** After each block, compare the document to expected text and reconcile if auto-complete or formatters interfered.

---

## 5. Action DSL (v1)

Scripts are JSON/JSONC (`*.ghost.json`), validated by zod. Every action may carry `persona`, `seed`, and `id`.

```jsonc
{
  "version": 1,
  "seed": 1337,
  "persona": "careful",
  "workspace": "scratch",
  "actions": [
    { "op": "openFile", "path": "src/app.ts", "create": true },
    { "op": "type", "text": "import fs from 'fs';\n\nfunction main() {\n}\n" },
    { "op": "moveTo", "line": 3, "col": 0 },
    { "op": "type", "text": "  console.log('hello');\n" },
    { "op": "think", "ms": [800, 2500] },
    { "op": "scrollTo", "line": 1, "smooth": true },
    { "op": "selectLines", "from": 3, "to": 4 },
    { "op": "delete" },
    { "op": "renameSymbol", "from": "main", "to": "run" },
    { "op": "terminal", "cmd": "node app.js", "waitForExit": true }
  ]
}
```

### Core ops

| Op | Meaning |
|---|---|
| `openFile`, `closeFile`, `splitEditor`, `focusEditor` | File and layout control |
| `type` | Human-like typing via the `type` command |
| `paste` | Instant insert (humans paste too) |
| `moveTo`, `moveBy` | Cursor movement (line/col, word, paragraph) |
| `select`, `selectLines`, `selectWord`, `selectBlock` | Selection |
| `delete`, `backspace`, `deleteWord`, `deleteLine` | Removal |
| `replace` | Select then retype a region |
| `undo`, `redo` | Real undo stack |
| `scrollTo`, `scrollBy`, `revisit` | Scrolling and looking back |
| `think`, `idle` | Pauses |
| `terminal` | Type a command, optionally wait for exit and read output |
| `command` | Execute an arbitrary VS Code command by id (allowlisted) |
| `save`, `format` | Save, format document |
| `bridge.*` | `mouseMove`, `click`, `drag`, `key`, `hotkey` via helper |
| `repeat`, `branch` | Control flow (branch can depend on terminal exit code) |

---

## 6. Behavior model

### Timing
- Inter-key delay ~ **log-normal** (per-persona μ, σ), never uniform.
- Digraph table: common pairs (`th`, `er`, `in`, `re`, `on`) are faster; symbols, brackets, and shift-combos are slower.
- Bursts: occasional 3–8 key fast runs followed by a short hesitation.
- Pauses: after newline, `{`, `;`, end of function, and before "new thoughts"; rare long pauses (seconds).

### Typos
- QWERTY adjacency map for substitutions, plus transposition, double-press, and skipped-key models.
- Flow: typo → keep typing 0–3 chars (notice delay) → backspace burst → retype.
- `leaveBehind` probability: some typos are left and fixed later during a revisit.

### Non-linear patterns (`patterns.ts`)
1. **Skeleton first**: signatures/braces first, bodies filled after.
2. **Imports later**: jump to top to add imports once used.
3. **Rename pass**: rename a variable across lines.
4. **Delete & rewrite**: remove a function and write a better version.
5. **Comment churn**: add a comment, later delete or reword it.
6. **Review scroll**: scroll up, pause, scroll back down.
7. **Hesitant delete**: select block, pause, then delete (or deselect).

### Personas (presets)
`careful`, `fast-sloppy`, `senior-calm`, `beginner`, `live-coding-demo`, `custom` (user JSON). A persona is only a parameter set: μ/σ, typo rate, pause rates, revisit rate, scroll style.

---

## 7. Executor rules (VS Code API)

| Behavior | Implementation |
|---|---|
| Typing | `commands.executeCommand('type', { text: ch })` per character so auto-close, auto-indent, and IntelliSense behave as in real typing |
| Backspace/delete | `deleteLeft`, `deleteWordLeft`, `editor.action.deleteLines` |
| Cursor/selection | `cursorMove` (with `select`), or set `editor.selections` |
| Scroll | `editorScroll` in small steps for smooth motion; `revealRange` for jumps |
| Replace block | select range → `deleteLeft` → type |
| Terminal | `window.createTerminal`, `sendText(ch, false)` per char, then `sendText('', true)` |
| Terminal result | Shell Integration: `onDidEndTerminalShellExecution`, `execution.read()` |
| Files | `showTextDocument`, `workbench.action.splitEditorRight`, etc. |

### Setting overrides during a run (restore afterward)
Override at **workspace/global scope with recorded originals**, and restore in `finally`:
- `editor.autoClosingBrackets`, `editor.autoClosingQuotes`, `editor.autoIndent` (configurable per run; default = keep user's behavior and verify instead)
- `editor.acceptSuggestionOnCommitCharacter` → `false`
- `editor.formatOnType`, `editor.formatOnPaste` → `false`
- `editor.inlineSuggest.enabled` → `false` (silence Copilot ghost text)
- `editor.quickSuggestionsDelay`, `editor.smoothScrolling` → optionally `true`
- `files.autoSave` → `off`

### Verification
After each `type` block, read the document range and diff against the expected text. If it differs, reconcile by selecting the region and retyping, or log a warning in "strict" mode.

---

## 8. Native bridge (Rust helper, Windows)

**Purpose:** real mouse movement, clicks, drags, and OS-level keys, for things the API cannot do (visible cursor, clicking the Explorer, Command Palette via real hotkey).

**Process model:** the extension spawns `ghosttype-helper.exe` with `child_process.spawn`, creates a named pipe `\\.\pipe\ghosttype-<pid>-<nonce>`, and speaks JSON-RPC 2.0, one message per line.

**Methods (v1):**
```
ping()                          → { version }
mouse.move({x, y, durationMs, curve})
mouse.click({button, count})
mouse.drag({from, to, durationMs})
mouse.scroll({dx, dy})
key.press({vk | char, modifiers})
key.type({text, delays[]})
window.find({titleContains}) → { hwnd, rect }
window.focus({hwnd})
screen.info() → { monitors[], dpiScale }
shutdown()
```

**Implementation notes:**
- Use `SendInput` with `INPUT_MOUSE`/`INPUT_KEYBOARD`. Use absolute coordinates normalized to 0–65535 across the virtual desktop.
- Mouse paths: cubic Bézier or minimum-jerk curves with slight overshoot and jitter; speed follows Fitts-like easing.
- Handle **DPI scaling** and **multi-monitor** explicitly (per-monitor DPI awareness manifest).
- **UIPI limitation:** the helper cannot inject into elevated windows unless it also runs elevated. Document it; do not auto-elevate.
- **Caret position:** VS Code API does not expose screen coordinates of the caret. Use calibration (known window rect + line height + gutter width + scroll offset) or UI Automation as a best effort. Bridge actions targeting precise text positions are *approximate*.
- Helper must exit when the pipe closes or the parent dies (job object / parent PID watch).
- Helper binary is shipped signed if possible, built reproducibly in CI, and only accepts connections from the creating process (pipe ACL).

---

## 9. Safety and control (non-negotiable)

1. **Kill switch:** global keybinding (default `Ctrl+Alt+Esc`, configurable) + status-bar Stop button, always visible during a run. Stop cancels the scheduler and shuts down the helper.
2. **Pause/Resume** on the same controls.
3. **User-input guard:** detect selection/text changes not caused by the executor (compare against expected state with a causal-tag mechanism) and pause with a prompt: *Resume / Rewind / Stop*.
4. **Terminal policy:** default is **confirm every command**. Modes: `confirm` (default), `allowlist` (regex list in settings), `dryRun` (type but never press Enter). Hard-blocked patterns by default (recursive deletes, formatting disks, registry edits, credential exfiltration); the block list is not overridable by scripts or LLM output.
5. **`command` op allowlist:** only a curated set of VS Code command ids runs from scripts.
6. **Sandbox first:** default workspace is a generated scratch folder; running in a real workspace requires an explicit opt-in per run.
7. **LLM output is untrusted input.** It goes through the same zod validation, allowlists, and confirmations as any script.
8. **Visible-run principle:** no background/hidden mode, no hiding the status bar item.
9. **Workspace Trust:** declare `untrustedWorkspaces: { supported: false }` for terminal and bridge features.

---

## 10. VS Code contribution points

**Commands:** `ghosttype.runScript`, `ghosttype.runSelection`, `ghosttype.pause`, `ghosttype.resume`, `ghosttype.stop`, `ghosttype.recordStart`, `ghosttype.recordStop`, `ghosttype.pickPersona`, `ghosttype.openPanel`.

**Settings (`ghosttype.*`):** `persona`, `seed`, `speedMultiplier`, `typoRate`, `terminal.mode`, `terminal.allowlist`, `bridge.enabled`, `bridge.helperPath`, `overrides.autoClosing`, `overrides.suggestions`, `verify.mode` (`off|warn|strict`), `killswitch.keybinding`.

**Keybindings:** stop/pause defaults, active when `ghosttype.running`.

**Context keys:** `ghosttype.running`, `ghosttype.paused`.

**Activation:** `onCommand:*` only. Never `*` and never `onStartupFinished`.

---

## 11. Coding conventions for agents

> **Full standards live in [`CODING_STANDARDS.md`](./CODING_STANDARDS.md)** (naming, file/module structure, comments and TSDoc, error handling, testing, Git workflow, review checklist). Read it before writing code. The rules below are the short, non-negotiable summary.

- TypeScript `strict`, no `any` (use `unknown` + zod), no non-null assertions unless commented.
- `async/await` only; every long-running function accepts `CancellationToken`.
- No `Math.random`, no `Date.now()` for behavior decisions inside `behavior/` (inject `rng` and `clock`).
- No `vscode` imports in `core/`, `script/`, `behavior/`, `planner/` logic files (adapter files are the exception).
- Keep functions small; one responsibility per file listed in §3.
- Log through a single `Logger` that writes to an Output Channel; never `console.log` in shipped code.
- Dispose everything: push subscriptions to `context.subscriptions`.
- Errors in a run must never leave overridden settings or a live helper process behind.
- Network: no `curl`, no WinINet. Use Node `http`/`fetch` only where a feature truly needs it (the LLM adapter, local endpoint by default).
- Windows paths: use `path`/`vscode.Uri`, never string-concatenated separators; test with spaces and non-ASCII in paths.

---

## 12. Commands (dev)

```powershell
pnpm install
pnpm build            # esbuild bundle -> dist/extension.js
pnpm watch
pnpm test:unit        # Vitest
pnpm test:integration # @vscode/test-electron
pnpm lint
pnpm package          # vsce package -> .vsix
cd helper; cargo build --release   # -> helper/target/release/ghosttype-helper.exe
```

Launch/debug with **F5** (Extension Development Host).

---

## 13. Testing strategy

- **Unit (Vitest):** timing distributions (statistical bounds), typo model, seeded determinism (same seed → identical stream), schema validation (bad scripts rejected with helpful errors), compiler output snapshots.
- **Integration:** run a tiny script in the extension host and assert final document text, assert settings restored, assert stop cancels in <100 ms, assert terminal policy blocks denied commands.
- **Helper (cargo test):** curve generation, coordinate normalization, protocol parsing; manual test checklist for multi-monitor and 125%/150% DPI.
- **Golden runs:** a few `.ghost.json` scripts with expected end-state files.

---

## 14. Feature menu (decide what goes in the demo)

Mark with `[x]` what to include in v0.1.

### Tier A — Core demo
- [ ] Human-like typing with log-normal timing
- [ ] Pause / resume / stop + status bar
- [ ] Backspace, delete word/line, select and delete block
- [ ] Smooth scroll and "scroll back to old line"
- [ ] Seeded randomness, replayable runs
- [ ] 3 personas (careful, fast-sloppy, live-coding-demo)

### Tier B — Realism
- [ ] Typo engine with notice-and-fix, plus leave-behind typos
- [ ] Non-linear patterns (skeleton-first, imports later, rename pass)
- [ ] Delete-and-rewrite sections
- [ ] Review scrolling and hesitation before deletes
- [ ] Setting overrides + verification/reconcile
- [ ] Real undo/redo usage

### Tier C — Terminal
- [ ] Type commands char-by-char and run
- [ ] Wait for exit + read output (shell integration)
- [ ] Confirm / allowlist / dry-run modes
- [ ] Branch on exit code (e.g., fix code if tests fail)

### Tier D — Planning sources
- [ ] JSON/JSONC action scripts with schema + editor IntelliSense (JSON schema contribution)
- [ ] Diff-driven generator (target file → edit journey)
- [ ] Git-history replay (recreate a file's commit history as typing sessions)
- [ ] Local LLM planner (reactive to terminal output)
- [ ] Session recorder (record yourself, replay with variation)

### Tier E — Native bridge (Windows)
- [ ] Rust helper with named-pipe JSON-RPC
- [ ] Human-like mouse movement (Bézier + jitter)
- [ ] Clicking Explorer / tabs / Command Palette via real input
- [ ] Real hotkeys (Ctrl+P, Ctrl+Shift+P, Ctrl+`)
- [ ] Window focus/calibration, DPI and multi-monitor handling
- [ ] AutoHotkey v2 fallback bridge

### Tier F — Polish
- [ ] Webview control panel (speed slider, persona picker, live timeline)
- [ ] Highlight "ghost cursor" decoration for current action
- [ ] Export run as storyboard/log (JSON) for video editing
- [ ] Markers/chapters for screen-recording tools
- [ ] Marketplace packaging, icon, README with GIFs

---

## 15. Suggested milestones

1. **M0 (1–2 days):** scaffold, `type` with timing, stop/pause, status bar.
2. **M1:** editing ops, scroll, selection, seeded RNG, 3 personas.
3. **M2:** typo engine, settings overrides, verification.
4. **M3:** DSL + zod + JSON schema, example scripts.
5. **M4:** terminal ops with policy.
6. **M5:** patterns + diff planner.
7. **M6:** Rust bridge, mouse curves, hotkeys.
8. **M7:** local LLM planner, recorder, panel, packaging.

---

## 16. Known limitations (be honest in docs and UI)

- VS Code API cannot move the OS mouse, draw overlays on the workbench, or read caret screen coordinates.
- `type` command only affects the active text editor; other inputs need commands, `sendText`, or the bridge.
- Auto-complete, Copilot, formatters, and other extensions can alter typed text; verification is mandatory for correctness.
- Terminal output reading depends on shell integration (best on PowerShell/pwsh, bash, zsh; limited on `cmd`).
- Remote (SSH/WSL/Codespaces): the extension host runs remotely, so the bridge must run on the local UI side. v1 is **local desktop Windows only**.
- Web extension hosts cannot spawn processes (no terminal automation, no bridge).
- Elevated windows block input injection from a non-elevated helper (UIPI).
- Another user action during a run can desync state; the input guard pauses but cannot prevent it.

---

## 17. Open decisions (for the project owner)

1. Final name and publisher id.
2. Which tiers in §14 ship in v0.1.
3. Rust helper vs AutoHotkey for the first bridge prototype.
4. Biome vs ESLint + Prettier.
5. Default terminal mode (`confirm` recommended).
6. Whether the LLM planner is local-only or supports remote providers.
7. License (MIT recommended) and whether the helper is signed.

---

## 18. Definition of done (per feature)

- Types validated with zod where input crosses a boundary.
- Unit tests for pure logic; integration test if it touches the VS Code API.
- Cancellation works mid-operation.
- Settings/helper state restored after success, error, and stop.
- Documented in README and, if user-facing, in `package.json` contributions.
- No new dependency without a one-line justification in the PR description.
