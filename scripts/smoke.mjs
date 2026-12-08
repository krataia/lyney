/**
 * Post-build smoke test: import the built package the way a consumer
 * would — by name, through every subpath, in ESM and CJS — and assert
 * the headline behaviours. Run after `npm run build`:
 * `node scripts/smoke.mjs`. Exits non-zero on the first failure.
 *
 * Node resolves the `lyney` self-reference from this package's own
 * `exports` map, so a broken exports entry fails here instead of in
 * a user's project.
 */
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import { promisify } from "node:util";

import * as lyney from "lyney";
import { toAll, toAllSettled } from "lyney/all";
import { map, unwrapOr } from "lyney/result";
import { TimeoutError, toTimeout } from "lyney/timeout";
import * as toFamily from "lyney/to";
import { to, toCtx } from "lyney/to";
import { toResult } from "lyney/to-result";
import { trySync } from "lyney/try-sync";

const require = createRequire(import.meta.url);
const execFileAsync = promisify(execFile);

let passed = 0;
async function check(name, fn) {
    await fn();
    passed += 1;
    console.log(`ok - ${name}`);
}

async function main() {
    // Root barrel exposes every public name. The record is built with
    // static member access (not `lyney[name]`) so the export list is
    // explicit and Biome's noDynamicNamespaceImportAccess stays quiet.
    const rootExports = {
        to: lyney.to,
        toCtx: lyney.toCtx,
        toTimeout: lyney.toTimeout,
        TimeoutError: lyney.TimeoutError,
        toResult: lyney.toResult,
        toResultCtx: lyney.toResultCtx,
        toAll: lyney.toAll,
        toAllSettled: lyney.toAllSettled,
        toResultAll: lyney.toResultAll,
        toResultAllSettled: lyney.toResultAllSettled,
        trySync: lyney.trySync,
        map: lyney.map,
        mapErr: lyney.mapErr,
        andThen: lyney.andThen,
        orElse: lyney.orElse,
        match: lyney.match,
        unwrap: lyney.unwrap,
        unwrapOr: lyney.unwrapOr,
        unwrapOrElse: lyney.unwrapOrElse,
    };
    for (const name of Object.keys(rootExports)) {
        await check(`root exports ${name}`, () => assert.equal(typeof rootExports[name], "function"));
    }

    // Headline checks from the error-handling fix, against the build.
    const [nullErr] = await toCtx(Promise.reject(null), { action: "x" });
    await check("toCtx(null) does not throw", () => {
        assert.ok(nullErr instanceof Error);
        assert.equal(nullErr.message, "null");
        assert.equal(nullErr.cause, null);
        assert.equal(nullErr.action, "x");
    });

    const [undefErr] = await to(Promise.reject(undefined));
    await check("to(undefined) normalizes", () => {
        assert.ok(undefErr instanceof Error);
        assert.equal(undefErr.message, "undefined");
    });

    const [strErr] = await to(Promise.reject("oops"));
    await check("to('oops') normalizes to Error", () => {
        assert.equal(strErr.message, "oops");
        assert.equal(strErr.cause, "oops");
    });

    const [keptErr] = await to(Promise.reject(new TypeError("bad type")));
    await check("to preserves TypeError", () => assert.ok(keptErr instanceof TypeError));

    const original = new Error("original");
    const [ctxErr] = await toCtx(Promise.reject(original), { action: "x" });
    await check("toCtx does not mutate the original error", () => {
        assert.notEqual(ctxErr, original);
        assert.equal("action" in original, false);
        assert.equal(original.message, "original");
    });

    // Signal option, against the build.
    await check("to with a pre-aborted signal returns the reason", async () => {
        const [err, data] = await to(new Promise(() => {}), { signal: AbortSignal.abort("gone") });
        assert.equal(err, "gone");
        assert.equal(data, null);
    });

    await check("toAll with an aborted signal returns the reason", async () => {
        const controller = new AbortController();
        const result = toAll([new Promise(() => {}), Promise.resolve(2)], {
            signal: controller.signal,
        });
        controller.abort("stop");
        const [err, values] = await result;
        assert.equal(err, "stop");
        assert.equal(values, null);
    });

    // toTimeout lives in its own family now: lyney/to must not
    // export it (or TimeoutError) anymore; the root still does.
    await check("lyney/to no longer exports toTimeout or TimeoutError", () => {
        assert.equal("toTimeout" in toFamily, false);
        assert.equal("TimeoutError" in toFamily, false);
        assert.equal(typeof toFamily.to, "function");
        assert.equal(typeof toFamily.toCtx, "function");
    });

    // toTimeout, against the build.
    await check("lyney/timeout toTimeout resolves in time", async () => {
        const [err, data] = await toTimeout(Promise.resolve(7), 1_000);
        assert.equal(err, null);
        assert.equal(data, 7);
    });

    // The timeout timer is unref'd, so awaiting a timeout on a
    // never-settling promise with nothing else keeping the event loop
    // alive would let this process exit before the timer fires. Hold
    // the loop open with a ref'd interval while the real-timer checks
    // below run; it is cleared before the summary.
    const keeper = setInterval(() => {}, 1_000);

    await check("toTimeout returns a TimeoutError on expiry", async () => {
        const [err, data] = await toTimeout(new Promise(() => {}), 50);
        assert.ok(err instanceof TimeoutError);
        assert.ok(err instanceof Error);
        assert.equal(err.name, "TimeoutError");
        assert.equal(data, null);
    });

    await check("toTimeout with Infinity waits without a timer", async () => {
        const [err, data] = await toTimeout(new Promise((resolve) => setTimeout(() => resolve(9), 5)), Infinity);
        assert.equal(err, null);
        assert.equal(data, 9);
    });

    await check("toTimeout calls fallback on timeout", async () => {
        const [err, data] = await toTimeout(new Promise(() => {}), {
            ms: 50,
            fallback: () => "cached",
        });
        assert.equal(err, null);
        assert.equal(data, "cached");
    });

    await check("toTimeout abort is not masked by fallback", async () => {
        const controller = new AbortController();
        const result = toTimeout(new Promise(() => {}), {
            ms: 50,
            signal: controller.signal,
            fallback: () => "cached",
        });
        controller.abort("stop");
        const [err, data] = await result;
        assert.equal(err, "stop");
        assert.equal(data, null);
    });

    // A pending timeout must not hold the process open: a child that
    // awaits a 60 s timeout on a never-settling promise must exit on
    // its own. If the timer were ref'd, execFile's timeout kills it
    // and this check fails.
    await check("toTimeout timer is unref'd (child exits on its own)", async () => {
        const timeoutPath = new URL("../dist/timeout.js", import.meta.url).href;
        await execFileAsync(
            process.execPath,
            [
                "--input-type=module",
                "-e",
                "import(process.env.LYNEY_TIMEOUT).then(({ toTimeout }) => { toTimeout(new Promise(() => {}), 60_000); });",
            ],
            { timeout: 5_000, env: { ...process.env, LYNEY_TIMEOUT: timeoutPath } },
        );
    });

    // Subpath imports work and behave.
    const settled = await toAllSettled([Promise.resolve(1), Promise.reject("oops")]);
    await check("lyney/all toAllSettled never rejects", () => {
        assert.deepEqual(settled[0], { ok: true, data: 1 });
        assert.equal(settled[1].ok, false);
        assert.equal(settled[1].error.message, "oops");
    });

    const all = await toAll([Promise.resolve(1), Promise.resolve(2)]);
    await check("lyney/all toAll resolves values", () => assert.deepEqual(all, [null, [1, 2]]));

    await check("lyney/to-result toResult", async () => {
        const result = await toResult(Promise.resolve(7));
        assert.deepEqual(result, { ok: true, data: 7 });
    });

    await check("lyney/try-sync trySync", () => {
        assert.deepEqual(
            trySync(() => JSON.parse('{"a":1}')),
            [null, { a: 1 }],
        );
        const [err] = trySync(() => JSON.parse("{bad"));
        assert.ok(err instanceof SyntaxError);
    });

    await check("lyney/result helpers", () => {
        assert.deepEqual(
            map({ ok: true, data: 21 }, (v) => v * 2),
            { ok: true, data: 42 },
        );
        assert.equal(unwrapOr({ ok: false, error: new Error("x") }, 99), 99);
    });

    // CJS consumers: root and one subpath.
    const cjsRoot = require("lyney");
    await check("require('lyney') works", () => assert.equal(typeof cjsRoot.to, "function"));
    const cjsTo = require("lyney/to");
    await check("require('lyney/to') works", async () => {
        const [err, data] = await cjsTo.to(Promise.resolve(5));
        assert.equal(err, null);
        assert.equal(data, 5);
    });

    const cjsTimeout = require("lyney/timeout");
    await check("require('lyney/timeout') toTimeout works", async () => {
        const [err, data] = await cjsTimeout.toTimeout(new Promise(() => {}), 50);
        assert.ok(err instanceof cjsTimeout.TimeoutError);
        assert.equal(err.name, "TimeoutError");
        assert.equal(data, null);
    });

    await check("require('lyney/to') no longer exports toTimeout", () => {
        assert.equal("toTimeout" in cjsTo, false);
        assert.equal("TimeoutError" in cjsTo, false);
    });

    clearInterval(keeper);

    console.log(`\nsmoke: ${passed} checks passed`);
}

main().catch((error) => {
    console.error("smoke: FAILED", error);
    process.exit(1);
});
