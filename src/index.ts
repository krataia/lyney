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
 * Normalize a rejection value to an Error.
 *
 * Errors are returned as-is, preserving their prototype (so a TypeError
 * stays a TypeError). Any other value becomes a new Error whose message
 * is the string form of the value, with the original value kept as
 * the error's `cause`.
 */
function normalizeError(error: unknown): Error {
    if (error instanceof Error) {
        return error;
    }
    const normalized = new Error(String(error));
    (normalized as Error & { cause: unknown }).cause = error;
    return normalized;
}

/**
 * Attach context fields to a copy of an error.
 *
 * The original error is never mutated. The copy keeps the original
 * prototype (so `instanceof` checks still work), name, message and
 * stack. Context fields are added to the copy, except for `message`,
 * `name` and `stack`, which are never overwritten by context.
 */
function withContext<E extends Error, X extends object>(error: E, context: X): E & X {
    const copy = Object.create(Object.getPrototypeOf(error)) as E & X;
    Object.defineProperties(copy, Object.getOwnPropertyDescriptors(error));
    // V8 implements `stack` as a lazy accessor bound to the original
    // error's internals, so copying its descriptor leaves the copy with
    // an `undefined` stack. Restore the evaluated values as plain
    // data properties so the copy keeps the original message and stack.
    if ("message" in error) {
        Object.defineProperty(copy, "message", {
            value: error.message,
            writable: true,
            enumerable: false,
            configurable: true,
        });
    }
    if ("stack" in error) {
        Object.defineProperty(copy, "stack", {
            value: error.stack,
            writable: true,
            enumerable: false,
            configurable: true,
        });
    }
    for (const [key, value] of Object.entries(context)) {
        if (key === "message" || key === "name" || key === "stack") {
            continue;
        }
        (copy as Record<string, unknown>)[key] = value;
    }
    return copy;
}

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
