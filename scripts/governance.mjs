import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PATHS, isAdditionalAuthority, manifestPath, verifyRemote, verifySnapshot, verifyFreshness } from './upstream.mjs';

import { engineeringApproval, pathClass, planningFiles, validateAuditAdmission } from './governance-policy.mjs';

export const REPOSITORY = 'pyxm1618/xiaoshuyin-frontend';
const ownershipPath = '.specify/implementation-ownership.json';
const provenancePath = '.specify/task-provenance-registry.json';
const evidenceFiles = ['.specify/change-binding.json', '.specify/task-evidence.json'];
const authorityImpactPath = '.specify/authority-downstream-impact.json';
const authorityRefs = (spec) => [...spec.matchAll(/^\[AUTH:([A-Z0-9-]+)\] (.+)$/gm)];
const unitPath = '.specify/authority-unit-registry.json';
const featureSyntax = /^\d{3,}-fe-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const verificationTypes = new Set(['test', 'device', 'visual', 'manual']);
const canonicalBusinessUnits = new Set(['PRODUCT', 'ARCHITECTURE', 'V1-PRODUCT', 'V1-TECHNICAL']);
const canonicalBusinessSelector = /^(?:U\d{2}|V1-[CDX]\d{2}|A\d{4}|010\d{2}[A-F]?)\b/;
const isImplementation = (path) => ['implementation', 'shared'].includes(pathClass(path));
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const readJson = (root, path) => JSON.parse(readFileSync(join(root, path), 'utf8'));

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function git(root, ...args) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  check(result.status === 0, `git ${args.join(' ')}: ${result.stderr || result.error?.message}`);
  return result.stdout;
}

function sameSet(actual, expected) {
  return Array.isArray(actual) && actual.length === expected.length &&
    new Set(actual).size === actual.length && expected.every((entry) => actual.includes(entry));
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
    const taskPath = join(root, folder, 'tasks.md');
    if (existsSync(plan)) {
      const planText = readFileSync(plan, 'utf8');
      sections(planText, ['Upstream Traceability', 'Constitution Check', 'Scope Contract', 'Verification Plan', 'STOP Conditions'], plan);
      allowed = [...planText.matchAll(/^\[ALLOW\] (.+)$/gm)].map((match) => match[1]);
      forbidden = [...planText.matchAll(/^\[FORBID\] (.+)$/gm)].map((match) => match[1]);
      check(allowed.length && allowed.every(isImplementation), `${plan}: missing valid Allowed Paths`);
    }
    let records = new Map();
    if (existsSync(taskPath)) {
      check(existsSync(plan), `${folder}: tasks require plan`);
      records = tasks(readFileSync(taskPath, 'utf8'), taskPath);
      for (const task of records.values()) check(refs.some(([, , selector]) => selector.trim() === task.req), `${folder}: unbound task requirement ${task.req}`);
    }
    features.set(name, { id, kind, businessSemantics, contractGap: /^\[CONTRACT\] GAP:/m.test(spec),
      records, allowed, forbidden, refs, operations });
  }
  return features;
}

