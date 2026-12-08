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
- Small footprint — the built ESM output is 1.67 KB
- No global pollution and no `Promise.prototype` extension

## API

| Function | Returns | Use when |
| --- | --- | --- |
| `to(promise)` | `[error, data]` | You want the shortest check |
| `toCtx(promise, context)` | `[error, data]` | You want extra fields on the error |
| `toResult(promise)` | `{ ok, data \| error }` | You want an explicit result object |
| `toResultCtx(promise, context)` | `{ ok, data \| error }` | You want a result object with extra error context |

All four functions return a promise that resolves instead of throwing for a rejected input promise. The error slot holds whatever the promise rejected with.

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

```ts
export async function toCtx<T, E = Error, X extends object = {}>(
  promise: Promise<T>,
  context: X,
): Promise<TupleResult<T, E & X>>;
```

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

```ts
export async function toResultCtx<T, E = Error, X extends object = {}>(
  promise: Promise<T>,
  context: X,
): Promise<Result<T, E & X>>;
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

## Comparison

| Library | Approach | When to choose it |
| --- | --- | --- |
| **Lyney** | Tuple and plain-object results, four functions | You want a tiny helper with no new types to learn |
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
npm run build
```

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

MIT — see [LICENSE](LICENSE).
