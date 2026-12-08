import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TimeoutError, toTimeout } from "./timeout.js";
import * as toFamily from "./to.js";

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

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe("toTimeout", () => {
    it("resolves to [null, data] when the promise settles in time", async () => {
        const [err, data] = await toTimeout(Promise.resolve(7), 1_000);
        expect(err).toBeNull();
        expect(data).toBe(7);
    });

    it("resolves to [null, data] for an already-resolved promise", async () => {
        const [err, data] = await toTimeout(Promise.resolve("ok"), 0);
        expect(err).toBeNull();
        expect(data).toBe("ok");
    });

    it("returns the operation's own error, not a TimeoutError, for an already-rejected promise", async () => {
        const boom = new Error("boom");
        const [err, data] = await toTimeout(Promise.reject(boom), 1_000);
        expect(err).toBe(boom);
        expect(data).toBeNull();
    });

    it("preserves a TypeError from the operation", async () => {
        const [err] = await toTimeout(Promise.reject(new TypeError("bad type")), 1_000);
        expect(err).toBeInstanceOf(TypeError);
    });

    it("returns a TimeoutError when the promise does not settle in time", async () => {
        const result = toTimeout(never<number>(), 1_000);
        await vi.advanceTimersByTimeAsync(1_000);
        const [err, data] = await result;
        expect(err).toBeInstanceOf(TimeoutError);
        expect(err).toBeInstanceOf(Error);
        expect(err?.name).toBe("TimeoutError");
        expect(err?.message).toBe("Timed out after 1000 ms");
        expect(data).toBeNull();
    });

    it("does not time out before the deadline", async () => {
        const { promise, resolve } = deferred<number>();
        const result = toTimeout(promise, 1_000);
        await vi.advanceTimersByTimeAsync(999);
        resolve(42);
        const [err, data] = await result;
        expect(err).toBeNull();
        expect(data).toBe(42);
    });

    it("calls clearTimeout when the promise settles in time", async () => {
        const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");
        const clearTimeoutSpy = vi.spyOn(globalThis, "clearTimeout");
        const [err] = await toTimeout(Promise.resolve(1), 1_000);
        expect(err).toBeNull();
        expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
        const timer = setTimeoutSpy.mock.results[0]?.value;
        expect(clearTimeoutSpy).toHaveBeenCalledWith(timer);
    });

    it("calls clearTimeout when the timeout fires", async () => {
        const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");
        const clearTimeoutSpy = vi.spyOn(globalThis, "clearTimeout");
        const result = toTimeout(never<number>(), 1_000);
        await vi.advanceTimersByTimeAsync(1_000);
        const [err] = await result;
        expect(err).toBeInstanceOf(TimeoutError);
        const timer = setTimeoutSpy.mock.results[0]?.value;
        expect(clearTimeoutSpy).toHaveBeenCalledWith(timer);
    });

    it("calls clearTimeout when the caller aborts", async () => {
        const controller = new AbortController();
        const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");
        const clearTimeoutSpy = vi.spyOn(globalThis, "clearTimeout");
        const result = toTimeout(never<number>(), { ms: 1_000, signal: controller.signal });
        controller.abort("stop");
        const [err] = await result;
        expect(err).toBe("stop");
        const timer = setTimeoutSpy.mock.results[0]?.value;
        expect(clearTimeoutSpy).toHaveBeenCalledWith(timer);
    });

    it("calls .unref() on the timer so a pending timeout does not hold the process open", async () => {
        const unref = vi.fn();
        let timerFn!: () => void;
        const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout").mockImplementation(((
            fn: (...args: unknown[]) => void,
        ) => {
            timerFn = fn as () => void;
            return { unref } as unknown as ReturnType<typeof setTimeout>;
        }) as typeof setTimeout);
        vi.spyOn(globalThis, "clearTimeout").mockImplementation(() => {});
        const result = toTimeout(never<number>(), 1_000);
        expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
        expect(unref).toHaveBeenCalledTimes(1);
        timerFn();
        const [err] = await result;
        expect(err).toBeInstanceOf(TimeoutError);
    });

    it("still works when the timer has no .unref() (browser-like timer)", async () => {
        let timerFn!: () => void;
        vi.spyOn(globalThis, "setTimeout").mockImplementation(((fn: (...args: unknown[]) => void) => {
            timerFn = fn as () => void;
            return 42 as unknown as ReturnType<typeof setTimeout>;
        }) as typeof setTimeout);
        vi.spyOn(globalThis, "clearTimeout").mockImplementation(() => {});
        const result = toTimeout(never<number>(), 1_000);
        timerFn();
        const [err] = await result;
        expect(err).toBeInstanceOf(TimeoutError);
    });

    it("Infinity means no timeout: no timer is created and the promise is awaited", async () => {
        const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");
        const { promise, resolve } = deferred<number>();
        const result = toTimeout(promise, Infinity);
        expect(setTimeoutSpy).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(1_000_000);
        resolve(5);
        const [err, data] = await result;
        expect(err).toBeNull();
        expect(data).toBe(5);
    });

    it("rejects delays past the setTimeout ceiling with a RangeError, without awaiting", async () => {
        const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");
        const [err, data] = await toTimeout(never<number>(), 2 ** 31);
        expect(err).toBeInstanceOf(RangeError);
        expect(data).toBeNull();
        expect(setTimeoutSpy).not.toHaveBeenCalled();
    });

    it("accepts the largest valid delay, 2^31 - 1", async () => {
        const [err, data] = await toTimeout(Promise.resolve(1), 2 ** 31 - 1);
        expect(err).toBeNull();
        expect(data).toBe(1);
    });

    it("rejects NaN and negative delays with a RangeError", async () => {
        const [nanErr] = await toTimeout(never<number>(), Number.NaN);
        expect(nanErr).toBeInstanceOf(RangeError);
        const [negErr] = await toTimeout(never<number>(), -1);
        expect(negErr).toBeInstanceOf(RangeError);
    });

    it("calls fallback on timeout instead of returning a TimeoutError", async () => {
        const fallback = vi.fn(() => "cached");
        const result = toTimeout(never<string>(), { ms: 1_000, fallback });
        await vi.advanceTimersByTimeAsync(1_000);
        const [err, data] = await result;
        expect(fallback).toHaveBeenCalledTimes(1);
        expect(err).toBeNull();
        expect(data).toBe("cached");
    });

    it("awaits an async fallback on timeout", async () => {
        const fallback = vi.fn(async () => "cached-async");
        const result = toTimeout(never<string>(), { ms: 1_000, fallback });
        await vi.advanceTimersByTimeAsync(1_000);
        const [err, data] = await result;
        expect(err).toBeNull();
        expect(data).toBe("cached-async");
    });

    it("does not call fallback when the promise settles in time", async () => {
        const fallback = vi.fn(() => "cached");
        const [err, data] = await toTimeout(Promise.resolve("live"), { ms: 1_000, fallback });
        expect(fallback).not.toHaveBeenCalled();
        expect(err).toBeNull();
        expect(data).toBe("live");
    });

    it("propagates a throwing fallback's error in the error slot", async () => {
        const fallback = () => {
            throw new Error("fallback boom");
        };
        const result = toTimeout(never<number>(), { ms: 1_000, fallback });
        await vi.advanceTimersByTimeAsync(1_000);
        const [err, data] = await result;
        expect(err).toBeInstanceOf(Error);
        expect(err?.message).toBe("fallback boom");
        expect(data).toBeNull();
    });

    it("propagates a rejecting async fallback's error, normalized", async () => {
        const fallback = async () => {
            throw "fallback nope";
        };
        const result = toTimeout(never<number>(), { ms: 1_000, fallback });
        await vi.advanceTimersByTimeAsync(1_000);
        const [err] = await result;
        expect(err).toBeInstanceOf(Error);
        expect(err?.message).toBe("fallback nope");
        expect((err as Error & { cause: unknown }).cause).toBe("fallback nope");
    });

    it("does not let fallback mask an abort", async () => {
        const controller = new AbortController();
        const fallback = vi.fn(() => "cached");
        const result = toTimeout(never<string>(), {
            ms: 1_000,
            signal: controller.signal,
            fallback,
        });
        controller.abort("stop");
        const [err, data] = await result;
        expect(err).toBe("stop");
        expect(data).toBeNull();
        expect(fallback).not.toHaveBeenCalled();
    });

    it("does not let fallback mask a pre-aborted signal", async () => {
        const signal = AbortSignal.abort("gone");
        const fallback = vi.fn(() => "cached");
        const [err] = await toTimeout(never<string>(), { ms: 1_000, signal, fallback });
        expect(err).toBe("gone");
        expect(fallback).not.toHaveBeenCalled();
    });

    it("does not use fallback for the operation's own error", async () => {
        const boom = new Error("boom");
        const fallback = vi.fn(() => "cached");
        const [err] = await toTimeout(Promise.reject(boom), { ms: 1_000, fallback });
        expect(err).toBe(boom);
        expect(fallback).not.toHaveBeenCalled();
    });

    it("does not treat the operation's own TimeoutError as a timeout (fallback not called)", async () => {
        const ownTimeout = new TimeoutError(5);
        const fallback = vi.fn(() => "cached");
        const [err] = await toTimeout(Promise.reject(ownTimeout), { ms: 1_000, fallback });
        expect(err).toBe(ownTimeout);
        expect(fallback).not.toHaveBeenCalled();
    });

    it("returns the abort reason when the signal aborts mid-wait", async () => {
        const controller = new AbortController();
        const result = toTimeout(never<number>(), { ms: 1_000, signal: controller.signal });
        controller.abort();
        const [err, data] = await result;
        expect(err).toBeInstanceOf(DOMException);
        expect((err as DOMException).name).toBe("AbortError");
        expect(data).toBeNull();
    });

    it("pre-aborted signal returns the reason immediately and creates no timer", async () => {
        const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");
        const signal = AbortSignal.abort("gone");
        const [err, data] = await toTimeout(never<number>(), { ms: 1_000, signal });
        expect(err).toBe("gone");
        expect(data).toBeNull();
        expect(setTimeoutSpy).not.toHaveBeenCalled();
    });

    it("fallback does not cancel the original work", async () => {
        let settled = false;
        const { promise, resolve } = deferred<number>();
        void promise.then(() => {
            settled = true;
        });
        const result = toTimeout(promise, { ms: 1_000, fallback: () => -1 });
        await vi.advanceTimersByTimeAsync(1_000);
        const [err, data] = await result;
        expect(err).toBeNull();
        expect(data).toBe(-1);
        expect(settled).toBe(false);
        resolve(42);
        await Promise.resolve();
        expect(settled).toBe(true);
    });
});

describe("TimeoutError", () => {
    it("is an Error with name 'TimeoutError'", () => {
        const error = new TimeoutError(500);
        expect(error).toBeInstanceOf(Error);
        expect(error).toBeInstanceOf(TimeoutError);
        expect(error.name).toBe("TimeoutError");
        expect(error.message).toBe("Timed out after 500 ms");
    });
});

describe("split from the to family", () => {
    it("the to family no longer exports toTimeout or TimeoutError", () => {
        expect("toTimeout" in toFamily).toBe(false);
        expect("TimeoutError" in toFamily).toBe(false);
        expect(toFamily.to).toBeTypeOf("function");
        expect(toFamily.toCtx).toBeTypeOf("function");
    });
});
