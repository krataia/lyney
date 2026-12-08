import type { Result } from "./types.js";

export type { Result } from "./types.js";

/**
 * Transform the success value of a `Result`, leaving an error
 * untouched. The standalone-function form of neverthrow's `map`,
 * over lyney's plain `{ ok, data | error }` object — no classes.
 */
export function map<T, E, U>(result: Result<T, E>, fn: (value: T) => U): Result<U, E> {
    return result.ok ? { ok: true, data: fn(result.data) } : result;
}

/**
 * Transform the error of a `Result`, leaving a success untouched.
 * Use it to normalize or translate errors at a boundary
 * (for example, into an `ApiError`) without touching success.
 */
export function mapErr<T, E, F>(result: Result<T, E>, fn: (error: E) => F): Result<T, F> {
    return result.ok ? result : { ok: false, error: fn(result.error) };
}

/**
 * Chain a fallible step onto a `Result`: if the input succeeded,
 * run `fn` on its value; otherwise pass the error through.
 * `fn` returns a `Result`, and the result is flattened — never
 * a nested `Result<Result<…>>`.
 */
export function andThen<T, E, U, F>(
    result: Result<T, E>,
    fn: (value: T) => Result<U, F>
): Result<U, E | F> {
    return result.ok ? fn(result.data) : result;
}

/**
 * Recover from an error `Result`: if the input failed, run `fn` on
 * its error to produce a replacement `Result`; otherwise pass the
 * success through untouched.
 */
export function orElse<T, E, U, F>(
    result: Result<T, E>,
    fn: (error: E) => Result<U, F>
): Result<T | U, F> {
    return result.ok ? result : fn(result.error);
}

/**
 * Consume a `Result` exhaustively: exactly one of the two handlers
 * runs, and both must return the same type.
 */
export function match<T, E, R>(
    result: Result<T, E>,
    handlers: { ok: (value: T) => R; err: (error: E) => R }
): R {
    return result.ok ? handlers.ok(result.data) : handlers.err(result.error);
}

/**
 * Take the success value of a `Result`, or a fallback value when
 * it failed. The fallback is evaluated eagerly — if computing it
 * is expensive, use {@link unwrapOrElse} instead.
 */
export function unwrapOr<T, E>(result: Result<T, E>, fallback: T): T {
    return result.ok ? result.data : fallback;
}

/**
 * Take the success value of a `Result`, or compute a fallback
 * lazily from the error when it failed. Prefer this over
 * {@link unwrapOr} when the fallback is expensive to compute.
 */
export function unwrapOrElse<T, E>(result: Result<T, E>, fn: (error: E) => T): T {
    return result.ok ? result.data : fn(result.error);
}

/**
 * Take the success value of a `Result`, throwing its error when
 * it failed.
 *
 * @remarks
 * Escape hatch only. `unwrap` re-introduces throwing, which is
 * what `Result` exists to avoid — use it in tests, or at a
 * boundary where a throw is genuinely the right outcome. Do not
 * use it in the quick-start path.
 */
export function unwrap<T, E>(result: Result<T, E>): T {
    if (result.ok) {
        return result.data;
    }
    throw result.error;
}
