import { cp, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const packageRoot = dirname(require.resolve('pdfjs-dist/package.json'));
const publicRoot = fileURLToPath(new URL('../public/', import.meta.url));

await mkdir(publicRoot, { recursive: true });
for (const directory of ['cmaps', 'standard_fonts', 'wasm']) {
  await cp(join(packageRoot, directory), join(publicRoot, directory), { recursive: true });
}
await mkdir(join(publicRoot, 'licenses'), { recursive: true });
await cp(join(packageRoot, 'LICENSE'), join(publicRoot, 'licenses/PDFJS-APACHE.txt'));
console.log('Prepared self-hosted PDF.js assets and licenses.');
