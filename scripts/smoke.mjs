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
import { createRequire } from "node:module";

import * as lyney from "lyney";
import { to, toCtx } from "lyney/to";
import { toResult } from "lyney/to-result";
import { toAll, toAllSettled } from "lyney/all";
import { trySync } from "lyney/try-sync";
import { map, unwrapOr } from "lyney/result";

const require = createRequire(import.meta.url);

let passed = 0;
async function check(name, fn) {
    await fn();
    passed += 1;
    console.log(`ok - ${name}`);
}

async function main() {
    // Root barrel exposes every public name.
    for (const name of [
        "to",
        "toCtx",
        "toResult",
        "toResultCtx",
        "toAll",
        "toAllSettled",
        "toResultAll",
        "toResultAllSettled",
        "trySync",
        "map",
        "mapErr",
        "andThen",
        "orElse",
        "match",
        "unwrap",
        "unwrapOr",
        "unwrapOrElse",
    ]) {
        await check(`root exports ${name}`, () => assert.equal(typeof lyney[name], "function"));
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
        assert.deepEqual(trySync(() => JSON.parse('{"a":1}')), [null, { a: 1 }]);
        const [err] = trySync(() => JSON.parse("{bad"));
        assert.ok(err instanceof SyntaxError);
    });

    await check("lyney/result helpers", () => {
        assert.deepEqual(map({ ok: true, data: 21 }, (v) => v * 2), { ok: true, data: 42 });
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

    console.log(`\nsmoke: ${passed} checks passed`);
}

main().catch((error) => {
    console.error("smoke: FAILED", error);
    process.exit(1);
});
