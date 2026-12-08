import { describe, expect, it } from "vitest";
import { toResult, toResultCtx } from "./to-result.js";

describe("toResult", () => {
    it("resolves to { ok: true, data } on success", async () => {
        const result = await toResult(Promise.resolve(42));
        expect(result).toEqual({ ok: true, data: 42 });
    });

    it("resolves to { ok: false, error } on rejection", async () => {
        const result = await toResult(Promise.reject(new Error("boom")));
        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.error).toBeInstanceOf(Error);
            expect(result.error.message).toBe("boom");
        }
    });

    it("normalizes a string rejection to an Error", async () => {
        const result = await toResult(Promise.reject("oops"));
        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.error.message).toBe("oops");
        }
    });

    it("normalizes null and undefined rejections instead of throwing", async () => {
        const nullResult = await toResult(Promise.reject(null));
        expect(nullResult.ok).toBe(false);
        if (!nullResult.ok) {
            expect(nullResult.error.message).toBe("null");
        }
        const undefResult = await toResult(Promise.reject(undefined));
        expect(undefResult.ok).toBe(false);
        if (!undefResult.ok) {
            expect(undefResult.error.message).toBe("undefined");
        }
    });
});

describe("toResultCtx", () => {
    it("resolves to { ok: true, data } on success", async () => {
        const result = await toResultCtx(Promise.resolve("ok"), { action: "x" });
        expect(result).toEqual({ ok: true, data: "ok" });
    });

    it("attaches context to a normalized null rejection without throwing", async () => {
        const result = await toResultCtx(Promise.reject(null), { action: "x" });
        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.error).toBeInstanceOf(Error);
            expect(result.error.message).toBe("null");
            expect(result.error.action).toBe("x");
        }
    });

    it("does not mutate the original error", async () => {
        const original = new Error("original");
        const result = await toResultCtx(Promise.reject(original), { action: "x" });
        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.error).not.toBe(original);
            expect(result.error.message).toBe("original");
        }
        expect("action" in original).toBe(false);
    });

    it("does not let context overwrite message, name or stack", async () => {
        const original = new Error("original");
        const result = await toResultCtx(Promise.reject(original), {
            message: "hijacked",
            name: "Hijacked",
            stack: "hijacked",
            action: "x",
        });
        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.error.message).toBe("original");
            expect(result.error.name).toBe("Error");
            expect(result.error.stack).toBe(original.stack);
            expect(result.error.action).toBe("x");
        }
    });
});
