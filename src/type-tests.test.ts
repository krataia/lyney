import { describe, expect, expectTypeOf, it } from "vitest";
import { toAll, toAllSettled, toResultAll } from "./combine.js";
import { map } from "./result.js";
import { TimeoutError, toTimeout } from "./timeout.js";
import { to, toCtx } from "./to.js";
import { toResult, toResultCtx } from "./to-result.js";
import { trySync } from "./try-sync.js";
import type { Result, TupleResult } from "./types.js";

/**
 * Type-level tests. `expectTypeOf` assertions are checked by
 * `tsc --noEmit` (tsconfig includes src/), not at runtime.
 *
 * Fixtures come from function calls: a literal Result would be
 * narrowed by control-flow analysis to a single union variant,
 * erasing the type the helpers must infer.
 */
function makeResult(): Result<number, Error> {
    return { ok: true, data: 1 };
}

describe("types", () => {
    it("toAll preserves a tuple of value types", () => {
        expectTypeOf(toAll([Promise.resolve(1), Promise.resolve("x")])).toEqualTypeOf<
            Promise<TupleResult<[number, string], Error>>
        >();
        expectTypeOf(toResultAll([Promise.resolve(1)])).toEqualTypeOf<Promise<Result<[number], Error>>>();
    });

    it("toAllSettled preserves a tuple of per-item Results", () => {
        expectTypeOf(toAllSettled([Promise.resolve(1), Promise.resolve("x")])).toEqualTypeOf<
            Promise<[Result<number, Error>, Result<string, Error>]>
        >();
    });

    it("trySync returns a TupleResult", () => {
        expectTypeOf(trySync(() => 1)).toEqualTypeOf<TupleResult<number, Error>>();
    });

    it("map keeps the error type and changes the value type", () => {
        expectTypeOf(map(makeResult(), (v) => String(v))).toEqualTypeOf<Result<string, Error>>();
    });

    it("the Result discriminant stays literal so narrowing works", () => {
        const result = makeResult();
        if (result.ok) {
            expectTypeOf(result.data).toEqualTypeOf<number>();
        } else {
            expectTypeOf(result.error).toEqualTypeOf<Error>();
        }
        expect(true).toBe(true);
    });

    it("signal option is accepted by every to* function without changing the result type", () => {
        const signal = new AbortController().signal;
        expectTypeOf(to(Promise.resolve(1), { signal })).toEqualTypeOf<Promise<TupleResult<number, Error>>>();
        expectTypeOf(toCtx(Promise.resolve(1), { action: "x" }, { signal })).toEqualTypeOf<
            Promise<TupleResult<number, Error & { action: string }>>
        >();
        expectTypeOf(toResult(Promise.resolve(1), { signal })).toEqualTypeOf<Promise<Result<number, Error>>>();
        expectTypeOf(toResultCtx(Promise.resolve(1), { action: "x" }, { signal })).toEqualTypeOf<
            Promise<Result<number, Error & { action: string }>>
        >();
        expectTypeOf(toAll([Promise.resolve(1)], { signal })).toEqualTypeOf<Promise<TupleResult<[number], Error>>>();
    });

    it("toTimeout accepts a number or an options object and returns a TupleResult", () => {
        const signal = new AbortController().signal;
        expectTypeOf(toTimeout(Promise.resolve(1), 5_000)).toEqualTypeOf<Promise<TupleResult<number, Error>>>();
        expectTypeOf(toTimeout(Promise.resolve(1), { ms: 5_000, signal })).toEqualTypeOf<
            Promise<TupleResult<number, Error>>
        >();
        expectTypeOf(toTimeout(Promise.resolve(1), { ms: 5_000, fallback: () => 2 })).toEqualTypeOf<
            Promise<TupleResult<number, Error>>
        >();
        expectTypeOf(toTimeout(Promise.resolve(1), { ms: 5_000, fallback: async () => 2 })).toEqualTypeOf<
            Promise<TupleResult<number, Error>>
        >();
    });

    it("TimeoutError is an Error", () => {
        expectTypeOf(new TimeoutError(100)).toEqualTypeOf<TimeoutError>();
        expectTypeOf(new TimeoutError(100)).toMatchTypeOf<Error>();
    });
});
