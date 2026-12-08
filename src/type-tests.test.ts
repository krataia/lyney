import { describe, expect, it } from "vitest";
import { expectTypeOf } from "vitest";
import { toAll, toAllSettled, toResultAll } from "./combine.js";
import { trySync } from "./try-sync.js";
import { map } from "./result.js";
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
});
