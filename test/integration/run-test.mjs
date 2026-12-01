import path from 'node:path';
import { runTests } from '@vscode/test-electron';

try {
  await runTests({
    extensionDevelopmentPath: path.resolve('.'),
    extensionTestsPath: path.resolve('out/test/integration/index.js'),
    launchArgs: ['--disable-extensions'],
  });
} catch (error) {
  console.error('Exo1X integration tests failed:', error);
  process.exitCode = 1;
}
