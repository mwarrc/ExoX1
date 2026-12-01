# Exo1X

A Windows-first VS Code extension that simulates a human developer at work: realistic typing rhythm, pauses, and eventually typos, scrolling, terminal commands, and native input. Built for **demos, screencasts, tutorials, onboarding videos, UI/UX testing, and teaching**.

Exo1X is deliberately visible: runs stay in scratch folders by default, a Stop button is always shown while a run is active, and there is no hidden or background mode.

## Current scope (M0)

- Typing with log-normal inter-key delays, digraph speedups, symbol slowdowns, and punctuation pauses.
- Seeded, replayable runs with three personas: `careful`, `fast-sloppy`, `live-coding-demo`.
- JSON/JSONC action scripts (`openFile`, `type`, `think`) with editor IntelliSense.
- Pause / resume / stop from the status bar or keyboard, with immediate cancellation.
- Scratch-workspace sandbox; writing into the current workspace requires a modal confirmation.

Later milestones add the typo engine, edit patterns, editing/scroll ops, terminal policy, diff planning, and the optional Rust input bridge. See `AGENTS.md` for the full roadmap and safety rules.

## Quick start

1. Install dependencies and build:

   ```powershell
   corepack enable
   pnpm install
   pnpm build
   ```

2. Press <kbd>F5</kbd> to launch an Extension Development Host.
3. Open `scripts-examples/hello.ghost.json` and run **Exo1X: Run Script** from the Command Palette.
4. Watch the status bar. Use **Exo1X: Pause**, **Exo1X: Resume**, or **Exo1X: Stop** (<kbd>Ctrl+Alt+Esc</kbd>).

You can also select script text in any editor and run **Exo1X: Run Selected Script**.

## Script format

```jsonc
{
  "version": 1,
  "seed": 1337,
  "persona": "careful",
  "workspace": "scratch", // or "current" (asks for confirmation)
  "actions": [
    { "op": "openFile", "path": "hello.ts", "create": true },
    { "op": "type", "text": "console.log('hello');\n" },
    { "op": "think", "ms": [800, 2500] }
  ]
}
```

Individual actions may override `persona`, `seed`, and `id`. Seed and persona from settings are used when the script omits them.

## Commands and shortcuts

| Command | Shortcut |
|---|---|
| `ghosttype.runScript` | — |
| `ghosttype.runSelection` | — |
| `ghosttype.pause` | <kbd>Ctrl+Alt+P</kbd> |
| `ghosttype.resume` | <kbd>Ctrl+Alt+R</kbd> |
| `ghosttype.stop` | <kbd>Ctrl+Alt+Esc</kbd> |
| `ghosttype.pickPersona` | — |

`ghosttype.recordStart`, `ghosttype.recordStop`, and `ghosttype.openPanel` are contributed but report that they are planned; they do nothing yet.

## Development

```powershell
pnpm typecheck
pnpm lint
pnpm test:unit
pnpm test:integration
pnpm package
```

`AGENTS.md` defines product scope and non-negotiable safety rules. `CODING_STANDARDS.md` defines naming, layering, testing, and review standards. `SOURCE_REPLAY.md` covers importing code from other repos and replaying it faithfully. Read all three before changing code.

### Slow-connection tip

The first `pnpm test:integration` downloads a VS Code build (~386 MB) into `.vscode-test/`. On a slow connection, run the download separately in an external terminal:

```powershell
corepack pnpm exec node -e "require('@vscode/test-electron').downloadAndUnzipVSCode('stable').then(p => console.log('VS Code ready:', p))"
```

After it finishes, `pnpm test:integration` uses the cached download.

## Known limitations

- v1 targets local desktop Windows only; remote and web extension hosts are not supported.
- VS Code cannot move the OS mouse or expose caret screen coordinates. The native bridge (M6) is not implemented.
- Auto-complete, Copilot, and formatters can alter typed text. Document verification arrives in M2.
- Shell integration and terminal actions arrive in M4.
- The stop shortcut is fixed in `package.json`; `ghosttype.killswitch.keybinding` currently documents it rather than rebinds it.

## License

MIT. See `LICENSE`.
