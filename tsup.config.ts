import { defineConfig } from "tsup";

export default defineConfig({
  entry: [
    "src/index.ts",
    "src/to.ts",
    "src/to-result.ts",
    "src/combine.ts",
    "src/try-sync.ts",
    "src/result.ts",
    "src/timeout.ts",
  ],
  format: ["esm", "cjs"],
  dts: true,
  splitting: false,
  treeshake: true,
  sourcemap: true,
  clean: true,
  target: "node24",
  outExtension({ format }) {
    return { js: format === "cjs" ? ".cjs" : ".js" };
  },
});
