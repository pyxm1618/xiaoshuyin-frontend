import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PATHS, isAdditionalAuthority, manifestPath, verifyRemote, verifySnapshot, verifyFreshness, resolveVerifiedUpstream } from './upstream.mjs';

import {
  contractPathOperations,
  engineeringApproval,
  extractTransportContractMetadata,
  matchesEvidenceMediaFormat,
  pathClass,
  planDigest,
  planningFiles,
  renderLegacyContractStatuses,
  receiptFixtureBaseline,
  validateAuditAdmission,
  verifyContractTestPreservation,
  verifyTransportCountTestAst,
  verifyTransportMetadataEquivalence,
  verifyTypeFixturePreservation,
} from './governance-policy.mjs';

export const REPOSITORY = 'pyxm1618/xiaoshuyin-frontend';
const contractIndexPath = 'apps/miniprogram/transport/contract-statuses.ts';
const contractCountTestPath = 'tests/fe-001/transport-contract.test.mjs';
const contractGeneratorPath = 'tests/fe-001/generate-transport-contract.mjs';
const syncImpactPath = '.specify/sync-impact.json';
const ownershipPath = '.specify/implementation-ownership.json';
const provenancePath = '.specify/task-provenance-registry.json';
const evidenceFiles = ['.specify/change-binding.json', '.specify/task-evidence.json'];
const streamFeature = '001-fe-wechat-runtime-transport';
const streamEvidenceKind = 'evidence-only-t023';
const streamEvidence = 'tests/evidence/fe-001/correction-2026-11-29/chunk-device.json';
const streamFixture = 'tests/fe-001/probe-server.mjs';
const streamRequirement = '18.4 微信小程序 Chunked Streaming Contract';
const streamArchiveName = 't023-partial.txt';
const sampledStreamSource = 'apps/miniprogram/probes/chunks/stream.ts';
const sampledStreamArchive = {
  sourceHead: '4ecda529bb062fece31c87a1160b4c8fdce5ac0f',
  before: '36da78fb4977b7195522f4ea37a165857b6b484d700189c6adbc2e170853b060',
  after: '68c554ab6ac4dd7a74cd62c24cc89bd006e8081cc12c0b50d2ed48d9796a265f',
};
const streamCases = {
  chunked: 'chunked stream', buffered: 'buffered control', cancelled: 'cancel mid-stream',
  background: 'background switch', disconnected: 'controlled disconnect',
};
const streamRequestId = (value) => typeof value === 'string' && /^\d{13}-[1-9]\d*$/.test(value);
const nativeApp = 'apps/miniprogram/';
const evidenceMedia = /\.(png|jpg|jpeg|webp|mp4|mov)$/;
const nonemptyText = (value) => typeof value === 'string' && value.trim().length > 0;
const authorityImpactPath = '.specify/authority-downstream-impact.json';
const authorityRefs = (spec) => [...spec.matchAll(/^\[AUTH:([A-Z0-9-]+)\] (.+)$/gm)];
const unitPath = '.specify/authority-unit-registry.json';
const featureSyntax = /^\d{3,}-fe-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const verificationTypes = new Set(['test', 'device', 'visual', 'manual']);
const canonicalBusinessUnits = new Set(['PRODUCT', 'ARCHITECTURE', 'V1-PRODUCT', 'V1-TECHNICAL']);
const canonicalBusinessSelector = /^(?:U\d{2}|V1-[CDX]\d{2}|A\d{4}|010\d{2}[A-F]?)\b/;
const isImplementation = (path) => ['implementation', 'shared'].includes(pathClass(path));
const isTransportMaintenancePath = (path) =>
  /^apps\/miniprogram\/transport\/[A-Za-z0-9._-]+\.ts$/.test(path) ||
  /^tests\/fe-001\/(?:generate-transport-contract\.mjs|(?:transport-)?contract(?:\.test\.mjs|\.types\.ts)|pathparams\.types\.ts)$/.test(path);
const pathMatches = (path, prefix) => path === prefix || (prefix.endsWith('/') && path.startsWith(prefix));
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const readJson = (root, path) => JSON.parse(readFileSync(join(root, path), 'utf8'));

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function gitBytes(root, ...args) {
  const result = spawnSync('git', args, { cwd: root, maxBuffer: 16 * 1024 * 1024 });
  check(result.status === 0, `git ${args.join(' ')}: ${result.stderr || result.error?.message}`);
  return result.stdout;
}

function git(root, ...args) {
  return gitBytes(root, ...args).toString('utf8');
}

function committedMode(root, revision, path) {
  return git(root, 'ls-tree', '-z', revision, '--', path).split(' ')[0];
}

function committedFile(root, revision, path) {
  check(committedMode(root, revision, path) === '100644', `Expected a regular committed file: ${revision}:${path}`);
  return gitBytes(root, 'show', `${revision}:${path}`);
}

function sameSet(actual, expected) {
  return Array.isArray(actual) && actual.length === expected.length &&
    new Set(actual).size === actual.length && expected.every((entry) => actual.includes(entry));
}

function planPaths(plan, rule) {
  return [...plan.matchAll(new RegExp(`^\\[${rule}\\] (.+)$`, 'gm'))].map((match) => match[1]);
}

function registeredOwner(ownership, path) {
  return Object.keys(ownership.owners).filter((prefix) => pathMatches(path, prefix))
    .sort((a, b) => b.length - a.length)[0];
}

