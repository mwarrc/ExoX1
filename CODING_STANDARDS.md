# CODING_STANDARDS.md

Engineering standards for GhostType (TypeScript extension + Rust helper). These rules exist so the codebase stays clean, predictable, and easy for both humans and AI agents to extend.

**Precedence:** `AGENTS.md` defines *what* we build and the safety rules. This file defines *how* we write the code. If they conflict, safety rules in `AGENTS.md` win.

**Core rule:** if a rule here conflicts with what is easiest, follow the rule. If a rule is genuinely wrong for a case, change the rule in a PR. Do not quietly break it.

---

## 1. Principles

1. **Readability over cleverness.** Code is read far more than written. Prefer the boring, obvious version.
2. **One responsibility per unit.** A function does one thing, a file owns one concept, a module has one reason to change.
3. **Make illegal states unrepresentable.** Use types (unions, branded types, `readonly`) so bugs fail at compile time.
4. **Pure core, impure edges.** Logic is pure and testable. I/O (VS Code API, pipes, filesystem, terminal) lives in thin adapters.
5. **Explicit over implicit.** No hidden globals, no magic numbers, no side effects at import time.
6. **Fail loudly, recover deliberately.** Never swallow errors. Handle them where you can act on them.
7. **Leave it cleaner than you found it,** but keep refactors out of feature PRs unless required.

---

## 2. Naming

### 2.1 General rules
- Names describe **intent**, not implementation. `delayBetweenKeys` not `x2`.
- No abbreviations except universal ones (`id`, `url`, `http`, `rng`, `ms`, `cfg` is **not** allowed, use `config`).
- No type-in-name (`userString`, `arrayOfItems`). No Hungarian notation. No `I` prefix on interfaces.
- Be specific: `typoRate`, not `rate`. `selectionStartLine`, not `start`.
- Units go in the name when not obvious: `timeoutMs`, `durationMs`, `distancePx`, `sizeBytes`.
- Length scales with scope: `i` is fine in a 3-line loop, never for a field.

### 2.2 Casing by construct (TypeScript)

| Construct | Convention | Example |
|---|---|---|
| Variables, parameters, properties | `camelCase` | `keystrokeDelayMs` |
| Functions, methods | `camelCase`, **verb-first** | `computeDelay()`, `applyTypo()` |
| Classes | `PascalCase`, noun | `ActionScheduler`, `TypoEngine` |
| Interfaces, type aliases | `PascalCase`, noun | `Persona`, `MicroStep` |
| Enums | `PascalCase` name, `PascalCase` members | `RunState.Paused` |
| Constants (true compile-time) | `SCREAMING_SNAKE_CASE` | `MAX_RETRY_COUNT` |
| Generic type params | `T`, or `TKey`, `TResult` | `Result<TValue, TError>` |
| Files and folders | `kebab-case` | `typo-engine.ts`, `behavior/` |
| Test files | same name + `.test.ts` | `typo-engine.test.ts` |
| Type-only files | `*.types.ts` | `persona.types.ts` |
| Zod schemas | `camelCase` + `Schema` | `actionSchema` |
| Inferred types from schemas | `PascalCase` | `type Action = z.infer<typeof actionSchema>` |
| VS Code command ids | `ghosttype.camelCase` | `ghosttype.runScript` |
| Settings keys | `ghosttype.camelCase` / dotted | `ghosttype.terminal.mode` |
| Context keys | `ghosttype.camelCase` | `ghosttype.running` |

### 2.3 Function naming vocabulary
Use these verbs consistently so readers know what to expect:

