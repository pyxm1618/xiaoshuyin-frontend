import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import { discoverApplicationTests } from './governance.mjs';

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

function runCommand(command, root = process.cwd()) {
  const result = spawnSync('bun', ['run', command], { cwd: root, stdio: 'inherit' });
  if (result.status !== 0) throw new Error(`${command} failed: ${result.error?.message ?? result.signal ?? result.status}`);
}

function rejectBareExpectations(root, files) {
  // Only inspect discarded direct expect() calls. Vitest still runs and judges matchers.
  const paths = files.map((file) => resolve(root, file));
  const program = ts.createProgram(paths, {allowJs: true, noResolve: true, noLib: true, types: []});
  const checker = program.getTypeChecker();
  const vitestImport = (node) => {
    if (!ts.isIdentifier(node)) return;
    const declaration = checker.getSymbolAtLocation(node)?.declarations?.[0];
    if (!declaration || !ts.isImportSpecifier(declaration)) return;
    const {moduleSpecifier} = declaration.parent.parent.parent;
    if (ts.isStringLiteral(moduleSpecifier) && moduleSpecifier.text === 'vitest') {
      return (declaration.propertyName ?? declaration.name).text;
    }
  };
  for (const [index, path] of paths.entries()) {
    const source = program.getSourceFile(path);
    if (!source) throw new Error(`Cannot check application test: ${files[index]}`);
    function visit(node) {
      const inlineTest = ts.isArrowFunction(node) && ts.isCallExpression(node.parent) &&
        ['test', 'it'].includes(vitestImport(node.parent.expression)) && node.parent.arguments[1] === node;
      let expression = ts.isExpressionStatement(node) ? node.expression : inlineTest ? node.body : undefined;
      while (expression && ts.isParenthesizedExpression(expression)) expression = expression.expression;
      if (expression && ts.isCallExpression(expression) && vitestImport(expression.expression) === 'expect') {
        const {line, character} = source.getLineAndCharacterOfPosition(expression.getStart(source));
        throw new Error(`${files[index]}:${line + 1}:${character + 1}: Vitest expect() without a matcher`);
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
}

export function verifyApplicationTests(root, {base} = {}) {
  const files = discoverApplicationTests(root, base);
  if (!files.length) return false;

  const manifest = readJson(join(root, 'package.json'));
  // Keep the existing standalone FE-001 command available to its callers.
  if (manifest.scripts?.['test:app'] !== 'vitest run tests/fe-001') {
    throw new Error('Required test:app command: vitest run tests/fe-001');
  }
  const installed = join(root, 'node_modules/vitest/package.json');
  if (manifest.devDependencies?.vitest !== '3.2.7' ||
      !existsSync(installed) || readJson(installed).version !== '3.2.7') {
    throw new Error('Required exact installed Vitest 3.2.7');
  }
  rejectBareExpectations(root, files);

  const result = spawnSync(process.execPath, ['--input-type=module', '--eval', `
    import { readFileSync } from 'node:fs';
    import { relative } from 'node:path';
    import { createVitest } from 'vitest/node';
    const root = process.cwd();
    const files = JSON.parse(readFileSync(0, 'utf8'));
    const selected = new Set(files);
    const relativePath = ({ moduleId }) => relative(root, moduleId);
    const vitest = await createVitest('test', {
      root, config: false, include: ['tests/**/*.test.mjs'], watch: false,
      passWithNoTests: false, allowOnly: false, expect: {requireAssertions: true},
    });
    try {
      await vitest.init();
      const discovered = await vitest.globTestSpecifications();
      const specifications = discovered.filter((spec) => selected.has(relativePath(spec)));
      const discoveredPaths = new Set(specifications.map(relativePath));
      const missing = files.filter((file) => !discoveredPaths.has(file));
      if (missing.length) throw new Error('Vitest did not discover: ' + missing.join(', '));
      const { testModules, unhandledErrors } = await vitest.runTestSpecifications(specifications);
      const modules = new Map(testModules.map((module) => [relativePath(module), module]));
      if (unhandledErrors.length) throw new Error('Vitest reported unhandled errors');
      for (const file of files) {
        const module = modules.get(file);
        if (!module) throw new Error('Vitest did not run: ' + file);
        const cases = [...module.children.allTests()];
        if (module.state() !== 'passed' || !cases.length || cases.some((entry) =>
          entry.options.fails || entry.result().state !== 'passed')) {
          throw new Error('Vitest did not run and pass every case in: ' + file);
        }
      }
    } finally {
      await vitest.close();
    }
  `], {
    cwd: root,
    env: { ...process.env, TEST: 'true', VITEST: 'true', NODE_ENV: 'test' },
    input: JSON.stringify(files),
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  if (result.status !== 0) {
    throw new Error(`Application tests did not pass: ${result.error?.message ?? result.signal ?? result.status}`);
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
  if (!verifyApplicationTests(process.cwd(), {base: process.env.GOVERNANCE_BASE || undefined})) {
    console.log('Application tests: NOT APPLICABLE (no application or test candidate)');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  verifyAll();
}