function sections(text, labels, path) {
  const present = new Set([...text.matchAll(/^## (.+)$/gm)].map((match) => match[1].trim()));
  for (const label of labels) check(present.has(label), `${path}: missing section ${label}`);
}

function tasks(text, path) {
  const taskMap = new Map();
  for (const line of text.split(/\r?\n/)) {
    if (!/^- \[[ xX]\]/.test(line)) continue;
    const match = line.match(/^- \[([ xX])\] (T\d{3,})\b.+? \[REQ:([^\]]+)\] \[VERIFY:(?:(test|device|visual|manual):)?([^\]]+)\]$/);
    check(match, `${path}: malformed task ${line}`);
    check(!taskMap.has(match[2]), `${path}: duplicate task ${match[2]}`);
    const verifyType = match[4] || 'test';
    const verifyPath = match[5];
    check(verificationTypes.has(verifyType) && !verifyPath.split('/').includes('..'), `${path}: invalid verification reference`);
    if (verifyType === 'test') {
      check(/^tests\/[a-zA-Z0-9._/-]+\.test\.mjs$/.test(verifyPath), `${path}: test verification must reference tests/**/*.test.mjs`);
    } else {
      check(/^tests\/evidence\/[a-zA-Z0-9._/-]+\.json$/.test(verifyPath),
        `${path}: ${verifyType} verification must reference tests/evidence/*.json`);
    }
    taskMap.set(match[2], {
      complete: match[1] !== ' ',
      req: match[3],
      verifyType,
      verify: verifyPath,
      digest: sha256(line.slice(6)),
    });
  }
  check(taskMap.size > 0, `${path}: no tasks`);
  return taskMap;
}

export function validateSpecs(root, units) {
  const features = new Map();
  const ids = new Set();
  for (const entry of readdirSync(join(root, 'specs'), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const name = entry.name;
    check(featureSyntax.test(name), `Invalid Spec Kit frontend feature directory: ${name}`);
    const folder = `specs/${name}`;
    const id = `FE-${name.split('-')[0]}`;
    check(!ids.has(id), `Duplicate slice ID ${id}`);
    ids.add(id);
    const spec = readFileSync(join(root, folder, 'spec.md'), 'utf8');
    sections(spec, ['Upstream Traceability', 'Scope', 'Non-goals', 'Acceptance Scenarios', 'Acceptance Evidence'], folder);
    check(spec.includes(`**Slice**: ${id}\n`), `${folder}: missing exact slice ID ${id}`);
    const kind = spec.match(/^\*\*Kind\*\*: (BUSINESS|ENGINEERING)$/m)?.[1];
    check(kind, `${folder}: missing or invalid Slice Kind`);
    const refs = authorityRefs(spec);
    const operations = new Set([...spec.matchAll(/^\[CONTRACT\] (GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) (\/\S+)$/gm)]
      .map((match) => `${match[1]} ${match[2]}`));
    check(refs.length && refs.every(([, unit]) => units.has(unit)), `${folder}: missing or invalid Authority reference`);
    for (const [, unit, selector] of refs) {
      const source = readFileSync(join(root, units.get(unit)), 'utf8');
      check(selector.trim().length > 2 && source.includes(selector.trim()), `${folder}: unresolved Authority selector ${unit} ${selector}`);
    }
    const businessSemantics = spec.match(/^\*\*Business Semantics\*\*: (NONE|CHANGED)$/m)?.[1];
    check(businessSemantics && (kind !== 'BUSINESS' || businessSemantics === 'CHANGED'),
      `${folder}: missing or contradictory Business Semantics declaration`);
    sections(spec, ['Business Semantics Assessment', 'Backend and Contract Dependencies'], folder);
    const assessment = spec.match(/^## Business Semantics Assessment\n([\s\S]*?)(?=^## |$(?![\s\S]))/m)?.[1];
    check(assessment?.trim(), `${folder}: missing Business Semantics rationale`);
    if (businessSemantics === 'NONE') {
      check(/^\*\*Phase\*\*: NOT APPLICABLE$/m.test(spec), `${folder}: engineering-only Phase needs NOT APPLICABLE and rationale`);
    }
    if (businessSemantics === 'CHANGED') {
      check(refs.some(([, unit, selector]) => canonicalBusinessUnits.has(unit) &&
        canonicalBusinessSelector.test(selector.trim())),
      `${folder}: business Slice requires an upstream canonical product/technical selector`);
      check(refs.some(([, unit, selector]) => unit === 'V1-PRODUCT' && canonicalBusinessSelector.test(selector.trim())),
        `${folder}: changed business semantics require a canonical product requirement`);
      check(refs.some(([, unit, selector]) => unit === 'V1-TECHNICAL' && /^Phase [1-6]：/.test(selector.trim())),
        `${folder}: changed business semantics require technical Phase 1–6 traceability`);
      const dependencies = [...spec.matchAll(/^\[CONTRACT\] (.+)$/gm)].map((match) => match[1]);
      const contract = readJson(root, PATHS.contract[0]);
      check(dependencies.length && dependencies.every((dependency) => {
        if (/^GAP: \S.+/.test(dependency)) return true;
        const operation = dependency.match(/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) (\/\S+)$/);
        return operation && Object.hasOwn(contract.paths[operation[2]] ?? {}, operation[1].toLowerCase());
      }), `${folder}: missing or unknown current contract capability; record GAP explicitly`);
    }
    const plan = join(root, folder, 'plan.md');
    let allowed = [];
    let forbidden = [];
    let admissionRows = [];
    const taskPath = join(root, folder, 'tasks.md');
    if (existsSync(plan)) {
      const planText = readFileSync(plan, 'utf8');
      sections(planText, ['Upstream Traceability', 'Constitution Check', 'Scope Contract', 'Verification Plan', 'STOP Conditions'], plan);
      allowed = planPaths(planText, 'ALLOW');
      forbidden = planPaths(planText, 'FORBID');
      admissionRows = planPaths(planText, 'ADMISSION');
      check(allowed.length && allowed.every(isImplementation), `${plan}: missing valid Allowed Paths`);
    }
    let records = new Map();
    if (existsSync(taskPath)) {
      check(existsSync(plan), `${folder}: tasks require plan`);
      records = tasks(readFileSync(taskPath, 'utf8'), taskPath);
      for (const task of records.values()) check(refs.some(([, , selector]) => selector.trim() === task.req), `${folder}: unbound task requirement ${task.req}`);
    }
    const gaps = [...spec.matchAll(/^\[CONTRACT\] GAP:(.*)$/gm)].map((match) => match[1]);
    const localGaps = gaps.map((gap) => /^ local:([a-z][a-z0-9-]*) \S/.exec(gap)?.[1]);
    const groups = validateTaskGroups(folder, admissionRows, {
      localGaps: localGaps.filter(Boolean), records, allowed, forbidden, operations,
    });
    features.set(name, { id, kind, businessSemantics, contractGap: gaps.length > 0,
      commonGap: localGaps.some((gap) => gap === undefined),
      groups, records, allowed, forbidden, refs, operations });
  }
  return features;
}

function validateTaskGroups(folder, rows, { localGaps, records, allowed, forbidden, operations }) {
  if (!rows.length) return new Map();
  check(new Set(localGaps).size === localGaps.length, `${folder}: duplicate local contract gap`);
  const listOfStrings = (values) => Array.isArray(values) && values.every(nonemptyText) &&
    new Set(values).size === values.length;
  const groups = new Map();
  const usedPaths = [];
  const mappedGaps = new Set();
  const mappedOperations = new Set();
  for (const row of rows) {
    let group;
    try {
      group = JSON.parse(row);
    } catch (error) {
      throw new Error(`${folder}: malformed task admission group`, {cause: error});
    }
    check(group && sameSet(Object.keys(group), ['tasks', 'paths', 'operations', 'gaps']) &&
      Object.values(group).every(listOfStrings) && group.tasks.length && group.paths.length &&
      group.operations.every((op) => operations.has(op)) &&
      group.gaps.every((gap) => localGaps.includes(gap)), `${folder}: invalid task admission group`);
    for (const path of group.paths) {
      const segments = path.replace(/\/$/, '').split('/');
      check(isImplementation(path) && segments.every((part) => /^[A-Za-z0-9._-]+$/.test(part) &&
        part !== '.' && part !== '..') &&
        allowed.some((prefix) => pathMatches(path, prefix)) &&
        !forbidden.some((prefix) => pathMatches(path, prefix) || pathMatches(prefix, path)) &&
        !usedPaths.some((prefix) => pathMatches(path, prefix) || pathMatches(prefix, path)),
      `${folder}: overlapping or unauthorized task group path: ${path}`);
      usedPaths.push(path);
    }
    for (const id of group.tasks) {
      const task = records.get(id);
      check(task && !groups.has(id) && group.paths.some((prefix) => pathMatches(task.verify, prefix)),
        `${folder}: unmapped, duplicated or out-of-group verification for task ${id}`);
      groups.set(id, group);
    }
    for (const gap of group.gaps) mappedGaps.add(gap);
    for (const operation of group.operations) mappedOperations.add(operation);
  }
  check(groups.size === records.size && sameSet([...mappedGaps], localGaps) &&
    sameSet([...mappedOperations], [...operations]), `${folder}: incomplete task, contract or gap admission coverage`);
  return groups;
}

// A raw tasks hash can strand a reviewed plan after completion markers have changed.
// Derive the only permissible correction from the base. Never import new review evidence.
function testAdmissionReader(root, revision, owner, changes) {
  const readBase = (file) => committedFile(root, revision, file).toString('utf8');
  const audit = `specs/${owner}/audit1.json`;
  if (!changes.includes(audit) || !changes.every((file) =>
    file === audit || file === 'scripts/governance.mjs' || file === 'tests/bootstrap.test.mjs')) return readBase;

  const original = readBase(audit);
  const tasks = readBase(`specs/${owner}/tasks.md`);
  const raw = sha256(tasks);
  const normalized = planDigest('tasks.md', tasks);
  if (raw === normalized || JSON.parse(original).artifacts?.['tasks.md'] !== raw ||
    original.split(raw).length !== 2) return readBase;

  const expected = original.replace(raw, normalized);
  if (!exactCheckoutFile(root, 'HEAD', audit).equals(Buffer.from(expected))) return readBase;
  return (file) => file === audit ? expected : readBase(file);
}

// Application suites use the same path resolution and frozen admission as delivery.
export function discoverApplicationTests(root, base) {
  const available = [];
  const testRoot = join(root, 'tests');
  const testFileName = /\.(?:spec|test)\.[^.]+$/;
  function visit(path, evidence = false) {
    const entries = readdirSync(join(root, path), { withFileTypes: true });
    for (const entry of entries) {
      const child = `${path}/${entry.name}`;
      if (child === 'tests/bootstrap.test.mjs') continue;
      if (evidence || child === 'tests/evidence') {
        check(!testFileName.test(child) && !entry.isSymbolicLink(),
          `Invalid application test path in acceptance evidence: ${child}`);
        if (entry.isDirectory()) visit(child, true);
        continue;
      }
      check(/^[A-Za-z0-9._-]+$/.test(entry.name) && !entry.name.startsWith('.') &&
        (entry.isFile() || entry.isDirectory()), `Invalid application test path: ${child}`);
      if (entry.isDirectory()) visit(child);
      else {
        check(!testFileName.test(child) || child.endsWith('.test.mjs'),
          `Unsupported application test format: ${child}`);
        available.push(child);
      }
    }
  }
  if (existsSync(testRoot)) {
    check(lstatSync(testRoot).isDirectory(), 'Invalid application test root');
    visit('tests');
  }
  if (!available.length && !existsSync(join(root, nativeApp)) && !existsSync(join(root, 'project.config.json'))) {
    return [];
  }
  check(existsSync(join(root, unitPath)) && existsSync(join(root, ownershipPath)),
    'Applicable application tests missing: no admitted test scope');
  const units = new Map(readJson(root, unitPath).units.map(({id, path}) => [id, path]));
  const features = validateSpecs(root, units);
  const revision = base ?? 'HEAD';
  const changes = base ? git(root, 'diff', '--no-renames', '--name-only', '-z', base, 'HEAD').split('\0').filter(Boolean) : [];
  const ownership = JSON.parse(committedFile(root, revision, ownershipPath));
  const admitted = new Map();
  for (const path of available) {
    exactCheckoutFile(root, 'HEAD', path);
    const rule = registeredOwner(ownership, path);
    const owners = ownership.owners[rule] ?? [];
    for (const owner of owners) {
      if (!admitted.has(owner)) {
        check(features.has(owner), `Unauthorized application test owner: ${owner}`);
        const readAdmitted = testAdmissionReader(root, revision, owner, changes);
        validateAuditAdmission(root, owner, readAdmitted, undefined, readAdmitted);
        const plan = readAdmitted(`specs/${owner}/plan.md`);
        admitted.set(owner, {allowed: planPaths(plan, 'ALLOW'), forbidden: planPaths(plan, 'FORBID')});
      }
    }
    check(owners.some((owner) => {
      const {allowed, forbidden} = admitted.get(owner);
      return allowed.some((prefix) => pathMatches(path, prefix)) &&
        !forbidden.some((prefix) => pathMatches(path, prefix));
    }), `Unauthorized application test path: ${path}`);
  }
  const files = available.filter((path) => path.endsWith('.test.mjs')).sort();
  const selected = new Set(files);
  for (const [owner, feature] of features) {
    for (const task of feature.records.values()) {
      if (!task.complete || task.verifyType !== 'test') continue;
      check(selected.has(task.verify) &&
        ownership.owners[registeredOwner(ownership, task.verify)]?.includes(owner) &&
        feature.allowed.some((prefix) => pathMatches(task.verify, prefix)) &&
        !feature.forbidden.some((prefix) => pathMatches(task.verify, prefix)),
      `Applicable application tests missing or unauthorized: ${owner} ${task.verify}`);
    }
  }
  check(files.length, 'Applicable application tests missing: no executable suite');
  return files;
}

// #458 widened the node GET response. Only these existing ordinary-node aliases
// require a type-only change outside FE-001 during this exact contract transition.
const nodeAliases = new Map([
  ['action-feedback/alliance-report', 'Node'],
  ['action-feedback/target-selection', 'Detail'],
  ['action-feedback/target-step', 'NodeRead'],
  ['assessment-recovery/reader', 'NodeDetail'],
  ['assessment-response/prompt', 'NodeDetail'],
  ['family-review/reader', 'NodeView'],
  ['phone-contract-preparation/quiz', 'Detail'],
  ['phone-contract-preparation/tools', 'SceneNode'],
].map(([file, name]) => [`apps/miniprogram/pages/${file}.ts`, name]));

export function validateNodeAliasSync(previous, current, paths, readPair) {
  check(previous.sourceCommit === '1452b58e90637b99453c8f645983d760c0eb93e5' &&
    current.sourceCommit === '1c0c1573551ccb2b2bf59d42adb0a09df375d417' &&
    current.files.find(f => f.sourcePath === 'packages/generated/openapi.json')?.sourceBlob === 'f3a1769a1a929c608ce81abf7578bb94e900e50a' &&
    current.files.find(f => f.sourcePath === 'packages/generated/openapi.d.ts')?.sourceBlob === 'b0e184f192cee36c0f1e79b6135d8fae46cfbab6' &&
    sameSet(paths, [...nodeAliases.keys()]), 'Expected exact #458 node alias migration');
  for (const [path, name] of nodeAliases) {
    const [before, after] = readPair(path);
    const operation = path.includes('/phone-contract-preparation/')
      ? "paths['/api/v1/cases/{id}/scene/nodes/{nodeCode}']['get']"
      : "operations['getDigitalUseSceneNode']";
    const body = operation + "['responses'][200]['content']['application/json']";
    const declaration = `type ${name} = ${body};`;
    const lines = before.toString('utf8').split('\n');
    const index = lines.indexOf(declaration);
    check(index >= 0 && index === lines.lastIndexOf(declaration) && Buffer.from(lines.join('\n')).equals(before),
      `Expected one original node alias: ${path}`);
    lines[index] = `type ${name} = Extract<${body}, { caseId: string }>;`;
    check(Buffer.from(lines.join('\n')).equals(after), `Only the ordinary node type may change: ${path}`);
  }
}

const reviewReader = 'apps/miniprogram/pages/action-feedback/plan-review.ts';
const reviewOwner = '013-fe-digital-use-independent-review';

// One reviewed reader transition. Neither endpoint grants general page maintenance.
export function validateReviewReaderSync({ previous, current, changed, owners, before, after }) {
  const exactSource = (source, commit, json, types) => source.sourceCommit === commit &&
    source.files.length === 2 &&
    source.files.some(file => file.sourcePath === 'packages/generated/openapi.json' && file.sourceBlob === json) &&
    source.files.some(file => file.sourcePath === 'packages/generated/openapi.d.ts' && file.sourceBlob === types);
  check(exactSource(previous, '1c0c1573551ccb2b2bf59d42adb0a09df375d417',
    'f3a1769a1a929c608ce81abf7578bb94e900e50a', 'b0e184f192cee36c0f1e79b6135d8fae46cfbab6') &&
    exactSource(current, 'efdc35f6349d211284f43ac6e944a398b9e61b7b',
      '96022ea563a17529d73ff81d19b86fb819dcdd46', 'd14d2855c68626612302623e17242b0f70a249d1') &&
    sameSet(owners, [reviewOwner]) &&
    sameSet(changed, [...PATHS.contract, manifestPath('contract'), syncImpactPath, contractIndexPath, reviewReader,
      'apps/miniprogram/transport/index.ts', 'apps/miniprogram/transport/response-contract.ts',
      'tests/fe-001/contract.types.ts', 'tests/fe-001/transport-contract.test.mjs']) &&
    before === '9dce79a1965c1b33237f7555e17a5cd72169695da1539ff4f33be66dce9fd57e' &&
    after === '11c0b3a15c5e8aa25f09d98988dc758cb82f7bd4ecc71fbcfb551eae2e9c6e7b',
  'Expected exact #461 review reader transition');
}

function validateTransportMaintenanceFiles(root, base, feature, files, ownership, syncAliases = []) {
  check(files && typeof files === 'object' && !Array.isArray(files) && Object.keys(files).length > 0,
    'Transport maintenance requires a non-empty file map');
  for (const [path, digest] of Object.entries(files)) {
    const alias = syncAliases.includes(path);
    check(alias || isTransportMaintenancePath(path), `Path outside transport maintenance scope: ${path}`);
    const owner = registeredOwner(ownership, path);
    check(owner && (alias ? owner === path && ownership.owners[owner].length === 1 : ownership.owners[owner].includes(feature)),
      `Unauthorized maintenance path: ${path}`);
    const responsible = alias ? ownership.owners[owner][0] : feature;
    const basePlan = committedFile(root, base, `specs/${responsible}/plan.md`).toString('utf8');
    const baseAllowed = planPaths(basePlan, 'ALLOW');
    const baseForbidden = planPaths(basePlan, 'FORBID');
    check(baseAllowed.some((prefix) => pathMatches(path, prefix)) &&
      !baseForbidden.some((prefix) => pathMatches(path, prefix)), `Maintenance path outside frozen Plan: ${path}`);
    const committed = exactCheckoutFile(root, 'HEAD', path);
    check(typeof digest === 'string' && digest === sha256(committed), `Maintenance binding content mismatch: ${path}`);
  }
}

function validateSync(root, base, changed, authorityPaths, baseOwnership, features) {
  const paths = { ...PATHS, authority: authorityPaths };
  const kinds = Object.keys(PATHS).filter((kind) =>
    changed.some((path) => path === manifestPath(kind) || paths[kind].includes(path)));
  check(kinds.length || !changed.includes(syncImpactPath), 'Sync impact requires a changed upstream snapshot');
  if (!kinds.length) return { kinds: [], contractMaintenance: undefined };
  check(changed.includes(syncImpactPath), 'Authority/contract changes require a separate controlled sync and impact');
  const impact = readJson(root, syncImpactPath);
  check(impact.repository === REPOSITORY && sameSet(Object.keys(impact.snapshots), kinds), 'Invalid sync impact identity');
  const maintenance = impact.snapshots.contract?.maintenance;
  const changedImplementation = changed.filter(isImplementation);
  if (maintenance === undefined) {
    check(changedImplementation.every((path) =>
      kinds.includes('contract') && (path === contractIndexPath ||
        (path === contractCountTestPath && changed.includes(contractIndexPath)))),
      'Authority/contract changes require a separate controlled sync and impact');
  } else {
    check(kinds.includes('contract') && changed.includes(contractIndexPath),
      'Contract maintenance during sync requires a contract sync and refreshed transport index');
    check(maintenance && typeof maintenance === 'object' && !Array.isArray(maintenance) &&
      sameSet(Object.keys(maintenance), ['feature', 'rationale', 'files']) &&
      features.has(maintenance.feature) && nonemptyText(maintenance.rationale),
      'Invalid contract maintenance declaration');
    const maintenancePaths = Object.keys(maintenance.files ?? {});
    check(maintenancePaths.length > 0 &&
      sameSet(maintenancePaths, changedImplementation.filter((path) => path !== contractIndexPath)),
      'Contract maintenance must cover exactly the changed transport maintenance files');
    const aliases = maintenancePaths.filter(path => nodeAliases.has(path));
    if (aliases.length) {
      check(sameSet(kinds, ['contract']) && maintenance.feature === '001-fe-wechat-runtime-transport',
        'Node aliases require an independent FE-001 contract sync');
      const previous = JSON.parse(committedFile(root, base, manifestPath('contract')));
      validateNodeAliasSync(previous, verifySnapshot(root, 'contract', { base }), aliases,
        path => [committedFile(root, base, path), exactCheckoutFile(root, 'HEAD', path)]);
    }
    if (maintenancePaths.includes(reviewReader)) {
      check(sameSet(kinds, ['contract']) && maintenance.feature === '001-fe-wechat-runtime-transport',
        'Review compatibility requires an independent FE-001 contract sync');
      validateReviewReaderSync({
        previous: JSON.parse(committedFile(root, base, manifestPath('contract'))),
        current: verifySnapshot(root, 'contract', { base }), changed, owners: baseOwnership.owners[reviewReader],
        before: sha256(committedFile(root, base, reviewReader)),
        after: sha256(exactCheckoutFile(root, 'HEAD', reviewReader)),
      });
      validateAuditAdmission(root, reviewOwner, path => committedFile(root, base, path).toString('utf8'));
      aliases.push(reviewReader);
    }
    validateTransportMaintenanceFiles(root, base, maintenance.feature, maintenance.files, baseOwnership, aliases);
  }
  for (const kind of kinds) {
    const previous = JSON.parse(git(root, 'show', `${base}:${manifestPath(kind)}`));
    const current = verifySnapshot(root, kind, { base });
    const scope = impact.snapshots[kind];
    const delta = paths[kind].filter((path) => changed.includes(path));
    check(delta.length && changed.includes(manifestPath(kind)) &&
      scope.previous === previous.sourceCommit && scope.next === current.sourceCommit &&
      scope.previous !== scope.next && sameSet(scope.files, delta), `Invalid ${kind} sync impact`);
    check(typeof scope.rationale === 'string' && scope.rationale.trim().length > 0, `Missing ${kind} downstream analysis`);
    const dependentSpecs = changed.filter((path) => /^specs\/.*\.md$/.test(path) ||
      (kind === 'contract' && (changed.includes(contractIndexPath) || Boolean(maintenance)) && /^specs\/[^/]+\/audit1\.json$/.test(path)));
    check(sameSet(scope.changedSpecArtifacts, dependentSpecs), `Unreconciled ${kind} downstream artifacts`);
    for (const path of dependentSpecs) check(existsSync(join(root, path)), `Missing downstream artifact: ${path}`);
  }
  return { kinds, contractMaintenance: maintenance };
}

function validateContractIndexScope(root, base, changed, kinds, owners, contractMaintenance) {
  const syncFiles = [
    ...PATHS.contract, manifestPath('contract'), syncImpactPath, contractIndexPath, contractCountTestPath,
    ...Object.keys(contractMaintenance?.files ?? {}),
  ];
  if (kinds.includes('authority')) {
    const { authority, contract } = readJson(root, syncImpactPath).snapshots;
    check(authority.next === contract.next, 'Paired Authority and contract sync requires the same upstream source commit');
    syncFiles.push(...authority.files, manifestPath('authority'), authorityImpactPath);
  }
  const downstream = changed.filter((path) => !syncFiles.includes(path));
  check(downstream.every((path) => {
    const [directory, feature, name, ...extra] = path.split('/');
    return directory === 'specs' && owners.includes(feature) &&
      (planningFiles.includes(name) || name === 'audit1.json') &&
      !extra.length && committedMode(root, base, path) === '100644';
  }), 'Transport index refresh requires controlled sync scope');

  for (const feature of owners) {
    const folder = `specs/${feature}/`;
    const plan = folder + 'plan.md';
    if (downstream.includes(plan)) {
      const before = committedFile(root, base, plan).toString('utf8');
      const after = committedFile(root, 'HEAD', plan).toString('utf8');
      check(['ALLOW', 'FORBID'].every((rule) => sameSet(planPaths(after, rule), planPaths(before, rule))),
        `Contract sync cannot change Plan path permissions: ${feature}`);
    }
    const auditPlanningFiles = planningFiles.filter((name) => name !== 'tasks.md');
    const changedPlanning = planningFiles.some((name) => downstream.includes(folder + name));
    const changedAuditPlanning = auditPlanningFiles.some((name) => downstream.includes(folder + name));
    if (downstream.includes(folder + 'audit1.json')) {
      check(changedPlanning, `Contract sync Audit 1 renewal requires changed planning artifacts: ${feature}`);
      validateAuditAdmission(root, feature, (path) => committedFile(root, 'HEAD', path).toString('utf8'));
    } else if (changedAuditPlanning && committedMode(root, base, folder + 'audit1.json')) {
      throw new Error(`Contract sync planning changes require Audit 1 renewal: ${feature}`);
    } else if (contractMaintenance?.feature === feature && committedMode(root, base, folder + 'audit1.json')) {
      validateAuditAdmission(root, feature, (path) => committedFile(root, base, path).toString('utf8'));
    }
  }
  if (contractMaintenance && !downstream.includes(`specs/${contractMaintenance.feature}/audit1.json`)) {
    validateAuditAdmission(root, contractMaintenance.feature, (path) => {
      check(committedMode(root, base, path) === '100644', `Missing Audit 1 base artifact: ${path}`);
      return committedFile(root, base, path).toString('utf8');
    });
  }
}

function contractCounts(document) {
  let operationCount = 0;
  let jsonCount = 0;
  let contentlessCount = 0;
  for (const [path, item] of Object.entries(document.paths)) {
    for (const [, operation] of contractPathOperations(path, item)) {
      operationCount += 1;
      for (const response of Object.values(operation.responses)) {
        if (response.content === undefined) {
          contentlessCount += 1;
        } else {
          check(sameSet(Object.keys(response.content), ['application/json']),
            'Transport count test requires application/json or no response content');
          jsonCount += 1;
        }
      }
    }
  }
  return { operationCount, jsonCount, contentlessCount };
}

function contractCountLiterals(document) {
  const { operationCount, jsonCount, contentlessCount } = contractCounts(document);
  return `operationCount: ${operationCount}, jsonCount: ${jsonCount}, contentlessCount: ${contentlessCount},`;
}

const countAssertionPattern = /^  expect\(\{ operationCount, jsonCount, contentlessCount \}\)\.toEqual\(\{\n    (operationCount: \d+, jsonCount: \d+, contentlessCount: \d+,)\n  \}\);$/gm;

function validateContractCountTest(root, base, baseDocument, candidateDocument) {
  const baseCounts = contractCountLiterals(baseDocument);
  const candidateCounts = contractCountLiterals(candidateDocument);
  // Latin-1 preserves every input byte while replacing the ASCII assertion literals.
  const before = committedFile(root, base, contractCountTestPath).toString('latin1');
  const matches = [...before.matchAll(countAssertionPattern)];
  check(matches.length === 1 && matches[0][1] === baseCounts, 'Base transport count assertion differs from OpenAPI');
  const expected = before.replace(countAssertionPattern, (match) => match.replace(baseCounts, candidateCounts));
  const after = committedFile(root, 'HEAD', contractCountTestPath);
  check(after.equals(Buffer.from(expected, 'latin1')), 'Candidate transport count test differs from its count-only OpenAPI update');
}

function validateMaintenanceCountTest(root, base, baseDocument, candidateDocument, { hasBaseTest, fixtureBaseline }) {
  const oldText = hasBaseTest ? committedFile(root, base, contractCountTestPath).toString('utf8') : '';
  const baseText = fixtureBaseline ? fixtureBaseline(oldText, contractCountTestPath) : oldText;
  const afterText = exactCheckoutFile(root, 'HEAD', contractCountTestPath).toString('utf8');
  verifyTransportCountTestAst(
    afterText,
    { base: contractCounts(baseDocument), candidate: contractCounts(candidateDocument) },
    { hasBaseTest, baseText },
  );
}

function validateMaintainedSupportFiles(root, base, paths, fixtureBaseline = (text) => text) {
  const contractTestPath = 'tests/fe-001/contract.test.mjs';
  if (paths.includes(contractTestPath) && committedMode(root, base, contractTestPath)) {
    verifyContractTestPreservation(
      fixtureBaseline(committedFile(root, base, contractTestPath).toString('utf8'), contractTestPath),
      exactCheckoutFile(root, 'HEAD', contractTestPath).toString('utf8'),
    );
  }
  for (const typesPath of [
    'tests/fe-001/pathparams.types.ts',
    'tests/fe-001/contract.types.ts',
    'tests/fe-001/transport-contract.types.ts',
  ]) {
    if (paths.includes(typesPath) && committedMode(root, base, typesPath)) {
      verifyTypeFixturePreservation(
        fixtureBaseline(committedFile(root, base, typesPath).toString('utf8'), typesPath),
        exactCheckoutFile(root, 'HEAD', typesPath).toString('utf8'),
        typesPath,
      );
    }
  }
}

async function runContractGenerator(generatorBytes, document) {
  // Load the self-contained generator from an explicit Git revision outside the checkout.
  const directory = mkdtempSync(join(tmpdir(), 'xiaoshuyin-contract-generator-'));
  try {
    const modulePath = join(directory, contractGeneratorPath);
    mkdirSync(dirname(modulePath), { recursive: true });
    writeFileSync(modulePath, generatorBytes);
    const { generateTransportContract, renderTransportContract } = await import(pathToFileURL(modulePath).href);
    return renderTransportContract(generateTransportContract(document));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

async function validateContractIndexSync(root, base, changed, { kinds, contractMaintenance }, ownership) {
  if (!kinds.includes('contract')) return [];
  const indexChanged = changed.includes(contractIndexPath);
  const indexInBase = Boolean(committedMode(root, base, contractIndexPath));
  if (!indexInBase && !indexChanged) return [];
  const owner = registeredOwner(ownership, contractIndexPath);
  check(indexInBase && owner && ownership.owners[owner].length,
    'Contract sync requires an existing owned transport index in the base');
  if (indexChanged || contractMaintenance) {
    validateContractIndexScope(root, base, changed, kinds, ownership.owners[owner], contractMaintenance);
  }

  // The ordinary sync checks read the checkout. Bind those bytes to the exact candidate.
  const hasCountTest = Boolean(committedMode(root, base, contractCountTestPath));
  const candidatePaths = new Set([
    ...PATHS.contract, manifestPath('contract'), syncImpactPath, contractIndexPath, ...(hasCountTest ? [contractCountTestPath] : []),
    ...Object.keys(contractMaintenance?.files ?? {}),
    ...(indexChanged ? changed : []),
  ]);
  for (const path of candidatePaths) {
    const bytes = committedFile(root, 'HEAD', path);
    const checkout = join(root, path);
    check(lstatSync(checkout).isFile() && bytes.equals(readFileSync(checkout)),
      `Contract sync checkout differs from committed candidate: ${path}`);
  }

  const [openapiPath] = PATHS.contract;
  const baseDocument = JSON.parse(committedFile(root, base, openapiPath));
  const candidateDocument = JSON.parse(committedFile(root, 'HEAD', openapiPath));
  const baseIndex = committedFile(root, base, contractIndexPath);
  const candidateIndex = committedFile(root, 'HEAD', contractIndexPath);
  const hasBaseGenerator = Boolean(committedMode(root, base, contractGeneratorPath));

  const expectedBaseIndex = hasBaseGenerator
    ? await runContractGenerator(committedFile(root, base, contractGeneratorPath), baseDocument)
    : renderLegacyContractStatuses(baseDocument);
  check(baseIndex.equals(Buffer.from(expectedBaseIndex)), 'Base transport index differs from its OpenAPI derivation');

  const maintainGenerator = Boolean(contractMaintenance && Object.hasOwn(contractMaintenance.files, contractGeneratorPath));
  const expectedCandidateIndex = maintainGenerator
    ? await runContractGenerator(committedFile(root, 'HEAD', contractGeneratorPath), candidateDocument)
    : (hasBaseGenerator
      ? await runContractGenerator(committedFile(root, base, contractGeneratorPath), candidateDocument)
      : renderLegacyContractStatuses(candidateDocument));
  check(candidateIndex.equals(Buffer.from(expectedCandidateIndex)),
    'Candidate transport index differs from its OpenAPI derivation');

  if (contractMaintenance) {
    verifyTransportMetadataEquivalence(candidateDocument, extractTransportContractMetadata(candidateIndex.toString('utf8')));
  }

  let fixtureBaseline;
  if (contractMaintenance?.feature === '001-fe-wechat-runtime-transport') {
    const sourcePath = manifestPath('contract');
    const previous = JSON.parse(committedFile(root, base, sourcePath));
    const next = JSON.parse(committedFile(root, 'HEAD', sourcePath));
    fixtureBaseline = (text, path) => receiptFixtureBaseline(text, path, previous.sourceCommit, next.sourceCommit,
      [previous, next].map(pin => PATHS.contract.map(path => pin.files.find(entry => entry.sourcePath === path)?.sourceBlob)));
  }

  if (contractMaintenance && Object.hasOwn(contractMaintenance.files, contractCountTestPath)) {
    validateMaintenanceCountTest(root, base, baseDocument, candidateDocument, { hasBaseTest: hasCountTest, fixtureBaseline });
  } else if (hasCountTest || changed.includes(contractCountTestPath)) {
    validateContractCountTest(root, base, baseDocument, candidateDocument);
  }
  if (contractMaintenance) {
    validateMaintainedSupportFiles(root, base, Object.keys(contractMaintenance.files), fixtureBaseline);
  }
  return [
    contractIndexPath,
    contractCountTestPath,
    ...Object.keys(contractMaintenance?.files ?? {}),
  ].filter((path) => changed.includes(path));
}

function validateAuthorityDownstream(root, base, changed) {
  const registry = JSON.parse(git(root, 'show', `${base}:${unitPath}`));
  const units = registry.units.filter(({path}) => changed.includes(path));
  const hasRecord = changed.includes(authorityImpactPath);
  if (!units.length) {
    check(!hasRecord, 'Authority impact record requires a changed Authority file');
    return;
  }
  const ids = new Set(units.map(({id}) => id));
  const dependentSpecs = git(root, 'ls-tree', '-r', '--name-only', '-z', base, '--', 'specs/')
    .split('\0').filter((path) => /^specs\/[^/]+\/spec\.md$/.test(path))
    .filter((path) => authorityRefs(git(root, 'show', `${base}:${path}`)).some(([, id]) => ids.has(id)));
  if (!dependentSpecs.length && !hasRecord) return;
  check(hasRecord, 'Authority impact coverage requires a changed downstream assessment record');
  const record = readJson(root, authorityImpactPath);
  const authority = units.map(({path}) => path).sort().map((path) => [
    path,
    git(root, 'ls-tree', '--object-only', base, '--', path).trim() || null,
    git(root, 'rev-parse', `HEAD:${path}`).trim(),
  ]);
  const impact = sha256(JSON.stringify({base, authority}));
  check(record.repository === REPOSITORY && record.base === base &&
    JSON.stringify(record.authority) === JSON.stringify(authority), 'Authority impact version mismatch');
  check(sameSet(Object.keys(record.specs), dependentSpecs), 'Authority impact coverage must match the baseline Spec references');
  for (const spec of dependentSpecs) {
    const feature = spec.split('/')[1];
    const prefix = `specs/${feature}/`;
    const auditPath = prefix + 'audit1.json';
    const review = record.specs[spec];
    const actualArtifacts = planningFiles.map((name) => prefix + name).filter((path) => changed.includes(path));
    check(typeof review.rationale === 'string' && review.rationale.trim() &&
      typeof review.evidence === 'string' && review.evidence.trim(), `Missing Authority impact review evidence: ${spec}`);
    check(sameSet(review.changedArtifacts, actualArtifacts), `Authority impact planning artifacts mismatch: ${spec}`);
    if (review.disposition === 'unchanged') {
      check(!actualArtifacts.length && !changed.includes(auditPath), `Unchanged Authority impact has planning changes: ${spec}`);
      continue;
    }
    check(review.disposition === 'converged' && actualArtifacts.includes(spec),
      `Authority impact requires converged Spec or reviewed unchanged disposition: ${spec}`);
    for (const path of actualArtifacts) check(existsSync(join(root, path)), `Missing converged planning artifact: ${path}`);
    const oldAudit = git(root, 'ls-tree', '--object-only', base, '--', auditPath).trim();
    if (oldAudit || existsSync(join(root, auditPath))) {
      check(changed.includes(auditPath), `Audit 1 must be renewed for the Authority change: ${feature}`);
      validateAuditAdmission(root, feature, (path) => git(root, 'show', `HEAD:${path}`), impact);
      if (oldAudit) check(
        readJson(root, auditPath).evidence !== JSON.parse(git(root, 'show', `${base}:${auditPath}`)).evidence,
        `Audit 1 renewal requires fresh review evidence: ${feature}`);
    }
  }
}

function exactCheckoutFile(root, revision, path) {
  const committed = committedFile(root, revision, path);
  const checkout = join(root, path);
  check(lstatSync(checkout).isFile() && realpathSync(checkout) === join(realpathSync(root), path) &&
    committed.equals(readFileSync(checkout)), `T023 checkout differs from ${revision}: ${path}`);
  return committed;
}

function exactMediaBlob(root, revision, path) {
  const checkout = join(root, path);
  check(committedMode(root, revision, path) === '100644' && lstatSync(checkout).isFile() &&
    realpathSync(checkout) === join(realpathSync(root), path), `Evidence media must be a regular committed file: ${path}`);
  const blob = git(root, 'rev-parse', `${revision}:${path}`).trim();
  // Compare the Git blob without returning movie payloads over the subprocess pipe.
  check(git(root, 'hash-object', '--no-filters', '--', path).trim() === blob,
    `T023 checkout differs from ${revision}: ${path}`);
  return blob;
}

function validateStreamEvidenceScope(root, {base, changed, completed, binding, paths, remote}) {
  const tasksPath = `specs/${streamFeature}/tasks.md`;
  const task = completed[0];
  check(binding.feature === streamFeature && completed.length === 1 && task.feature === streamFeature &&
    task.id === 'T023' && task.verifyType === 'device' && task.verify === streamEvidence && task.req === streamRequirement,
    'Evidence-only delivery is limited to the frozen FE-001 T023 device task');
  check(changed.every((path) => path === tasksPath || evidenceFiles.includes(path) ||
    (paths.includes(path) && path.startsWith(dirname(streamEvidence) + '/'))), 'T023 evidence-only delivery contains a scope change');
  check(spawnSync('git', ['merge-base', '--is-ancestor', base, 'HEAD'], {cwd: root}).status === 0,
    'T023 evidence-only base must be an ancestor of the candidate');
  if (remote) {
    // The CI event pins the PR base. Independently reject an event or manual invocation after main advances.
    const upstreamMain = git(root, 'ls-remote', `https://github.com/${REPOSITORY}.git`, 'refs/heads/main').trim();
    check(upstreamMain === `${base}\trefs/heads/main`, 'T023 evidence-only base must be current repository main');
  }
  const before = committedFile(root, base, tasksPath).toString('utf8');
  const after = exactCheckoutFile(root, 'HEAD', tasksPath).toString('utf8');
  const frozen = tasks(before, tasksPath);
  check(frozen.get('T019')?.complete && !frozen.get('T023')?.complete && frozen.get('T023')?.digest === task.digest &&
    after === before.replace(/^- \[ \] T023\b/m, '- [x] T023'), 'T023 requires accepted T019 and only the frozen T023 checkbox may change');
  for (const path of [ownershipPath, provenancePath, unitPath, ...evidenceFiles]) exactCheckoutFile(root, 'HEAD', path);
  for (const name of [...planningFiles.filter((file) => file !== 'tasks.md'), 'audit1.json']) {
    exactCheckoutFile(root, base, dirname(tasksPath) + '/' + name);
  }
  const archives = git(root, 'ls-tree', '-r', '-z', base, '--', 'tests/evidence/').split('\0').filter(Boolean);
  const archiveBlobs = new Set(archives.map((entry) => entry.split('\t', 1)[0].split(' ')[2]));
  for (const path of paths) {
    check(!committedMode(root, base, path), `T023 evidence must be new: ${path}`);
    if (evidenceMedia.test(path)) {
      const blob = exactMediaBlob(root, 'HEAD', path);
      check(!archiveBlobs.has(blob), `T023 current-run media already exists in baseline archives: ${path}`);
    } else {
      exactCheckoutFile(root, 'HEAD', path);
    }
  }
}

function validateStreamBuildInputs(root, base, buildInputs, ownership) {
  const project = JSON.parse(committedFile(root, base, 'project.config.json'));
  const relations = project.setting?.packNpmRelationList;
  check(project.miniprogramRoot === nativeApp && project.compileType === 'miniprogram' &&
    project.setting?.packNpmManually === true && Array.isArray(relations) && relations.length === 1 &&
    relations[0]?.packageJsonPath === './package.json' && relations[0]?.miniprogramNpmDistDir === './apps/miniprogram' &&
    Array.isArray(project.packOptions?.include) && project.packOptions.include.length === 0 &&
    !committedMode(root, base, 'project.private.config.json'), 'T023 build inputs do not cover this native project configuration');
  const appTree = git(root, 'ls-tree', '-r', '--name-only', '-z', base, '--', nativeApp).split('\0').filter(Boolean);
  check(appTree.includes(nativeApp + 'app.json'), 'T023 native app tree is missing app.json');
  const ownedInputs = [...appTree, 'project.config.json', 'package.json', 'bun.lock', streamFixture];
  const inputs = [...ownedInputs, '.node-version', 'tsconfig.json', ...PATHS.contract, manifestPath('contract')];
  check(buildInputs && sameSet(Object.keys(buildInputs), inputs), 'Incomplete T023 build input manifest');
  for (const path of ownedInputs) {
    const owner = registeredOwner(ownership, path);
    check(owner && (path.startsWith(nativeApp) || ownership.owners[owner].includes(streamFeature)),
      `Unowned T023 build input: ${path}`);
  }
  for (const path of inputs) {
    const current = exactCheckoutFile(root, 'HEAD', path);
    check(current.equals(committedFile(root, base, path)) && buildInputs[path] === sha256(current),
      `Stale T023 build input: ${path}`);
  }
}

function validateStreamCases(root, base, run, buildInputs) {
  const fail = (condition) => check(condition, 'Invalid T023 supporting stream case provenance');
  fail(run.cases && sameSet(Object.keys(run.cases), Object.keys(streamCases)));
  const seen = new Set([run.requestId]);
  let archive;
  if (Object.values(run.cases).some((proof) => proof?.source === 'baseline')) {
    const proof = run.caseArchive;
    fail(typeof proof?.path === 'string' && proof.path.startsWith(dirname(streamEvidence) + '/') &&
      proof.path.endsWith('/' + streamArchiveName) && !proof.path.split('/').includes('..') &&
      nonemptyText(proof.applicability));
    const bytes = exactCheckoutFile(root, base, proof.path);
    archive = JSON.parse(bytes);
    fail(proof.sha256 === sha256(bytes) && typeof proof.sourceHead === 'string' && /^[a-f0-9]{40}$/.test(proof.sourceHead) &&
      proof.path.startsWith(`${dirname(streamEvidence)}/candidate-${proof.sourceHead.slice(0, 8)}/`) &&
      proof.sourceHead === archive.sourceHead && archive.type === 'device' && archive.task === 'T023' &&
      archive.result === 'PARTIAL' && archive.fixture?.sourceCommit === proof.sourceHead &&
      archive.fixture.sourceSha256 === buildInputs[streamFixture] && Array.isArray(archive.attempts) && Array.isArray(archive.artifacts) && archive.artifacts.length > 0);
    check(spawnSync('git', ['merge-base', '--is-ancestor', proof.sourceHead, base], {cwd: root}).status === 0,
      'T023 supporting source head must be preserved in main history');
    const earlierInputs = git(root, 'ls-tree', '-r', '--name-only', '-z', proof.sourceHead, '--', nativeApp).split('\0').filter(Boolean);
    check(sameSet(earlierInputs, Object.keys(buildInputs).filter((path) => path.startsWith(nativeApp))) &&
      Object.entries(buildInputs).every(([path, hash]) => {
        const previous = sha256(committedFile(root, proof.sourceHead, path));
        // Preserve only the known sampling-only delta from the actual archived device build.
        return previous === hash || (path === sampledStreamSource && proof.sourceHead === sampledStreamArchive.sourceHead &&
          previous === sampledStreamArchive.before && hash === sampledStreamArchive.after);
      }), 'T023 supporting cases have incompatible build inputs');
    for (const artifact of archive.artifacts) {
      fail(typeof artifact?.file === 'string' && /^[a-zA-Z0-9._-]+$/.test(artifact.file) && evidenceMedia.test(artifact.file));
      const path = dirname(proof.path) + '/' + artifact.file;
      exactMediaBlob(root, base, path);
      fail(sha256(readFileSync(join(root, path))) === artifact.sha256 && matchesEvidenceMediaFormat(join(root, path)));
    }
  } else {
    fail(run.caseArchive === undefined);
  }
  for (const [name, label] of Object.entries(streamCases)) {
    const proof = run.cases[name];
    fail(proof?.result === 'PASS' && streamRequestId(proof.requestId) && !seen.has(proof.requestId));
    seen.add(proof.requestId);
    if (proof.source === 'baseline') {
      fail(archive.attempts.some((attempt) => Array.isArray(attempt?.results) &&
        attempt.results.some((item) => item?.name === label && item.requestId === proof.requestId && item.pass === true)));
    } else {
      fail(proof.source === 'current');
    }
  }
}

function validateStreamTimeline(run, media) {
  const fail = (condition) => check(condition, 'Invalid T023 same-request physical-device timeline');
  fail(run && ['ios', 'android', 'harmonyos'].includes(run.platform) &&
    ['model', 'os', 'wechat', 'sdk', 'devTools'].every((key) => nonemptyText(run[key])) && run.build === 'clean-preview' &&
    run.fixture?.source === streamFixture && nonemptyText(run.fixture.identity) && nonemptyText(run.fixture.approval) &&
    sameSet(run.media, media) && media.length > 0);
  const {requestId, initialNetwork, firstMs, lastMs, chunkCount, change, terminalMs, terminal,
    bytes, expectedBytes, payloadMatches, partialMatches, priorChange} = run;
  const time = (ms) => Number.isSafeInteger(ms) && ms >= 0;
  const count = (value) => Number.isSafeInteger(value) && value > 0;
  const networks = ['wifi', '2g', '3g', '4g', '5g', 'none'];
  fail(streamRequestId(requestId) && networks.includes(initialNetwork) && time(firstMs) && time(lastMs) &&
    time(terminalMs) && firstMs <= lastMs && lastMs <= terminalMs && count(chunkCount) &&
    (chunkCount > 1 || firstMs === lastMs) && count(bytes) && count(expectedBytes) && chunkCount <= bytes &&
    typeof payloadMatches === 'boolean' && typeof partialMatches === 'boolean');
  fail(change?.requestId === requestId && time(change.atMs) && firstMs < change.atMs && change.atMs < terminalMs &&
    networks.includes(change.from) && networks.includes(change.to) && change.from !== change.to);
  fail(priorChange === undefined ? initialNetwork !== 'none' && change.from === initialNetwork :
    priorChange?.requestId === requestId && priorChange.source === 'wx.onNetworkStatusChange' &&
    priorChange.from === initialNetwork && priorChange.to === change.from && priorChange.from !== priorChange.to &&
    time(priorChange.atMs) && priorChange.atMs <= firstMs);
  fail(change.source === 'wx.onNetworkStatusChange' ? change.sampledFromMs === undefined :
    change.source === 'wx.getNetworkType' && time(change.sampledFromMs) && firstMs < change.sampledFromMs &&
    change.sampledFromMs <= change.atMs && change.atMs - change.sampledFromMs <= 500);
  const complete = terminal?.kind === 'response' && terminal.status === 200 && payloadMatches && !partialMatches &&
    bytes === expectedBytes && change.atMs < lastMs;
  const offline = terminal?.kind === 'failure' && terminal.reason === 'offline' && !payloadMatches && partialMatches &&
    bytes < expectedBytes;
  fail(complete || offline);
}

function validateAcceptanceEvidence(root, record, {base, paths, binding, id, taskOnly, ownership}) {
  const fail = (condition) => check(condition, `Invalid or stale acceptance evidence: ${id}`);
  const text = nonemptyText;
  const candidatePaths = paths.filter((path) => !path.startsWith('tests/evidence/'));
  fail(record.base === base && record.candidateFiles && !Array.isArray(record.candidateFiles) && (taskOnly || candidatePaths.length > 0) &&
    sameSet(Object.keys(record.candidateFiles), candidatePaths) &&
    candidatePaths.every((path) => record.candidateFiles[path] === binding.files[path]));
  const units = readJson(root, unitPath).units;
  fail(Array.isArray(record.design) && record.design.length > 0 && record.design.every((entry) => {
    const unit = units.find(({id}) => id === entry.unit);
    if (!unit || !text(entry.selector)) return false;
    const bytes = readFileSync(join(root, unit.path));
    return entry.sha256 === sha256(bytes) && bytes.toString().includes(entry.selector);
  }));
  fail(text(record.observedAt) && Number.isFinite(Date.parse(record.observedAt)) && text(record.environment));
  fail(Array.isArray(record.operations) && record.operations.length > 0 && record.operations.every((operation) =>
    text(operation.action) && text(operation.expected) && text(operation.actual)));
  fail(Array.isArray(record.artifacts) &&
    record.artifacts.every((artifact) => typeof artifact?.path === 'string' &&
      /^tests\/evidence\/[a-zA-Z0-9._/-]+\.[a-z0-9]+$/.test(artifact.path) &&
      (evidenceMedia.test(artifact.path) || /\.(txt|log)$/.test(artifact.path)) &&
      !artifact.path.split('/').includes('..') && paths.includes(artifact.path) &&
      artifact.sha256 === binding.files[artifact.path]));
  const media = record.artifacts.filter(({path}) => evidenceMedia.test(path));
  check(record.type === 'manual' || media.length > 0,
    `Invalid or stale acceptance evidence: ${id} ${record.type} verification requires an image or video artifact`);
  for (const {path} of media) {
    check(matchesEvidenceMediaFormat(join(root, path)),
      `Invalid or stale acceptance evidence: ${id} ${path} does not match the declared media format`);
  }
  fail(Array.isArray(record.defects) && record.defects.every((defect) => text(defect.description) &&
    typeof defect.blocking === 'boolean' && !defect.blocking));
  fail(Array.isArray(record.unverified) && record.unverified.length === 0);
  if (taskOnly) {
    fail(record.design.some(({unit, selector}) => unit === 'V1-TECHNICAL' && selector === streamRequirement));
    const designPaths = record.design.map(({unit}) => units.find(({id}) => id === unit).path);
    for (const path of designPaths) exactCheckoutFile(root, base, path);
    fail(sameSet(record.artifacts.map(({path}) => path), paths.filter((path) => path !== streamEvidence)));
    validateStreamBuildInputs(root, base, record.buildInputs, ownership);
    validateStreamTimeline(record.deviceRun, media.map(({path}) => path));
    validateStreamCases(root, base, record.deviceRun, record.buildInputs);
  }
  // These are provenance/coverage checks. Independent Audit 2 judges actual media,
  // operations and experience against Exact Head; JSON cannot establish reality.
}

async function validateDelivery(root, base, changed, features, ownership, validatedSyncPaths, remote, syncKinds = []) {
  const implementation = changed.filter((path) => isImplementation(path) &&
    !validatedSyncPaths.includes(path));
  const [bindingPath, evidencePath] = evidenceFiles;
  for (const path of changed.filter((path) => /^specs\/.*\/(spec|plan|tasks)\.md$/.test(path))) {
    check(existsSync(join(root, path)), `Removed governed Spec artifact: ${path}`);
  }
  const completed = [];
  for (const [feature, { records }] of features) {
    const path = `specs/${feature}/tasks.md`;
    if (!changed.includes(path)) continue;
    const hasOld = spawnSync('git', ['cat-file', '-e', `${base}:${path}`], { cwd: root }).status === 0;
    const previous = hasOld ? tasks(git(root, 'show', `${base}:${path}`), path) : new Map();
    for (const [id, oldTask] of previous) {
      if (oldTask.complete) check(records.get(id)?.complete && records.get(id).digest === oldTask.digest, `Frozen completed task changed: ${feature}/${id}`);
    }
    for (const [id, task] of records) {
      if (task.complete && !previous.get(id)?.complete) completed.push({ feature, id, ...task });
    }
  }
  if (!implementation.length && !completed.length) {
    check(!changed.includes(bindingPath) && !changed.includes(evidencePath), 'Changed binding or evidence without current implementation');
    return;
  }
  if (implementation.length && !completed.length && changed.includes(bindingPath)) {
    const candidateBinding = readJson(root, bindingPath);
    if (candidateBinding?.kind === 'transport-maintenance') {
      check(syncKinds.length === 0, 'Use contract sync maintenance during upstream contract syncs');
      check(!changed.includes(ownershipPath) && !changed.includes(provenancePath) && !changed.includes(evidencePath),
        'Transport maintenance cannot change registries or task evidence');
      check(candidateBinding.repository === REPOSITORY && features.has(candidateBinding.feature) &&
        nonemptyText(candidateBinding.rationale) && sameSet(Object.keys(candidateBinding.files ?? {}), implementation),
      'Invalid transport maintenance binding');
      const protectedPaths = changed.filter((path) => !isImplementation(path) && path !== bindingPath);
      check(protectedPaths.length === 0, 'Implementation cannot change frozen Spec, plan, governance, CI or unrelated files');
      validateAuditAdmission(root, candidateBinding.feature, (path) => {
        check(spawnSync('git', ['cat-file', '-e', `${base}:${path}`], { cwd: root }).status === 0,
          `Missing Audit 1 base artifact: ${path}`);
        return git(root, 'show', `${base}:${path}`);
      });
      const maintainedFeature = features.get(candidateBinding.feature);
      check(!maintainedFeature.commonGap && (!maintainedFeature.contractGap || maintainedFeature.groups.size),
        `Contract gap blocks implementation: ${candidateBinding.feature}`);
      validateTransportMaintenanceFiles(root, base, candidateBinding.feature, candidateBinding.files, ownership);
      if (changed.includes(contractIndexPath) || changed.includes(contractGeneratorPath) || changed.includes(contractCountTestPath)) {
        const [openapiPath] = PATHS.contract;
        const document = JSON.parse(exactCheckoutFile(root, 'HEAD', openapiPath));
        if (changed.includes(contractIndexPath) || changed.includes(contractGeneratorPath)) {
          const indexBytes = exactCheckoutFile(root, 'HEAD', contractIndexPath);
          const hasGenerator = Boolean(committedMode(root, 'HEAD', contractGeneratorPath));
          const expectedIndex = hasGenerator
            ? await runContractGenerator(exactCheckoutFile(root, 'HEAD', contractGeneratorPath), document)
            : renderLegacyContractStatuses(document);
          check(indexBytes.equals(Buffer.from(expectedIndex)),
            'Maintained transport index differs from its OpenAPI derivation');
          verifyTransportMetadataEquivalence(document, extractTransportContractMetadata(indexBytes.toString('utf8')));
        }
        if (changed.includes(contractCountTestPath)) {
          validateMaintenanceCountTest(root, base, document, document, {
            hasBaseTest: Boolean(committedMode(root, base, contractCountTestPath)),
          });
        }
      }
      validateMaintainedSupportFiles(root, base, changed);
      return;
    }
  }
  check(implementation.length && completed.length, 'Implementation requires newly completed tasks and concrete evidence');
  check(!changed.includes(ownershipPath) && !changed.includes(provenancePath), 'Registry admission and implementation require separate PRs');
  check(changed.includes(bindingPath) && changed.includes(evidencePath), 'Missing current Change Binding or Task Evidence');
  const binding = readJson(root, bindingPath);
  const evidence = readJson(root, evidencePath);
  if (binding.kind === 'multi-slice') {
    validateMultiSliceDelivery(root, {base, changed, features, ownership, implementation, completed, binding, evidence, syncKinds});
    return;
  }
  const paths = Object.keys(binding.files);
  check(binding.repository === REPOSITORY && features.has(binding.feature) && sameSet(paths, implementation), 'Invalid Change Binding');
  const featurePath = `specs/${binding.feature}/`;
  const protectedPaths = changed.filter((path) => !isImplementation(path) && !evidenceFiles.includes(path));
  check(protectedPaths.every((path) => path === featurePath + 'tasks.md'),
    'Implementation cannot change frozen Spec, plan, governance, CI or unrelated files');
  const taskOnly = binding.kind === streamEvidenceKind;
  if (taskOnly) validateStreamEvidenceScope(root, {base, changed, completed, binding, paths, remote});
  const bindingDigest = sha256(readFileSync(join(root, bindingPath)));
  const activeOperations = validateSliceDelivery(root,
    {base, features, ownership, binding, evidence, completed, paths, taskOnly, bindingDigest});
  if (binding.feature !== streamFeature && activeOperations.size && paths.every((path) =>
    !['shared', 'governance'].includes(pathClass(path)) &&
    !path.startsWith('packages/') && !path.startsWith('apps/miniprogram/transport/') &&
    !/^apps\/miniprogram\/app\./.test(path) && !path.endsWith('.d.ts') &&
    ownership.owners[registeredOwner(ownership, path)].length === 1)) {
    return activeOperations;
  }
}

function validateMultiSliceDelivery(root, {base, changed, features, ownership, implementation, completed, binding, evidence, syncKinds}) {
  check(!syncKinds.length, 'Multi-Slice implementation requires a separate contract and Authority sync');
  check(binding.repository === REPOSITORY && evidence.repository === REPOSITORY &&
    evidence.kind === binding.kind && evidence.base === base &&
    evidence.binding === sha256(readFileSync(join(root, evidenceFiles[0]))),
    'Multi-Slice evidence belongs to a different candidate/base');
  const slices = Object.keys(binding.slices ?? {});
  check(slices.length >= 2 && slices.every((slice) => features.has(slice)) &&
    sameSet(slices, [...new Set(completed.map(({feature}) => feature))]) &&
    sameSet(slices, Object.keys(evidence.slices ?? {})), 'Invalid Multi-Slice feature coverage');
  check(completed.every(({verifyType}) => verifyType === 'test'),
    'Multi-Slice delivery requires automated tasks; other evidence follows its existing delivery gate');
  const protectedPaths = changed.filter((path) => !isImplementation(path) && !evidenceFiles.includes(path));
  check(protectedPaths.every((path) => slices.some((slice) => path === `specs/${slice}/tasks.md`)),
    'Implementation cannot change frozen Spec, plan, governance, CI or unrelated files');
  const batches = slices.map((feature) => {
    const sliceBinding = binding.slices[feature];
    const paths = Object.keys(sliceBinding.files ?? {});
    check(paths.length > 0, `Empty Multi-Slice implementation: ${feature}`);
    return {binding: {...sliceBinding, feature}, evidence: evidence.slices[feature],
      completed: completed.filter((task) => task.feature === feature), paths};
  });
  const covered = batches.flatMap(({paths}) => paths);
  check(covered.length === new Set(covered).size && sameSet(covered, implementation),
    'Multi-Slice implementation paths must form an exact partition');
  for (const batch of batches) {
    for (const path of batch.paths) exactCheckoutFile(root, 'HEAD', path);
    validateSliceDelivery(root, {base, features, ownership, ...batch, taskOnly: false});
  }
}

function validateSliceDelivery(root, {base, features, ownership, binding, evidence, completed, paths, taskOnly, bindingDigest}) {
  validateAuditAdmission(root, binding.feature, (path) => {
    check(spawnSync('git', ['cat-file', '-e', `${base}:${path}`], { cwd: root }).status === 0, `Missing Audit 1 base artifact: ${path}`);
    return git(root, 'show', `${base}:${path}`);
  });
  const feature = features.get(binding.feature);
  check(!feature.commonGap && (!feature.contractGap || feature.groups.size),
    `Contract gap blocks implementation: ${binding.feature}`);
  const activeOperations = new Set();
  check(taskOnly || binding.kind === (paths.some((path) => pathClass(path) === 'shared') ? 'shared-engineering' : 'implementation'), 'Invalid Change Binding kind');
  for (const path of paths) {
    const owner = registeredOwner(ownership, path);
    check(owner && ownership.owners[owner].includes(binding.feature), `Unauthorized implementation path: ${path}`);
    check(feature.allowed.some((prefix) => pathMatches(path, prefix)) &&
      !feature.forbidden.some((prefix) => pathMatches(path, prefix)), `Path outside the frozen Plan: ${path}`);
    if (feature.groups.size) {
      if (path.startsWith('tests/evidence/') && evidenceMedia.test(path)) exactMediaBlob(root, 'HEAD', path);
      else exactCheckoutFile(root, 'HEAD', path);
    }
    check(existsSync(join(root, path)) && binding.files[path] === sha256(readFileSync(join(root, path))), `Change Binding content mismatch: ${path}`);
  }
  if (bindingDigest) {
    check(evidence.repository === REPOSITORY && evidence.feature === binding.feature &&
      evidence.base === base && evidence.binding === bindingDigest &&
      completed.every((task) => task.feature === binding.feature), 'Task Evidence belongs to a different candidate/base');
  }
  check(sameSet(Object.keys(evidence.tasks), completed.map(({ id }) => id)), 'Task Evidence must cover exactly the current completed tasks');
  const evidencedPaths = new Set();
  for (const { id, digest, verifyType, verify } of completed) {
    const proof = evidence.tasks[id];
    const group = feature.groups.get(id);
    if (group) {
      check(!group.gaps.length, `Contract gap blocks implementation of blocked task group: ${id} ${group.gaps.join(', ')}`);
      check(proof.files.every((path) => group.paths.some((prefix) => pathMatches(path, prefix))),
        `Task Evidence outside the admitted task group: ${id}`);
      for (const operation of group.operations) activeOperations.add(operation);
    }
    check(proof.taskDigest === digest && paths.includes(verify) && proof.files.includes(verify) &&
      proof.files.every((path) => paths.includes(path)), `Invalid or historical Task Evidence: ${id}`);
    if (verifyType !== 'test') {
      const verification = readJson(root, verify);
      check(verification.type === verifyType && verification.result === 'PASS' &&
        typeof verification.reference === 'string' && verification.reference.trim(),
      `Invalid ${verifyType} verification evidence: ${id}`);
      if (verification.head !== undefined) {
        check(/^[a-f0-9]{40}$/.test(verification.head), `Invalid verification evidence head: ${id}`);
      }
      if (verification.version !== undefined) {
        check(typeof verification.version === 'string' && verification.version.trim(),
          `Invalid verification evidence version: ${id}`);
      }
      validateAcceptanceEvidence(root, verification, {base, paths, binding, id, taskOnly, ownership});
    }
    for (const path of proof.files) evidencedPaths.add(path);
  }
  check(sameSet([...evidencedPaths], paths), 'Uncovered implementation changes');
  return activeOperations;
}

export async function validateGovernance(root, { base, repository, remote = false, verifyPinnedRemote = false, verifiedTarget } = {}) {
  if (repository !== undefined) check(repository === REPOSITORY, `Wrong repository: ${repository}`);
  if (!repository) check(git(root, 'remote', 'get-url', 'origin').trim() === `https://github.com/${REPOSITORY}.git`, 'Wrong repository origin');
  const authority = verifySnapshot(root, 'authority', { base });
  const authorityPaths = authority.files.map(({sourcePath}) => sourcePath);
  const contract = verifySnapshot(root, 'contract');
  check(lstatSync(join(root, 'tsconfig.json')).isFile(), 'Static verification config must be a regular file');
  const staticConfig = readJson(root, 'tsconfig.json');
  check(!Object.hasOwn(staticConfig, 'extends') && !Object.hasOwn(staticConfig, 'references'),
    'Static verification config must be self-contained');
  const registry = readJson(root, unitPath);
  const imported = registry.units.filter(({ owner }) => owner === 'imported');
  const frontend = registry.units.filter(({ owner }) => owner === 'frontend');
  const units = new Map(registry.units.filter(({path}) => existsSync(join(root, path))).map(({ id, path }) => [id, path]));
  const registeredPaths = registry.units.map(({path}) => path);
  check(registry.schemaVersion === 1 && registry.units.length === new Set(registry.units.map(({id}) => id)).size &&
    registry.units.length === new Set(registeredPaths).size &&
    imported.length + frontend.length === registry.units.length &&
    PATHS.authority.every((path) => imported.some((unit) => unit.path === path)) &&
    imported.every(({path}) => PATHS.authority.includes(path) ||
      (isAdditionalAuthority(path) &&
       (!existsSync(join(root, path)) || authorityPaths.includes(path)))) &&
    frontend.length === 3 && frontend.every(({id, path}) => /^Docs\/frontend\/engineering\/[^/]+\.md$/.test(path) && units.has(id)), 'Invalid Authority Unit Registry');
  const features = validateSpecs(root, units);
  const citedUnits = new Set([...features.values()].flatMap((feature) => feature.refs.map(([, unit]) => unit)));
  const dependencies = {
    authorityUnits: new Set(registry.units.filter(({id, owner}) => owner === 'imported' && citedUnits.has(id))
      .map(({path}) => path)),
    operations: new Set([...features.values()].flatMap((feature) => [...feature.operations])),
  };
  const verifyPairFreshness = async (contractOperations) => {
    const snapshot = verifiedTarget === undefined ? undefined : await resolveVerifiedUpstream(verifiedTarget);
    const results = await Promise.all([
      verifyFreshness(authority, 'authority', { root, dependencies, snapshot }),
      verifyFreshness(contract, 'contract', {
        root, snapshot, dependencies: contractOperations
          ? {...dependencies, operations: contractOperations, taskScoped: true}
          : dependencies,
      }),
    ]);
    for (const result of results) {
      if (result.status === 'CURRENT_WITH_UNRELATED_DRIFT') {
        console.warn(`Freshness notice: unrelated upstream drift in ${result.unrelated.join(', ')}; no sync required`);
      }
    }
  };
  const ownership = readJson(root, ownershipPath);
  const provenance = readJson(root, provenancePath);
  for (const [path, registry] of [[ownershipPath, ownership], [provenancePath, provenance]]) {
    check(registry.schemaVersion === 1 && registry.repository === REPOSITORY, `Invalid registry identity: ${path}`);
  }
  for (const [path, owners] of Object.entries(ownership.owners)) {
    check(isImplementation(path) && !path.includes('..') && owners.length && owners.every((owner) => features.has(owner)), `Invalid ownership registration: ${path}`);
  }
  check(provenance.mode === 'git-history-and-current-delta' && sameSet(provenance.evidenceFiles, evidenceFiles), 'Invalid task provenance policy');
  if (base) {
    check(/^[a-f0-9]{40}$/.test(base), 'Governance base must be an exact commit SHA');
    const changed = git(root, 'diff', '--no-renames', '--name-only', '-z', base, 'HEAD').split('\0').filter(Boolean);
    const stray = changed.find((path) =>
      !registeredPaths.includes(path) && !PATHS.contract.includes(path) && pathClass(path) === 'unknown');
    check(!stray, `Unexpected Authority/contract path or unclassified change: ${stray}`);
    if (changed.includes('tsconfig.json') && spawnSync('git', ['cat-file', '-e', `${base}:tsconfig.json`], { cwd: root }).status === 0) {
      const related = changed.every((path) => path === 'tsconfig.json' ||
        frontend.some((unit) => unit.path === path) || pathClass(path) === 'planning' ||
        path === authorityImpactPath || path === engineeringApproval);
      check(related, 'tsconfig.json may only accompany directly related engineering Authority and planning changes');
    }
    if (changed.includes('package.json') && spawnSync('git', ['cat-file', '-e', `${base}:package.json`], { cwd: root }).status === 0) {
      const previous = JSON.parse(git(root, 'show', `${base}:package.json`));
      const current = readJson(root, 'package.json');
      check(previous.devDependencies?.typescript === current.devDependencies?.typescript ||
        changed.every((path) => path === 'package.json' || path === 'bun.lock'),
        'TypeScript version changes require a separate tooling PR');
      const protectedScripts = ['authority:check', 'contract:check', 'governance:check', 'verify-all', 'typecheck', 'test']
        .flatMap((name) => [name, `pre${name}`, `post${name}`]);
      const touched = protectedScripts.filter((name) => previous.scripts?.[name] !== current.scripts?.[name]);
      if (touched.length) {
        check(changed.every((path) => path === 'package.json' || pathClass(path) === 'governance') &&
          !changed.some((path) => evidenceFiles.includes(path) || path === ownershipPath),
        'Protected verification script requires governance change');
        for (const name of protectedScripts) {
          for (const manifest of [previous, current]) {
            if (manifest.scripts) delete manifest.scripts[name];
          }
        }
        check(JSON.stringify(previous) === JSON.stringify(current), 'Verification entry-point changes cannot include shared package edits');
        changed.splice(changed.indexOf('package.json'), 1);
      }
    }
    const bootstrapping = spawnSync('git', ['cat-file', '-e', `${base}:${unitPath}`], { cwd: root }).status !== 0;
    if (bootstrapping) {
      check(!features.size && !changed.some((path) => pathClass(path) === 'implementation'), 'Bootstrap cannot admit production changes or features');
      check(authority.sourceCommit === contract.sourceCommit && sameSet(authorityPaths, PATHS.authority) &&
        imported.length === PATHS.authority.length, 'Bootstrap authority differs from the locked baseline');
      if (remote) await Promise.all([verifyRemote(authority, 'authority'), verifyRemote(contract, 'contract')]);
    } else {
      if (changed.includes(unitPath)) {
        const prior = JSON.parse(git(root, 'show', `${base}:${unitPath}`));
        const added = registry.units.filter(({id}) => !prior.units.some((unit) => unit.id === id));
        check(changed.length === 1 && added.length > 0 &&
          prior.units.every((old) => registry.units.some((unit) => JSON.stringify(unit) === JSON.stringify(old))) &&
          added.every(({owner, path, decision}) => owner === 'imported' && !existsSync(join(root, path)) &&
            typeof decision === 'string' && decision.trim()),
        'Authority admission requires a separate reviewed registry-only change');
      }
      const localChanges = frontend.filter(({path}) => changed.includes(path));
      const approvalChanged = changed.includes(engineeringApproval);
      if (localChanges.length) {
        check(changed.every((path) => localChanges.some(({path: unit}) => unit === path) ||
          pathClass(path) === 'planning' || path === authorityImpactPath ||
          path === engineeringApproval || path === 'tsconfig.json'),
        'Frontend engineering Authority requires a separate controlled change');
        const approval = approvalChanged
          ? readJson(root, engineeringApproval)
          : (spawnSync('git', ['cat-file', '-e', `${base}:${engineeringApproval}`], { cwd: root }).status === 0
            ? JSON.parse(git(root, 'show', `${base}:${engineeringApproval}`)) : undefined);
        check(approval, 'Missing frontend engineering Authority approval');
        check(approval.repository === REPOSITORY && typeof approval.decision === 'string' && approval.decision.trim() &&
          sameSet(Object.keys(approval.files ?? {}), localChanges.map(({path}) => path)) &&
          localChanges.every(({path}) => approval.files[path]?.before === sha256(git(root, 'show', `${base}:${path}`)) &&
            approval.files[path]?.after === sha256(readFileSync(join(root, path)))),
        'Invalid frontend engineering Authority approval');
      }
      if (approvalChanged) {
        const approval = readJson(root, engineeringApproval);
        const paths = Object.keys(approval.files ?? {});
        check(approval.repository === REPOSITORY && typeof approval.decision === 'string' && approval.decision.trim() &&
          paths.length > 0 && paths.every((path) => frontend.some((unit) => unit.path === path)) &&
          paths.every((path) => /^[a-f0-9]{64}$/.test(approval.files[path].before) &&
            /^[a-f0-9]{64}$/.test(approval.files[path].after) &&
            approval.files[path].before !== approval.files[path].after),
        'Invalid frontend engineering Authority approval');
        if (localChanges.length) {
          check(sameSet(paths, localChanges.map(({path}) => path)),
            'Frontend engineering Authority approval must cover exactly the changed Authority files');
        } else {
          check(changed.length === 1, 'An engineering Authority approval without document changes must remain its own PR');
          for (const path of paths) {
            check(spawnSync('git', ['cat-file', '-e', `${base}:${path}`], { cwd: root }).status === 0 &&
              approval.files[path].before === sha256(git(root, 'show', `${base}:${path}`)),
            'Approval before-content must match the base Authority');
          }
        }
      }
      const baseOwnership = JSON.parse(git(root, 'show', `${base}:${ownershipPath}`));
      const syncInfo = validateSync(root, base, changed, authorityPaths, baseOwnership, features);
      const validatedSyncPaths = await validateContractIndexSync(root, base, changed, syncInfo, baseOwnership);
      validateAuthorityDownstream(root, base, changed);
      const activeOperations = await validateDelivery(
        root, base, changed, features, baseOwnership, validatedSyncPaths, remote, syncInfo.kinds);
      if (remote) {
        const remoteKinds = verifyPinnedRemote ? ['authority', 'contract'] : syncInfo.kinds;
        await Promise.all(remoteKinds.map((kind) => verifyRemote(kind === 'authority' ? authority : contract, kind)));
        if (syncInfo.kinds.length || changed.some((path) => isImplementation(path) || pathClass(path) === 'planning')) {
          await verifyPairFreshness(syncInfo.kinds.length ? undefined : activeOperations);
        }
      }
    }
  }
  if (remote && !base) {
    await Promise.all([verifyRemote(authority, 'authority'), verifyRemote(contract, 'contract')]);
    await verifyPairFreshness();
  }
  return features.size;
}

export const INTEGRATION_BRANCH = 'integration/dot-v1';
const sha = (value) => typeof value === 'string' && /^[0-9a-f]{40}$/.test(value) && !/^0{40}$/.test(value);

// One binding for all matrix jobs. A same-head run for another PR/target is not evidence for this one.
export async function bindWorkflowEvent(root, env, event, getCommit) {
  check(env.GITHUB_REPOSITORY === REPOSITORY && event?.repository?.full_name === REPOSITORY,
    'Wrong workflow repository');
  const prEvent = env.GITHUB_EVENT_NAME === 'pull_request';
  check(prEvent || env.GITHUB_EVENT_NAME === 'push', 'Unsupported workflow event');
  const pr = event.pull_request;
  const target = prEvent ? env.GITHUB_BASE_REF : env.GITHUB_REF?.replace(/^refs\/heads\//, '');
  check(target === 'main' || target === INTEGRATION_BRANCH, 'Unsupported verification target');
  const ref = 'refs/heads/' + target;
  const head = git(root, 'rev-parse', 'HEAD').trim();
  if (prEvent) {
    check(pr?.base?.repo?.full_name === REPOSITORY && pr.base.ref === target && sha(pr.base.sha) &&
      pr.head?.sha === head && sha(env.GITHUB_SHA) && Number.isSafeInteger(event.number) && event.number > 0 &&
      event.number === pr.number && env.GITHUB_REF === 'refs/pull/' + event.number + '/merge', 'Invalid pull request context');
  } else {
    check(event.ref === ref && env.GITHUB_REF === ref && event.after === head && env.GITHUB_SHA === head, 'Invalid push context');
  }
  // Keep main's original PR base and per-command push semantics, including the existing
  // resolveGovernanceBase(main push) check and T023's independent current-main source anchor.
  if (target === 'main') return {target, base: prEvent ? pr.base.sha : ''};
  let base;
  if (prEvent) {
    check(pr.head?.repo?.full_name === REPOSITORY && typeof pr.head.ref === 'string' && pr.head.ref.length > 0 &&
      env.GITHUB_HEAD_REF === pr.head.ref, 'Expected a same-repository PR head');
    base = pr.base.sha;
  } else {
    check(event.created === false && event.deleted === false && event.forced === false,
      'Integration push cannot create, delete, or force-update its ref');
    base = event.before;
  }
  check(sha(base) && base !== head && spawnSync('git', ['merge-base','--is-ancestor',base,head], {cwd: root}).status === 0,
    'Integration event base must be a distinct ancestor of the checkout');
  if (prEvent) {
    // SHA-only checkout need not contain GitHub's synthetic merge. Fetch that immutable commit,
    // not the latest merge ref: a later synchronize event may already have replaced it.
    const commit = await getCommit(env.GITHUB_SHA);
    const tree = git(root, 'rev-parse', 'HEAD^{tree}').trim();
    check(commit?.sha === env.GITHUB_SHA && Array.isArray(commit.parents) && commit.parents.length === 2 &&
      commit.parents[0]?.sha === base && commit.parents[1]?.sha === head && commit.tree?.sha === tree,
      'Event merge SHA, parents or tree do not match the checked-out PR candidate');
  }
  return {target, base};
}

export function resolveGovernanceBase(root, env = process.env) {
  if (env.GOVERNANCE_BASE) return env.GOVERNANCE_BASE;
  if (env.GITHUB_EVENT_NAME !== 'push' || env.GITHUB_REF !== 'refs/heads/main' || !env.GITHUB_EVENT_PATH) {
    return undefined;
  }
  const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8'));
  const head = git(root, 'rev-parse', 'HEAD').trim();
  check(event?.ref === 'refs/heads/main' && /^[a-f0-9]{40}$/.test(event?.before ?? '') &&
    !/^0{40}$/.test(event.before) && event?.after === head && event.before !== head,
  'Invalid GitHub push governance event payload');
  check(spawnSync('git', ['merge-base', '--is-ancestor', event.before, head], { cwd: root }).status === 0,
  'GitHub push governance base must be an ancestor of HEAD');
  return event.before;
}

export async function verifiedFreshnessTarget(root, env = process.env) {
  if (env.GITHUB_ACTIONS !== 'true' && !env.GITHUB_EVENT_NAME && !env.GITHUB_EVENT_PATH && !env.GITHUB_REF) return 'main';
  check(env.GITHUB_ACTIONS === 'true' && env.GITHUB_EVENT_PATH, 'Missing trusted workflow context for freshness');
  const {githubGet} = await import('./check-ruleset.mjs');
  const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8'));
  const {target, base} = await bindWorkflowEvent(root, env, event, sha => githubGet('/git/commits/' + sha));
  check((env.GOVERNANCE_BASE ?? '') === base, 'Verified workflow base and freshness base disagree');
  return target;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const count = await validateGovernance(process.cwd(), {
    repository: process.env.GITHUB_REPOSITORY,
    base: resolveGovernanceBase(process.cwd(), process.env),
    remote: process.argv.includes('--remote'),
    verifyPinnedRemote: true,
    verifiedTarget: process.argv.includes('--remote') ? await verifiedFreshnessTarget(process.cwd()) : undefined,
  });
  console.log(`Spec Governance PASS (${count} registered slices)`);
}
