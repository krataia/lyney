# Contributing to lyney

Thanks for helping make lyney better. This is a tiny library on purpose:
every addition is judged by whether it earns its bytes.

## Setup

```bash
npm install
npm test        # Vitest: runtime + type tests
npm run build   # tsup: ESM + CJS + types
npm run smoke   # post-build check: import the built package by name
npm run size    # size-limit budgets (root 2 kB, each family 1 kB, min+gz)
npm run check:package  # npm pack --dry-run, publint, attw
```

Node 24+ is required (`engines: >=24`). There is no lint/format tool
configured yet — keep the existing 4-space indent style and match the
surrounding code.

## Hard rules

- **No new public export without all three:** a test, a `CHANGELOG.md`
  entry under `[Unreleased]`, and a size check (`npm run size` still
  passing). A PR that adds an export without these will not be merged.
- **Keep the public API plain data.** No classes, no `ResultAsync`,
  no `Promise.prototype` extension, no global pollution. New helpers
  are standalone functions over the existing `TupleResult` / `Result`
  types.
- **Errors are always `Error`.** Any new function that captures a
  rejection or a throw must normalize non-`Error` values with the
  shared `normalizeError` helper in `src/internal.ts`, keeping the
  original value as `cause`.
- **Never mutate a caller's error.** Context goes on a copy
  (`withContext` in `src/internal.ts`); `message`, `name` and `stack`
  are never overwritten by context.
- **One family per file.** `src/` is split by feature family
  (`to`, `to-result`, `combine`, `try-sync`, `result`). A family
  must not import another family; shared code lives in
  `src/internal.ts` (runtime) or `src/types.ts` (types only).
  A new family needs a `tsup` entry, an `exports` subpath, a test
  file and a README row.
- **Do not break the `exports` map.** Run `npm run check:package`
  before opening a PR; it catches missing files, wrong condition
  order and type-resolution failures.
- **SemVer is a promise.** Exported types are public API. Adding a
  function is a minor change; changing a type or a return shape is
  a breaking change and needs a major version and a migration note.

## Before writing code

Open an issue first for anything larger than a bug fix — a new
function, a new subpath, a behaviour change. Small fixes (typos,
docs, an obvious bug with a test) can go straight to a PR.

## Pull requests

- Keep the change small and focused; one concern per PR.
- Fill in the PR template: what changed, how it was tested, and the
  checklist (tests, CHANGELOG entry, size budget, no new public
  export without docs).
- The CI workflow runs typecheck, tests, build, smoke, packaging
  gates and size-limit on Node 24 and 26. All of it must be green.
