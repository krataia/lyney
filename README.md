# Lyney ✨

Tiny Promise helpers for small TypeScript projects — no try/catch loops, just clean results.
Small, sweet, and dependable for tiny codebases 🍬

![cover](https://i.pinimg.com/736x/11/2c/a4/112ca4f66204ac54cbf9567c2135b5b3.jpg)

## Highlights 💫

- Zero runtime deps
- ESM + CJS ready
- Clean types, tiny footprint
- Friendly APIs for everyday async tasks

## Install 🧸

```bash
npm i @krataib/lyney
```

```bash
bun add @krataib/lyney
```

## Quick Start 🌷

```ts
import { to, toCtx, toResult, toResultCtx } from "@krataib/lyney";
```

## API 🍓

### to

Wrap a Promise into a tuple `[error, data]`.

```ts
const [err, data] = await to(fetchUser());
if (err) return console.error(err.message);
console.log(data);
```

### toCtx

Like `to`, but adds extra context to the error (mutates error).

```ts
const [err] = await toCtx(fetchUser(), { action: "fetchUser", userId: "u1" });
if (err) console.error(err.message, err.action, err.userId);
```

### toResult

Wrap a Promise into an object `{ ok, data | error }`.

```ts
const result = await toResult(fetchUser());
if (result.ok) console.log(result.data);
else console.error(result.error.message);
```

### toResultCtx

Like `toResult`, but adds extra context to the error (mutates error).

```ts
const result = await toResultCtx(fetchUser(), { action: "fetchUser" });
if (!result.ok) console.error(result.error.message, result.error.action);
```

## Notes 🍡

- `*Ctx` variants attach extra fields to the error for easier debugging.