| Verb | Meaning |
|---|---|
| `get` | Cheap, synchronous, no side effects, returns a value |
| `find` | May return `undefined` (not found is normal) |
| `load` | Reads from disk/IO (async) |
| `parse` | Converts untrusted text to structured data (may throw/return error) |
| `validate` | Checks and reports; does not transform |
| `compute` / `calculate` | Pure derivation from inputs |
| `create` / `build` | Constructs a new object |
| `apply` | Mutates or executes something on a target |
| `run` / `execute` | Performs an action with side effects |
| `handle` | Responds to an event (`handleDocumentChange`) |
| `on` | Registers/declares an event hook (`onStepCompleted`) |
| `is` / `has` / `can` / `should` | Boolean-returning predicates |
| `to` | Pure conversion (`toMicroSteps`) |
| `ensure` | Idempotent "make sure this is true" |
| `dispose` | Release resources |

Rules:
- **Booleans** read as questions: `isPaused`, `hasPendingSteps`, `canResume`. Never `flag`, `status` (for booleans), or negated names like `isNotRunning`.
- **Async** functions are not suffixed with `Async` unless a sync twin exists.
- **Event handlers** are `handleX`; **callbacks you pass** are `onX`.
- A function named `getX` must never perform I/O or mutate state. If it does, rename it.
- Avoid vague verbs: `process`, `doStuff`, `manage`, `handleData`, `util`.

### 2.4 Rust helper naming
Follow standard Rust conventions: `snake_case` functions/modules/files, `PascalCase` types/traits, `SCREAMING_SNAKE_CASE` constants, `'a`-style lifetimes, `try_` prefix for fallible variants, `as_`/`to_`/`into_` conversion semantics per the Rust API guidelines.

---

## 3. Project structure and file creation

### 3.1 Rules for creating files
1. **One primary export concept per file.** A file named `typo-engine.ts` exports the typo engine and its direct helpers/types, nothing unrelated.
2. **File name = main export** (kebab-case of the class/function name).
3. **Soft limit 300 lines per file, hard limit 500.** Beyond that, split by responsibility.
4. **Soft limit 40 lines per function, hard limit 80.** Extract named helpers.
5. **No `utils.ts`, `helpers.ts`, `common.ts`, `misc.ts` dumping grounds.** Name the thing: `string-case.ts`, `clamp.ts`, `path-normalize.ts`.
6. **Co-locate** tests (`test/unit/<mirror path>`), types, and fixtures with the unit they cover.
7. **No circular imports.** Enforce with lint (`import/no-cycle` or Biome equivalent).
8. **Public API through `index.ts` barrels only at folder boundaries** (`behavior/index.ts`). Do not deep-import across modules.

### 3.2 Layering and dependency direction
Dependencies point **inward** toward pure logic. Never the other way.

```
ui/ , extension.ts          (outermost: wiring, vscode UI)
   ↓
executor/ , bridge/ , planner/ (adapters: side effects)
   ↓
core/ , compiler/ , safety/ (orchestration + policy)
   ↓
behavior/ , script/ schema  (pure logic, zero vscode imports)
   ↓
shared/ types, constants    (no dependencies)
```

Enforced rules:
- `behavior/`, `script/`, `core/` logic files **must not** import `vscode`, `fs`, `child_process`, or `net`.
- Adapters implement **interfaces defined by the inner layer** (dependency inversion). Example: `core/` defines `interface EditorPort`; `executor/editor.ts` implements it with the VS Code API; tests supply a fake.
- `extension.ts` is the only composition root. It builds objects and wires them. No business logic there.

### 3.3 Module design
- Prefer **small, composable functions and plain data** over deep class hierarchies. Use classes for stateful things with lifecycle (scheduler, bridge client, session), functions for everything else.
- **Prefer composition over inheritance.** Inheritance depth max 1.
- Expose the minimum: everything is private/unexported by default.
- No side effects at import time. Modules export; `activate()` starts.
- Configuration is injected, not read from global state deep inside logic.

---

## 4. Writing functions

- **Early return** over nested `if/else`. Max nesting depth 3.
- **Max 4 parameters.** More than that, take an options object (`{ text, persona, rng }`) with a named interface.
- **No boolean parameters** that flip behavior (`type(text, true)`). Use an options object or two functions.
- **No output parameters, no mutation of inputs.** Return new values. Use `readonly` and `ReadonlyArray`.
- **Single level of abstraction** per function: don't mix high-level orchestration with low-level detail.
- **Pure where possible.** Same input → same output, no hidden clock/random access. Inject `rng` and `clock`.
- **Return types are explicit** on all exported functions.
- **No magic numbers or strings.** Name them:

