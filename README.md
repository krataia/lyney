# Lyney

[![npm version](https://img.shields.io/npm/v/lyney.svg)](https://www.npmjs.com/package/lyney)
[![License: MIT](https://img.shields.io/github/license/krataia/lyney.svg)](https://github.com/krataia/lyney/blob/main/LICENSE)
[![Bundle size](https://img.shields.io/bundlephobia/minzip/lyney.svg)](https://bundlephobia.com/package/lyney)

Tiny zero-dependency TypeScript helpers that turn promise rejections into `[error, data]` tuples and `{ ok }` results — no `try/catch` required.

## Install

```bash
npm install lyney
```

```bash
pnpm add lyney
bun add lyney
```

Requires Node 24+ or a modern browser. TypeScript 5.0+ recommended.

## Quick start

```ts
import { to } from "lyney";

const [err, user] = await to(fetchUser("u1"));

if (err) {
  console.error(err.message);
  return;
}

console.log(user.name);
```

## Why Lyney

- Zero runtime dependencies
- ESM and CJS builds with full TypeScript types
- Two styles: a tuple `[error, data]` or a result object `{ ok, data | error }`
- Small footprint — the whole package is 1.76 kB min+gz, and each
  family imports separately for less (measured with
  [size-limit](https://github.com/ai/size-limit) in CI)
- No global pollution and no `Promise.prototype` extension

## API

| Function | Returns | Use when |
| --- | --- | --- |
| `to(promise)` | `[error, data]` | You want the shortest check |
| `toCtx(promise, context)` | `[error, data]` | You want extra fields on the error |
| `toTimeout(promise, ms)` | `[error, data]` | You want a deadline — `TimeoutError` on expiry |
| `toResult(promise)` | `{ ok, data \| error }` | You want an explicit result object |
| `toResultCtx(promise, context)` | `{ ok, data \| error }` | You want a result object with extra error context |
| `toAll(promises)` | `[error, values]` | You want several promises, failing fast |
| `toResultAll(promises)` | `{ ok, data \| error }` | You want `toAll` as a result object |
| `toAllSettled(promises)` | `Result[]` | You want every outcome, never a rejection |
| `toResultAllSettled(promises)` | `{ ok: true, data: Result[] }` | You want `toAllSettled` as a result object |
| `trySync(fn)` | `[error, data]` | You want to capture a throwing sync function |
| `map(result, fn)` | `Result` | You want to transform a success value |
| `mapErr(result, fn)` | `Result` | You want to transform an error |
| `andThen(result, fn)` | `Result` | You want to chain a fallible step |
| `orElse(result, fn)` | `Result` | You want to recover from an error |
| `match(result, { ok, err })` | `R` | You want to consume both branches |
| `unwrapOr(result, fallback)` | `T` | You want a value or a fallback |
| `unwrapOrElse(result, fn)` | `T` | You want a value or a lazily computed fallback |
| `unwrap(result)` | `T` | Escape hatch — throws on error, use sparingly |

All the `to*` functions return a promise that resolves instead of
throwing for a rejected input promise. Non-`Error` rejections are
normalized to an `Error`, with the original value kept as the
error's `cause`. Every `to*` function also accepts an optional
`{ signal }` — see [Cancellation with `AbortSignal`](#cancellation-with-abortsignal).

### `to(promise)`

Wrap a promise into a tuple `[error, data]`.

```ts
import { to } from "lyney";

const [err, data] = await to(fetchUser("u1"));
if (err) return console.error(err.message);
console.log(data);
```

```ts
export type TupleResult<T, E = Error> = [E, null] | [null, T];
export async function to<T, E = Error>(
  promise: Promise<T>,
): Promise<TupleResult<T, E>>;
```

### `toCtx(promise, context)`

Like `to`, but attaches extra fields to the error.

```ts
import { toCtx } from "lyney";

const [err] = await toCtx(fetchUser("u1"), {
  action: "fetchUser",
  userId: "u1",
});
if (err) console.error(err.message, err.action, err.userId);
```

Context is attached to a copy of the error; the original error is not mutated.

### `toTimeout(promise, ms)`

Like `to`, but with a deadline: if the promise does not settle
within `ms`, the error slot holds a `TimeoutError`
(`err instanceof TimeoutError`, `err.name === "TimeoutError"`).
It lives in the `lyney/timeout` family and is also re-exported
from the root, so `import { toTimeout } from "lyney"` works too.
The three outcomes stay distinguishable — timeout (`TimeoutError`),
caller abort (`signal.reason`), and the operation's own error
(normalized as in `to`).

```ts
import { TimeoutError, toTimeout } from "lyney";

const [err, user] = await toTimeout(fetchUser("u1"), 5_000);
if (err instanceof TimeoutError) return console.error("timed out");
if (err) return console.error(err.message);
```

The options form adds a caller signal and a fallback value for
timeouts:

```ts
const [err, user] = await toTimeout(fetchUser("u1"), {
  ms: 5_000,
  signal: controller.signal,
  fallback: () => cachedUser, // may be async or throw; never masks an abort
});
```

**Racing does not cancel the loser.** Like `Promise.race`, this
rejects the wrapper on time, but the underlying promise keeps
running, holding sockets and producing side-effects. For `fetch`,
prefer passing `AbortSignal.timeout(ms)` into the operation itself
so the work actually stops; use this wrapper only for promises that
cannot accept a signal. `Infinity` means "no timeout". Delays past
2^31 - 1 ms (~24.9 days, the `setTimeout` ceiling) return a
`RangeError` instead of overflowing.

### Cancellation with `AbortSignal`

Every `to*` function accepts an optional `{ signal }` as its last
argument (`to(promise, { signal })`,
`toCtx(promise, context, { signal })`,
`toAll(promises, { signal })`, and so on):

```ts
import { to } from "lyney";

const controller = new AbortController();
const [err, user] = await to(fetchUser("u1"), { signal: controller.signal });
if (err?.name === "AbortError") return console.log("cancelled");
```

If the signal is already aborted, the function returns
`signal.reason` immediately without awaiting the promise. If it
aborts while waiting, the error slot holds `signal.reason` as-is —
never a normalized `Error`, never masked by a `toTimeout` fallback.
The abort listener is removed when the promise settles, so waiting
never leaks a listener onto a long-lived signal.

Best-effort only: a signal cannot cancel arbitrary work. It only
cancels work that listens to it; a promise that ignores the signal
still resolves normally when it settles. If you have several
signals, combine them first with `AbortSignal.any()` (Node 20.3+)
and pass the combined signal. One exception: `toAllSettled` has no
error slot, so a caller abort rejects it with `signal.reason`
instead of waiting; `toResultAllSettled` reports the same abort as
`{ ok: false, error: signal.reason }`.

### `toResult(promise)`

Wrap a promise into a result object. This style avoids tuple-index confusion.

```ts
import { toResult } from "lyney";

const result = await toResult(fetchUser("u1"));
if (result.ok) console.log(result.data);
else console.error(result.error.message);
```

```ts
export type Result<T, E = Error> =
  | { ok: true; data: T }
  | { ok: false; error: E };

export async function toResult<T, E = Error>(
  promise: Promise<T>,
): Promise<Result<T, E>>;
```

### `toResultCtx(promise, context)`

Like `toResult`, but attaches extra fields to the error. Context is attached to a copy of the error; the original error is not mutated.

```ts
import { toResultCtx } from "lyney";

const result = await toResultCtx(fetchUser("u1"), {
  action: "fetchUser",
});
if (!result.ok) console.error(result.error.message, result.error.action);
```

### `toAll(promises)` and `toAllSettled(promises)`

Combine several promises. `toAll` fails fast like `Promise.all`
— the error slot holds the first rejection — and preserves the
input tuple in the result type:

```ts
import { toAll, toAllSettled } from "lyney";

const [err, [user, orders]] = await toAll([fetchUser("u1"), fetchOrders("u1")]);
const results = await toAllSettled([fetchUser("u1"), fetchOrders("u1")]);
// results: [{ ok: true, data: user }, { ok: false, error }]
```

`toAllSettled` never rejects: every outcome is reported as a
per-item `Result`, so inspect each item's `ok`. `toResultAll` and
`toResultAllSettled` are the `{ ok }` forms of the same two
functions. The other promises keep running after a failure —
nothing is cancelled.

### `trySync(fn)`

The sync twin of `to`, for `JSON.parse` and other throwing sync
code. Only synchronous throws are caught; a function that returns
a promise is not awaited — use `to` for promises.

```ts
import { trySync } from "lyney";

const [err, data] = trySync(() => JSON.parse(raw));
```

### Result helpers

Standalone functions over the plain `{ ok, data | error }` object —
no classes. Chain them instead of nesting `if (!result.ok)` blocks:

```ts
import { andThen, map, toResult, unwrapOr } from "lyney";

const label = unwrapOr(
  andThen(map(await toResult(fetchUser("u1")), (u) => u.name), (name) =>
    name.length > 0 ? { ok: true as const, data: name } : { ok: false as const, error: new Error("empty") },
  ),
  "unknown",
);
```

`map` / `mapErr` transform one side; `andThen` chains a fallible
step (flattened, never nested); `orElse` recovers from an error;
`match(result, { ok, err })` consumes both branches;
`unwrapOr` / `unwrapOrElse` give a fallback, the latter lazily.
`unwrap` throws on error — an escape hatch for tests and
boundaries, not the quick-start path.

## Subpath imports

Import one family instead of the whole package. The root import
`lyney` still works and re-exports everything.

| Import | Contains | Size (min+gz, size-limit) |
| --- | --- | --- |
| `lyney` | Everything | 1.76 kB |
| `lyney/to` | `to`, `toCtx` | 824 B |
| `lyney/timeout` | `toTimeout`, `TimeoutError` | 1.00 kB — exactly at the 1 kB budget |
| `lyney/to-result` | `toResult`, `toResultCtx` | 838 B |
| `lyney/all` | `toAll`, `toAllSettled`, `toResultAll`, `toResultAllSettled` | 744 B |
| `lyney/try-sync` | `trySync` | 241 B |
| `lyney/result` | `map`, `mapErr`, `andThen`, `orElse`, `match`, `unwrapOr`, `unwrapOrElse`, `unwrap` | 304 B |

`toTimeout` and `TimeoutError` live in their own `lyney/timeout`
family (split out of `lyney/to` so each family stays inside its
1 kB budget); both names are still re-exported from the root.
Note the `timeout` family sits exactly at its budget (1,000 B),
so any future addition there needs a size check first.

```ts
import { to } from "lyney/to";
import { toTimeout } from "lyney/timeout";
import { toAllSettled } from "lyney/all";
const { to } = require("lyney/to"); // CJS subpaths work too
```

## Examples

### Fetch with error context

```ts
import { toCtx } from "lyney";

async function getUser(id: string) {
  const [err, user] = await toCtx(fetchUser(id), {
    action: "getUser",
    userId: id,
  });
  if (err) throw err;
  return user;
}
```

### Sequential steps with a result object

```ts
import { toResult } from "lyney";

const userResult = await toResult(fetchUser("u1"));
if (!userResult.ok) return console.error(userResult.error.message);

const ordersResult = await toResult(fetchOrders(userResult.data.id));
if (!ordersResult.ok) return console.error(ordersResult.error.message);

console.log(userResult.data, ordersResult.data);
```

### Fan out with `toAllSettled`

```ts
import { toAllSettled } from "lyney";

const results = await toAllSettled([fetchUser("u1"), fetchOrders("u1")]);
for (const result of results) {
  if (result.ok) console.log(result.data);
  else console.error(result.error.message);
}
```

### Timeout with a cached fallback

```ts
import { TimeoutError, toTimeout } from "lyney";

const [err, user] = await toTimeout(fetchUser("u1"), {
  ms: 5_000,
  fallback: () => cachedUser("u1"),
});
if (err instanceof TimeoutError) return console.error("no data and no cache");
if (err) return console.error(err.message);
// `user` is the live value, or the cached one when the fetch timed out.
console.log(user.name);
```

For `fetch`, prefer `AbortSignal.timeout(ms)` passed into the call
itself — it stops the request, while `toTimeout` only stops waiting
for it.

## Comparison

| Library | Approach | When to choose it |
| --- | --- | --- |
| **Lyney** | Tuple and plain-object results, plus multi-promise and Result helpers | You want a tiny helper with no new types to learn |
| [await-to-js](https://github.com/scopsy/await-to-js) | A single `to(promise)` function | You want only the tuple helper and nothing else |
| [neverthrow](https://github.com/supermacro/neverthrow) | A full `Result` / `ResultAsync` class system with `map`, `andThen`, `combine`, and `safeTry` | You want a complete error-handling system with chaining |
| Native `try/catch` | Built-in language feature | You want zero dependencies and do not mind the boilerplate |

## Requirements

- Node 24+ or a modern browser
- TypeScript 5.0+ recommended for full type checking
- No runtime dependencies and no Node-only APIs

## Development

```bash
npm install
npm test        # Vitest: runtime + type tests
npm run lint    # Biome: lint + format check
npm run build   # tsup: ESM + CJS + types
npm run smoke   # post-build check: import the built package by name
npm run check:package  # npm pack --dry-run, publint, attw
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the contribution rules.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

MIT — see [LICENSE](LICENSE).
