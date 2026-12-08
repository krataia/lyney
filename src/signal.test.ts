import { describe, expect, it, vi } from "vitest";
import { toAll, toAllSettled, toResultAll, toResultAllSettled } from "./combine.js";
import { to, toCtx } from "./to.js";
import { toResult, toResultCtx } from "./to-result.js";

function never<T>(): Promise<T> {
    return new Promise<T>(() => {});
}

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void; reject: (e: unknown) => void } {
    let resolve!: (value: T) => void;
    let reject!: (e: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
}

describe("signal on to", () => {
    it("pre-aborted signal returns the abort reason immediately, without awaiting", async () => {
        const signal = AbortSignal.abort("gone");
        const result = to(never<number>(), { signal });
        let settled = false;
        void result.then(() => {
            settled = true;
        });
        // A few microtask turns, no timers: if `to` awaited the
        // never-settling promise, `settled` would still be false.
        for (let i = 0; i < 5; i++) {
            await Promise.resolve();
        }
        expect(settled).toBe(true);
        const [err, data] = await result;
        expect(err).toBe("gone");
        expect(data).toBeNull();
    });

    it("does not surface a later rejection of the un-awaited promise as unhandled", async () => {
        const { promise, reject } = deferred<number>();
        const signal = AbortSignal.abort("gone");
        const [err] = await to(promise, { signal });
        expect(err).toBe("gone");
        reject(new Error("late"));
        await Promise.resolve();
        await Promise.resolve();
    });

    it("abort mid-wait returns signal.reason", async () => {
        const controller = new AbortController();
        const { promise, resolve } = deferred<number>();
        const result = to(promise, { signal: controller.signal });
        controller.abort();
        const [err, data] = await result;
        expect(err).toBeInstanceOf(DOMException);
        expect((err as DOMException).name).toBe("AbortError");
        expect(data).toBeNull();
        resolve(1);
    });

    it("passes a custom abort reason through verbatim, not normalized", async () => {
        const controller = new AbortController();
        const reason = new Error("cancelled by caller");
        const { promise } = deferred<number>();
        const result = to(promise, { signal: controller.signal });
        controller.abort(reason);
        const [err] = await result;
        expect(err).toBe(reason);
    });

    it("passes a string abort reason through without normalizing it to an Error", async () => {
        const controller = new AbortController();
        controller.abort("stop");
        const [err] = await to(never<number>(), { signal: controller.signal });
        expect(err).toBe("stop");
    });

    it("removes the abort listener after success and after rejection", async () => {
        const controller = new AbortController();
        const signal = controller.signal;
        const addSpy = vi.spyOn(signal, "addEventListener");
        const removeSpy = vi.spyOn(signal, "removeEventListener");

        await to(Promise.resolve(1), { signal });
        expect(addSpy).toHaveBeenCalledTimes(1);
        expect(removeSpy).toHaveBeenCalledTimes(1);

        addSpy.mockClear();
        removeSpy.mockClear();
        await to(Promise.reject(new Error("boom")), { signal });
        expect(addSpy).toHaveBeenCalledTimes(1);
        expect(removeSpy).toHaveBeenCalledTimes(1);

        addSpy.mockClear();
        removeSpy.mockClear();
        const { promise } = deferred<number>();
        const result = to(promise, { signal });
        controller.abort();
        await result;
        expect(addSpy).toHaveBeenCalledTimes(1);
        expect(removeSpy).toHaveBeenCalledTimes(1);
    });

    it("without a signal behaves as before", async () => {
        const [err, data] = await to(Promise.resolve(3));
        expect(err).toBeNull();
        expect(data).toBe(3);
    });
});

describe("signal on toCtx / toResult / toResultCtx", () => {
    it("pre-aborted signal returns the reason, with no context attached", async () => {
        const signal = AbortSignal.abort("gone");
        const [err] = await toCtx(never<number>(), { action: "x" }, { signal });
        expect(err).toBe("gone");

        const result = await toResult<number>(never<number>(), { signal });
        expect(result).toEqual({ ok: false, error: "gone" });

        const ctxResult = await toResultCtx(never<number>(), { action: "x" }, { signal });
        expect(ctxResult).toEqual({ ok: false, error: "gone" });
    });

    it("abort mid-wait returns the reason in the Result error slot", async () => {
        const controller = new AbortController();
        const reason = new Error("cancelled");
        const { promise } = deferred<number>();
        const result = toResult(promise, { signal: controller.signal });
        controller.abort(reason);
        const outcome = await result;
        expect(outcome).toEqual({ ok: false, error: reason });
    });
});

describe("signal on combine functions", () => {
    it("pre-aborted signal returns the reason immediately for toAll and toResultAll", async () => {
        const signal = AbortSignal.abort("gone");
        const [err, values] = await toAll([never<number>(), never<string>()], { signal });
        expect(err).toBe("gone");
        expect(values).toBeNull();

        const result = await toResultAll([never<number>()], { signal });
        expect(result).toEqual({ ok: false, error: "gone" });
    });

    it("pre-aborted signal rejects toAllSettled with the reason", async () => {
        const signal = AbortSignal.abort("gone");
        await expect(toAllSettled([never<number>()], { signal })).rejects.toBe("gone");
    });

    it("pre-aborted signal resolves toResultAllSettled with the reason in the error slot", async () => {
        const signal = AbortSignal.abort("gone");
        const result = await toResultAllSettled([never<number>()], { signal });
        expect(result).toEqual({ ok: false, error: "gone" });
    });

    it("abort mid-wait stops toAll and toAllSettled", async () => {
        const controller = new AbortController();
        const first = deferred<number>();
        const second = deferred<string>();
        const all = toAll([first.promise, second.promise], { signal: controller.signal });
        const settled = toAllSettled([first.promise, second.promise], {
            signal: controller.signal,
        });
        controller.abort("stop");
        const [err, values] = await all;
        expect(err).toBe("stop");
        expect(values).toBeNull();
        await expect(settled).rejects.toBe("stop");
        first.resolve(1);
        second.resolve("x");
    });

    it("abort mid-wait resolves toResultAllSettled with the reason", async () => {
        const controller = new AbortController();
        const { promise } = deferred<number>();
        const result = toResultAllSettled([promise], { signal: controller.signal });
        controller.abort("stop");
        const outcome = await result;
        expect(outcome).toEqual({ ok: false, error: "stop" });
    });

    it("a custom reason object passes through toAllSettled's rejection verbatim", async () => {
        const controller = new AbortController();
        const reason = new DOMException("nope", "AbortError");
        const { promise } = deferred<number>();
        const settled = toAllSettled([promise], { signal: controller.signal });
        controller.abort(reason);
        await expect(settled).rejects.toBe(reason);
    });

    it("without a signal the combine functions behave as before", async () => {
        const [err, values] = await toAll([Promise.resolve(1), Promise.resolve("x")]);
        expect(err).toBeNull();
        expect(values).toEqual([1, "x"]);
        const settled = await toAllSettled([Promise.resolve(1), Promise.reject("oops")]);
        expect(settled[0]).toEqual({ ok: true, data: 1 });
        expect(settled[1].ok).toBe(false);
    });
});
