import { describe, expect, it } from "vitest";
import { trySync } from "./try-sync.js";

describe("trySync", () => {
    it("returns [null, data] when the function succeeds", () => {
        const [err, data] = trySync(() => 42);
        expect(err).toBeNull();
        expect(data).toBe(42);
    });

    it("returns [error, null] when the function throws an Error", () => {
        const [err, data] = trySync(() => {
            throw new Error("boom");
        });
        expect(data).toBeNull();
        expect(err).toBeInstanceOf(Error);
        expect(err?.message).toBe("boom");
    });

    it("captures JSON.parse failures", () => {
        const [err, data] = trySync(() => JSON.parse("{not json"));
        expect(data).toBeNull();
        expect(err).toBeInstanceOf(SyntaxError);
    });

    it("captures JSON.parse successes", () => {
        const [err, data] = trySync(() => JSON.parse('{"a":1}') as { a: number });
        expect(err).toBeNull();
        expect(data).toEqual({ a: 1 });
    });

    it("normalizes a thrown string to an Error", () => {
        const [err] = trySync(() => {
            throw "oops";
        });
        expect(err).toBeInstanceOf(Error);
        expect(err?.message).toBe("oops");
        expect((err as Error & { cause: unknown }).cause).toBe("oops");
    });

    it("normalizes a thrown null instead of throwing itself", () => {
        const [err] = trySync(() => {
            throw null;
        });
        expect(err).toBeInstanceOf(Error);
        expect(err?.message).toBe("null");
    });

    it("preserves a thrown TypeError as a TypeError", () => {
        const [err] = trySync(() => {
            throw new TypeError("bad type");
        });
        expect(err).toBeInstanceOf(TypeError);
    });

    it("is sync-only: a promise returned by the function is data, not awaited", () => {
        const promise = Promise.resolve(1);
        const [err, data] = trySync(() => promise);
        expect(err).toBeNull();
        expect(data).toBe(promise);
    });
});
