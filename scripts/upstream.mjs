import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const SOURCE = 'pyxm1618/xiaoshuyin';
export const PATHS = {
  authority: [
    'Docs/总产品需求.md', 'Docs/总体技术架构.md', 'Docs/V1产品需求.md', 'Docs/V1技术设计.md',
    'Docs/frontend/README.md',
    'Docs/frontend/experience/V1前端体验原则.md',
    'Docs/frontend/information-architecture/V1前端信息架构.md',
    'Docs/frontend/interaction/V1关键状态与体验模型.md',
    'Docs/frontend/screens/V1页面与屏幕架构.md',
  ],
  contract: ['packages/generated/openapi.json', 'packages/generated/openapi.d.ts'],
};

export const manifestPath = (kind) => `.specify/${kind}-source.json`;
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const blob = (bytes) => createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
const commitSyntax = /^[a-f0-9]{40}$/;
const classification = (kind, path) => kind === 'contract'
  ? 'api-contract'
  : path.startsWith('Docs/frontend/') ? 'frontend-experience' : 'upstream-authority';

const authorityRegistry = '.specify/authority-unit-registry.json';
export const isAdditionalAuthority = (path) => !PATHS.authority.includes(path) &&
  /^Docs\/frontend\/(?:design-system|screens)\/[a-zA-Z0-9\u3400-\u9fff_-]+\.md$/.test(path);

function authorityScope(root, base, manifest) {
  if (base !== undefined && !commitSyntax.test(base)) throw new Error('Governance base must be an exact commit SHA');
  const revision = base ?? 'HEAD';
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
  const hasRegistry = git('ls-tree', '--name-only', revision, '--', authorityRegistry).trim();
  const admitted = hasRegistry
    ? JSON.parse(git('show', `${revision}:${authorityRegistry}`)).units.filter(({owner, path}) =>
      owner === 'imported' && isAdditionalAuthority(path)).map(({path}) => path)
    : [];
  const listed = new Set(manifest.files.map(({sourcePath}) => sourcePath));
  for (const directory of ['Docs/frontend/design-system', 'Docs/frontend/screens', 'Docs/frontend/step-4']) {
    if (!existsSync(join(root, directory))) continue;
    for (const name of readdirSync(join(root, directory))) {
      const path = `${directory}/${name}`;
      if (PATHS.authority.includes(path)) continue;
      if (!isAdditionalAuthority(path) || !admitted.includes(path) || !listed.has(path)) {
        throw new Error(`Unexpected Authority path without prior admission and sync: ${path}`);
      }
    }
  }
  if (hasRegistry) {
    const previous = JSON.parse(git('show', `${revision}:${manifestPath('authority')}`));
    if (previous.files.some(({sourcePath}) => !listed.has(sourcePath))) {
      throw new Error('Previously imported Authority cannot be removed');
    }
  }
  return { admitted, expected: [...PATHS.authority, ...admitted.filter((path) => listed.has(path))] };
}

function contractVersion(bytes) {
  const { openapi, info, paths } = JSON.parse(bytes);
  if (typeof openapi !== 'string' || typeof info?.version !== 'string' || !paths || !Object.keys(paths).length) {
    throw new Error('Invalid OpenAPI document metadata or empty paths');
  }
  return { openapi, info: info.version };
}

export function verifySnapshot(root, kind, { base } = {}) {
  const manifest = JSON.parse(readFileSync(join(root, manifestPath(kind)), 'utf8'));
  if (manifest.sourceRepository !== SOURCE || !commitSyntax.test(manifest.sourceCommit)) {
    throw new Error(`Invalid ${kind} repository or source commit`);
  }
  const expected = new Set(kind === 'authority' ? authorityScope(root, base, manifest).expected : PATHS[kind]);
  for (const entry of manifest.files) {
    const pathname = entry.sourcePath;
    if (!expected.delete(pathname) || entry.destinationPath !== pathname || entry.classification !== classification(kind, pathname)) {
      throw new Error(`Unexpected ${kind} manifest entry: ${pathname}`);
    }
    const file = join(root, pathname);
    if (!lstatSync(file).isFile()) throw new Error(`Expected a regular file: ${pathname}`);
    const bytes = readFileSync(file);
    if (entry.sha256 !== digest(bytes) || entry.sourceBlob !== blob(bytes)) {
      throw new Error(`Manifest content mismatch: ${pathname}`);
    }
    if (pathname.endsWith('/openapi.json')) {
      const version = contractVersion(bytes);
      if (manifest.version?.openapi !== version.openapi || manifest.version?.info !== version.info) {
        throw new Error('Contract version mismatch');
      }
    }
  }
  if (expected.size) throw new Error(`Missing ${kind} entries: ${[...expected].join(', ')}`);
  return manifest;
}

