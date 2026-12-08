import { abortReason, awaitWithSignal, normalizeError, withContext } from "./internal.js";
import type { Result, ToOptions } from "./types.js";

export type { Result, ToOptions } from "./types.js";

/**
 * Wrap a Promise into a result object.
 *
 * @typeParam T - Success value type.
 * @typeParam E - Error type (defaults to Error).
 * @param promise - Promise to wrap.
 * @param options - Optional `{ signal }` to cancel waiting; see
 * {@link ToOptions}. An abort returns `signal.reason` as-is in the
 * error slot.
 * @returns A result object describing success or failure.
 *
 * @remarks
 * This style is explicit and avoids tuple index confusion.
 * Non-Error rejections are normalized to an Error, with the
 * original value available as the error's `cause`.
 */
export async function toResult<T, E = Error>(promise: Promise<T>, options?: ToOptions): Promise<Result<T, E>> {
    const signal = options?.signal;
    try {
        return { ok: true, data: await awaitWithSignal(promise, signal) };
    } catch (e) {
        if (signal?.aborted) {
            return { ok: false, error: abortReason(signal) as E };
        }
        return { ok: false, error: normalizeError(e) as E };
    }
}

/**
 * Wrap a Promise into a result object and attach extra context to the error.
 *
 * @typeParam T - Success value type.
 * @typeParam E - Error type.
 * @typeParam X - Extra context fields.
 * @param promise - Promise to wrap.
 * @param context - Additional fields attached to the error on failure.
 * @param options - Optional `{ signal }` to cancel waiting; see
 * {@link ToOptions}. An abort returns `signal.reason` as-is, with no
 * context attached — an abort is not an operation error.
 * @returns A result object with extended error type.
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
export async function toResultCtx<T, E = Error, X extends object = {}>(
    promise: Promise<T>,
    context: X,
    options?: ToOptions,
): Promise<Result<T, E & X>> {
    const signal = options?.signal;
    try {
        return { ok: true, data: await awaitWithSignal(promise, signal) };
    } catch (e) {
        if (signal?.aborted) {
            return { ok: false, error: abortReason(signal) as unknown as E & X };
        }
        const err = withContext(normalizeError(e), context) as unknown as E & X;
        return { ok: false, error: err };
    }
}
