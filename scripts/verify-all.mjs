import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

function runCommand(command, root = process.cwd()) {
  const result = spawnSync('bun', ['run', command], { cwd: root, stdio: 'inherit' });
  if (result.status !== 0) throw new Error(`${command} failed: ${result.error?.message ?? result.signal ?? result.status}`);
}

function listTestFiles(directory) {
  const files = [];
  const directories = [directory];
  for (const current of directories) {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) directories.push(path);
      if (entry.isFile() && entry.name.endsWith('.test.mjs')) files.push(relative(directory, path));
    }
  }
  return files;
}

function runSliceTests(root, entry) {
  const suite = `tests/${entry.name}`;
  const slice = entry.name.toUpperCase();
  if (!entry.isDirectory()) throw new Error(`${suite} must be a directory`);

  const files = listTestFiles(join(root, suite));
  if (files.length === 0) {
    throw new Error(`Applicable application tests missing: ${suite}/**/*.test.mjs`);
  }

  const result = spawnSync(process.execPath, ['--input-type=module', '--eval', `
    import { readFileSync } from 'node:fs';
    import { relative, resolve } from 'node:path';
    import { createVitest } from 'vitest/node';
    const dir = resolve(process.argv[1]);
    const slice = process.argv[2];
    const files = new Set(JSON.parse(readFileSync(0, 'utf8')));
    const relativePath = ({ moduleId }) => relative(dir, moduleId);
    const vitest = await createVitest('test', {
      dir, include: ['**/*.test.mjs'], watch: false, passWithNoTests: false,
    });
    try {
      await vitest.init();
      const discovered = await vitest.globTestSpecifications();
      const specifications = discovered.filter((spec) => files.has(relativePath(spec)));
      const { testModules } = await vitest.runTestSpecifications(specifications);
      const missing = files.difference(new Set(testModules.map(relativePath)));
      if (missing.size > 0) {
        throw new Error('Vitest did not run ' + slice + ' test files: ' + JSON.stringify([...missing]));
      }
    } finally {
      await vitest.close();
    }
  `, suite, slice], {
    cwd: root,
    env: { ...process.env, TEST: 'true', VITEST: 'true', NODE_ENV: process.env.NODE_ENV ?? 'test' },
    input: JSON.stringify(files),
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  if (result.status !== 0) {
    throw new Error(`${slice} Vitest failed: ${result.error?.message ?? result.signal ?? result.status}`);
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

  const optionalSlices = ['fe-002', 'fe-003', 'fe-004'];
  if (candidates.some((entry) => entry.name !== 'fe-001' && !optionalSlices.includes(entry.name))) {
    throw new Error('Application test scope outside FE-001, FE-002, FE-003 and FE-004 requires reviewed verification integration');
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
  for (const slice of optionalSlices) {
    const entry = candidates.find((candidate) => candidate.name === slice);
    if (entry) runSliceTests(root, entry);
  }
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