```ts
// Bad
await sleep(rng.next() * 400 + 120);

// Good
const MIN_THINK_PAUSE_MS = 120;
const THINK_PAUSE_SPREAD_MS = 400;
await clock.sleep(MIN_THINK_PAUSE_MS + rng.next() * THINK_PAUSE_SPREAD_MS, token);
```

---

## 5. Types and data

- `strict: true`, plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch`.
- **No `any`.** Use `unknown` and narrow (zod, type guards). If unavoidable, add `// biome-ignore`/`eslint-disable-next-line` **with a reason**.
- **Prefer `type` unions and discriminated unions** for variants:

```ts
type MicroStep =
  | { readonly kind: 'key'; readonly char: string; readonly delayMs: number }
  | { readonly kind: 'wait'; readonly durationMs: number }
  | { readonly kind: 'scroll'; readonly lines: number };
```
- Exhaustive `switch` over unions with a `assertNever(x: never)` default.
- Use **branded types** for easily-confused primitives (`LineNumber`, `ColumnNumber`, `Milliseconds`) where bugs would be costly.
- **Validate at boundaries** (script files, settings, LLM output, bridge responses) with zod. Inside the core, trust the types.
- Prefer `readonly` and `as const` for configuration tables.
- No non-null assertions (`!`) without a comment explaining why it's safe.
- Prefer `Result`-style returns for expected failures in the pure core; throw only for programmer errors or unrecoverable states.

---

## 6. Error handling

- **Never** write an empty `catch`. Either handle, rethrow with context, or log with a reason.
- Use **custom error classes** with a stable `code`:

```ts
export class ScriptValidationError extends Error {
  constructor(message: string, readonly code: 'E_SCHEMA' | 'E_UNKNOWN_OP', readonly path: string) {
    super(message);
    this.name = 'ScriptValidationError';
  }
}
```
- Add context when rethrowing: `throw new BridgeError('Failed to move mouse', { cause })`.
- Distinguish **user errors** (bad script → friendly message with location) from **internal errors** (log + generic message + "Show Log" action).
- **Cleanup in `finally`** (restore settings, kill helper, dispose listeners). Cleanup code must not throw.
- Surface to the user via `window.showErrorMessage` only at the command boundary, never deep inside logic.

---

## 7. Async, cancellation, and resources

- All long-running functions accept a `CancellationToken` and check it between steps and inside waits.
- Cancellable sleep only: never raw `setTimeout` in logic. Use an injected `clock.sleep(ms, token)`.
- No floating promises. Every promise is `await`ed, returned, or explicitly `void`-ed with a comment.
- No `async` functions inside `forEach`. Use `for...of` with `await`.
- Anything disposable goes into `context.subscriptions` or a parent `DisposableStore`. If you create it, you own disposing it.
- Avoid shared mutable state across async boundaries. State machines (`idle → running → paused → stopped`) are explicit and tested.

---

## 8. Comments and documentation

### 8.1 Philosophy
- **Code says *what*; comments say *why*.** If a comment restates the code, delete it or rename the code.
- Comment: non-obvious decisions, constraints, workarounds, trade-offs, links to specs/issues, and invariants.
- Do **not** comment: obvious operations, commented-out code (delete it, git remembers), changelogs in code, author tags.
- Keep comments **correct**. Update or delete them in the same change as the code.

### 8.2 TSDoc for all exported symbols
Every exported function, class, type, and constant gets TSDoc: one summary sentence, then details only if needed.