export function githubHeaders(url, token = process.env.GITHUB_TOKEN) {
  const headers = {'User-Agent': 'xiaoshuyin-frontend-governance'};
  if (new URL(url).hostname === 'api.github.com') {
    headers.Accept = 'application/vnd.github+json';
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function githubGet(url, { token = process.env.GITHUB_TOKEN, fetchImpl = fetch, timeout = 45000 } = {}) {
  const response = await fetchImpl(url, {
    headers: githubHeaders(url, token),
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new Error(`Upstream GET ${url}: HTTP ${response.status}`);
  return response;
}

async function sourceSnapshot(kind, commit, admitted = PATHS[kind]) {
  if (!commitSyntax.test(commit)) throw new Error('Supply a full lowercase 40-hex backend commit');
  const tree = await (await githubGet(`https://api.github.com/repos/${SOURCE}/git/trees/${commit}?recursive=1`)).json();
  if (tree.truncated || !Array.isArray(tree.tree)) throw new Error('Upstream tree is incomplete');
  const files = await Promise.all(admitted.map(async (pathname) => {
    const source = tree.tree.find((entry) => entry.type === 'blob' && entry.path === pathname);
    if (!source || source.mode !== '100644') throw new Error(`Missing regular upstream blob: ${pathname}`);
    const encoded = pathname.split('/').map(encodeURIComponent).join('/');
    const bytes = Buffer.from(await (await githubGet(`https://raw.githubusercontent.com/${SOURCE}/${commit}/${encoded}`)).arrayBuffer());
    if (blob(bytes) !== source.sha) throw new Error(`Upstream blob mismatch: ${pathname}`);
    return { bytes, entry: { sourcePath: pathname, sourceBlob: source.sha, destinationPath: pathname,
      sha256: digest(bytes), classification: classification(kind, pathname) } };
  }));
  return files;
}

export async function verifyRemote(manifest, kind) {
  const files = await sourceSnapshot(kind, manifest.sourceCommit, manifest.files.map(({sourcePath}) => sourcePath));
  for (const { entry } of files) {
    const local = manifest.files.find(({ sourcePath }) => sourcePath === entry.sourcePath);
    if (entry.sourceBlob !== local.sourceBlob) throw new Error(`INTEGRITY: Source commit/blob mismatch: ${entry.sourcePath}`);
  }
}

export function declaredDependencies(root) {
  const registryPath = join(root, '.specify/authority-unit-registry.json');
  const units = existsSync(registryPath) ? JSON.parse(readFileSync(registryPath, 'utf8')).units ?? [] : [];
  const byId = new Map(units.filter(({owner}) => owner === 'imported').map(({id, path}) => [id, path]));
  const authorityUnits = new Set();
  const operations = new Set();
  const specsRoot = join(root, 'specs');
  if (!existsSync(specsRoot)) return { authorityUnits, operations };
  for (const entry of readdirSync(specsRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const specPath = join(specsRoot, entry.name, 'spec.md');
    if (!existsSync(specPath)) continue;
    const text = readFileSync(specPath, 'utf8');
    for (const match of text.matchAll(/^\[AUTH:([A-Z0-9-]+)\] .+$/gm)) {
      const path = byId.get(match[1]);
      if (path) authorityUnits.add(path);
    }
    for (const match of text.matchAll(/^\[CONTRACT\] (GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) (\/\S+)$/gm)) {
      operations.add(`${match[1]} ${match[2]}`);
    }
  }
  return { authorityUnits, operations };
}

const componentRef = /^#\/components\/([^/]+)\/([^/]+)$/;
const operationSyntax = /^([A-Z]+) (\S+)$/;

function canonical(value) {
  if (value === undefined) return 'undefined';
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function collectRefs(value, refs) {
  if (Array.isArray(value)) {
    for (const item of value) collectRefs(item, refs);
    return;
  }
  if (!value || typeof value !== 'object') return;
  if (typeof value.$ref === 'string') refs.add(value.$ref);
  for (const item of Object.values(value)) collectRefs(item, refs);
}

function componentClosure(doc, seeds) {
  const closure = new Map();
  const queue = [...seeds];
  while (queue.length) {
    const ref = queue.pop();
    if (closure.has(ref)) continue;
    const match = ref.match(componentRef);
    if (!match) throw new Error(`undecidable component reference ${ref}`);
    const value = doc.components?.[match[1]]?.[match[2]];
    closure.set(ref, value);
    if (value === undefined) continue;
    const nested = new Set();
    collectRefs(value, nested);
    for (const item of nested) if (!closure.has(item)) queue.push(item);
  }
  return closure;
}

function operationSurface(doc, operation) {
  const match = operation.match(operationSyntax);
  if (!match) throw new Error(`invalid declared operation ${operation}`);
  const item = doc.paths?.[match[2]];
  return { item, node: item?.[match[1].toLowerCase()], path: match[2] };
}

function effectiveSecurity(doc, surface) {
  return surface.node.security !== undefined ? surface.node.security : doc.security;
}

// A client depends on the declared operations plus everything those operations
// reference: request/response schemas, parameters, headers, errors, security
// schemes and path-level protocol metadata. Everything else is unrelated drift.
function contractDrift(pinned, upstream, operations) {
  if (!operations.length) throw new Error('no declared [CONTRACT] operation defines the client surface');
  const relevant = new Set();
  if (pinned.openapi !== upstream.openapi) relevant.add('openapi');
  if (canonical(pinned.servers) !== canonical(upstream.servers)) relevant.add('servers');
  for (const operation of operations) {
    const before = operationSurface(pinned, operation);
    const after = operationSurface(upstream, operation);
    if (before.node === undefined || after.node === undefined) {
      relevant.add(operation);
      continue;
    }
    if (canonical(before.node) !== canonical(after.node) ||
        canonical(before.item?.parameters) !== canonical(after.item?.parameters) ||
        canonical(before.item?.servers) !== canonical(after.item?.servers)) {
      relevant.add(operation);
    }
    const securityNames = new Set();
    for (const [doc, surface] of [[pinned, before], [upstream, after]]) {
      for (const requirement of effectiveSecurity(doc, surface) ?? []) {
        for (const name of Object.keys(requirement ?? {})) securityNames.add(name);
      }
    }
    if (canonical(effectiveSecurity(pinned, before)) !== canonical(effectiveSecurity(upstream, after))) {
      relevant.add(`${operation} security`);
    }
    const refs = new Set();
    collectRefs({operation: before.node, parameters: before.item?.parameters, servers: before.item?.servers}, refs);
    collectRefs({operation: after.node, parameters: after.item?.parameters, servers: after.item?.servers}, refs);
    // A security requirement name addresses components.securitySchemes, and that
    // component may itself be a Reference Object. Seeding the same closure keeps
    // authentication resolvable transitively instead of comparing an opaque alias.
    for (const name of securityNames) refs.add(`#/components/securitySchemes/${name}`);
    if (refs.size) {
      const beforeClosure = componentClosure(pinned, refs);
      const afterClosure = componentClosure(upstream, refs);
      const reachable = new Set([...beforeClosure.keys(), ...afterClosure.keys()]);
      for (const ref of reachable) {
        const beforeValue = beforeClosure.get(ref);
        const afterValue = afterClosure.get(ref);
        if (beforeValue === undefined && afterValue === undefined) {
          throw new Error(`unresolvable component reference ${ref}`);
        }
        if (canonical(beforeValue) !== canonical(afterValue)) relevant.add(ref);
      }
    }
  }
  return [...relevant];
}

// Whole-contract checks include every generated member. Frozen task scopes
// may prove the unchanged type closure of their particular operations.
async function generatedTypesUnchanged(before, after, pinned, taskOperations) {
  const ts = (await import('typescript')).default;
  const printer = ts.createPrinter({removeComments: true});
  function projection(bytes) {
    const source = ts.createSourceFile('openapi.d.ts', bytes.toString(), ts.ScriptTarget.Latest, true);
    if (source.parseDiagnostics.length || source.referencedFiles.length ||
        source.typeReferenceDirectives.length || source.libReferenceDirectives.length || source.hasNoDefaultLib) {
      throw new Error('unsupported generated declaration source');
    }
    const ordinary = new Map();
    const shapes = new Map();
    const printable = (node) => printer.printNode(ts.EmitHint.Unspecified, node, source);
    const record = (target, key, value) => {
      if (target.has(key)) throw new Error('duplicate generated declaration');
      target.set(key, value);
    };
    function nameOf(node) {
      if (!node.name || (!ts.isIdentifier(node.name) && !ts.isStringLiteral(node.name))) {
        throw new Error('unsupported generated declaration name');
      }
      return node.name.text;
    }
    function addMember(prefix, node) {
      if (!ts.isPropertySignature(node) || !node.type) throw new Error('unsupported generated member');
      record(shapes, JSON.stringify([...prefix, nameOf(node)]), {node, signature: printable(node)});
    }
    const interfaces = new Set(['paths', 'operations', 'components']);
    for (const statement of source.statements) {
      const name = nameOf(statement);
      if (ts.isTypeAliasDeclaration(statement) && ['webhooks', '$defs'].includes(name)) {
        record(ordinary, name, printable(statement));
        continue;
      }
      if (!interfaces.delete(name) || !ts.isInterfaceDeclaration(statement) ||
          statement.typeParameters || statement.heritageClauses || statement.modifiers?.length !== 1 ||
          statement.modifiers[0].kind !== ts.SyntaxKind.ExportKeyword) {
        throw new Error('unsupported generated interface');
      }
      for (const node of statement.members) {
        if (name === 'components' && ts.isPropertySignature(node) && node.type && ts.isTypeLiteralNode(node.type)) {
          const key = nameOf(node);
          const header = ts.factory.updatePropertySignature(node, node.modifiers, node.name,
            node.questionToken, ts.factory.createTypeLiteralNode([]));
          record(ordinary, `components/${key}`, printable(header));
          for (const component of node.type.members) addMember([name, key], component);
        } else {
          addMember([name], node);
        }
      }
    }
    if (interfaces.size) throw new Error('missing generated interfaces');
    return {ordinary, shapes};
  }
  const previous = projection(before);
  const current = projection(after);
  const preserves = (old, next) => [...old].every(([key, shape]) => next.get(key) === shape);
  if (previous.ordinary.size !== current.ordinary.size || !preserves(previous.ordinary, current.ordinary)) return false;

  if (taskOperations) {
    const depth = new Map([['paths', 1], ['operations', 1], ['components', 2]]);
    const queue = [];
    for (const operation of taskOperations) {
      const {path, node} = operationSurface(pinned, operation);
      if (!node?.operationId) return false;
      queue.push(JSON.stringify(['paths', path]), JSON.stringify(['operations', node.operationId]));
    }
    const seen = new Set();
    function collectTypeReferences(node) {
      if (ts.isImportTypeNode(node) || ts.isTypeQueryNode(node)) {
        throw new Error('type uses an indirect generated declaration reference');
      }
      if (ts.isIndexedAccessTypeNode(node)) {
        const indices = [];
        let container = node;
        while (ts.isIndexedAccessTypeNode(container)) {
          indices.unshift(container.indexType);
          container = container.objectType;
        }
        if (ts.isTypeReferenceNode(container) && ts.isIdentifier(container.typeName) &&
            depth.has(container.typeName.text)) {
          const name = container.typeName.text;
          const count = depth.get(name);
          if (container.typeArguments || indices.length < count ||
              indices.slice(0, count).some((index) =>
                !ts.isLiteralTypeNode(index) || !ts.isStringLiteral(index.literal))) {
            throw new Error('type uses a non-concrete contract map reference');
          }
          queue.push(JSON.stringify([name, ...indices.slice(0, count).map((index) => index.literal.text)]));
          for (const index of indices.slice(count)) collectTypeReferences(index);
          return;
        }
      }
      if (ts.isTypeReferenceNode(node) && ts.isIdentifier(node.typeName) && depth.has(node.typeName.text)) {
        throw new Error('type uses a whole contract map');
      }
      ts.forEachChild(node, collectTypeReferences);
    }
    for (const key of queue) {
      if (seen.has(key)) continue;
      seen.add(key);
      const shape = previous.shapes.get(key);
      if (!shape || current.shapes.get(key)?.signature !== shape.signature) return false;
      collectTypeReferences(shape.node.type);
    }
    return true;
  }

  return previous.shapes.size === current.shapes.size &&
    [...previous.shapes].every(([key, shape]) => current.shapes.get(key)?.signature === shape.signature);
}

async function rawSnapshot(main, sourcePath, get) {
  const encoded = sourcePath.split('/').map(encodeURIComponent).join('/');
  return Buffer.from(await (await get(`https://raw.githubusercontent.com/${SOURCE}/${main}/${encoded}`)).arrayBuffer());
}

// The authority and declarations must be compared with one immutable upstream tree,
// even if the branch advances between the two comparisons.
export async function resolveVerifiedUpstream(target, get = githubGet) {
  if (!['main', 'integration/dot-v1'].includes(target)) throw new Error('Unsupported upstream verification target');
  const root = 'https://api.github.com/repos/' + SOURCE + '/git/';
  const ref = await (await get(root + 'ref/heads/' + target)).json();
  const revision = ref?.object?.sha;
  const validSha = value => typeof value === 'string' && commitSyntax.test(value) && !/^0{40}$/.test(value);
  if (ref?.ref !== 'refs/heads/' + target || ref?.object?.type !== 'commit' || !validSha(revision)) {
    throw new Error('Invalid upstream ' + target + ' reference');
  }
  const commit = await (await get(root + 'commits/' + revision)).json();
  if (commit?.sha !== revision || !validSha(commit?.tree?.sha)) throw new Error('Unbound upstream commit/tree');
  const tree = await (await get(root + 'trees/' + commit.tree.sha + '?recursive=1')).json();
  if (tree?.sha !== commit.tree.sha || tree.truncated !== false || !Array.isArray(tree.tree)
    || new Set(tree.tree.map(entry => entry.path)).size !== tree.tree.length) throw new Error('Upstream tree is incomplete or differs from commit');
  return {target, revision, tree};
}

const undecidable = (kind, main, manifest, changed, reason, target = 'main') => new Error(
  `STALE ${kind}: upstream ${target} ${main} differs from pinned ${manifest.sourceCommit}: ${changed.join(', ')}; ` +
  `cannot reliably determine relevance (${reason}); impact assessment and controlled sync required`);

const stale = (kind, main, manifest, paths, target = 'main') => new Error(
  `STALE ${kind}: upstream ${target} ${main} differs from pinned ${manifest.sourceCommit}: ${paths.join(', ')}; ` +
  'impact assessment and controlled sync required');

// Integrity establishes the pinned source; freshness compares imported files with
// one resolved main commit. Authority relevance follows cited files. Contract
// relevance defaults to the whole surface and narrows only for reviewed tasks
// with a proven partial operation and type dependency closure.
export async function verifyFreshness(manifest, kind, {
  get = githubGet, snapshot,
  root = process.cwd(),
  dependencies = { authorityUnits: new Set(), operations: new Set() },
} = {}) {
  if (!PATHS[kind] || manifest.sourceRepository !== SOURCE || !commitSyntax.test(manifest.sourceCommit) ||
      !Array.isArray(manifest.files) || !manifest.files.length) {
    throw new Error(`Invalid ${kind} freshness manifest`);
  }
  const paths = manifest.files.map(({sourcePath}) => sourcePath);
  if (new Set(paths).size !== paths.length || manifest.files.some(({sourcePath, sourceBlob}) =>
    typeof sourcePath !== 'string' || !/^[a-f0-9]{40}$/.test(sourceBlob ?? '') ||
    (kind === 'authority'
      ? !PATHS.authority.includes(sourcePath) && !isAdditionalAuthority(sourcePath)
      : !PATHS.contract.includes(sourcePath))) ||
    (kind === 'contract' && (paths.length !== PATHS.contract.length ||
      paths.some((path) => !PATHS.contract.includes(path))))) {
    throw new Error(`Invalid ${kind} freshness manifest entries`);
  }
  let main, tree;
  const target = snapshot?.target ?? 'main';
  if (snapshot) {
    ({revision: main, tree} = snapshot);
  } else {
  const reference = await (await get(`https://api.github.com/repos/${SOURCE}/git/ref/heads/main`)).json();
  main = reference.object?.sha;
  if (reference.ref !== 'refs/heads/main' || reference.object?.type !== 'commit' || !commitSyntax.test(main)) {
    throw new Error('Invalid upstream main reference');
  }
  tree = await (await get(`https://api.github.com/repos/${SOURCE}/git/trees/${main}?recursive=1`)).json();
  if (tree.truncated || !Array.isArray(tree.tree)) throw new Error('Upstream main tree is incomplete');
  }
  const boundStale = paths => stale(kind, main, manifest, paths, target);
  const boundUndecidable = (paths, reason) => undecidable(kind, main, manifest, paths, reason, target);
  const entries = new Map(tree.tree.map((entry) => [entry.path, entry]));
  const abnormal = manifest.files.filter(({sourcePath}) => {
    const upstream = entries.get(sourcePath);
    return !upstream || upstream.type !== 'blob' || upstream.mode !== '100644';
  }).map(({sourcePath}) => sourcePath);
  if (abnormal.length) throw boundStale(abnormal);
  const changed = manifest.files.filter(({sourcePath, sourceBlob}) =>
    entries.get(sourcePath).sha !== sourceBlob).map(({sourcePath}) => sourcePath);
  if (!changed.length) {
    return { kind, sourceCommit: manifest.sourceCommit, main, status: 'CURRENT', files: manifest.files.length };
  }
  if (kind === 'authority') {
    const related = dependencies.authorityUnits ?? new Set();
    if (!related.size) throw boundUndecidable(changed, 'no governed Spec cites an imported Authority');
    const drifted = changed.filter((path) => related.has(path));
    if (drifted.length) throw boundStale(drifted);
    return { kind, sourceCommit: manifest.sourceCommit, main, status: 'CURRENT_WITH_UNRELATED_DRIFT',
      files: manifest.files.length, unrelated: changed };
  }
  const operations = [...(dependencies.operations ?? [])];
  if (!operations.length) throw boundUndecidable(changed, 'no Spec declares a contract operation');
  const documentPath = 'packages/generated/openapi.json';
  const declarationsPath = 'packages/generated/openapi.d.ts';
  const localContract = (path) => {
    const entry = manifest.files.find(({sourcePath}) => sourcePath === path);
    const file = join(root, path);
    if (!entry || !existsSync(file) || !lstatSync(file).isFile()) {
      throw new Error(`INTEGRITY: local pinned contract missing: ${path}`);
    }
    const bytes = readFileSync(file);
    if (blob(bytes) !== entry.sourceBlob) throw new Error(`INTEGRITY: local pinned blob mismatch: ${path}`);
    return bytes;
  };
  const localDocument = localContract(documentPath);
  const pinnedDeclarations = localContract(declarationsPath);
  const upstreamDocument = entries.get(documentPath);
  const upstreamBytes = await rawSnapshot(main, documentPath, get);
  if (blob(upstreamBytes) !== upstreamDocument.sha) {
    throw new Error(`INTEGRITY: upstream blob mismatch: ${documentPath}`);
  }
  let upstreamDeclarations;
  if (changed.includes(declarationsPath)) {
    upstreamDeclarations = await rawSnapshot(main, declarationsPath, get);
    if (blob(upstreamDeclarations) !== entries.get(declarationsPath).sha) {
      throw new Error(`INTEGRITY: upstream blob mismatch: ${declarationsPath}`);
    }
  }
  let relevant;
  let pinned;
  let upstream;
  try {
    pinned = JSON.parse(localDocument);
    upstream = JSON.parse(upstreamBytes);
    relevant = contractDrift(pinned, upstream, operations);
  } catch (error) {
    throw boundUndecidable(changed, error.message);
  }
  if (relevant.length) throw boundStale(relevant);
  const pinnedOperations = operationKeys(pinned);
  const reviewedOperations = new Set(operations);
  // A list of every pinned operation is a full index, even if marked task-scoped.
  const taskScoped = dependencies.taskScoped === true &&
    [...pinnedOperations].some((operation) => !reviewedOperations.has(operation));
  if (!taskScoped && canonical(pinned) !== canonical(upstream)) {
    const upstreamOperations = operationKeys(upstream);
    const added = [...upstreamOperations].filter((operation) => !pinnedOperations.has(operation));
    throw boundStale([`whole OpenAPI contract (${pinnedOperations.size} → ${upstreamOperations.size} operations)`, ...added]);
  }
  if (upstreamDeclarations) {
    try {
      if (!await generatedTypesUnchanged(pinnedDeclarations, upstreamDeclarations, pinned,
        taskScoped ? operations : undefined)) {
        throw new Error('the required type surface differs');
      }
    } catch (error) {
      throw boundUndecidable(changed, `generated declarations changed: ${error.message}`);
    }
  }
  return { kind, sourceCommit: manifest.sourceCommit, main, status: 'CURRENT_WITH_UNRELATED_DRIFT',
    files: manifest.files.length, unrelated: changed };
}

function operationKeys(spec) {
  return new Set(Object.entries(spec.paths).flatMap(([path, item]) =>
    ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace']
      .filter((verb) => Object.hasOwn(item, verb)).map((verb) => `${verb.toUpperCase()} ${path}`)));
}

async function preview(root, kind, commit, destination) {
  if (!PATHS[kind] || !destination) throw new Error('Usage: preview authority|contract COMMIT NEW_OUTSIDE_DIRECTORY');
  const output = resolve(destination);
  if (output === root || output.startsWith(`${root}/`)) throw new Error('Preview must be outside the checkout');
  const current = verifySnapshot(root, kind);
  const scope = kind === 'authority' ? [...PATHS.authority, ...authorityScope(root, undefined, current).admitted] : PATHS[kind];
  const files = await sourceSnapshot(kind, commit, scope);
  const manifest = { sourceRepository: SOURCE, sourceCommit: commit, files: files.map(({ entry }) => entry) };
  const changed = manifest.files.filter((entry) => current.files.find((old) =>
    old.sourcePath === entry.sourcePath)?.sourceBlob !== entry.sourceBlob).map(({ sourcePath }) => sourcePath);
  const diff = { changed, classification: changed.length ? 'REVIEW_REQUIRED' : 'IDENTICAL' };
  if (kind === 'contract') {
    const next = files.find(({ entry }) => entry.sourcePath.endsWith('/openapi.json')).bytes;
    manifest.version = contractVersion(next);
    const before = operationKeys(JSON.parse(readFileSync(join(root, 'packages/generated/openapi.json'))));
    const after = operationKeys(JSON.parse(next));
    diff.removedOperations = [...before].filter((operation) => !after.has(operation));
    diff.addedOperations = [...after].filter((operation) => !before.has(operation));
    if (diff.removedOperations.length) diff.classification = 'BREAKING_OPERATION_REMOVAL';
  }
  mkdirSync(output);
  for (const { bytes, entry } of files) {
    const path = join(output, entry.destinationPath);
    mkdirSync(resolve(path, '..'), { recursive: true });
    writeFileSync(path, bytes, { flag: 'wx' });
  }
  mkdirSync(join(output, '.specify'));
  writeFileSync(join(output, manifestPath(kind)), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
  writeFileSync(join(output, 'diff.json'), JSON.stringify(diff, null, 2) + '\n', { flag: 'wx' });
  console.log(JSON.stringify(diff));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, ...args] = process.argv.slice(2);
  if (command === 'preview') await preview(process.cwd(), ...args);
  else {
    if (!PATHS[command] || args.some((arg) => arg !== '--remote')) throw new Error('Expected authority, contract, or preview');
    const manifest = verifySnapshot(process.cwd(), command, { base: process.env.GOVERNANCE_BASE || undefined });
    if (args.includes('--remote')) {
      const {verifiedFreshnessTarget} = await import('./governance.mjs');
      const target = await verifiedFreshnessTarget(process.cwd());
      const snapshot = await resolveVerifiedUpstream(target);
      await verifyRemote(manifest, command);
      const freshness = await verifyFreshness(manifest, command, { snapshot, dependencies: declaredDependencies(process.cwd()) });
      if (freshness.status === 'CURRENT_WITH_UNRELATED_DRIFT') {
        console.warn(`Freshness notice: unrelated upstream drift in ${freshness.unrelated.join(', ')}`);
      }
      console.log(JSON.stringify(freshness));
    }
    console.log(`${command} integrity PASS ${manifest.files.length} files at ${manifest.sourceCommit}`);
  }
}
