import { normalizeError, withContext } from "./internal.js";
import type { Result } from "./types.js";

export type { Result } from "./types.js";

/**
 * Wrap a Promise into a result object.
 *
 * @typeParam T - Success value type.
 * @typeParam E - Error type (defaults to Error).
 * @param promise - Promise to wrap.
 * @returns A result object describing success or failure.
 *
 * @remarks
 * This style is explicit and avoids tuple index confusion.
 * Non-Error rejections are normalized to an Error, with the
 * original value available as the error's `cause`.
 */
export async function toResult<T, E = Error>(promise: Promise<T>): Promise<Result<T, E>> {
    try {
        return { ok: true, data: await promise };
    } catch (e) {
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
 * @returns A result object with extended error type.
 *
 * @remarks
 * Context is attached to a copy of the error; the original error is
 * not mutated. Non-Error rejections are normalized to an Error first.
 * This function never throws, including for `null` or `undefined`
 * rejections.
 */
export async function toResultCtx<T, E = Error, X extends object = {}>(
    promise: Promise<T>,
    context: X
): Promise<Result<T, E & X>> {
    try {
        return { ok: true, data: await promise };
    } catch (e) {
        const err = withContext(normalizeError(e), context) as unknown as E & X;
        return { ok: false, error: err };
    }
}
