import { describe, expect, it } from "vitest";
import { andThen, map, mapErr, match, orElse, unwrap, unwrapOr, unwrapOrElse } from "./result.js";
import type { Result } from "./types.js";

// Fixtures are functions, not values: a `const`/`let` holding a literal
// Result would be narrowed by control-flow analysis to a single union
// variant, erasing the other side's type — exactly the type the
// helpers must infer. Returning the Result from a function keeps the
// full union type, which is also how real callers receive Results
// (from `toResult`, `toAllSettled`, …).
function okResult(): Result<number, Error> {
    return { ok: true, data: 21 };
}

function errResult(): Result<number, Error> {
    return { ok: false, error: new Error("boom") };
}

describe("map", () => {
    it("transforms success and leaves errors untouched", () => {
        expect(map(okResult(), (v) => v * 2)).toEqual({ ok: true, data: 42 });
        const failed = errResult();
        expect(map(failed, (v) => v * 2)).toBe(failed);
    });
});

describe("mapErr", () => {
    it("transforms errors and leaves success untouched", () => {
        const succeeded = okResult();
        expect(mapErr(succeeded, () => new Error("other"))).toBe(succeeded);
        const mapped = mapErr(errResult(), (e) => new TypeError(`wrapped: ${e.message}`));
        expect(mapped.ok).toBe(false);
        if (!mapped.ok) {
            expect(mapped.error).toBeInstanceOf(TypeError);
            expect(mapped.error.message).toBe("wrapped: boom");
        }
    });
});

describe("andThen", () => {
    it("chains a fallible step and flattens the result", () => {
        const chained = andThen(okResult(), (v) => ({ ok: true as const, data: v * 2 }));
        expect(chained).toEqual({ ok: true, data: 42 });
    });

    it("passes the error through without calling the function", () => {
        const failed = errResult();
        const called: number[] = [];
        const chained = andThen(failed, (v) => {
            called.push(v);
            return { ok: true as const, data: v };
        });
        expect(chained).toBe(failed);
        expect(called).toEqual([]);
    });

    it("returns a nested failure flat, not Result<Result<…>>", () => {
        const chained = andThen(okResult(), () => errResult());
        expect(chained.ok).toBe(false);
        if (!chained.ok) {
            expect(chained.error.message).toBe("boom");
        }
    });
});

describe("orElse", () => {
    it("recovers from an error and leaves success untouched", () => {
        const succeeded = okResult();
        expect(orElse(succeeded, () => ({ ok: true as const, data: 99 }))).toBe(succeeded);
        const recovered = orElse(errResult(), () => ({ ok: true as const, data: 99 }));
        expect(recovered).toEqual({ ok: true, data: 99 });
    });
});

describe("match", () => {
    it("runs the ok handler on success and the err handler on failure", () => {
        expect(match(okResult(), { ok: (v) => `got ${v}`, err: () => "failed" })).toBe("got 21");
        expect(match(errResult(), { ok: (v) => `got ${v}`, err: (e) => `failed: ${e.message}` })).toBe("failed: boom");
    });
});

describe("unwrapOr / unwrapOrElse", () => {
    it("returns the value on success and the fallback on failure", () => {
        expect(unwrapOr(okResult(), 99)).toBe(21);
        expect(unwrapOr(errResult(), 99)).toBe(99);
        expect(unwrapOrElse(okResult(), () => 99)).toBe(21);
        expect(unwrapOrElse(errResult(), (e) => e.message.length)).toBe(4);
    });

    it("unwrapOrElse computes the fallback lazily", () => {
        let calls = 0;
        expect(
            unwrapOrElse(okResult(), () => {
                calls += 1;
                return 99;
            }),
        ).toBe(21);
        expect(calls).toBe(0);
    });
});

describe("unwrap", () => {
    it("returns the value on success", () => {
        expect(unwrap(okResult())).toBe(21);
    });

    it("throws the same error instance on failure", () => {
        const boom = new Error("boom");
        const failed: Result<number, Error> = { ok: false, error: boom };
        expect(() => unwrap(failed)).toThrow(boom);
    });
});

describe("chaining", () => {
    it("composes map, andThen and unwrapOr without nesting if (err) blocks", () => {
        const result = andThen(
            map(okResult(), (v) => v * 2),
            (v) => (v > 40 ? { ok: true as const, data: v } : errResult()),
        );
        expect(unwrapOr(result, 0)).toBe(42);
        expect(
            unwrapOr(
                andThen(errResult(), (v) => ({ ok: true as const, data: v })),
                0,
            ),
        ).toBe(0);
    });

    it("chains across changing value types", () => {
        const labeled = andThen(
            map(okResult(), (v) => `n${v}`),
            (s) => ({
                ok: true as const,
                data: s.length,
            }),
        );
        expect(unwrapOr(labeled, 0)).toBe(3);
    });
});