```ts
/**
 * Computes the delay before the next keystroke using a log-normal distribution.
 *
 * Common digraphs are sped up and symbol keys are slowed, scaled by the persona.
 *
 * @param prev - Previously typed character, or `undefined` at the start of a run.
 * @param next - Character about to be typed.
 * @param persona - Timing parameters (mu, sigma, digraph multipliers).
 * @param rng - Seeded random source; never use `Math.random`.
 * @returns Delay in milliseconds, always within `[persona.minDelayMs, persona.maxDelayMs]`.
 *
 * @example
 * const delayMs = computeKeystrokeDelay('t', 'h', personas.careful, rng);
 */
export function computeKeystrokeDelay(
  prev: string | undefined,
  next: string,
  persona: Persona,
  rng: Rng,
): number { /* ... */ }
```

Rules:
- Start with a verb in third person (`Computes`, `Returns`, `Creates`).
- Document **units, ranges, invariants, and thrown errors** (`@throws`).
- Don't repeat types in TSDoc (TypeScript already has them).
- Use `@deprecated` with a replacement, `@internal` for non-public exports.

### 8.3 Inline comment format
```ts
// WHY: VS Code fires onDidChangeTextEditorSelection for our own edits too,
// so we tag expected changes and ignore them; see input-guard.ts.
```
Tags (always with owner or issue, never bare):
- `// TODO(#123): ...` planned work with an issue link
- `// FIXME(#124): ...` known bug
- `// HACK: ... (remove when <condition>)` temporary workaround
- `// NOTE: ...` important non-obvious fact
- `// SAFETY: ...` required on every Rust `unsafe` block and every `eslint-disable`/`biome-ignore`

### 8.4 File header
Only when it adds value (not on every file):
```ts
/**
 * @file Typo engine.
 * Generates realistic typing mistakes and the recovery sequence (notice delay,
 * backspace burst, retype). Pure logic: no VS Code or I/O dependencies.
 */
```

### 8.5 Rust documentation
- `///` doc comments on every `pub` item, `//!` module docs at the top of each module.
- Include `# Errors`, `# Panics`, and `# Safety` sections where relevant.
- Every `unsafe` block has a `// SAFETY:` comment explaining why it is sound.

### 8.6 Project docs
- `README.md`: what it is, install, quick start, GIF, limitations.
- `CHANGELOG.md`: Keep a Changelog format, SemVer.
- `docs/adr/NNNN-title.md`: Architecture Decision Records for significant choices (why Rust over native Node modules, why named pipes, etc.).

---

## 9. Imports and formatting

- Import order (enforced by tooling), separated by blank lines:
  1. Node built-ins (`node:path`)
  2. External packages (`vscode`, `zod`)
  3. Internal absolute (`@/behavior/...`)
  4. Relative (`./typo-engine`)
  5. Type-only imports (`import type { ... }`) alongside their group
- Use `import type` for type-only imports. Use `node:` prefix for built-ins.
- **Named exports only**, no default exports (except where a tool requires it).
- Formatter is the authority (Biome/Prettier). Don't hand-format or argue about style.
- Max line length 100. Trailing commas. Single quotes. Semicolons. LF line endings (`.gitattributes` enforces, even on Windows).
- No unused variables, imports, or parameters (prefix intentionally unused with `_`).

---

## 10. Logging

- One `Logger` abstraction writing to a VS Code Output Channel. No `console.*` in shipped code.
- Levels: `trace`, `debug`, `info`, `warn`, `error`. Default `info`; configurable setting.
- Log **events and decisions**, not noise inside tight loops (no per-keystroke `info` logs).
- Include structured context: `logger.warn('Verification mismatch', { line, expected, actual })`.
- Never log secrets, file contents beyond short diffs, or full terminal output by default.

---

## 11. Testing standards

- **Test names describe behavior:** `it('retypes the intended character after backspacing a typo')`.
- Structure with Arrange / Act / Assert; one logical assertion per test.
- Pure logic gets **unit tests first**; adapters get integration tests.
- **Determinism:** seed every RNG, inject a fake clock. No real sleeping in unit tests.
- Statistical behavior (timing distributions) is tested with bounds and fixed seeds, not exact floats.
- Use **fakes over mocks**: implement the port interface with an in-memory fake.
- Every bug fix ships with a regression test.
- Coverage target: **90%+ for `behavior/`, `script/`, `core/`**; critical safety paths (`safety/`) require 100% branch coverage.
- Test files mirror source paths: `src/behavior/typo-engine.ts` → `test/unit/behavior/typo-engine.test.ts`.

