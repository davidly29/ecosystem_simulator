import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

/**
 * Production bundle (§2.1). tsc (Bundler resolution) emits extensionless ESM that
 * Node won't resolve at runtime, so we bundle with esbuild instead: inline our own
 * code + the `@ecotank/shared` source, externalize npm deps (resolved from
 * node_modules at runtime). Output is a single self-contained dist/index.js.
 */
const sharedSrc = fileURLToPath(new URL('../shared/src/index.ts', import.meta.url));

await build({
  entryPoints: ['src/index.ts'],
  outfile: 'dist/index.js',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  sourcemap: true,
  // Externalize third-party deps; alias the workspace pkg to source so it is
  // bundled (its tsc dist would have the same extensionless-import problem).
  packages: 'external',
  alias: { '@ecotank/shared': sharedSrc },
  // ESM shim so externalized CJS deps that expect require() keep working.
  banner: {
    js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);",
  },
  logLevel: 'info',
});
