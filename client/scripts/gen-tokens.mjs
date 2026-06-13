/**
 * Build-time token generator (spec §4.1): tokens.ts → tokens.css custom
 * properties. Run via `npm run gen:tokens` (also wired into prebuild). Keeping a
 * single source avoids drift between TS values and CSS.
 */
import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const tokensPath = fileURLToPath(new URL('../src/styles/tokens.ts', import.meta.url));
const outPath = fileURLToPath(new URL('../src/styles/tokens.css', import.meta.url));

// Evaluate the `tokens` object out of the TS source without a TS toolchain:
// strip the `export const tokens =` wrapper and trailing `as const`.
const src = readFileSync(tokensPath, 'utf8');
const objText = src
  .slice(src.indexOf('export const tokens ='))
  .replace('export const tokens =', '')
  .replace(/as const;[\s\S]*$/, '')
  .trim()
  .replace(/;$/, '');
// eslint-disable-next-line no-eval
const tokens = eval('(' + objText + ')');

const lines = [':root {'];
// Colours are emitted as space-separated RGB channels so Tailwind alpha
// modifiers (bg-ink/10) work via `rgb(var(--color-x) / <alpha-value>)`.
for (const [name, hex] of Object.entries(tokens.color)) {
  lines.push(`  --color-${kebab(name)}: ${rgbChannels(hex)}; /* ${hex} */`);
}
tokens.space.forEach((v, i) => lines.push(`  --space-${i}: ${v}px;`));
for (const [k, v] of Object.entries(tokens.radius)) lines.push(`  --radius-${k}: ${v}px;`);
lines.push(`  --font-display: ${tokens.type.display};`);
lines.push(`  --font-body: ${tokens.type.body};`);
for (const [k, v] of Object.entries(tokens.type.scale)) lines.push(`  --text-${k}: ${v}px;`);
for (const [k, v] of Object.entries(tokens.type.leading)) lines.push(`  --leading-${k}: ${v};`);
for (const [k, v] of Object.entries(tokens.motion)) lines.push(`  --motion-${k}: ${v};`);
lines.push('}');

writeFileSync(outPath, lines.join('\n') + '\n');
console.log('generated', outPath);

function kebab(s) {
  return s.replace(/([a-z])([0-9A-Z])/g, '$1-$2').toLowerCase();
}

function rgbChannels(hex) {
  const m = hex.replace('#', '');
  const r = parseInt(m.slice(0, 2), 16);
  const g = parseInt(m.slice(2, 4), 16);
  const b = parseInt(m.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
}