---

## 12. Git and review workflow

### 12.1 Branches
`feat/<short-name>`, `fix/<short-name>`, `chore/<short-name>`, `docs/<short-name>`, `refactor/<short-name>`.

### 12.2 Commits: Conventional Commits
```
<type>(<scope>): <imperative summary, max 72 chars>

<optional body: why, not what>

<optional footer: BREAKING CHANGE, Closes #123>
```
Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`.
Scopes match folders: `behavior`, `executor`, `bridge`, `safety`, `planner`, `ui`, `helper`.
Example: `feat(behavior): add leave-behind typos fixed during revisit`

### 12.3 Pull request checklist
- [ ] Builds, lints, and tests pass locally and in CI
- [ ] New logic has unit tests; VS Code API usage has an integration test
- [ ] No new `any`, no empty `catch`, no `console.log`
- [ ] Exported symbols have TSDoc
- [ ] No file > 500 lines, no function > 80 lines
- [ ] Layering respected (no `vscode` import in pure layers)
- [ ] Settings/helper cleanup verified on success, error, and stop
- [ ] Safety rules from `AGENTS.md` untouched or strengthened
- [ ] New dependency justified in the PR description
- [ ] `CHANGELOG.md` updated for user-visible changes

---

## 13. Dependencies and security

- **Minimize dependencies.** Each new package needs a one-line justification (size, maintenance, license, alternatives considered).
- Pin versions via the lockfile; run `pnpm audit` in CI.
- No `eval`, `new Function`, or dynamic `require` of user-provided paths.
- Treat all external input as untrusted: scripts, LLM output, bridge responses, settings. Validate with zod.
- Never build shell commands by string concatenation with untrusted data.
- Rust: no `unsafe` outside `input.rs`/`uia.rs`; every use documented; `cargo clippy -- -D warnings` and `cargo fmt --check` in CI.
- Do not use `curl` or WinINet. Use Node's built-in `http`/`fetch` where networking is unavoidable.

---

## 14. Performance

- Don't optimize prematurely, but never block the extension host: no long synchronous loops, no sync filesystem calls in hot paths.
- The scheduler yields between steps so Stop and Pause stay responsive (<50 ms).
- Avoid allocating per keystroke in hot paths when a precomputed table works (digraph and neighbor maps are built once).

---

## 15. Anti-patterns (reject in review)

- God classes/files, `utils.ts` dumping grounds, "manager"/"handler"/"processor" classes with no clear job
- Deep nesting, long parameter lists, boolean flag parameters
- Hidden global state, singletons for logic, side effects at import
- `Math.random()` / `Date.now()` in behavior code
- Catch-and-ignore, `any`, `!` without justification, `@ts-ignore` (use `@ts-expect-error` with a reason)
- Comments that narrate code, commented-out code, TODOs without issue links
- Copy-paste duplication (3+ occurrences means extract)
- Premature abstraction (abstract at the **third** repetition, not the first)
- Mixing refactors with feature work in a single PR

---

## 16. Quick reference for AI agents

Before writing code:
1. Read `AGENTS.md` and this file.
2. Find the right layer and folder (§3.2). Reuse existing modules before creating new ones.
3. Name things using §2. Pick the verb from the vocabulary table.

While writing:
4. Keep functions small, typed, pure when possible, and cancellable when long-running.
5. Validate at boundaries; narrow types inside.
6. Comment the *why*; add TSDoc to every export.

Before finishing:
7. Add or update tests. Run `pnpm lint && pnpm test:unit && pnpm build`.
8. Verify cleanup paths and the safety rules.
9. Write a Conventional Commit message and fill the PR checklist (§12.3).
