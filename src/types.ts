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
