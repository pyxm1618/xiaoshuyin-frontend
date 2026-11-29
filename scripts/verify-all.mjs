import { spawnSync } from 'node:child_process';
import { existsSync, globSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

function runCommand(command, root = process.cwd()) {
  const result = spawnSync('bun', ['run', command], { cwd: root, stdio: 'inherit' });
  if (result.status !== 0) throw new Error(`${command} failed: ${result.error?.message ?? result.signal ?? result.status}`);
}

function runFe002Tests(root, entry) {
  const suite = 'tests/fe-002';
  if (!entry.isDirectory()) throw new Error(`${suite} must be a directory`);

  const directory = join(root, suite);
  // Use literal paths from ordinary files so discovery cannot include linked or unrelated suites.
  const include = globSync('**/*.test.mjs', { cwd: directory, withFileTypes: true })
    .filter((file) => file.isFile())
    .map((file) => relative(directory, join(file.parentPath, file.name))
      .split(sep).join('/').replace(/[\\!*?[\]{}()]/g, '\\$&'));
  if (include.length === 0) {
    throw new Error(`Applicable application tests missing: ${suite}/**/*.test.mjs`);
  }

  const result = spawnSync(process.execPath, ['--input-type=module', '--eval', `
    import { startVitest } from 'vitest/node';
    const [dir, files] = process.argv.slice(1);
    await startVitest('test', [], {
      dir, include: JSON.parse(files), run: true, passWithNoTests: false,
    });
  `, suite, JSON.stringify(include)], { cwd: root, stdio: 'inherit' });
  if (result.status !== 0) {
    throw new Error(`FE-002 Vitest failed: ${result.error?.message ?? result.signal ?? result.status}`);
  }
}

// Application test slices require an explicitly reviewed entry.
export function verifyApplicationTests(root, run = runCommand) {
  const testRoot = join(root, 'tests');
  const tests = existsSync(testRoot) ? readdirSync(testRoot, { withFileTypes: true }) : [];
  const candidates = tests.filter((entry) => !['bootstrap.test.mjs', 'evidence'].includes(entry.name));
  const applicable = existsSync(join(root, 'apps/miniprogram')) ||
    existsSync(join(root, 'project.config.json')) || candidates.length > 0;
  if (!applicable) return false;

  if (candidates.some((entry) => !['fe-001', 'fe-002'].includes(entry.name))) {
    throw new Error('Application test scope outside FE-001 and FE-002 requires reviewed verification integration');
  }
  const suite = join(testRoot, 'fe-001');
  if (!existsSync(suite) || !readdirSync(suite, { recursive: true, withFileTypes: true })
    .some((entry) => entry.isFile() && entry.name.endsWith('.test.mjs'))) {
    throw new Error('Applicable application tests missing: tests/fe-001/**/*.test.mjs');
  }
  const manifest = readJson(join(root, 'package.json'));
  if (manifest.scripts?.['test:app'] !== 'vitest run tests/fe-001') {
    throw new Error('Required test:app command: vitest run tests/fe-001');
  }
  const installed = join(root, 'node_modules/vitest/package.json');
  if (manifest.devDependencies?.vitest !== '3.2.7' ||
      !existsSync(installed) || readJson(installed).version !== '3.2.7') {
    throw new Error('Required exact installed Vitest 3.2.7');
  }
  run('test:app', root);
  const fe002 = candidates.find((entry) => entry.name === 'fe-002');
  if (fe002) runFe002Tests(root, fe002);
  return true;
}

function verifyAll() {
  const tools = readJson('package.json');
  if (process.versions.node !== tools.engines.node) throw new Error(`Expected Node ${tools.engines.node}`);
  const bunVersion = spawnSync('bun', ['--version'], { encoding: 'utf8' });
  if (bunVersion.status !== 0 || `bun@${bunVersion.stdout.trim()}` !== tools.packageManager) {
    throw new Error(`Expected ${tools.packageManager}`);
  }
  for (const command of ['authority:check', 'contract:check', 'governance:check', 'typecheck', 'test']) {
    runCommand(command);
  }
  if (!verifyApplicationTests(process.cwd())) {
    console.log('Application tests: NOT APPLICABLE (no application or test candidate)');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  verifyAll();
}
