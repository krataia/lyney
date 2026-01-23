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
 * Wrap a Promise into a tuple: [error, data].
 *
 * @typeParam T - Success value type.
 * @typeParam E - Error type (defaults to Error).
 * @param promise - Promise to wrap.
 * @returns A promise resolving to [error, data].
 *
 * @remarks
 * This function never throws. Errors are returned as values.
 */
export async function to<T, E = Error>(promise: Promise<T>): Promise<TupleResult<T, E>> {
    try {
        return [null, await promise];
    } catch (e) {
        return [e as E, null];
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
 * This mutates the error object. Intended for small projects.
 */
export async function toCtx<T, E = Error, X extends object = {}>(
    promise: Promise<T>,
    context: X
): Promise<TupleResult<T, E & X>> {
    try {
        return [null, await promise];
    } catch (e) {
        const err = Object.assign(e as object, context) as E & X;
        return [err, null];
    }
}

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
 */
export async function toResult<T, E = Error>(promise: Promise<T>): Promise<Result<T, E>> {
    try {
        return { ok: true, data: await promise };
    } catch (e) {
        return { ok: false, error: e as E };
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
 * This mutates the error object. Intended for small projects.
 */
export async function toResultCtx<T, E = Error, X extends object = {}>(
    promise: Promise<T>,
    context: X
): Promise<Result<T, E & X>> {
    try {
        return { ok: true, data: await promise };
    } catch (e) {
        const err = Object.assign(e as object, context) as E & X;
        return { ok: false, error: err };
    }
}
