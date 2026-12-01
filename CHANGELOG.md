# Changelog

All notable changes to this project are documented here. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- M0 scaffold: esbuild build, TypeScript strict config, Biome, Vitest, VS Code launch configuration, and CI workflow.
- Action scripts with JSON/JSONC parsing, zod validation, and editor IntelliSense for a v1 subset (`openFile`, `type`, `think`).
- Seeded RNG, persona presets, and log-normal keystroke timing.
- Cancellable scheduler with pause/resume/stop, status-bar controls, and a scratch-workspace sandbox.
- Permanent `$(play) Exo1X: Run` status-bar button for one-click script selection.
- Activity-bar control panel with run/pause/stop controls, live progress, and persona, seed, and speed settings.
- Split-editor support with `openFile.split` and path-based `focusEditor` switching, plus a `split-editors` example script.
- Recent-script history persisted in global state, shown in the control panel and in the Run Script Quick Pick.
- Run Selection now falls back to the last focused editor when the activity-bar panel has focus.
- Minimal integration test that checks command registration.