function validateSync(root, base, changed, authorityPaths) {
  const paths = { ...PATHS, authority: authorityPaths };
  const kinds = Object.keys(PATHS).filter((kind) =>
    changed.some((path) => path === manifestPath(kind) || paths[kind].includes(path)));
  const impactPath = '.specify/sync-impact.json';
  check(kinds.length || !changed.includes(impactPath), 'Sync impact requires a changed upstream snapshot');
  if (!kinds.length) return [];
  check(changed.includes(impactPath) && !changed.some(isImplementation), 'Authority/contract changes require a separate controlled sync and impact');
  const impact = readJson(root, impactPath);
  check(impact.repository === REPOSITORY && sameSet(Object.keys(impact.snapshots), kinds), 'Invalid sync impact identity');
  for (const kind of kinds) {
    const previous = JSON.parse(git(root, 'show', `${base}:${manifestPath(kind)}`));
    const current = verifySnapshot(root, kind, { base });
    const scope = impact.snapshots[kind];
    const delta = paths[kind].filter((path) => changed.includes(path));
    check(delta.length && changed.includes(manifestPath(kind)) &&
      scope.previous === previous.sourceCommit && scope.next === current.sourceCommit &&
      scope.previous !== scope.next && sameSet(scope.files, delta), `Invalid ${kind} sync impact`);
    check(typeof scope.rationale === 'string' && scope.rationale.trim().length > 0, `Missing ${kind} downstream analysis`);
    const dependentSpecs = changed.filter((path) => /^specs\/.*\.md$/.test(path));
    check(sameSet(scope.changedSpecArtifacts, dependentSpecs), `Unreconciled ${kind} downstream artifacts`);
    for (const path of dependentSpecs) check(existsSync(join(root, path)), `Missing downstream artifact: ${path}`);
  }
  return kinds;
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

function validateAcceptanceEvidence(root, record, {base, paths, binding, id}) {
  const fail = (condition) => check(condition, `Invalid or stale acceptance evidence: ${id}`);
  const text = (value) => typeof value === 'string' && value.trim().length > 0;
  const candidatePaths = paths.filter((path) => !path.startsWith('tests/evidence/'));
  fail(record.base === base && record.candidateFiles && candidatePaths.length > 0 &&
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
  const imageOrVideo = /\.(png|jpg|jpeg|webp|mp4|mov)$/;
  fail(Array.isArray(record.artifacts) &&
    record.artifacts.every((artifact) => typeof artifact?.path === 'string' &&
      /^tests\/evidence\/[a-zA-Z0-9._/-]+\.[a-z0-9]+$/.test(artifact.path) &&
      (imageOrVideo.test(artifact.path) || /\.(txt|log)$/.test(artifact.path)) &&
      !artifact.path.split('/').includes('..') && paths.includes(artifact.path) &&
      artifact.sha256 === binding.files[artifact.path]));
  check(record.type === 'manual' || record.artifacts.some(({path}) => imageOrVideo.test(path)),
    `Invalid or stale acceptance evidence: ${id} ${record.type} verification requires an image or video artifact`);
  fail(Array.isArray(record.defects) && record.defects.every((defect) => text(defect.description) &&
    typeof defect.blocking === 'boolean' && !defect.blocking));
  fail(Array.isArray(record.unverified) && record.unverified.length === 0);
  // These are provenance/coverage checks. Independent Audit 2 judges actual media,
  // operations and experience against Exact Head; JSON cannot establish reality.
}

function validateDelivery(root, base, changed, features, ownership) {
  const implementation = changed.filter(isImplementation);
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
  check(implementation.length && completed.length, 'Implementation requires newly completed tasks and concrete evidence');
  check(!changed.includes(ownershipPath) && !changed.includes(provenancePath), 'Registry admission and implementation require separate PRs');
  check(changed.includes(bindingPath) && changed.includes(evidencePath), 'Missing current Change Binding or Task Evidence');
  const binding = readJson(root, bindingPath);
  const evidence = readJson(root, evidencePath);
  const paths = Object.keys(binding.files);
  check(binding.repository === REPOSITORY && features.has(binding.feature) && sameSet(paths, implementation), 'Invalid Change Binding');
  validateAuditAdmission(root, binding.feature, (path) => {
    check(spawnSync('git', ['cat-file', '-e', `${base}:${path}`], { cwd: root }).status === 0, `Missing Audit 1 base artifact: ${path}`);
    return git(root, 'show', `${base}:${path}`);
  });
  const feature = features.get(binding.feature);
  check(!feature.contractGap, `Contract gap blocks implementation: ${binding.feature}`);
  const pathMatches = (path, prefix) => path === prefix || (prefix.endsWith('/') && path.startsWith(prefix));
  const featurePath = `specs/${binding.feature}/`;
  const protectedPaths = changed.filter((path) => !isImplementation(path) && !evidenceFiles.includes(path));
  check(protectedPaths.every((path) => path === featurePath + 'tasks.md'),
    'Implementation cannot change frozen Spec, plan, governance, CI or unrelated files');
  check(binding.kind === (paths.some((path) => pathClass(path) === 'shared') ? 'shared-engineering' : 'implementation'), 'Invalid Change Binding kind');
  for (const path of paths) {
    const owner = Object.keys(ownership.owners).filter((prefix) =>
      pathMatches(path, prefix)).sort((a, b) => b.length - a.length)[0];
    check(owner && ownership.owners[owner].includes(binding.feature), `Unauthorized implementation path: ${path}`);
    check(feature.allowed.some((prefix) => pathMatches(path, prefix)) &&
      !feature.forbidden.some((prefix) => pathMatches(path, prefix)), `Path outside the frozen Plan: ${path}`);
    check(existsSync(join(root, path)) && binding.files[path] === sha256(readFileSync(join(root, path))), `Change Binding content mismatch: ${path}`);
  }
  check(evidence.repository === REPOSITORY && evidence.feature === binding.feature &&
    evidence.base === base && evidence.binding === sha256(readFileSync(join(root, bindingPath))) &&
    completed.every((task) => task.feature === binding.feature), 'Task Evidence belongs to a different candidate/base');
  check(sameSet(Object.keys(evidence.tasks), completed.map(({ id }) => id)), 'Task Evidence must cover exactly the current completed tasks');
  const evidencedPaths = new Set();
  for (const { id, digest, verifyType, verify } of completed) {
    const proof = evidence.tasks[id];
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
      validateAcceptanceEvidence(root, verification, {base, paths, binding, id});
    }
    for (const path of proof.files) evidencedPaths.add(path);
  }
  check(sameSet([...evidencedPaths], paths), 'Uncovered implementation changes');
}

export async function validateGovernance(root, { base, repository, remote = false } = {}) {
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
  const verifyPairFreshness = async () => {
    const results = await Promise.all([
      verifyFreshness(authority, 'authority', { dependencies }),
      verifyFreshness(contract, 'contract', { dependencies }),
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
      const sync = validateSync(root, base, changed, authorityPaths);
      validateAuthorityDownstream(root, base, changed);
      if (remote) {
        await Promise.all(sync.map((kind) => verifyRemote(kind === 'authority' ? authority : contract, kind)));
        if (sync.length || changed.some((path) => isImplementation(path) || pathClass(path) === 'planning')) {
          await verifyPairFreshness();
        }
      }
      const baseOwnership = JSON.parse(git(root, 'show', `${base}:${ownershipPath}`));
      validateDelivery(root, base, changed, features, baseOwnership);
    }
  }
  if (remote && !base) {
    await Promise.all([verifyRemote(authority, 'authority'), verifyRemote(contract, 'contract')]);
    await verifyPairFreshness();
  }
  return features.size;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const count = await validateGovernance(process.cwd(), {
    repository: process.env.GITHUB_REPOSITORY,
    base: process.env.GOVERNANCE_BASE || undefined,
    remote: process.argv.includes('--remote'),
  });
  console.log(`Spec Governance PASS (${count} registered slices)`);
}
