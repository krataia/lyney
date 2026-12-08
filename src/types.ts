/**
 * Tuple-style async result.
 *
 * - Success: [null, T]
 * - Error:   [E, null]
 *
 * @typeParam T - Success value type.
 * @typeParam E - Error type.
 */
export type TupleResult<T, E = Error> = [E, null] | [null, T];

/**
 * Result-object style.
 *
 * - Success: { ok: true, data: T }
 * - Error:   { ok: false, error: E }
 *
 * @typeParam T - Success value type.
 * @typeParam E - Error type.
 */
export type Result<T, E = Error> = { ok: true; data: T } | { ok: false; error: E };

/**
 * Options shared by every `to*` function.
 */
export interface ToOptions {
    /**
     * AbortSignal that cancels waiting for the promise.
     *
     * If the signal is already aborted, the function returns the abort
     * reason immediately without awaiting the promise. If it aborts
     * while waiting, the function returns `signal.reason` as-is — not
     * a normalized `Error` — so callers can check
     * `err?.name === "AbortError"` or `signal.aborted` as usual.
     *
     * Best-effort only: a signal cannot cancel arbitrary work. It only
     * cancels work that listens to it; a promise that ignores the
     * signal still resolves normally when it settles. Pass a signal
     * the underlying operation honours (for example, the `signal`
     * option of `fetch`) to stop the work itself. If you have several
     * signals, combine them first with `AbortSignal.any()` (Node 20.3+)
     * and pass the combined signal.
     *
     * An abort is not a failure of the operation: it is never retried,
     * never treated as a timeout, and (in `toTimeout`) never masked by
     * a `fallback` value.
     */
    signal?: AbortSignal;
}
