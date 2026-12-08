import { normalizeError } from "./internal.js";
import type { Result, TupleResult } from "./types.js";

export type { Result, TupleResult } from "./types.js";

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
 * @returns A promise resolving to [error, values].
 *
 * @remarks
 * This function never throws. Rejections are returned as values.
 */
export async function toAll<T extends readonly unknown[], E = Error>(
    promises: { [K in keyof T]: Promise<T[K]> }
): Promise<TupleResult<T, E>> {
    try {
        const values = (await Promise.all(promises)) as T;
        return [null, values];
    } catch (e) {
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
 * @returns A promise resolving to a result object with all values.
 */
export async function toResultAll<T extends readonly unknown[], E = Error>(
    promises: { [K in keyof T]: Promise<T[K]> }
): Promise<Result<T, E>> {
    try {
        const values = (await Promise.all(promises)) as T;
        return { ok: true, data: values };
    } catch (e) {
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
 * @typeParam T - Tuple of the input promises' value types.
 * @typeParam E - Error type (defaults to Error).
 * @param promises - Promises to combine.
 * @returns A promise resolving to one `Result` per input promise.
 * It never rejects.
 */
export async function toAllSettled<T extends readonly unknown[], E = Error>(
    promises: { [K in keyof T]: Promise<T[K]> }
): Promise<AllSettledResults<T, E>> {
    const settled = await Promise.allSettled(promises);
    return settled.map((item) =>
        item.status === "fulfilled"
            ? { ok: true, data: item.value }
            : { ok: false, error: normalizeError(item.reason) as E }
    ) as AllSettledResults<T, E>;
}

/**
 * The `{ ok }` form of {@link toAllSettled}: a single result object
 * whose data is the per-item results. Because `toAllSettled` never
 * rejects, this always resolves to `{ ok: true, data }` — inspect
 * each item's `ok` to find the failures.
 *
 * @typeParam T - Tuple of the input promises' value types.
 * @typeParam E - Error type (defaults to Error).
 * @param promises - Promises to combine.
 * @returns A promise resolving to `{ ok: true, data }`, where `data`
 * is one `Result` per input promise.
 */
export async function toResultAllSettled<T extends readonly unknown[], E = Error>(
    promises: { [K in keyof T]: Promise<T[K]> }
): Promise<Result<AllSettledResults<T, E>, E>> {
    return { ok: true, data: await toAllSettled<T, E>(promises) };
}
