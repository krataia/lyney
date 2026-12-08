import { abortReason, awaitWithSignal, markHandled, normalizeError } from "./internal.js";
import type { TupleResult } from "./types.js";

export type { TupleResult } from "./types.js";

/**
 * The largest delay `setTimeout` accepts: 2^31 - 1 ms (~24.9 days).
 * Larger delays overflow the timer. `toTimeout` rejects such values
 * with a `RangeError` instead of silently wrapping around.
 */
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

/**
 * Error for a `toTimeout` expiry. Check it with `instanceof`
 * (`err instanceof TimeoutError`) or `err.name === "TimeoutError"`.
 * It is distinct from a caller abort (`AbortError` / `signal.reason`)
 * and from the operation's own error, so retry and logging can tell
 * the three outcomes apart.
 */
export class TimeoutError extends Error {
    constructor(ms: number) {
        super(`Timed out after ${ms} ms`);
        this.name = "TimeoutError";
    }
}

/**
 * Options for {@link toTimeout}.
 *
 * @typeParam T - Success value type of the wrapped promise.
 */
export interface ToTimeoutOptions<T> {
    /**
     * Timeout in milliseconds. `Infinity` means "no timeout": the
     * promise is awaited with no timer at all. Must be between `0`
     * and 2^31 - 1 (~24.9 days, the `setTimeout` ceiling); anything
     * else returns a `RangeError` in the error slot immediately.
     */
    ms: number;
    /**
     * AbortSignal that cancels waiting. An abort returns
     * `signal.reason` as-is — it is never masked by `fallback`.
     */
    signal?: AbortSignal;
    /**
     * Value (or async producer of a value) returned instead of a
     * `TimeoutError` when the timeout expires. Takes priority over
     * the timeout error, may itself be async or throw — a fallback
     * error is reported in the error slot, normalized like any other
     * rejection — and does not cancel the original work, which keeps
     * running. Only applies to a timeout, never to an abort or to
     * the operation's own error.
     */
    fallback?: () => T | Promise<T>;
}

/**
 * Wrap a Promise into a tuple, rejecting with a {@link TimeoutError}
 * if it does not settle within `ms`.
 *
 * @typeParam T - Success value type.
 * @typeParam E - Error type (defaults to Error).
 * @param promise - Promise to wrap.
 * @param msOrOptions - Timeout in milliseconds, or an options object
 * `{ ms, signal, fallback }`.
 * @returns A promise resolving to [error, data].
 *
 * @remarks
 * This function never throws. The three outcomes are distinguishable:
 * timeout gives a `TimeoutError`, a caller abort gives
 * `signal.reason`, and the operation's own error is normalized as
 * in {@link to}.
 *
 * **Racing does not cancel the loser.** Like `Promise.race`, this
 * rejects the wrapper on time, but the underlying promise keeps
 * running, holding sockets and producing side-effects. For `fetch`,
 * prefer passing `AbortSignal.timeout(ms)` into the operation itself
 * so the work actually stops; use this wrapper only for promises
 * that cannot accept a signal.
 *
 * The timer is cleared on every settle, and unref'd in Node so a
 * pending timeout alone does not hold the process open.
 */
export async function toTimeout<T, E = Error>(
    promise: Promise<T>,
    msOrOptions: number | ToTimeoutOptions<T>,
): Promise<TupleResult<T, E>> {
    const options: ToTimeoutOptions<T> = typeof msOrOptions === "number" ? { ms: msOrOptions } : msOrOptions;
    const { ms, signal, fallback } = options;

    if (signal?.aborted) {
        markHandled(promise);
        return [abortReason(signal) as E, null];
    }
    if (ms !== Infinity && (typeof ms !== "number" || Number.isNaN(ms) || ms < 0 || ms > MAX_TIMEOUT_MS)) {
        markHandled(promise);
        return [
            new RangeError(
                `toTimeout: ms must be a number between 0 and ${MAX_TIMEOUT_MS}, or Infinity`,
            ) as unknown as E,
            null,
        ];
    }

    const timeoutError = new TimeoutError(ms);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
        // `Infinity` means "no timeout": no timer is created and this
        // promise never settles, so the race waits on the operation
        // alone. The range check above already let `Infinity` through.
        if (ms === Infinity) {
            return;
        }
        timer = setTimeout(() => reject(timeoutError), ms);
        // A pending timeout alone must not hold the process open. The
        // guard keeps this safe in browsers, where the timer is a
        // number and has no `unref`.
        const maybeTimer = timer as unknown as { unref?: () => void };
        if (typeof maybeTimer.unref === "function") {
            maybeTimer.unref();
        }
    });
    try {
        return [null, await Promise.race([awaitWithSignal(promise, signal), timeout])];
    } catch (e) {
        if (signal?.aborted) {
            return [abortReason(signal) as E, null];
        }
        if (e === timeoutError && fallback !== undefined) {
            try {
                return [null, await fallback()];
            } catch (fallbackError) {
                return [normalizeError(fallbackError) as E, null];
            }
        }
        return [normalizeError(e) as E, null];
    } finally {
        if (timer !== undefined) {
            clearTimeout(timer);
        }
    }
}
