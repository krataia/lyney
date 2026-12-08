import { describe, expect, it } from "vitest";
import { to, toCtx } from "./to.js";

describe("to", () => {
    it("resolves to [null, data] on success", async () => {
        const [err, data] = await to(Promise.resolve(42));
        expect(err).toBeNull();
        expect(data).toBe(42);
    });

    it("resolves to [error, null] on rejection", async () => {
        const [err, data] = await to(Promise.reject(new Error("boom")));
        expect(data).toBeNull();
        expect(err).toBeInstanceOf(Error);
        expect(err?.message).toBe("boom");
    });

    it("normalizes a string rejection to an Error with the original as cause", async () => {
        const [err] = await to(Promise.reject("oops"));
        expect(err).toBeInstanceOf(Error);
        expect(err?.message).toBe("oops");
        expect((err as Error & { cause: unknown }).cause).toBe("oops");
    });

    it("normalizes null and undefined rejections instead of throwing", async () => {
        const [errNull] = await to(Promise.reject(null));
        expect(errNull).toBeInstanceOf(Error);
        expect(errNull?.message).toBe("null");
        expect((errNull as Error & { cause: unknown }).cause).toBeNull();

        const [errUndef] = await to(Promise.reject(undefined));
        expect(errUndef).toBeInstanceOf(Error);
        expect(errUndef?.message).toBe("undefined");
    });

    it("preserves a TypeError as a TypeError", async () => {
        const [err] = await to(Promise.reject(new TypeError("bad type")));
        expect(err).toBeInstanceOf(TypeError);
        expect(err?.message).toBe("bad type");
    });
});

describe("toCtx", () => {
    it("resolves to [null, data] on success", async () => {
        const [err, data] = await toCtx(Promise.resolve("ok"), { action: "x" });
        expect(err).toBeNull();
        expect(data).toBe("ok");
    });

    it("attaches context to a normalized null rejection without throwing", async () => {
        const [err] = await toCtx(Promise.reject(null), { action: "x" });
        expect(err).toBeInstanceOf(Error);
        expect(err?.message).toBe("null");
        expect((err as unknown as Error & { cause: unknown }).cause).toBeNull();
        expect((err as Error & { action: string }).action).toBe("x");
    });

    it("attaches context to an undefined rejection without throwing", async () => {
        const [err] = await toCtx(Promise.reject(undefined), { action: "x" });
        expect(err).toBeInstanceOf(Error);
        expect(err?.message).toBe("undefined");
    });

    it("preserves instanceof and attaches context for a TypeError", async () => {
        const [err] = await toCtx(Promise.reject(new TypeError("bad type")), { action: "x" });
        expect(err).toBeInstanceOf(TypeError);
        expect(err?.message).toBe("bad type");
        expect((err as TypeError & { action: string }).action).toBe("x");
    });

    it("does not mutate the original error", async () => {
        const original = new Error("original");
        const originalMessage = original.message;
        const originalStack = original.stack;
        const [err] = await toCtx(Promise.reject(original), { action: "x" });
        expect(err).not.toBe(original);
        expect(err?.message).toBe("original");
        expect(original.message).toBe(originalMessage);
        expect(original.stack).toBe(originalStack);
        expect("action" in original).toBe(false);
    });

    it("does not let context overwrite message, name or stack", async () => {
        const original = new Error("original");
        const [err] = await toCtx(Promise.reject(original), {
            message: "hijacked",
            name: "Hijacked",
            stack: "hijacked",
            action: "x",
        });
        expect(err?.message).toBe("original");
        expect(err?.name).toBe("Error");
        expect(err?.stack).toBe(original.stack);
        expect((err as Error & { action: string }).action).toBe("x");
    });
});
