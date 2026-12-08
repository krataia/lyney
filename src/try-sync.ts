import { normalizeError } from "./internal.js";
import type { TupleResult } from "./types.js";

export type { TupleResult } from "./types.js";

/**
 * Capture the outcome of a synchronous function as a tuple:
 * [error, data]. The sync twin of {@link to} — for `JSON.parse`,
 * getters and sync validators, the most common throwing code that
 * is not a promise.
 *
 * Sync-only: only synchronous throws are caught. If the function
 * returns a promise, that promise is returned as the data value
 * and a later rejection is *not* caught — use {@link to} for
 * promises instead.
 *
 * @typeParam T - Success value type.
 * @typeParam E - Error type (defaults to Error).
 * @param fn - Synchronous function to run.
 * @returns [error, data]. Never throws.
 *
 * @remarks
 * Non-Error throws are normalized to an `Error`, exactly like
 * `to()`, with the original value available as the error's `cause`.
 */
export function trySync<T, E = Error>(fn: () => T): TupleResult<T, E> {
    try {
        return [null, fn()];
    } catch (e) {
        return [normalizeError(e) as E, null];
    }
}
