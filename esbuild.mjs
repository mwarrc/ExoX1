import path from 'node:path';
import { build, context } from 'esbuild';

const options = {
  entryPoints: [path.resolve('src/extension.ts')],
  outfile: path.resolve('dist/extension.js'),
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  sourcemap: true,
  external: ['vscode'],
  alias: { '@': path.resolve('src') },
  logLevel: 'info',
};

if (process.argv.includes('--watch')) {
  const watchContext = await context(options);
  await watchContext.watch();
} else {
  await build(options);
}
