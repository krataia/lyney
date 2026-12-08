import { abortReason, awaitWithSignal, normalizeError } from "./internal.js";
import type { Result, ToOptions, TupleResult } from "./types.js";

export type { Result, ToOptions, TupleResult } from "./types.js";

/**
 * The per-item results of {@link toAllSettled}: one lyney `Result`
 * per input promise, in input order, preserving a tuple when the
 * input is a tuple.
 *
 * @typeParam T - Tuple of the input promises' value types.
 * @typeParam E - Error type.
 */
export type AllSettledResults<T extends readonly unknown[], E = Error> = {
    [K in keyof T]: Result<T[K], E>;
};

/**
 * Wrap several promises into one tuple: [error, values].
 * Fails fast, like `Promise.all`: the error slot holds the first
 * rejection (normalized to an `Error`), and the other values are gone.
 * The other promises keep running — nothing is cancelled.
 *
 * The tuple of input promises is preserved in the result type, so
 * `toAll([fetchUser(id), fetchOrders(id)])` gives
 * `[error, [User, Order[]]]`, not `[error, (User | Order[])[]]`.
 * An empty input resolves to `[null, []]`.
 *
 * @typeParam T - Tuple of the input promises' value types.
 * @typeParam E - Error type (defaults to Error).
 * @param promises - Promises to combine. They start when they are
 * created, not when they are passed in.
 * @param options - Optional `{ signal }` to cancel waiting; see
 * {@link ToOptions}. An abort returns `signal.reason` as-is in the
 * error slot.
 * @returns A promise resolving to [error, values].
 *
 * @remarks
 * This function never throws. Rejections are returned as values.
 */
export async function toAll<T extends readonly unknown[], E = Error>(
    promises: { [K in keyof T]: Promise<T[K]> },
    options?: ToOptions,
): Promise<TupleResult<T, E>> {
    const signal = options?.signal;
    try {
        const values = (await awaitWithSignal(Promise.all(promises), signal)) as T;
        return [null, values];
    } catch (e) {
        if (signal?.aborted) {
            return [abortReason(signal) as E, null];
        }
        return [normalizeError(e) as E, null];
    }
}

/**
 * Wrap several promises into one result object: { ok, data | error }.
 * The `{ ok }` form of {@link toAll}: fails fast on the first
 * rejection (normalized to an `Error`).
 *
 * @typeParam T - Tuple of the input promises' value types.
 * @typeParam E - Error type (defaults to Error).
 * @param promises - Promises to combine.
 * @param options - Optional `{ signal }` to cancel waiting; see
 * {@link ToOptions}. An abort returns `signal.reason` as-is in the
 * error slot.
 * @returns A promise resolving to a result object with all values.
 */
export async function toResultAll<T extends readonly unknown[], E = Error>(
    promises: { [K in keyof T]: Promise<T[K]> },
    options?: ToOptions,
): Promise<Result<T, E>> {
    const signal = options?.signal;
    try {
        const values = (await awaitWithSignal(Promise.all(promises), signal)) as T;
        return { ok: true, data: values };
    } catch (e) {
        if (signal?.aborted) {
            return { ok: false, error: abortReason(signal) as E };
        }
        return { ok: false, error: normalizeError(e) as E };
    }
}

/**
 * Wrap several promises into one result per promise, in input order.
 * Never rejects, like `Promise.allSettled`: every outcome is
 * reported, so callers must still inspect each item's `ok`.
 * Each item is a lyney `Result`, so a rejected item's error is
 * normalized to an `Error`. The tuple of input promises is preserved
 * in the result type. An empty input resolves to `[]`.
 *
 * The one case where this function rejects is a caller abort: with
 * an aborted signal it rejects with `signal.reason` instead of
 * waiting for the items. There is no error slot to report an abort
 * in, so the abort propagates as a rejection.
 *
 * @typeParam T - Tuple of the input promises' value types.
 * @typeParam E - Error type (defaults to Error).
 * @param promises - Promises to combine.
 * @param options - Optional `{ signal }` to cancel waiting; see
 * {@link ToOptions}.
 * @returns A promise resolving to one `Result` per input promise.
 * It never rejects, except on a caller abort.
 */
export async function toAllSettled<T extends readonly unknown[], E = Error>(
    promises: { [K in keyof T]: Promise<T[K]> },
    options?: ToOptions,
): Promise<AllSettledResults<T, E>> {
    const settled = await awaitWithSignal(Promise.allSettled(promises), options?.signal);
    return settled.map((item) =>
        item.status === "fulfilled"
            ? { ok: true, data: item.value }
            : { ok: false, error: normalizeError(item.reason) as E },
    ) as AllSettledResults<T, E>;
}

/**
 * The `{ ok }` form of {@link toAllSettled}: a single result object
 * whose data is the per-item results. Because `toAllSettled` never
 * rejects, this always resolves to `{ ok: true, data }` — inspect
 * each item's `ok` to find the failures. The exception is a caller
 * abort, which resolves to `{ ok: false, error: signal.reason }`.
 *
 * @typeParam T - Tuple of the input promises' value types.
 * @typeParam E - Error type (defaults to Error).
 * @param promises - Promises to combine.
 * @param options - Optional `{ signal }` to cancel waiting; see
 * {@link ToOptions}.
 * @returns A promise resolving to `{ ok: true, data }`, where `data`
 * is one `Result` per input promise.
 */
export async function toResultAllSettled<T extends readonly unknown[], E = Error>(
    promises: { [K in keyof T]: Promise<T[K]> },
    options?: ToOptions,
): Promise<Result<AllSettledResults<T, E>, E>> {
    const signal = options?.signal;
    try {
        return { ok: true, data: await toAllSettled<T, E>(promises, options) };
    } catch (e) {
        if (signal?.aborted) {
            return { ok: false, error: abortReason(signal) as E };
        }
        throw e;
    }
}
