/**
 * Normalize a rejection value to an Error.
 *
 * Errors are returned as-is, preserving their prototype (so a TypeError
 * stays a TypeError). Any other value becomes a new Error whose message
 * is the string form of the value, with the original value kept as
 * the error's `cause`.
 *
 * @internal - Not part of the public API. Each entry point bundles its
 * own copy of this helper, so importing one family never pulls in
 * another family's code.
 */
export function normalizeError(error: unknown): Error {
    if (error instanceof Error) {
        return error;
    }
    const normalized = new Error(String(error));
    (normalized as Error & { cause: unknown }).cause = error;
    return normalized;
}

/**
 * The reason a signal aborted with.
 *
 * Returns `signal.reason` as-is. A signal aborted without an explicit
 * reason has none, so fall back to a fresh `AbortError` instead of
 * returning `undefined` (mirrors the `p-timeout` fallback).
 *
 * @internal - Not part of the public API.
 */
export function abortReason(signal: AbortSignal): unknown {
    return signal.reason ?? new DOMException("The operation was aborted.", "AbortError");
}

function noop(): void {}

/**
 * Mark a promise handled without awaiting it.
 *
 * Used on the early-return paths (already-aborted signal, invalid
 * `toTimeout` delay) so a later rejection of the un-awaited promise
 * does not surface as an unhandled rejection.
 *
 * @internal - Not part of the public API.
 */
export function markHandled(promise: Promise<unknown>): void {
    promise.catch(noop);
}

/**
 * Race a promise against an AbortSignal.
 *
 * - No signal: the promise is returned untouched.
 * - Already-aborted signal: rejects with the abort reason
 *   immediately, without awaiting the promise.
 * - Abort while waiting: rejects with `signal.reason`.
 * - The promise settles first: its outcome is returned unchanged.
 *
 * The abort listener is removed on every settle path, so a waited-on
 * promise never leaks a listener onto a long-lived signal.
 *
 * @internal - Not part of the public API.
 */
export function awaitWithSignal<T>(promise: Promise<T>, signal: AbortSignal | undefined): Promise<T> {
    if (signal === undefined) {
        return promise;
    }
    if (signal.aborted) {
        markHandled(promise);
        return Promise.reject(abortReason(signal));
    }
    return new Promise<T>((resolve, reject) => {
        const cleanup = (): void => {
            signal.removeEventListener("abort", onAbort);
        };
        const onAbort = (): void => {
            cleanup();
            reject(abortReason(signal));
        };
        signal.addEventListener("abort", onAbort, { once: true });
        promise.then(
            (value) => {
                cleanup();
                resolve(value);
            },
            (error) => {
                cleanup();
                reject(error);
            },
        );
    });
}

/**
 * Attach context fields to a copy of an error.
 *
 * The original error is never mutated. The copy keeps the original
 * prototype (so `instanceof` checks still work), name, message and
 * stack. Context fields are added to the copy, except for `message`,
 * `name` and `stack`, which are never overwritten by context.
 *
 * @internal - Not part of the public API.
 */
export function withContext<E extends Error, X extends object>(error: E, context: X): E & X {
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
