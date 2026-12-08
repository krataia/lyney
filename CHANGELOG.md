# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- `CHANGELOG.md` in Keep a Changelog format.
- `toAll` and `toResultAll`: combine several promises, failing fast
  like `Promise.all`, preserving the input tuple in the result type.
- `toAllSettled` and `toResultAllSettled`: one result per promise,
  never rejecting, like `Promise.allSettled`.
- `trySync`: capture a throwing synchronous function as a tuple,
  normalizing non-`Error` throws like `to()`.
- Standalone `Result` helpers over the plain `{ ok }` object: `map`,
  `mapErr`, `andThen`, `orElse`, `match`, `unwrapOr`, `unwrapOrElse`
  and `unwrap` (escape hatch).
- Subpath imports: `lyney/to`, `lyney/to-result`, `lyney/all`,
  `lyney/try-sync` and `lyney/result`, each with ESM, CJS and types.
- Vitest runtime and type tests, a post-build smoke test, a
  `size-limit` budget (root 2 kB, each family 1 kB, min+gz), and
  `publint` + `@arethetypeswrong/cli` packaging gates in CI.
- `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, issue and
  pull-request templates, and a GitHub Actions CI workflow.
- `package.json` metadata: description, keywords, license, author,
  repository, homepage and bugs links.

### Fixed

- `toCtx` and `toResultCtx` no longer throw when the promise rejects with
  `null` or `undefined`.
- Non-Error rejections are normalized to `Error` in all four functions, so
  the error slot always has a working `.message`; the original value is
  kept as the error's `cause`.
- Context is now attached to a copy of the error in `toCtx` and
  `toResultCtx` and no longer mutates the original error.
- Node requirement raised to 24+ (tsup target `node24`, `engines` `>=24`).

### Changed

- Split `src/` by feature family (`to`, `to-result`, `combine`,
  `try-sync`, `result`, plus shared `types` and `internal` modules)
  with a named-re-export root barrel; the public API is unchanged.
- `package.json` `exports` now lists every subpath with types-first
  conditions nested under `import` / `require`.
- Rewrote `README.md` for clarity and accuracy: corrected the package name
  and import path from `@krataib/lyney` to `lyney`, added an API reference
  table, examples, a comparison with alternatives, and requirements.
- Removed the external Pinterest cover-image link from `README.md`.

## [2.0.1] - 2026-01-23

Previous releases predate this changelog. See the commit history for details.
