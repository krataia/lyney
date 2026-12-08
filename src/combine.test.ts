import { describe, expect, it } from "vitest";
import { toAll, toAllSettled, toResultAll, toResultAllSettled } from "./combine.js";

describe("toAll", () => {
    it("resolves to [null, values] on success, preserving the tuple", async () => {
        const [err, values] = await toAll([Promise.resolve(1), Promise.resolve("x")]);
        expect(err).toBeNull();
        expect(values).toEqual([1, "x"]);
    });

    it("resolves to [null, []] for an empty input", async () => {
        const [err, values] = await toAll([]);
        expect(err).toBeNull();
        expect(values).toEqual([]);
    });

    it("fails fast: the error slot holds the first rejection", async () => {
        const first = new Error("first");
        const [err, values] = await toAll([
            Promise.resolve(1),
            Promise.reject(first),
            Promise.resolve(3),
        ]);
        expect(values).toBeNull();
        expect(err).toBe(first);
    });

    it("normalizes a non-Error first rejection", async () => {
        const [err] = await toAll([Promise.reject("oops"), Promise.resolve(2)]);
        expect(err).toBeInstanceOf(Error);
        expect(err?.message).toBe("oops");
    });

    it("normalizes a null first rejection instead of throwing", async () => {
        const [err] = await toAll([Promise.reject(null), Promise.resolve(2)]);
        expect(err).toBeInstanceOf(Error);
        expect(err?.message).toBe("null");
    });
});

describe("toResultAll", () => {
    it("resolves to { ok: true, data: values } on success", async () => {
        const result = await toResultAll([Promise.resolve(1), Promise.resolve("x")]);
        expect(result).toEqual({ ok: true, data: [1, "x"] });
    });

    it("resolves to { ok: false, error } on the first rejection", async () => {
        const result = await toResultAll([Promise.resolve(1), Promise.reject(new Error("boom"))]);
        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.error.message).toBe("boom");
        }
    });
});

describe("toAllSettled", () => {
    it("reports every outcome and never rejects", async () => {
        const results = await toAllSettled([
            Promise.resolve(1),
            Promise.reject(new Error("boom")),
            Promise.resolve(3),
        ]);
        expect(results).toHaveLength(3);
        expect(results[0]).toEqual({ ok: true, data: 1 });
        expect(results[1].ok).toBe(false);
        if (!results[1].ok) {
            expect(results[1].error.message).toBe("boom");
        }
        expect(results[2]).toEqual({ ok: true, data: 3 });
    });

    it("resolves to [] for an empty input", async () => {
        expect(await toAllSettled([])).toEqual([]);
    });

    it("normalizes non-Error rejections per item", async () => {
        const results = await toAllSettled([Promise.reject("oops"), Promise.reject(null)]);
        expect(results[0].ok).toBe(false);
        if (!results[0].ok) {
            expect(results[0].error.message).toBe("oops");
        }
        expect(results[1].ok).toBe(false);
        if (!results[1].ok) {
            expect(results[1].error.message).toBe("null");
        }
    });

    it("preserves the order of the input promises", async () => {
        const slow = new Promise<number>((resolve) => setTimeout(() => resolve(1), 10));
        const fast = Promise.resolve(2);
        const results = await toAllSettled([slow, fast]);
        expect(results).toEqual([
            { ok: true, data: 1 },
            { ok: true, data: 2 },
        ]);
    });
});

describe("toResultAllSettled", () => {
    it("always resolves to { ok: true, data: results }", async () => {
        const result = await toResultAllSettled([
            Promise.resolve(1),
            Promise.reject(new Error("boom")),
        ]);
        expect(result.ok).toBe(true);
        if (result.ok) {
            expect(result.data).toHaveLength(2);
            expect(result.data[0]).toEqual({ ok: true, data: 1 });
            expect(result.data[1].ok).toBe(false);
        }
    });

    it("resolves to { ok: true, data: [] } for an empty input", async () => {
        const result = await toResultAllSettled([]);
        expect(result).toEqual({ ok: true, data: [] });
    });
});
