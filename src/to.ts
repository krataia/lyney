import { abortReason, awaitWithSignal, normalizeError, withContext } from "./internal.js";
import type { ToOptions, TupleResult } from "./types.js";

export type { ToOptions, TupleResult } from "./types.js";

/**
 * Wrap a Promise into a tuple: [error, data].
 *
 * @typeParam T - Success value type.
 * @typeParam E - Error type (defaults to Error).
 * @param promise - Promise to wrap.
 * @param options - Optional `{ signal }` to cancel waiting; see
 * {@link ToOptions}. An abort returns `signal.reason` as-is in the
 * error slot.
 * @returns A promise resolving to [error, data].
 *
 * @remarks
 * This function never throws. Errors are returned as values.
 * Non-Error rejections are normalized to an Error, with the
 * original value available as the error's `cause`.
 */
export async function to<T, E = Error>(promise: Promise<T>, options?: ToOptions): Promise<TupleResult<T, E>> {
    const signal = options?.signal;
    try {
        return [null, await awaitWithSignal(promise, signal)];
    } catch (e) {
        if (signal?.aborted) {
            // The abort won the race: report its reason verbatim,
            // not a normalized Error.
            return [abortReason(signal) as E, null];
        }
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
 * @param options - Optional `{ signal }` to cancel waiting; see
 * {@link ToOptions}. An abort returns `signal.reason` as-is, with no
 * context attached — an abort is not an operation error.
 * @returns A tuple result with extended error type.
 *
 * @remarks
 * Context is attached to a copy of the error; the original error is
 * not mutated. Non-Error rejections are normalized to an Error first.
 * This function never throws, including for `null` or `undefined`
 * rejections.
 */
// `{}` is the intentional "no extra context" default, kept from v2.1.0;
// changing it would alter the public error type.
// biome-ignore lint/complexity/noBannedTypes: `{}` as the X default
export async function toCtx<T, E = Error, X extends object = {}>(
    promise: Promise<T>,
    context: X,
    options?: ToOptions,
): Promise<TupleResult<T, E & X>> {
    const signal = options?.signal;
    try {
        return [null, await awaitWithSignal(promise, signal)];
    } catch (e) {
        if (signal?.aborted) {
            return [abortReason(signal) as unknown as E & X, null];
        }
        const err = withContext(normalizeError(e), context) as unknown as E & X;
        return [err, null];
    }
}
