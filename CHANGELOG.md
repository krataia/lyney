# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- `CHANGELOG.md` in Keep a Changelog format.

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

- Rewrote `README.md` for clarity and accuracy: corrected the package name
  and import path from `@krataib/lyney` to `lyney`, added an API reference
  table, examples, a comparison with alternatives, and requirements.
- Removed the external Pinterest cover-image link from `README.md`.

## [2.0.1] - 2026-01-23

Previous releases predate this changelog. See the commit history for details.
