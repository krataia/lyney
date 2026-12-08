/**
 * lyney — tiny zero-dependency TypeScript helpers that turn promise
 * rejections into `[error, data]` tuples and `{ ok }` results.
 *
 * Root barrel: named re-exports only, so a bundler can resolve one
 * name without loading every family. For a single family, import
 * its subpath instead — `lyney/to`, `lyney/to-result`, `lyney/all`,
 * `lyney/try-sync`, `lyney/result` or `lyney/timeout`.
 */

export type { AllSettledResults } from "./combine.js";
export { toAll, toAllSettled, toResultAll, toResultAllSettled } from "./combine.js";
export { andThen, map, mapErr, match, orElse, unwrap, unwrapOr, unwrapOrElse } from "./result.js";
export type { ToTimeoutOptions } from "./timeout.js";
export { TimeoutError, toTimeout } from "./timeout.js";
export { to, toCtx } from "./to.js";
export { toResult, toResultCtx } from "./to-result.js";
export { trySync } from "./try-sync.js";
export type { Result, ToOptions, TupleResult } from "./types.js";
