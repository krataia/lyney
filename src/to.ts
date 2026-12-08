import { normalizeError, withContext } from "./internal.js";
import type { TupleResult } from "./types.js";

export type { TupleResult } from "./types.js";

/**
 * Wrap a Promise into a tuple: [error, data].
 *
 * @typeParam T - Success value type.
 * @typeParam E - Error type (defaults to Error).
 * @param promise - Promise to wrap.
 * @returns A promise resolving to [error, data].
 *
 * @remarks
 * This function never throws. Errors are returned as values.
 * Non-Error rejections are normalized to an Error, with the
 * original value available as the error's `cause`.
 */
export async function to<T, E = Error>(promise: Promise<T>): Promise<TupleResult<T, E>> {
    try {
        return [null, await promise];
    } catch (e) {
        return [normalizeError(e) as E, null];
    }
}

/**
 * Wrap a Promise into a tuple and attach extra context to the error.
 *
 * @typeParam T - Success value type.
 * @typeParam E - Error type.
 * @typeParam X - Extra context fields.
 * @param promise - Promise to wrap.
 * @param context - Additional fields attached to the error on failure.
 * @returns A tuple result with extended error type.
 *
 * @remarks
 * Context is attached to a copy of the error; the original error is
 * not mutated. Non-Error rejections are normalized to an Error first.
 * This function never throws, including for `null` or `undefined`
 * rejections.
 */
export async function toCtx<T, E = Error, X extends object = {}>(
    promise: Promise<T>,
    context: X
): Promise<TupleResult<T, E & X>> {
    try {
        return [null, await promise];
    } catch (e) {
        const err = withContext(normalizeError(e), context) as unknown as E & X;
        return [err, null];
    }
}
