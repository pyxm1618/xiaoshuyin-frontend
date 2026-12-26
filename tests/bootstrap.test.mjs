import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  PATHS,
  SOURCE,
  githubGet as upstreamGithubGet,
  githubHeaders as upstreamGithubHeaders,
  verifySnapshot,
  verifyFreshness,
  isAdditionalAuthority,
} from '../scripts/upstream.mjs';
import {
  verifyRuleset,
  githubGet as rulesetGithubGet,
  githubHeaders as rulesetGithubHeaders,
} from '../scripts/check-ruleset.mjs';
import {
  engineeringApproval,
  contractPathOperations,
  pathClass,
  planDigest,
  planningFiles,
  renderLegacyContractStatuses,
  receiptFixtureBaseline,
  verifyContractTestPreservation,
  verifyTransportCountTestAst,
  verifyTransportMetadataEquivalence,
  verifyTypeFixturePreservation,
} from '../scripts/governance-policy.mjs';
import { bindWorkflowEvent, INTEGRATION_BRANCH, discoverApplicationTests, REPOSITORY, resolveGovernanceBase, validateGovernance, validateNodeAliasSync, validateReviewReaderSync } from '../scripts/governance.mjs';
import { verifyApplicationTests } from '../scripts/verify-all.mjs';

const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const feature = '001-fe-fixture';
const folder = `specs/${feature}`;
const fe001Feature = '001-fe-wechat-runtime-transport';
const t023Verification = 'tests/evidence/fe-001/correction-2026-11-29/chunk-device.json';
const chunkSelector = '18.4 微信小程序 Chunked Streaming Contract';
const ownership = '.specify/implementation-ownership.json';
const testPath = 'tests/slice-fixture.test.mjs';
const applicationPath = 'apps/miniprogram/fixture.ts';
const bindingPath = '.specify/change-binding.json';
const evidencePath = '.specify/task-evidence.json';
const productAuthority = 'Docs/V1产品需求.md';
const technicalAuthority = 'Docs/V1技术设计.md';
const engineeringAuthority = 'Docs/frontend/engineering/V1前端工程技术设计.md';
const gitBlob = (bytes) => createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
const taskLine = `T001 Exercised declaration [REQ:V1-C36] [VERIFY:test:${testPath}]`;
// Generated 1×1 PNG for file-binding validation only.
const fixtureImage = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYGAAAAAEAAH2FzhVAAAAAElFTkSuQmCC', 'base64');
// Generated single black frame for MP4 binding validation only.
const fixtureVideo = Buffer.from([
  'AAAAHGZ0eXBpc29tAAACAGlzb21pc28ybXA0MQAAAAhmcmVlAAAAGW1kYXQAAAGzABAHAAABthYFGCPbfgAAAwttb292AAAAbG12',
  'aGQAAAAAAAAAAAAAAAAAAAPoAAAD6AABAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAEAAAAAA',
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAACWnRyYWsAAABcdGtoZAAAAAMAAAAAAAAAAAAAAAEAAAAAAAAD6AAAAAAAAAAA',
  'AAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAEAAAAAAEAAAABAAAAAAACRlZHRzAAAAHGVsc3QAAAAAAAAA',
  'AQAAA+gAAAAAAAEAAAAAAdJtZGlhAAAAIG1kaGQAAAAAAAAAAAAAAAAAAEAAAABAAFXEAAAAAAAtaGRscgAAAAAAAAAAdmlkZQAA',
  'AAAAAAAAAAAAAFZpZGVvSGFuZGxlcgAAAAF9bWluZgAAABR2bWhkAAAAAQAAAAAAAAAAAAAAJGRpbmYAAAAcZHJlZgAAAAAAAAAB',
  'AAAADHVybCAAAAABAAABPXN0YmwAAADZc3RzZAAAAAAAAAABAAAAyW1wNHYAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAEAAQAEgA',
  'AABIAAAAAAAAAAEKTGF2YyBtcGVnNAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY//8AAABPZXNkcwAAAAADgICAPgABAASAgIAwIBEA',
  'AAAAAw1AAAAAiAWAgIAeAAABsAEAAAG1iRMAAAEAAAABIADEjYgADQCEAhRjBoCAgAECAAAAEHBhc3AAAAABAAAAAQAAABRidHJ0',
  'AAAAAAADDUAAAACIAAAAGHN0dHMAAAAAAAAAAQAAAAEAAEAAAAAAHHN0c2MAAAAAAAAAAQAAAAEAAAABAAAAAQAAABRzdHN6AAAA',
  'AAAAABEAAAABAAAAFHN0Y28AAAAAAAAAAQAAACwAAAA9dWR0YQAAADVtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABtZGlyYXBwbAAA',
  'AAAAAAAAAAAAAAhpbHN0',
].join(''), 'base64');

// Generated images and QuickTime black frame for format recognition only.
const fixtureJpeg = Buffer.from([
  '/9j/4AAQSkZJRgABAgAAAQABAAD//gAPTGF2YzYzLjEuMTAxAP/bAEMACAQEBAQEBQUFBQUFBgYGBgYGBgYGBgYGBgcHBwgICAc',
  'HBwYGBwcICAgICQkJCAgICAkJCgoKDAwLCw4ODhERFP/EAEsAAQEAAAAAAAAAAAAAAAAAAAAIAQEAAAAAAAAAAAAAAAAAAAAAEA',
  'EAAAAAAAAAAAAAAAAAAAAAEQEAAAAAAAAAAAAAAAAAAAAA/8AAEQgAEAAQAwEiAAIRAAMRAP/aAAwDAQACEQMRAD8An8AH/9k=',
].join(''), 'base64');
const fixtureWebp = Buffer.from([
  'UklGRhoAAABXRUJQVlA4TA4AAAAvAAAAAAcQEf0PRET/Aw==',
].join(''), 'base64');
const fixtureMov = Buffer.from([
  'AAAAFGZ0eXBxdCAgAAACAHF0ICAAAAAId2lkZQAAABptZGF0AAABswAQBwAAAbYQYFGCPbfvAAADFm1vb3YAAABsbXZoZAAAAAA',
  'AAAAAAAAAAAAAA+gAAAAoAAEAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAA',
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAKCdHJhawAAAFx0a2hkAAAAAwAAAAAAAAAAAAAAAQAAAAAAAAAoAAAAAAAAAAAAAAAAA',
  'AAAAAABAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAQAAAAAAQAAAAEAAAAAAAJGVkdHMAAAAcZWxzdAAAAAAAAAABAAAA',
  'KAAAAAAAAQAAAAAB+m1kaWEAAAAgbWRoZAAAAAAAAAAAAAAAAAAAMgAAAAIAf/8AAAAAAC1oZGxyAAAAAG1obHJ2aWRlAAAAAAA',
  'AAAAAAAAADFZpZGVvSGFuZGxlcgAAAaVtaW5mAAAAFHZtaGQAAAABAAAAAAAAAAAAAAAsaGRscgAAAABkaGxydXJsIAAAAAAAAA',
  'AAAAAAAAtEYXRhSGFuZGxlcgAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAATlzdGJsAAAA1XN0c2QAAAAAA',
  'AAAAQAAAMVtcDR2AAAAAAAAAAEAAAAARkZNUAAAAgAAAAIAABAAEABIAAAASAAAAAAAAAABEkxhdmM2My4xLjEwMSBtcGVnNAAA',
  'AAAAAAAAAAAAAAAAGP//AAAAX2VzZHMAAAAAA4CAgE4AAQAEgICAQCARAAAAAAMNQAAADhAFgICALgAAAbABAAABtYkTAAABAAA',
  'AASAAxI2IAM0AhAIUYwAAAbJMYXZjNjMuMS4xMDEGgICAAQIAAAAQcGFzcAAAAAEAAAABAAAAGHN0dHMAAAAAAAAAAQAAAAEAAA',
  'IAAAAAHHN0c2MAAAAAAAAAAQAAAAEAAAABAAAAAQAAABRzdHN6AAAAAAAAABIAAAABAAAAFHN0Y28AAAAAAAAAAQAAACQAAAAgd',
  'WR0YQAAABipc3dyAAxVxExhdmY2My4xLjEwMQ==',
].join(''), 'base64');
const fixtureFragmentedMp4 = Buffer.from([
  'AAAAHGZ0eXBpc281AAACAGlzbzVpc282bXA0MQAAAyttb292AAAAbG12aGQAAAAAAAAAAAAAAAAAAAPoAAAAAAABAAABAAAA',
  'AAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC',
  'AAACLnRyYWsAAABcdGtoZAAAAAMAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAA',
  'AAEAAAAAAAAAAAAAAAAAAEAAAAAAEAAAABAAAAAAAcptZGlhAAAAIG1kaGQAAAAAAAAAAAAAAAAAADIAAAAAAFXEAAAAAAAt',
  'aGRscgAAAAAAAAAAdmlkZQAAAAAAAAAAAAAAAFZpZGVvSGFuZGxlcgAAAAF1bWluZgAAABR2bWhkAAAAAQAAAAAAAAAAAAAA',
  'JGRpbmYAAAAcZHJlZgAAAAAAAAABAAAADHVybCAAAAABAAABNXN0YmwAAADpc3RzZAAAAAAAAAABAAAA2W1wNHYAAAAAAAAA',
  'AQAAAAAAAAAAAAAAAAAAAAAAEAAQAEgAAABIAAAAAAAAAAESTGF2YzYzLjEuMTAxIG1wZWc0AAAAAAAAAAAAAAAAAAAY//8A',
  'AABfZXNkcwAAAAADgICATgABAASAgIBAIBEAAAAAAw1AAAMNQAWAgIAuAAABsAEAAAG1iRMAAAEAAAABIADEjYgAzQCEAhRj',
  'AAABskxhdmM2My4xLjEwMQaAgIABAgAAABBwYXNwAAAAAQAAAAEAAAAUYnRydAAAAAAAAw1AAAMNQAAAABBzdHRzAAAAAAAA',
  'AAAAAAAQc3RzYwAAAAAAAAAAAAAAFHN0c3oAAAAAAAAAAAAAAAAAAAAQc3RjbwAAAAAAAAAAAAAAKG12ZXgAAAAgdHJleAAA',
  'AAAAAAABAAAAAQAAAAAAAAAAAAAAAAAAAGF1ZHRhAAAAWW1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAG1kaXJhcHBsAAAAAAAA',
  'AAAAAAAALGlsc3QAAAAkqXRvbwAAABxkYXRhAAAAAQAAAABMYXZmNjMuMS4xMDEAAABobW9vZgAAABBtZmhkAAAAAAAAAAEA',
  'AABQdHJhZgAAABx0ZmhkAAIAOAAAAAEAAAIAAAAAEgEBAAAAAAAUdGZkdAEAAAAAAAAAAAAAAAAAABh0cnVuAAAABQAAAAEA',
  'AABwAgAAAAAAABptZGF0AAABswAQBwAAAbYQYFGCPbfvAAAAQ21mcmEAAAArdGZyYQEAAAAAAAABAAAAAAAAAAEAAAAAAAAA',
  'AAAAAAAAAANHAQEBAAAAEG1mcm8AAAAAAAAAQw==',
].join(''), 'base64');

function fixture(t, {
  audit = true,
  applicationFile = applicationPath,
  applicationAllow = 'apps/miniprogram/',
  ownApplication = true,
  shared = false,
  missingPlanArtifact,
  lifecycle = false,
  sliceKind = 'BUSINESS',
  canonicalBusinessRef = true,
  businessSelector = 'V1-C36',
  businessAuthorityUnit = 'V1-TECHNICAL',
  productAuthoritySelectors = ['U01'],
  semantics = sliceKind === 'BUSINESS' ? 'CHANGED' : 'NONE',
  verificationType = 'test',
  verificationPath = verificationType === 'test' ? testPath : `tests/evidence/${verificationType}.json`,
  t023 = false,
  sliceNumber = '001',
  acceptanceArtifacts = verificationType === 'test' ? {} : {'tests/evidence/capture.png': fixtureImage},
} = {}) {
  const feature = t023 ? fe001Feature : `${sliceNumber}-fe-fixture`;
  const folder = `specs/${feature}`;
  const artifactPaths = Object.keys(acceptanceArtifacts);
  const root = mkdtempSync(join(tmpdir(), 'xiaoshuyin-fe-governance-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (path, text) => writeFileSync(join(root, path), text);
  const json = (path, object) => write(path, JSON.stringify(object));
  const read = (path) => readFileSync(join(root, path));
  for (const path of ['.specify', 'packages/generated', folder, 'apps/miniprogram', join(applicationFile, '..'), 'tests']) {
    mkdirSync(join(root, path), { recursive: true });
  }
  write('package.json', readFileSync('package.json'));
  json('tsconfig.json', {
    compilerOptions: {strict: true, exactOptionalPropertyTypes: true, noUncheckedIndexedAccess: true, noEmit: true, types: []},
    include: [PATHS.contract[1], 'apps/miniprogram/**/*.ts'],
  });
  write('specs/README.md', '# Synthetic planning artifacts\n');
  const importedIds = new Map([
    ['Docs/总产品需求.md', 'PRODUCT'],
    ['Docs/总体技术架构.md', 'ARCHITECTURE'],
    [productAuthority, 'V1-PRODUCT'],
    [technicalAuthority, 'V1-TECHNICAL'],
  ]);
  const authorityUnits = [
    ...PATHS.authority.map((path, i) => ({id: importedIds.get(path) ?? `FIXTURE-${i}`, path, owner: 'imported'})),
    {id: 'FE-ENGINEERING', path: engineeringAuthority, owner: 'frontend'},
    {id: 'FE-DELIVERY', path: 'Docs/frontend/engineering/V1前端开发与验收规范.md', owner: 'frontend'},
    {id: 'FE-INTEGRATION', path: 'Docs/frontend/engineering/前后端合同与集成规范.md', owner: 'frontend'},
  ];
  for (const {path} of authorityUnits) {
    mkdirSync(join(root, path, '..'), {recursive: true});
    const text = path === technicalAuthority ? '| V1-C36 | 现有微信小程序为家庭主端，不另建家庭 Web |\n### Phase 1：Common Core 地基'
      : path === productAuthority ? productAuthoritySelectors.map((selector) =>
        `${selector} synthetic canonical product selector`).join('\n')
      : path === engineeringAuthority ? '## 请求、可靠性与隐私\n空态要有服务端证据。' : '# Synthetic Authority';
    write(path, text + '\n' + (t023 && path === technicalAuthority ? `${chunkSelector}\n` : ''));
  }
  json('.specify/authority-unit-registry.json', {schemaVersion: 1, units: authorityUnits});
  const fakeSource = {sourceRepository: SOURCE, sourceCommit: '1'.repeat(40)};
  const snapshotEntry = (path, classification) => ({
    sourcePath: path, destinationPath: path, sourceBlob: gitBlob(read(path)), sha256: digest(read(path)), classification,
  });
  json('.specify/authority-source.json', {...fakeSource, files: PATHS.authority.map((path) =>
    snapshotEntry(path, path.startsWith('Docs/frontend/') ? 'frontend-experience' : 'upstream-authority'))});
  json(PATHS.contract[0], {openapi: '3.1.0', info: {version: '0.0.0-fixture'}, paths: {'/fixture': {get: {}}}});
  write(PATHS.contract[1], 'export interface paths {}\n');
  json('.specify/contract-source.json', {...fakeSource, version: {openapi: '3.1.0', info: '0.0.0-fixture'},
    files: PATHS.contract.map((path) => snapshotEntry(path, 'api-contract'))});
  json(ownership, {schemaVersion: 1, repository: REPOSITORY, owners: {}});
  json('.specify/task-provenance-registry.json', {schemaVersion: 1, repository: REPOSITORY,
    mode: 'git-history-and-current-delta', evidenceFiles: [bindingPath, evidencePath]});
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  git('init');
  const commit = () => {
    git('add', '-A');
    git('-c', 'user.name=Frontend fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '--quiet', '-m', 'Governance self-test fixture');
    return git('rev-parse', 'HEAD');
  };
  const requirement = t023 ? chunkSelector : canonicalBusinessRef ? businessSelector : '请求、可靠性与隐私';
  const upstream = t023 ? `[AUTH:V1-TECHNICAL] ${chunkSelector}\n` :
    canonicalBusinessRef ? `[AUTH:${businessAuthorityUnit}] ${businessSelector}\n` : '';
  const activeTaskLine = `${t023 ? 'T023' : 'T001'} Exercised declaration [REQ:${requirement}] [VERIFY:${verificationType}:${verificationPath}]`;
  const spec = `**Slice**: FE-${sliceNumber}
**Kind**: ${sliceKind}
**Business Semantics**: ${semantics}
${semantics === 'NONE' ? '**Phase**: NOT APPLICABLE' : ''}

## Upstream Traceability
${upstream}${semantics === 'CHANGED' && canonicalBusinessRef ? '[AUTH:V1-PRODUCT] U01\n[AUTH:V1-TECHNICAL] Phase 1：Common Core 地基\n' : ''}[AUTH:FE-ENGINEERING] 请求、可靠性与隐私

## Business Semantics Assessment
Synthetic ${semantics} assessment: governance fixture only; no production claim.

## Backend and Contract Dependencies
[CONTRACT] GET /fixture

## Scope
Fixture

## Non-goals
Production

## Acceptance Scenarios
Fixture

## Acceptance Evidence
Test
`;
  const bootstrapBase = lifecycle ? commit() : undefined;
  write(`${folder}/spec.md`, spec);
  const specified = lifecycle ? commit() : undefined;
  if (lifecycle) write(`${folder}/spec.md`, spec + '\n## Clarifications\nSynthetic clarification frozen.\n');
  const frozen = lifecycle ? commit() : undefined;
  write(`${folder}/plan.md`, `## Upstream Traceability

## Constitution Check

## Scope Contract
[ALLOW] ${applicationAllow}
[ALLOW] ${verificationPath}
${artifactPaths.map((path) => `[ALLOW] ${path}\n`).join('')}[ALLOW] package.json
${t023 ? '[ALLOW] project.config.json\n[ALLOW] bun.lock\n[ALLOW] tests/fe-001/\n' : ''}

## Verification Plan

## STOP Conditions
`);
  write(`${folder}/tasks.md`, (t023 ? `- [x] T019 Synthetic previously accepted [REQ:${chunkSelector}] [VERIFY:test:${testPath}]\n` : '') +
    `- [ ] ${activeTaskLine}\n`);
  write(`${folder}/checklist.md`, '# Captured checklist\n');
  write(`${folder}/analyze.md`, '# Captured cross-artifact analysis\n');
  const analyzed = lifecycle ? commit() : undefined;
  if (audit) json(`${folder}/audit1.json`, { feature, role: 'Plan AI 2', decision: 'PASS', evidence: 'Synthetic audit fixture',
    semanticAssessment: {businessSemantics: semantics, rationale: 'Synthetic reviewed scope', evidence: 'Synthetic Plan AI 2 review'},
    artifacts: Object.fromEntries(planningFiles.map((name) => [name, planDigest(name, read(`${folder}/${name}`).toString())])) });
  if (missingPlanArtifact) rmSync(join(root, folder, missingPlanArtifact));
  const audited = lifecycle ? commit() : undefined;
  const t023BuildFiles = ['apps/miniprogram/app.json', applicationPath, 'project.config.json', 'package.json', 'bun.lock',
    '.node-version', 'tsconfig.json', 'tests/fe-001/probe-server.mjs', ...PATHS.contract, '.specify/contract-source.json'];
  if (t023) {
    json('project.config.json', JSON.parse(readFileSync('project.config.json')));
    json('apps/miniprogram/app.json', {pages: []});
    write(applicationPath, 'export {};\n');
    write('bun.lock', 'Synthetic lock fixture\n');
    write('.node-version', '26.13.0\n');
    mkdirSync(join(root, 'tests/fe-001'));
    write('tests/fe-001/probe-server.mjs', '// Synthetic isolated fixture only\n');
  }
  json(ownership, { schemaVersion: 1, repository: REPOSITORY, owners: {
    ...(ownApplication && {[applicationFile]: [feature]}), [verificationPath]: [feature],
    ...Object.fromEntries(artifactPaths.map((path) => [path, [feature]])), ...(shared && {'package.json': [feature]}),
    ...(t023 && Object.fromEntries(['apps/miniprogram/app.json', 'project.config.json', 'package.json', 'bun.lock',
      'tests/fe-001/probe-server.mjs'].map((path) => [path, [feature]]))) } });
  const base = commit();
  const validate = (options = {}) => validateGovernance(root, { base, repository: REPOSITORY, ...options });
  const delivery = (lawful = true, deliveryBase = base) => {
    const code = lawful ? applicationFile : 'apps/miniprogram/unauthorized.ts';
    write(code, 'export {};\n');
    mkdirSync(join(root, verificationPath, '..'), {recursive: true});
    if (verificationType === 'test') {
      write(verificationPath, 'import { test } from "node:test"; import assert from "node:assert/strict"; test("fixture", () => assert.equal(typeof 1, "number"));\n');
    } else {
      for (const path of artifactPaths) write(path, acceptanceArtifacts[path]);
      json(verificationPath, {
        type: verificationType,
        result: 'PASS',
        reference: `Synthetic ${verificationType} acceptance evidence`,
        base: deliveryBase,
        candidateFiles: {[code]: digest(read(code))},
        design: [{unit: 'FE-ENGINEERING', selector: '请求、可靠性与隐私', sha256: digest(read(engineeringAuthority))}],
        observedAt: '2026-11-26T00:00:00Z',
        environment: 'Synthetic fixture only; never real acceptance',
        operations: [{action: 'Synthetic operation', expected: 'Synthetic expectation', actual: 'Synthetic observation'}],
        artifacts: artifactPaths.map((path) => ({path, sha256: digest(read(path))})),
        defects: [],
        unverified: [],
      });
    }
    write(`${folder}/tasks.md`, read(`${folder}/tasks.md`).toString().replace(/^- \[ \] T001 /m, '- [x] T001 '));
    if (shared) json('package.json', {...JSON.parse(read('package.json')), description: 'Synthetic shared tooling edit'});
    const paths = [code, verificationPath, ...artifactPaths, ...(shared ? ['package.json'] : [])];
    json(bindingPath, { repository: REPOSITORY, feature, kind: shared ? 'shared-engineering' : 'implementation',
      files: Object.fromEntries(paths.map((path) => [path, digest(read(path))])) });
    json(evidencePath, { repository: REPOSITORY, feature, base: deliveryBase, binding: digest(read(bindingPath)),
      tasks: { T001: { taskDigest: digest(activeTaskLine), files: paths } } });
  };
  return { root, write, json, read, spec, activeTaskLine, verificationPath, commit, validate, delivery, base,
    bootstrapBase, specified, frozen, analyzed, audited, git, t023BuildFiles };
}

test('local authority and contract match all listed blobs and versions', () => {
  const {files} = verifySnapshot(process.cwd(), 'authority', {base: process.env.GOVERNANCE_BASE || undefined});
  assert.ok(PATHS.authority.every((path) => files.some(({sourcePath}) => sourcePath === path)));
  assert.equal(verifySnapshot(process.cwd(), 'contract').files.length, 2);
});

test('a valid staged Spec and a fresh authorized implementation both pass', async (t) => {
  const f = fixture(t);
  assert.equal(await f.validate(), 1);
  f.delivery();
  f.commit();
  assert.equal(await f.validate(), 1);
});

test('multi-Slice delivery keeps exact path, task and baseline admission per Slice', async (t) => {
  const first = fixture(t);
  const secondFeature = '002-fe-fixture';
  const secondFolder = `specs/${secondFeature}`;
  const secondCode = 'apps/miniprogram/second-fixture.ts';
  const secondTest = 'tests/second-fixture.test.mjs';
  const second = fixture(t, {sliceNumber: '002', applicationFile: secondCode, verificationPath: secondTest});

  mkdirSync(join(first.root, secondFolder));
  for (const file of [...planningFiles, 'audit1.json']) {
    first.write(`${secondFolder}/${file}`, second.read(`${secondFolder}/${file}`));
  }
  const registry = JSON.parse(first.read(ownership));
  registry.owners[secondCode] = [secondFeature];
  registry.owners[secondTest] = [secondFeature];
  first.json(ownership, registry);
  const base = first.commit();

  first.delivery();
  second.delivery();
  for (const file of [secondCode, secondTest, `${secondFolder}/tasks.md`]) first.write(file, second.read(file));
  const firstBinding = JSON.parse(first.read(bindingPath));
  const secondBinding = JSON.parse(second.read(bindingPath));
  const binding = {repository: REPOSITORY, kind: 'multi-slice', slices: {
    [feature]: {kind: firstBinding.kind, files: firstBinding.files},
    [secondFeature]: {kind: secondBinding.kind, files: secondBinding.files},
  }};
  const evidence = {repository: REPOSITORY, kind: 'multi-slice', base, slices: {
    [feature]: {tasks: JSON.parse(first.read(evidencePath)).tasks},
    [secondFeature]: {tasks: JSON.parse(second.read(evidencePath)).tasks},
  }};
  const verify = () => validateGovernance(first.root, {base, repository: REPOSITORY});
  const submit = (candidateBinding, candidateEvidence) => {
    first.json(bindingPath, candidateBinding);
    first.json(evidencePath, {...candidateEvidence, binding: digest(first.read(bindingPath))});
    first.commit();
  };
  submit(binding, evidence);
  assert.equal(await verify(), 2);

  const missingPath = structuredClone(binding);
  delete missingPath.slices[feature].files[applicationPath];
  submit(missingPath, evidence);
  await assert.rejects(verify(), /exact partition/);

  const duplicate = structuredClone(binding);
  duplicate.slices[secondFeature].files[applicationPath] = binding.slices[feature].files[applicationPath];
  submit(duplicate, evidence);
  await assert.rejects(verify(), /exact partition/);

  const wrongOwner = structuredClone(binding);
  delete wrongOwner.slices[feature].files[applicationPath];
  wrongOwner.slices[secondFeature].files[applicationPath] = binding.slices[feature].files[applicationPath];
  const matchingProof = structuredClone(evidence);
  matchingProof.slices[feature].tasks.T001.files = [testPath];
  matchingProof.slices[secondFeature].tasks.T001.files.push(applicationPath);
  submit(wrongOwner, matchingProof);
  await assert.rejects(verify(), /Unauthorized implementation path/);

  submit(binding, {...evidence, base: first.base});
  await assert.rejects(verify(), /different candidate\/base/);

  const foreignProof = structuredClone(evidence);
  foreignProof.slices[secondFeature].tasks.T001.files.push(applicationPath);
  submit(binding, foreignProof);
  await assert.rejects(verify(), /Invalid or historical Task Evidence/);

  submit(binding, evidence);
  first.write(`${secondFolder}/plan.md`, second.read(`${secondFolder}/plan.md`).toString() + '\n');
  first.commit();
  await assert.rejects(verify(), /frozen Spec, plan, governance, CI/);
});

test('a Spec must cite real Authority', async (t) => {
  const f = fixture(t);
  f.write(`${folder}/spec.md`, f.spec.replace('[AUTH:V1-TECHNICAL] V1-C36', '[AUTH:V1-TECHNICAL] missing selector'));
  f.commit();
  await assert.rejects(f.validate(), /unresolved Authority selector/);
});

test('a BUSINESS Slice requires a canonical upstream product or technical selector', async (t) => {
  const f = fixture(t, {canonicalBusinessRef: false});
  await assert.rejects(f.validate(), /business Slice requires an upstream canonical product\/technical selector/);
});

test('a BUSINESS Slice accepts canonical 010xx child selectors with A-F suffixes', async (t) => {
  const f = fixture(t, {
    businessSelector: '01002A',
    businessAuthorityUnit: 'V1-PRODUCT',
    productAuthoritySelectors: ['U01', '01002A'],
  });
  assert.equal(await f.validate(), 1);
});

test('a BUSINESS Slice rejects unsupported 010xx letter suffixes even if the text exists upstream', async (t) => {
  const f = fixture(t, {
    businessSelector: '01002G',
    businessAuthorityUnit: 'V1-PRODUCT',
    productAuthoritySelectors: ['U01', '01002G'],
  });
  f.write(`${folder}/spec.md`, f.spec.replace('[AUTH:V1-PRODUCT] U01\n', ''));
  await assert.rejects(f.validate(), /business Slice requires an upstream canonical product\/technical selector/);
});

test('an ENGINEERING Slice may rely on frontend engineering Authority without a business selector', async (t) => {
  const f = fixture(t, {sliceKind: 'ENGINEERING', canonicalBusinessRef: false});
  assert.equal(await f.validate(), 1);
});

test('device and visual verification require bound visual media while manual permits logs or no attachments', async (t) => {
  const syntheticLog = 'Synthetic governance fixture log; no device or visual observation.\n';
  const logs = {'tests/evidence/observation.log': syntheticLog, 'tests/evidence/observation.txt': syntheticLog};
  const image = {'tests/evidence/capture.png': fixtureImage};
  // Replacing the optional file type atom with free space preserves video offsets.
  const withoutFileType = (clip) => Buffer.concat([clip.subarray(0, 4), Buffer.from('free'), clip.subarray(8)]);
  const accepted = [
    ['device', image],
    ['device', {'tests/evidence/capture.mp4': fixtureVideo}],
    ['device', {'tests/evidence/fragmented.mp4': fixtureFragmentedMp4}],
    ['device', {'tests/evidence/legacy.mp4': withoutFileType(fixtureVideo)}],
    ['device', {'tests/evidence/capture.jpg': fixtureJpeg}],
    ['device', {'tests/evidence/capture.jpeg': fixtureJpeg}],
    ['device', {'tests/evidence/capture.webp': fixtureWebp}],
    ['device', {'tests/evidence/capture.mov': fixtureMov}],
    ['device', {'tests/evidence/legacy.mov': withoutFileType(fixtureMov)}],
    ['visual', {...image, ...logs}],
    ['manual', logs],
    ['manual', {}],
  ];
  for (const [verificationType, acceptanceArtifacts] of accepted) {
    await t.test(`${verificationType} accepts ${Object.keys(acceptanceArtifacts).join(', ') || 'no attachments'}`, async (t) => {
      const f = fixture(t, {verificationType, acceptanceArtifacts});
      f.delivery();
      f.commit();
      assert.equal(await f.validate(), 1);
    });
  }
  for (const verificationType of ['device', 'visual']) {
    for (const [path, content] of Object.entries(logs)) {
      await t.test(`${verificationType} rejects ${path} alone`, async (t) => {
        const f = fixture(t, {verificationType, acceptanceArtifacts: {[path]: content}});
        f.delivery();
        f.commit();
        await assert.rejects(f.validate(), /requires an image or video artifact/);
      });
    }
  }
  for (const extension of ['png', 'jpg', 'jpeg', 'webp', 'mp4', 'mov']) {
    await t.test(`device rejects a log with a .${extension} suffix even with valid digests`, async (t) => {
      const f = fixture(t, {
        verificationType: 'device',
        acceptanceArtifacts: {[`tests/evidence/observation.${extension}`]: syntheticLog},
      });
      f.delivery();
      f.commit();
      await assert.rejects(f.validate(), /does not match the declared media format/);
    });
  }
  for (const [path, content] of [
    ['tests/evidence/truncated.png', fixtureImage.subarray(0, 8)],
    ['tests/evidence/truncated.mp4', fixtureVideo.subarray(0, 28)],
  ]) {
    await t.test(`visual rejects incomplete or mismatched media at ${path}`, async (t) => {
      const f = fixture(t, {verificationType: 'visual', acceptanceArtifacts: {[path]: content}});
      f.delivery();
      f.commit();
      await assert.rejects(f.validate(), /does not match the declared media format/);
    });
  }
  await t.test('manual rejects a mismatched image format even alongside a valid log', async (t) => {
    const f = fixture(t, {
      verificationType: 'manual',
      acceptanceArtifacts: {...logs, 'tests/evidence/mismatch.jpg': fixtureImage},
    });
    f.delivery();
    f.commit();
    await assert.rejects(f.validate(), /does not match the declared media format/);
  });
  await t.test('visual rejects an unsupported attachment alongside valid media', async (t) => {
    const f = fixture(t, {
      verificationType: 'visual',
      acceptanceArtifacts: {...image, 'tests/evidence/observation.md': '# Synthetic note\n'},
    });
    f.delivery();
    f.commit();
    await assert.rejects(f.validate(), /Invalid or stale acceptance evidence: T001$/);
  });
});

// Synthetic gate fixtures exercise the schema and Git provenance only.
function t023EvidenceFixture(t) {
  const media = 'tests/evidence/fe-001/correction-2026-11-29/current-run.png';
  const taskPath = `specs/${fe001Feature}/tasks.md`;
  const f = fixture(t, {t023: true, sliceKind: 'ENGINEERING', verificationType: 'device',
    verificationPath: t023Verification, acceptanceArtifacts: {[media]: fixtureImage}});
  const stage = (amend = () => {}, base = f.base) => {
    mkdirSync(join(f.root, media, '..'), {recursive: true});
    f.write(media, fixtureImage);
    const paths = [t023Verification, media];
    const buildInputs = Object.fromEntries(f.t023BuildFiles.map((path) => [path, digest(f.read(path))]));
    const record = {
      type: 'device', result: 'PASS', reference: 'Synthetic governance fixture only', base,
      candidateFiles: {}, buildInputs,
      design: [{unit: 'V1-TECHNICAL', selector: chunkSelector, sha256: digest(f.read(technicalAuthority))}],
      observedAt: '2026-11-30T00:00:00Z', environment: 'Synthetic metadata used by a self-test',
      operations: [{action: 'Synthetic operation', expected: 'Synthetic expectation', actual: 'Synthetic observation'}],
      artifacts: [{path: media, sha256: digest(f.read(media))}], defects: [], unverified: [],
      deviceRun: {
        platform: 'ios', model: 'Synthetic fixture data', os: 'Synthetic fixture data',
        wechat: 'Synthetic fixture data', sdk: 'Synthetic fixture data', devTools: 'Synthetic fixture data',
        build: 'clean-preview', fixture: {source: 'tests/fe-001/probe-server.mjs',
          identity: 'Synthetic fixture version', approval: 'Synthetic approval field'},
        cases: Object.fromEntries(['chunked', 'buffered', 'cancelled', 'background', 'disconnected']
          .map((name, index) => [name, {source: 'current', result: 'PASS', requestId: `1764460800000-${index + 2}`}])),
        requestId: '1764460800000-1', initialNetwork: 'wifi', chunkCount: 2,
        firstMs: 100, lastMs: 400, bytes: 48,
        change: {requestId: '1764460800000-1', source: 'wx.getNetworkType', from: 'wifi', to: '4g', sampledFromMs: 200, atMs: 300},
        terminalMs: 500, terminal: {kind: 'response', status: 200},
        expectedBytes: 48, payloadMatches: true, partialMatches: false, media: [media],
      },
    };
    amend(record, paths);
    f.json(t023Verification, record);
    f.write(taskPath, f.read(taskPath).toString().replace('- [ ] T023 ', '- [x] T023 '));
    f.json(bindingPath, {repository: REPOSITORY, feature: fe001Feature, kind: 'evidence-only-t023',
      files: Object.fromEntries(paths.map((path) => [path, digest(f.read(path))]))});
    f.json(evidencePath, {repository: REPOSITORY, feature: fe001Feature, base, binding: digest(f.read(bindingPath)),
      tasks: {T023: {taskDigest: digest(f.activeTaskLine), files: paths}}});
    f.commit();
  };
  return {...f, stage, taskPath, media};
}

test('T023 evidence-only accepts a fully bound current baseline and same-request physical-device timeline', async (t) => {
  const f = t023EvidenceFixture(t);
  f.stage();
  assert.equal(await f.validate(), 1);
});

test('T023 binds a current media file above the Git subprocess output limit', async (t) => {
  const f = t023EvidenceFixture(t);
  f.stage((record) => {
    const largeFixture = Buffer.concat([fixtureImage, Buffer.alloc(17 * 1024 * 1024)]);
    f.write(f.media, largeFixture);
    record.artifacts[0].sha256 = digest(largeFixture);
  });
  assert.equal(await f.validate(), 1);
});

test('T023 also accepts a native event followed by an independently classified offline failure', async (t) => {
  const f = t023EvidenceFixture(t);
  f.stage(({deviceRun: run}) => {
    run.priorChange = {requestId: run.requestId, source: 'wx.onNetworkStatusChange', from: 'wifi', to: '4g', atMs: 40};
    run.change = {requestId: run.requestId, source: 'wx.onNetworkStatusChange', from: '4g', to: 'none', atMs: 300};
    Object.assign(run, {lastMs: 100, chunkCount: 1, bytes: 24, payloadMatches: false, partialMatches: true,
      terminal: {kind: 'failure', reason: 'offline'}, terminalMs: 30001});
  });
  assert.equal(await f.validate(), 1);
});

test('T023 rejects omitted, stale and undeclared app or fixture build inputs', async (t) => {
  for (const [label, amend, error] of [
    ['caller chooses a subset', ({buildInputs}) => delete buildInputs[applicationPath], /Incomplete T023 build input manifest/],
    ['isolated fixture omitted', ({buildInputs}) => delete buildInputs['tests/fe-001/probe-server.mjs'], /Incomplete T023 build input manifest/],
    ['stale build bytes', ({buildInputs}) => {buildInputs[applicationPath] = '0'.repeat(64);}, /Stale T023 build input/],
    ['non-baseline file claimed', ({buildInputs}) => {buildInputs['apps/miniprogram/extra.ts'] = '0'.repeat(64);}, /Incomplete T023 build input manifest/],
  ]) {
    await t.test(label, async (t) => {
      const f = t023EvidenceFixture(t);
      f.stage(amend);
      await assert.rejects(f.validate(), error);
    });
  }
  await t.test('tracked sibling UI outside the submitted manifest', async (t) => {
    const f = t023EvidenceFixture(t);
    f.write('apps/miniprogram/shared.wxss', 'page {}\n');
    const base = f.commit();
    f.stage(undefined, base);
    await assert.rejects(f.validate({base}), /Incomplete T023 build input manifest/);
  });
  await t.test('listed app input lacks registered ownership', async (t) => {
    const f = t023EvidenceFixture(t);
    const input = 'apps/miniprogram/unowned.wxss';
    f.write(input, 'page {}\n');
    const base = f.commit();
    f.t023BuildFiles.push(input);
    f.stage(undefined, base);
    await assert.rejects(f.validate({base}), /Unowned T023 build input/);
  });
});

test('T023 rejects inapplicable or unsupported timelines', async (t) => {
  for (const [label, amend] of [
    ['cross-request change', (run) => {run.change.requestId = '1764460800000-19';}],
    ['unknown native state', (run) => {run.change.to = 'unknown';}],
    ['unchanged native state', (run) => {run.change.to = run.change.from;}],
    ['unsupported initial-to-change continuity', (run) => {run.change.from = '3g';}],
    ['initial offline with no transition to a connected state', (run) => {run.initialNetwork = run.change.from = 'none';}],
    ['simulated change', (run) => {run.change.source = 'simulator';}],
    ['unrecognized device class', (run) => {run.platform = 'devtools';}],
    ['change before first chunk', (run) => {run.change.atMs = 80;}],
    ['change after terminal', (run) => {run.change.atMs = 510;}],
    ['query before first chunk', (run) => {run.change.sampledFromMs = 70;}],
    ['stale query', (run) => Object.assign(run, {terminalMs: 1000, lastMs: 800, change: {...run.change, atMs: 701}})],
    ['no chunks', (run) => {run.chunkCount = 0;}],
    ['no delivery after network change', (run) => {run.lastMs = run.change.atMs;}],
    ['server disconnect presented as network change', (run) => Object.assign(run, {terminal: {kind: 'failure', reason: 'other'},
      payloadMatches: false, partialMatches: true, bytes: 24})],
    ['offline without validated partial data', (run) => Object.assign(run, {terminal: {kind: 'failure', reason: 'offline'},
      payloadMatches: false, partialMatches: false, bytes: 24})],
  ]) {
    await t.test(label, async (t) => {
      const f = t023EvidenceFixture(t);
      f.stage(({deviceRun}) => amend(deviceRun));
      await assert.rejects(f.validate(), /Invalid T023 same-request physical-device timeline/);
    });
  }
});

test('T023 requires a new record, current media bytes and the frozen task', async (t) => {
  await t.test('same historical media bytes with a new filename', async (t) => {
    const f = t023EvidenceFixture(t);
    mkdirSync(join(f.root, 'tests/evidence'), {recursive: true});
    f.write('tests/evidence/old-still.png', fixtureImage);
    const base = f.commit();
    f.stage(undefined, base);
    await assert.rejects(f.validate({base}), /media already exists in baseline archives/);
  });
  await t.test('existing verification JSON cannot be overwritten', async (t) => {
    const f = t023EvidenceFixture(t);
    mkdirSync(join(f.root, t023Verification, '..'), {recursive: true});
    f.json(t023Verification, {result: 'DEFERRED'});
    const base = f.commit();
    f.stage(undefined, base);
    await assert.rejects(f.validate({base}), /T023 evidence must be new/);
  });
  await t.test('fresh binding cannot authorize a code change', async (t) => {
    const f = t023EvidenceFixture(t);
    f.stage((record, paths) => {
      f.write(applicationPath, 'export const codeChange = 0;\n');
      paths.push(applicationPath);
      record.candidateFiles[applicationPath] = digest(f.read(applicationPath));
    });
    await assert.rejects(f.validate(), /T023 evidence-only delivery contains a scope change/);
  });
  await t.test('frozen task changes cannot be masked behind the checkbox', async (t) => {
    const f = t023EvidenceFixture(t);
    f.stage();
    f.write(f.taskPath, f.read(f.taskPath).toString().replace('- [x] T023 ', '- [X] T023 '));
    f.commit();
    await assert.rejects(f.validate(), /only the frozen T023 checkbox may change/);
  });
  await t.test('T023 fixture cannot complete an unaccepted supporting case', async (t) => {
    const f = t023EvidenceFixture(t);
    f.stage(({deviceRun}) => {deviceRun.cases.background.result = 'DEFERRED';});
    await assert.rejects(f.validate(), /Invalid T023 supporting stream case provenance/);
  });
});

test('T023 can inherit a previously recorded passing case with committed archive and media provenance', async (t) => {
  const f = t023EvidenceFixture(t);
  const sourceHead = f.base;
  const directory = `tests/evidence/fe-001/correction-2026-11-29/candidate-${sourceHead.slice(0, 8)}/device`;
  const path = `${directory}/t023-partial.txt`;
  const archiveImage = 'old-media.jpg';
  const requestId = '1764392400000-1';
  mkdirSync(join(f.root, directory), {recursive: true});
  f.write(`${directory}/${archiveImage}`, fixtureJpeg);
  f.json(path, {sourceHead, type: 'device', task: 'T023', result: 'PARTIAL',
    fixture: {sourceCommit: sourceHead, sourceSha256: digest(f.read('tests/fe-001/probe-server.mjs'))},
    attempts: [{results: [{name: 'chunked stream', pass: true, requestId}]}],
    artifacts: [{file: archiveImage, sha256: digest(fixtureJpeg)}]});
  const base = f.commit();
  f.stage(({deviceRun}) => {
    deviceRun.caseArchive = {path, sha256: digest(f.read(path)), sourceHead, applicability: 'Synthetic source applicability for test'};
    deviceRun.cases.chunked = {source: 'baseline', requestId, result: 'PASS'};
  }, base);
  assert.equal(await f.validate({base}), 1);
  f.stage(({deviceRun}) => {
    deviceRun.caseArchive = {path, sha256: digest(f.read(path)), sourceHead, applicability: 'Synthetic source applicability for test'};
    deviceRun.cases.chunked = {source: 'baseline', requestId: '1764392400000-19', result: 'PASS'};
  }, base);
  await assert.rejects(f.validate({base}), /Invalid T023 supporting stream case provenance/);
});

test('non-test verification evidence must record an accepted result and reference', async (t) => {
  const f = fixture(t, {verificationType: 'device'});
  f.delivery();
  f.json(f.verificationPath, {type: 'device', result: 'FAIL', reference: 'Synthetic failed device check'});
  const binding = JSON.parse(f.read(bindingPath));
  binding.files[f.verificationPath] = digest(f.read(f.verificationPath));
  f.json(bindingPath, binding);
  const evidence = JSON.parse(f.read(evidencePath));
  evidence.binding = digest(f.read(bindingPath));
  f.json(evidencePath, evidence);
  f.commit();
  await assert.rejects(f.validate(), /Invalid device verification evidence/);
});

test('modified authority or manifest without matching hashes fails', async (t) => {
  const f = fixture(t);
  f.write(PATHS.authority[0], 'external replacement');
  f.commit();
  await assert.rejects(f.validate(), /Manifest content mismatch/);
});

test('the imported Authority cannot be adopted by changing just its manifest', async (t) => {
  const f = fixture(t);
  const path = PATHS.authority[0];
  const bytes = Buffer.from('unauthorized replacement');
  f.write(path, bytes);
  const manifest = JSON.parse(f.read('.specify/authority-source.json'));
  const entry = manifest.files.find(({ destinationPath }) => destinationPath === path);
  entry.sha256 = digest(bytes);
  entry.sourceBlob = createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
  f.json('.specify/authority-source.json', manifest);
  f.commit();
  await assert.rejects(f.validate(), /controlled sync/);
});

const indexPath = 'apps/miniprogram/transport/contract-statuses.ts';
const generatorPath = 'tests/fe-001/generate-transport-contract.mjs';
const countTestPath = 'tests/fe-001/transport-contract.test.mjs';
const fixtureBaseCounts = 'operationCount: 1, jsonCount: 0, contentlessCount: 1,';
const fixtureNextCounts = 'operationCount: 2, jsonCount: 1, contentlessCount: 2,';
const fixtureCountTest = `test('响应合同', () => {
  expect(expandMetadata(metadata), label).toEqual(original);
  expect({ operationCount, jsonCount, contentlessCount }).toEqual({
    ${fixtureBaseCounts}
  });
});
`;

function contractIndexFixture(t, {
  owned = true,
  baseIndex = true,
  render = renderLegacyContractStatuses,
  generator,
  baseSuffix = '',
  countTest,
  sameCounts = false,
} = {}) {
  const f = fixture(t);
  const [openapiPath] = PATHS.contract;
  const contractManifestPath = '.specify/contract-source.json';
  const impactPath = '.specify/sync-impact.json';
  const contract = JSON.parse(f.read(openapiPath));
  contract.paths['/fixture'].get.responses = {'200': {description: 'ok'}};
  const contractManifest = JSON.parse(f.read(contractManifestPath));
  const previous = contractManifest.sourceCommit;
  const refreshManifest = (commit) => {
    contractManifest.sourceCommit = commit;
    f.json(openapiPath, contract);
    const entry = contractManifest.files.find(({sourcePath}) => sourcePath === openapiPath);
    entry.sha256 = digest(f.read(openapiPath));
    entry.sourceBlob = gitBlob(f.read(openapiPath));
    f.json(contractManifestPath, contractManifest);
  };
  refreshManifest(previous);
  mkdirSync(join(f.root, indexPath, '..'), {recursive: true});
  if (baseIndex) f.write(indexPath, render(contract) + baseSuffix);
  if (generator) {
    mkdirSync(join(f.root, generatorPath, '..'), {recursive: true});
    f.write(generatorPath, generator);
  }
  if (owned) {
    const registry = JSON.parse(f.read(ownership));
    registry.owners['apps/miniprogram/transport/'] = [feature];
    f.json(ownership, registry);
  }
  if (countTest !== undefined) {
    mkdirSync(join(f.root, countTestPath, '..'), {recursive: true});
    f.write(countTestPath, countTest);
  }
  const base = f.commit();
  const writeIndex = () => f.write(indexPath, render(contract));
  const sync = (...changedSpecArtifacts) => {
    const responses = contract.paths['/fixture'].get.responses;
    responses['503'] = {description: 'unavailable'};
    if (sameCounts) {
      delete responses['200'];
    } else {
      const created = {description: 'created'};
      if (countTest !== undefined) created.content = {'application/json': {schema: {type: 'object'}}};
      contract.paths['/new-operation'] = {post: {responses: {'201': created}}};
    }
    const next = '2'.repeat(40);
    refreshManifest(next);
    f.json(impactPath, {repository: REPOSITORY, snapshots: {contract: {
      previous, next, files: [openapiPath], rationale: 'Synthetic upstream operation and status delta',
      changedSpecArtifacts,
    }}});
  };
  return {...f, base, writeIndex, sync, contractManifest, validate: (options) => f.validate({base, ...options})};
}

test('contract-only sync allows owned byte-exact index and count refresh with scoped planning and Audit 1 renewal', async (t) => {
  const f = contractIndexFixture(t, {countTest: fixtureCountTest});
  const specPath = `${folder}/spec.md`;
  const auditPath = `${folder}/audit1.json`;
  f.sync(specPath, auditPath);
  f.writeIndex();
  f.write(countTestPath, fixtureCountTest.replace(fixtureBaseCounts, fixtureNextCounts));
  f.write(specPath, f.spec.replace('[CONTRACT] GET /fixture', '[CONTRACT] GET /fixture\n[CONTRACT] POST /new-operation'));
  const audit = JSON.parse(f.read(auditPath));
  audit.evidence = 'Synthetic independent renewal for the new contract operation';
  f.json(auditPath, audit);
  f.commit();
  await assert.rejects(f.validate(), /Audit 1 planning artifact mismatch/);
  audit.artifacts['spec.md'] = planDigest('spec.md', f.read(specPath).toString());
  f.json(auditPath, audit);
  f.commit();
  assert.equal(await f.validate(), 1);

  const authority = JSON.parse(f.read('.specify/authority-source.json'));
  const [openapiPath] = PATHS.contract;
  const laterContract = JSON.parse(f.read(openapiPath));
  laterContract.paths['/fixture'].get.responses['400'] = {description: 'newly published later'};
  const laterBytes = Buffer.from(JSON.stringify(laterContract));
  let publishedCommit = f.contractManifest.sourceCommit;
  let publishedBlob = f.contractManifest.files[0].sourceBlob;
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.endsWith('/git/ref/heads/main')) {
      return Response.json({ref: 'refs/heads/main', object: {type: 'commit', sha: publishedCommit}});
    }
    if (url.includes('/git/trees/')) {
      return Response.json({truncated: false, tree: [...authority.files, ...f.contractManifest.files].map((file) => ({
        path: file.sourcePath, type: 'blob', mode: '100644',
        sha: file.sourcePath === openapiPath && url.includes(publishedCommit) ? publishedBlob : file.sourceBlob,
      }))});
    }
    if (url.endsWith(`/${publishedCommit}/${openapiPath}`) && publishedCommit !== f.contractManifest.sourceCommit) {
      return new Response(laterBytes);
    }
    return new Response(f.read(decodeURIComponent(url.split(`/${f.contractManifest.sourceCommit}/`)[1])));
  });
  assert.equal(await f.validate({remote: true}), 1);
  publishedBlob = '0'.repeat(40);
  await assert.rejects(f.validate({remote: true}), /Upstream blob mismatch/);
  publishedCommit = '3'.repeat(40);
  publishedBlob = gitBlob(laterBytes);
  await assert.rejects(f.validate({remote: true}), /STALE contract/);
});

test('contract sync admits only the three OpenAPI-derived count literals', async (t) => {
  const f = contractIndexFixture(t, {countTest: fixtureCountTest});
  f.sync();
  f.writeIndex();
  f.write(countTestPath, fixtureCountTest.replace(fixtureBaseCounts, fixtureNextCounts));
  f.commit();
  assert.equal(await f.validate(), 1);
});

test('contract count sync rejects stale counts and all other test-byte changes', async (t) => {
  const f = contractIndexFixture(t, {countTest: fixtureCountTest});
  f.sync();
  f.writeIndex();
  f.commit();
  await assert.rejects(f.validate(), /Candidate transport count test differs/);
  const exact = fixtureCountTest.replace(fixtureBaseCounts, fixtureNextCounts);
  const invalid = [
    exact.replace('operationCount: 2', 'operationCount: 3'),
    exact.replace('jsonCount: 1', 'jsonCount: 0'),
    exact.replace('contentlessCount: 2', 'contentlessCount: 1'),
    exact.replace(/  expect\(\{ operationCount[\s\S]*?  \}\);\n/, ''),
    exact.replace('  expect(expandMetadata(metadata), label).toEqual(original);\n', ''),
    exact.replace('toEqual(original)', 'toEqual(metadata)'),
    Buffer.concat([Buffer.from(exact), Buffer.from([0xff])]),
  ];
  for (const candidate of invalid) {
    f.write(countTestPath, candidate);
    f.commit();
    await assert.rejects(f.validate(), /Candidate transport count test differs/);
  }
  f.write(countTestPath, exact);
  f.commit();
  f.write(countTestPath, exact + '\n');
  await assert.rejects(f.validate(), /checkout differs from committed candidate/);
});

test('contract count sync rejects a missing or inconsistent baseline assertion', async (t) => {
  for (const baseTest of [undefined, fixtureCountTest.replace('jsonCount: 0', 'jsonCount: 1'),
    fixtureCountTest + fixtureCountTest]) {
    const f = contractIndexFixture(t, {countTest: baseTest});
    f.sync();
    f.writeIndex();
    mkdirSync(join(f.root, countTestPath, '..'), {recursive: true});
    f.write(countTestPath, fixtureCountTest.replace(fixtureBaseCounts, fixtureNextCounts));
    f.commit();
    await assert.rejects(f.validate(), /Expected a regular committed file|Base transport count assertion differs/);
  }
});

test('an official response change with equal totals requires byte-identical count test', async (t) => {
  const f = contractIndexFixture(t, {countTest: fixtureCountTest, sameCounts: true});
  f.sync();
  f.writeIndex();
  f.commit();
  assert.equal(await f.validate(), 1);
  f.write(countTestPath, fixtureCountTest.replace(fixtureBaseCounts, fixtureNextCounts));
  f.commit();
  await assert.rejects(f.validate(), /Candidate transport count test differs/);
});

test('a standalone count edit has no contract sync admission', async (t) => {
  const f = contractIndexFixture(t, {countTest: fixtureCountTest});
  f.write(countTestPath, fixtureCountTest.replace(fixtureBaseCounts, fixtureNextCounts));
  f.commit();
  await assert.rejects(f.validate(), /Implementation requires newly completed tasks/);
});

test('an index-only edit still requires normal implementation evidence', async (t) => {
  const f = contractIndexFixture(t);
  f.write(indexPath, Buffer.concat([f.read(indexPath), Buffer.from('\n')]));
  f.commit();
  await assert.rejects(f.validate(), /Implementation requires newly completed tasks/);
});

test('a contract sync rejects an omitted or modified index despite valid snapshot hashes', async (t) => {
  const f = contractIndexFixture(t);
  f.sync();
  f.commit();
  await assert.rejects(f.validate(), /Candidate transport index differs/);
  f.writeIndex();
  f.write(indexPath, Buffer.concat([f.read(indexPath), Buffer.from('// not a derived byte\n')]));
  f.commit();
  await assert.rejects(f.validate(), /Candidate transport index differs/);
  f.writeIndex();
  await assert.rejects(f.validate(), /checkout differs from committed candidate/);
});

test('a contract sync validates the entire prior index against the prior OpenAPI', async (t) => {
  const f = contractIndexFixture(t, {baseSuffix: '// unexpected prior content\n'});
  f.sync();
  f.writeIndex();
  f.commit();
  await assert.rejects(f.validate(), /Base transport index differs/);
});

test('a contract sync cannot admit a new or unowned index', async (t) => {
  for (const options of [{baseIndex: false}, {owned: false}]) {
    const f = contractIndexFixture(t, options);
    f.sync();
    f.writeIndex();
    f.commit();
    await assert.rejects(f.validate(), /existing owned transport index in the base/);
  }
});

test('contract index and count exceptions reject extra implementation, CI, governance, and unregistered planning', async (t) => {
  const f = contractIndexFixture(t, {countTest: fixtureCountTest});
  const allowedHead = f.git('rev-parse', 'HEAD');
  const paths = [applicationPath, generatorPath, 'scripts/governance.mjs', '.github/workflows/ci.yml',
    ownership, bindingPath, evidencePath, `${folder}/review.md`];
  for (const path of paths) {
    f.git('reset', '--hard', allowedHead);
    const extraArtifacts = path.startsWith('specs/') ? [path] : [];
    f.sync(...extraArtifacts);
    f.writeIndex();
    f.write(countTestPath, fixtureCountTest.replace(fixtureBaseCounts, fixtureNextCounts));
    mkdirSync(join(f.root, path, '..'), {recursive: true});
    if (path === ownership) {
      const registry = JSON.parse(f.read(ownership));
      registry.owners['apps/miniprogram/new-owner.ts'] = [feature];
      f.json(ownership, registry);
    } else {
      f.write(path, '// fixture companion edit\n');
    }
    f.commit();
    await assert.rejects(f.validate(), /separate controlled sync|controlled sync scope/);
  }
});

test('contract index sync preserves Plan path permissions and task completion gates', async (t) => {
  const f = contractIndexFixture(t);
  const plan = `${folder}/plan.md`;
  const taskPath = `${folder}/tasks.md`;
  const previousPlan = f.read(plan);
  const previousTasks = f.read(taskPath);
  f.sync(plan);
  f.writeIndex();
  f.write(plan, Buffer.concat([previousPlan, Buffer.from('\n[ALLOW] apps/miniprogram/new-scope.ts\n')]));
  f.commit();
  await assert.rejects(f.validate(), /cannot change Plan path permissions/);
  f.sync(taskPath);
  f.write(plan, previousPlan);
  f.write(taskPath, previousTasks.toString().replace('- [ ]', '- [x]'));
  f.commit();
  await assert.rejects(f.validate(), /Implementation requires newly completed tasks/);
});

test('a previously admitted metadata generator is loaded from the immutable base', async (t) => {
  const render = (document) => `// Synthetic response metadata\n${JSON.stringify(document.paths)}\n`;
  const generator = `import { pathToFileURL } from 'node:url';
const contractPath = new URL('../../packages/generated/openapi.json', import.meta.url);
export const generateTransportContract = (document) => document;
export const renderTransportContract = ${render};
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  throw new Error('The CLI guard must not run: ' + contractPath);
}
`;
  const f = contractIndexFixture(t, {render, generator});
  f.sync();
  f.writeIndex();
  f.commit();
  f.write(generatorPath, 'throw new Error("candidate generator executed");');
  assert.equal(await f.validate(), 1);
  f.commit();
  await assert.rejects(f.validate(), /separate controlled sync/);
});

test('implementation requires a previously owned path', async (t) => {
  const f = fixture(t);
  f.delivery(false);
  f.commit();
  await assert.rejects(f.validate(), /Unauthorized implementation path/);
});

test('Change Binding requires the exact file set', async (t) => {
  const f = fixture(t);
  f.delivery();
  f.json(bindingPath, { repository: REPOSITORY, feature, files: {} });
  f.commit();
  await assert.rejects(f.validate(), /Invalid Change Binding/);
});

test('new task completion requires current evidence', async (t) => {
  const f = fixture(t);
  f.delivery();
  rmSync(join(f.root, evidencePath));
  f.commit();
  await assert.rejects(f.validate(), /Missing current Change Binding or Task Evidence/);
});

test('wrong repository is rejected', async (t) => {
  const f = fixture(t);
  await assert.rejects(f.validate({ repository: 'pyxm1618/xiaoshuyin' }), /Wrong repository/);
});

test('a fabricated contract version is rejected', async (t) => {
  const f = fixture(t);
  const manifest = JSON.parse(f.read('.specify/contract-source.json'));
  manifest.version.info = '9.9.9';
  f.json('.specify/contract-source.json', manifest);
  f.commit();
  await assert.rejects(f.validate(), /Contract version mismatch/);
});

test('an unrelated base or stale task digest cannot be reused as current evidence', async (t) => {
  const f = fixture(t);
  f.delivery();
  const evidence = JSON.parse(f.read(evidencePath));
  evidence.base = 'a'.repeat(40);
  f.json(evidencePath, evidence);
  f.commit();
  await assert.rejects(f.validate(), /different candidate\/base/);
  f.delivery();
  const changed = JSON.parse(f.read(evidencePath));
  changed.tasks.T001.taskDigest = 'a'.repeat(64);
  f.json(evidencePath, changed);
  f.commit();
  await assert.rejects(f.validate(), /historical Task Evidence/);
});

test('F01 engineering Authority edits require an exact-byte Owner approval', async (t) => {
  const f = fixture(t);
  const path = 'Docs/frontend/engineering/V1前端工程技术设计.md';
  const before = f.read(path);
  const after = Buffer.concat([before, Buffer.from('\nSynthetic change.\n')]);
  f.write(path, after);
  f.commit();
  await assert.rejects(f.validate(), /Missing frontend engineering Authority approval/);
  f.write(path, before);
  f.json(engineeringApproval, { repository: REPOSITORY, decision: 'Synthetic approved change',
    files: {[path]: {before: digest(before), after: digest(after)}} });
  const approvedBase = f.commit();
  assert.equal(await f.validate(), 1);
  f.write(path, after);
  writeImpact(f, approvedBase, [[path, gitBlob(before), gitBlob(after)]], {[specPath]: reviewedUnchanged()});
  f.commit();
  assert.equal(await f.validate({base: approvedBase}), 1);
  f.write(path, Buffer.concat([after, Buffer.from('Unapproved extra text.\n')]));
  f.commit();
  await assert.rejects(f.validate({base: approvedBase}), /Invalid frontend engineering Authority approval/);
});

test('F06 Owner approval, engineering Authority, impact, planning and Audit 1 converge in one controlled PR', async (t) => {
  const f = fixture(t);
  const before = f.read(engineeringAuthority);
  const after = Buffer.concat([before, Buffer.from('\nSynthetic approved engineering decision.\n')]);
  f.write(engineeringAuthority, after);
  f.json(engineeringApproval, { repository: REPOSITORY, decision: 'Synthetic same-PR Owner approval',
    files: {[engineeringAuthority]: {before: digest(before), after: digest(after)}} });
  f.write(`${folder}/spec.md`, Buffer.concat([f.read(`${folder}/spec.md`),
    Buffer.from('\n## Authority Revision\nSynthetic approved revision.\n')]));
  const config = JSON.parse(f.read('tsconfig.json'));
  f.json('tsconfig.json', {...config, include: [...config.include, 'packages/platform/**/*.ts']});
  const authority = [[engineeringAuthority, gitBlob(before), gitBlob(after)]];
  writeImpact(f, f.base, authority, {[specPath]: {
    disposition: 'converged', rationale: 'Approved engineering decision requires a direct Spec revision.',
    evidence: 'Synthetic same-PR impact review', changedArtifacts: [specPath],
  }});
  renewAudit(f, f.base, authority);
  f.commit();
  assert.equal(await f.validate(), 1);
});

test('F06 same-PR approval still rejects mixed implementation, tampered content and unrelated governance', async (t) => {
  const mixed = fixture(t);
  const before = mixed.read(engineeringAuthority);
  const after = Buffer.concat([before, Buffer.from('\nSynthetic approved decision.\n')]);
  mixed.write(engineeringAuthority, after);
  mixed.json(engineeringApproval, { repository: REPOSITORY, decision: 'Synthetic approval',
    files: {[engineeringAuthority]: {before: digest(before), after: digest(after)}} });
  mixed.write(applicationPath, 'export {};\n');
  mixed.commit();
  await assert.rejects(mixed.validate(), /Frontend engineering Authority requires a separate controlled change/);

  const tampered = fixture(t);
  const previous = tampered.read(engineeringAuthority);
  const next = Buffer.concat([previous, Buffer.from('\nSynthetic approved decision.\n')]);
  tampered.write(engineeringAuthority, next);
  tampered.json(engineeringApproval, { repository: REPOSITORY, decision: 'Synthetic approval',
    files: {[engineeringAuthority]: {before: digest(previous), after: '0'.repeat(64)}} });
  tampered.commit();
  await assert.rejects(tampered.validate(), /Invalid frontend engineering Authority approval/);

  const diluted = fixture(t);
  const original = diluted.read(engineeringAuthority);
  const changed = Buffer.concat([original, Buffer.from('\nSynthetic approved decision.\n')]);
  diluted.write(engineeringAuthority, changed);
  diluted.write('README.md', 'Synthetic unrelated governance edit.\n');
  diluted.json(engineeringApproval, { repository: REPOSITORY, decision: 'Synthetic approval',
    files: {[engineeringAuthority]: {before: digest(original), after: digest(changed)}} });
  diluted.commit();
  await assert.rejects(diluted.validate(), /Frontend engineering Authority requires a separate controlled change/);

  const extra = fixture(t);
  const bytes = extra.read(engineeringAuthority);
  extra.json(engineeringApproval, { repository: REPOSITORY, decision: 'Synthetic approval',
    files: {[engineeringAuthority]: {before: digest(bytes), after: '1'.repeat(64)}} });
  extra.write('README.md', 'Synthetic unrelated governance edit.\n');
  extra.commit();
  await assert.rejects(extra.validate(), /without document changes must remain its own PR/);
});

test('F02 Step 4 requires separate registry admission, source provenance, and intact existing imports', async (t) => {
  const f = fixture(t);
  const path = 'Docs/frontend/design-system/fixture.md';
  const bytes = Buffer.from('# Frozen synthetic source\n');
  mkdirSync(join(f.root, 'Docs/frontend/design-system'));
  f.write(path, bytes);
  f.commit();
  await assert.rejects(f.validate(), /Unexpected Authority/);
  rmSync(join(f.root, path));
  const registryPath = '.specify/authority-unit-registry.json';
  const registry = JSON.parse(f.read(registryPath));
  registry.units.push({id:'FE-STEP4-FIXTURE', path, owner:'imported', decision:'Synthetic approved admission'});
  f.json(registryPath, registry);
  const admittedBase = f.commit();
  assert.equal(await f.validate(), 1);
  const manifestPath = '.specify/authority-source.json';
  const manifest = JSON.parse(f.read(manifestPath));
  const previous = manifest.sourceCommit;
  const sourceBlob = createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
  manifest.sourceCommit = 'a'.repeat(40);
  manifest.files.push({ sourcePath:path, destinationPath:path, sourceBlob, sha256:digest(bytes), classification:'frontend-experience' });
  f.write(path, bytes);
  f.json(manifestPath, manifest);
  f.json('.specify/sync-impact.json', { repository: REPOSITORY, snapshots: {authority: {
    previous, next:manifest.sourceCommit, files:[path], rationale:'Synthetic freeze', changedSpecArtifacts:[] } } });
  const importedHead = f.commit();
  await assert.rejects(f.validate(), /without prior admission/);
  assert.equal(await f.validate({base: admittedBase}), 1);
  let upstreamBlob = '0'.repeat(40);
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.endsWith('/git/ref/heads/main')) return Response.json({ref:'refs/heads/main', object:{type:'commit', sha:'a'.repeat(40)}});
    if (url.includes('/git/trees/') && !url.endsWith(`/${'a'.repeat(40)}?recursive=1`)) return new Response(null, {status: 404});
    if (url.includes('/git/trees/')) return Response.json({truncated:false, tree:[...manifest.files, ...JSON.parse(f.read('.specify/contract-source.json')).files].map((file) => ({
      path:file.sourcePath, type:'blob', mode:'100644', sha:file.sourcePath === path ? upstreamBlob : file.sourceBlob
    }))});
    const sourcePath = decodeURIComponent(url.split(`/${manifest.sourceCommit}/`)[1]);
    return new Response(f.read(sourcePath));
  });
  await assert.rejects(f.validate({base: admittedBase, remote:true}), /Upstream blob mismatch/);
  upstreamBlob = sourceBlob;
  assert.equal(await f.validate({base: admittedBase, remote:true}), 1);
  assert.equal(verifySnapshot(f.root, 'authority', {base: admittedBase}).files.length, PATHS.authority.length + 1);
  manifest.sourceCommit = 'c'.repeat(40);
  f.json(manifestPath, manifest);
  const impact = JSON.parse(f.read('.specify/sync-impact.json'));
  impact.snapshots.authority.next = manifest.sourceCommit;
  f.json('.specify/sync-impact.json', impact);
  f.commit();
  await assert.rejects(f.validate({base: admittedBase, remote:true}), /HTTP 404/);
  manifest.sourceCommit = 'a'.repeat(40);
  f.json(manifestPath, manifest);
  f.write(path, 'Tampered synthetic Authority');
  f.commit();
  await assert.rejects(f.validate({base: admittedBase}), /Manifest content mismatch/);
  rmSync(join(f.root, path));
  manifest.files.pop();
  f.json(manifestPath, manifest);
  f.commit();
  await assert.rejects(f.validate({base: importedHead}), /Previously imported Authority cannot be removed/);
});

test('F03 implementation requires Audit 1 in the base and all bound artifacts', async (t) => {
  const missingAudit = fixture(t, {audit:false});
  missingAudit.delivery();
  missingAudit.commit();
  await assert.rejects(missingAudit.validate(), /Missing Audit 1 base artifact/);
  const missingChecklist = fixture(t, {missingPlanArtifact:'checklist.md'});
  missingChecklist.delivery();
  missingChecklist.commit();
  await assert.rejects(missingChecklist.validate(), /Missing Audit 1 base artifact.*checklist/);
  const modifiedTask = fixture(t);
  modifiedTask.delivery();
  modifiedTask.write(`${folder}/tasks.md`, `- [x] ${taskLine.replace('Exercised', 'Changed after audit')}\n`);
  modifiedTask.commit();
  await assert.rejects(modifiedTask.validate(), /Audit 1 planning artifact mismatch/);
});

test('F04 unknown paths fail; authorized shared tooling passes with exact binding', async (t) => {
  const f = fixture(t, {shared:true});
  f.write('unclassified.config.js', 'export {};\n');
  f.commit();
  await assert.rejects(f.validate(), /unclassified change/);
  rmSync(join(f.root, 'unclassified.config.js'));
  f.delivery();
  f.commit();
  assert.equal(await f.validate(), 1);
  const binding = JSON.parse(f.read(bindingPath));
  binding.kind = 'implementation';
  f.json(bindingPath, binding);
  f.commit();
  await assert.rejects(f.validate(), /Invalid Change Binding kind/);
});

test('operations implementation needs exact path admission', async (t) => {
  const applicationFile = 'apps/operations/staff.ts';
  assert.equal(pathClass(applicationFile), 'implementation');
  const adjacentPath = 'apps/operations-other/staff.ts';
  assert.equal(pathClass(adjacentPath), 'unknown');

  const allowed = fixture(t, {applicationFile, applicationAllow: applicationFile});
  allowed.delivery();
  allowed.commit();
  assert.equal(await allowed.validate(), 1);

  const unowned = fixture(t, {applicationFile, applicationAllow: applicationFile, ownApplication: false});
  unowned.delivery();
  unowned.commit();
  await assert.rejects(unowned.validate(), /Unauthorized implementation path/);

  const outsidePlan = fixture(t, {applicationFile});
  outsidePlan.delivery();
  outsidePlan.commit();
  await assert.rejects(outsidePlan.validate(), /Path outside the frozen Plan/);

  const adjacent = fixture(t);
  mkdirSync(join(adjacent.root, 'apps/operations-other'), {recursive: true});
  adjacent.write(adjacentPath, 'export {};\n');
  adjacent.commit();
  await assert.rejects(adjacent.validate(), /unclassified change/);
});

test('F04 shared tooling cannot replace the required verification entry points', async (t) => {
  const f = fixture(t, {shared:true});
  f.delivery();
  const packageFile = JSON.parse(f.read('package.json'));
  packageFile.scripts['governance:check'] = 'true';
  f.json('package.json', packageFile);
  const binding = JSON.parse(f.read(bindingPath));
  binding.files['package.json'] = digest(f.read('package.json'));
  f.json(bindingPath, binding);
  const evidence = JSON.parse(f.read(evidencePath));
  evidence.binding = digest(f.read(bindingPath));
  f.json(evidencePath, evidence);
  f.commit();
  await assert.rejects(f.validate(), /Protected verification script requires governance change/);
});

const authorityImpactPath = '.specify/authority-downstream-impact.json';
const specPath = `${folder}/spec.md`;
const auditPath = `${folder}/audit1.json`;
function writeImpact(f, base, authority, specs) {
  f.json(authorityImpactPath, {repository: REPOSITORY, base, authority, specs});
}

function reviewedUnchanged() {
  return { disposition: 'unchanged', rationale: 'Reviewed changed requirement; it does not affect this Spec obligation.',
    evidence: 'Synthetic independent assessment reference', changedArtifacts: [] };
}

function declareConvergence(f, base, authority, artifacts) {
  writeImpact(f, base, authority, {[specPath]: {
    disposition: 'converged', rationale: 'Material change requires a revised Spec, Plan and pending tasks.',
    evidence: 'Synthetic impact review reference', changedArtifacts: artifacts,
  }});
  const impactPath = '.specify/sync-impact.json';
  const sync = JSON.parse(f.read(impactPath));
  sync.snapshots.authority.changedSpecArtifacts = artifacts;
  f.json(impactPath, sync);
}

function renewAudit(f, base, authority) {
  f.json(auditPath, {
    ...JSON.parse(f.read(auditPath)),
    authorityImpact: digest(JSON.stringify({base, authority})),
    evidence: 'Synthetic renewed Audit 1 reference',
    artifacts: Object.fromEntries(planningFiles.map((name) => [name, planDigest(name, f.read(`${folder}/${name}`).toString())])),
  });
}

function addSpec(f, id, citeChangedAuthority) {
  const dir = `specs/${id}-fe-other`;
  mkdirSync(join(f.root, dir));
  const spec = f.spec.replace('FE-001', `FE-${id}`);
  f.write(dir + '/spec.md', citeChangedAuthority ? spec :
    spec.replace(/^\[AUTH:V1-TECHNICAL\].*\n/gm, '').replace('**Kind**: BUSINESS', '**Kind**: ENGINEERING').replace('**Business Semantics**: CHANGED', '**Business Semantics**: NONE\n**Phase**: NOT APPLICABLE'));
  return dir + '/spec.md';
}

function modifyAuthority(f, path = technicalAuthority) {
  const before = f.read(path);
  const body = before.toString();
  const changed = path === technicalAuthority
    ? body.replace('| 现有微信小程序为家庭主端，不另建家庭 Web |', '| 现有微信小程序为家庭主端，测试夹具要求第二客户端 |')
    : body.replace('空态要有服务端证据。', '空态必须提供已续期的服务端证据。');
  assert.notEqual(changed, body, 'Fixture must change requirement text while retaining the citation');
  const after = Buffer.from(changed);
  f.write(path, after);
  if (path === technicalAuthority) {
    const manifestPath = '.specify/authority-source.json';
    const manifest = JSON.parse(f.read(manifestPath));
    const previous = manifest.sourceCommit;
    manifest.sourceCommit = 'b'.repeat(40);
    Object.assign(manifest.files.find((file) => file.sourcePath === path), {sourceBlob: gitBlob(after), sha256: digest(after)});
    f.json(manifestPath, manifest);
    f.json('.specify/sync-impact.json', {repository: REPOSITORY, snapshots: {authority: {
      previous, next: manifest.sourceCommit, files: [path], rationale: 'Synthetic revision', changedSpecArtifacts: [],
    }}});
  }
  return [[path, gitBlob(before), gitBlob(after)]];
}

test('paired upstream sync permits a derived index only with one source and complete Authority impact', async (t) => {
  const f = contractIndexFixture(t, {countTest: fixtureCountTest});
  const syncPath = '.specify/sync-impact.json';
  const authorityManifestPath = '.specify/authority-source.json';
  const authority = modifyAuthority(f);
  const authoritySync = JSON.parse(f.read(syncPath)).snapshots.authority;
  f.sync();
  const sync = JSON.parse(f.read(syncPath));
  const manifest = JSON.parse(f.read(authorityManifestPath));
  const differentSource = manifest.sourceCommit;
  manifest.sourceCommit = sync.snapshots.contract.next;
  authoritySync.next = manifest.sourceCommit;
  sync.snapshots.authority = authoritySync;
  f.json(authorityManifestPath, manifest);
  f.json(syncPath, sync);
  f.writeIndex();
  f.write(countTestPath, fixtureCountTest.replace(fixtureBaseCounts, fixtureNextCounts));
  writeImpact(f, f.base, authority, {[specPath]: reviewedUnchanged()});
  f.commit();
  assert.equal(await f.validate(), 1);

  writeImpact(f, f.base, authority, {});
  f.commit();
  await assert.rejects(f.validate(), /Authority impact coverage/);

  writeImpact(f, f.base, authority, {[specPath]: reviewedUnchanged()});
  manifest.sourceCommit = differentSource;
  authoritySync.next = manifest.sourceCommit;
  f.json(authorityManifestPath, manifest);
  f.json(syncPath, sync);
  f.commit();
  await assert.rejects(f.validate(), /same upstream source commit/);

  manifest.sourceCommit = sync.snapshots.contract.next;
  authoritySync.next = manifest.sourceCommit;
  f.json(authorityManifestPath, manifest);
  f.json(syncPath, sync);
  f.write('README.md', '# Unrelated fixture edit\n');
  f.commit();
  await assert.rejects(f.validate(), /controlled sync scope/);
});

test('F05 unchanged citation title cannot hide a related Spec from the impact assessment', async (t) => {
  const f = fixture(t);
  const authority = modifyAuthority(f);
  f.json(authorityImpactPath, {repository: REPOSITORY, base: f.base, authority, specs: {}});
  f.commit();
  await assert.rejects(f.validate(), /Authority impact coverage/);
});

test('F05 requires assessment of all related baseline Specs even if one removes its citation in the candidate', async (t) => {
  const f = fixture(t);
  const second = addSpec(f, '002', true);
  const base = f.commit();
  const authority = modifyAuthority(f);
  f.write(second, f.read(second).toString().replace(
    '[AUTH:V1-TECHNICAL] V1-C36\n', '[AUTH:V1-PRODUCT] U01\n'));
  const manifest = JSON.parse(f.read('.specify/sync-impact.json'));
  manifest.snapshots.authority.changedSpecArtifacts = [second];
  f.json('.specify/sync-impact.json', manifest);
  writeImpact(f, base, authority, {[specPath]: reviewedUnchanged()});
  f.commit();
  await assert.rejects(f.validate({base}), /Authority impact coverage/);
});

test('F05 rejects an impact recorded for a different base or Authority version', async (t) => {
  const f = fixture(t);
  const authority = modifyAuthority(f);
  writeImpact(f, 'a'.repeat(40), authority, {[specPath]: reviewedUnchanged()});
  f.commit();
  await assert.rejects(f.validate(), /Authority impact version mismatch/);
  writeImpact(f, f.base, [[technicalAuthority, authority[0][1], '0'.repeat(40)]], {[specPath]: reviewedUnchanged()});
  f.commit();
  await assert.rejects(f.validate(), /Authority impact version mismatch/);
});

test('F05 unchanged Spec disposition needs a bound rationale and review evidence', async (t) => {
  const f = fixture(t);
  const authority = modifyAuthority(f);
  writeImpact(f, f.base, authority, {[specPath]: {...reviewedUnchanged(), evidence: ''}});
  f.commit();
  await assert.rejects(f.validate(), /Missing Authority impact review evidence/);
  writeImpact(f, f.base, authority, {[specPath]: reviewedUnchanged()});
  f.commit();
  assert.equal(await f.validate(), 1);
});

test('F05 convergence rejects stale Audit 1 and accepts renewed evidence while preserving history', async (t) => {
  const f = fixture(t);
  f.delivery();
  const historicalBase = f.commit();
  const oldEvidence = f.read(evidencePath);
  const oldBinding = f.read(bindingPath);
  const oldAudit = f.read(auditPath);
  const oldTasks = f.read(`${folder}/tasks.md`);
  const unrelated = addSpec(f, '002', false);
  const unrelatedBefore = f.read(unrelated);
  const base = f.commit();
  const authority = modifyAuthority(f);
  const artifacts = [specPath, `${folder}/plan.md`, `${folder}/tasks.md`];
  for (const path of artifacts.slice(0, 2)) f.write(path, Buffer.concat([f.read(path), Buffer.from('\nConverged requirement.\n')]));
  f.write(artifacts[2], Buffer.concat([oldTasks, Buffer.from(`- [ ] T002 Reassess requirement [REQ:V1-C36] [VERIFY:${testPath}]\n`)]));
  declareConvergence(f, base, authority, artifacts);
  f.commit();
  await assert.rejects(f.validate({base}), /Audit 1 must be renewed/);
  renewAudit(f, historicalBase, authority);
  f.commit();
  await assert.rejects(f.validate({base}), /Audit 1 must be renewed/);
  renewAudit(f, base, authority);
  f.commit();
  assert.equal(await f.validate({base}), 2);
  assert.deepEqual(f.read(unrelated), unrelatedBefore);
  assert.deepEqual(f.read(evidencePath), oldEvidence);
  assert.deepEqual(f.read(bindingPath), oldBinding);
  assert.ok(f.read(artifacts[2]).subarray(0, oldTasks.length).equals(oldTasks));
  assert.equal(execFileSync('git', ['show', `${historicalBase}:${auditPath}`], {cwd: f.root}).compare(oldAudit), 0);
});

test('F05 applies downstream coverage to an otherwise approved engineering Authority edit', async (t) => {
  const f = fixture(t);
  const path = 'Docs/frontend/engineering/V1前端工程技术设计.md';
  const authority = modifyAuthority(f, path);
  const after = f.read(path);
  const before = execFileSync('git', ['show', `${f.base}:${path}`], {cwd: f.root});
  f.write(path, before);
  f.json(engineeringApproval, {repository: REPOSITORY, decision: 'Synthetic engineering approval',
    files: {[path]: {before: digest(before), after: digest(after)}}});
  const base = f.commit();
  f.write(path, after);
  f.commit();
  await assert.rejects(f.validate({base}), /Authority impact coverage/);
  writeImpact(f, base, authority, {[specPath]: reviewedUnchanged()});
  f.commit();
  assert.equal(await f.validate({base}), 1);
});

test('F05 accepts an Authority sync without assessment when no baseline Spec depends on it', async (t) => {
  const f = fixture(t, {sliceKind:'ENGINEERING', canonicalBusinessRef:false});
  const base = f.base;
  modifyAuthority(f);
  f.commit();
  assert.equal(await f.validate({base}), 1);
});

test('FE-B4-F01 synthetic planning, admission, delivery and subsequent slices preserve history', async (t) => {
  const f = fixture(t, {lifecycle: true});
  assert.equal(await f.validate({base: f.audited}), 1);
  for (const [candidate, base, count] of [
    [f.bootstrapBase, f.bootstrapBase, 0],
    [f.specified, f.bootstrapBase, 1],
    [f.frozen, f.specified, 1],
    [f.analyzed, f.frozen, 1],
    [f.audited, f.analyzed, 1],
  ]) {
    f.git('checkout', '--detach', candidate);
    assert.equal(await f.validate({base}), count);
  }
  f.git('checkout', '--detach', f.base);
  mkdirSync(join(f.root, 'apps/miniprogram'), {recursive: true});
  mkdirSync(join(f.root, 'tests'), {recursive: true});
  f.delivery(false);
  f.commit();
  await assert.rejects(f.validate(), /Unauthorized implementation path/);
  f.git('checkout', '--detach', f.base);
  mkdirSync(join(f.root, 'apps/miniprogram'), {recursive: true});
  mkdirSync(join(f.root, 'tests'), {recursive: true});
  f.delivery();
  const historical = f.commit();
  assert.equal(await f.validate(), 1);
  addSpec(f, '002', true);
  f.commit();
  assert.equal(await f.validate({base: historical}), 2);
  assert.deepEqual(f.read(evidencePath), Buffer.from(f.git('show', `${historical}:${evidencePath}`)));
  addSpec(f, '001', true);
  f.commit();
  await assert.rejects(f.validate({base: historical}), /Duplicate slice ID FE-001/);
});

test('FE-B4-F03 the locked compiler detects type errors and governance protects the root config', async (t) => {
  const f = fixture(t, {shared: true});
  const compiler = join(process.cwd(), 'node_modules/typescript/bin/tsc');
  const tsc = (...args) => spawnSync(process.execPath, [compiler, ...args], {cwd: f.root, encoding: 'utf8'});
  const manifest = JSON.parse(readFileSync('package.json', 'utf8'));
  assert.equal(tsc('--version').stdout.trim(), `Version ${manifest.devDependencies.typescript}`);
  const checkTypes = () => tsc('--project', 'tsconfig.json', '--noEmit');
  const config = JSON.parse(f.read('tsconfig.json'));
  f.delivery();
  assert.equal(checkTypes().status, 0);
  f.write(applicationPath, 'export const count: number = "error";\n');
  const result = checkTypes();
  assert.equal(result.status, 2);
  assert.match(result.stdout, /fixture\.ts.*TS2322/);
  for (const edit of [
    {include: ['packages/generated/openapi.d.ts']},
    {exclude: ['apps/miniprogram/**']},
    {include: [], files: ['packages/generated/openapi.d.ts']},
    {compilerOptions: {...config.compilerOptions, strict: false, exactOptionalPropertyTypes: false}},
    {compilerOptions: {...config.compilerOptions, noUncheckedIndexedAccess: false, noEmit: false}},
  ]) {
    f.json('tsconfig.json', {...config, ...edit});
    f.commit();
    await assert.rejects(f.validate(), /tsconfig\.json may only accompany directly related engineering Authority and planning changes/);
  }
  f.json('tsconfig.json', {extends: './apps/miniprogram/other.json'});
  f.commit();
  await assert.rejects(f.validate(), /self-contained/);
  f.json('tsconfig.json', {references: [{path: './apps/miniprogram'}]});
  f.commit();
  await assert.rejects(f.validate(), /self-contained/);
  rmSync(join(f.root, 'tsconfig.json'));
  f.json('apps/miniprogram/delegated.json', config);
  symlinkSync('apps/miniprogram/delegated.json', join(f.root, 'tsconfig.json'));
  f.commit();
  await assert.rejects(f.validate(), /must be a regular file/);
  f.git('checkout', '--detach', f.base);
  f.json('tsconfig.json', {...config, include: [...config.include, 'packages/platform/**/*.ts']});
  const configBase = f.commit();
  assert.equal(await f.validate(), 1);
  assert.equal(checkTypes().status, 0);
  mkdirSync(join(f.root, 'packages/platform'));
  f.write('packages/platform/fixture.ts', 'export const count: number = "error";\n');
  assert.equal(checkTypes().status, 2, 'A newly admitted source directory is checked');
  rmSync(join(f.root, 'packages/platform/fixture.ts'));
  mkdirSync(join(f.root, 'apps/miniprogram'), {recursive: true});
  mkdirSync(join(f.root, 'tests'), {recursive: true});
  f.delivery(true, configBase);
  f.write('apps/miniprogram/tsconfig.json', '{}');
  f.write(applicationPath, 'export const count: number = "error";\n');
  assert.equal(checkTypes().status, 2, 'An application-local config does not replace the root project');
  rmSync(join(f.root, 'apps/miniprogram/tsconfig.json'));
  f.delivery(true, configBase);
  f.commit();
  assert.equal(await f.validate({base: configBase}), 1);
  assert.equal(checkTypes().status, 0);
});


test('F07 tsconfig.json may ship with related planning, but not implementation or unrelated governance', async (t) => {
  const planning = fixture(t);
  planning.write(`${folder}/plan.md`, Buffer.concat([planning.read(`${folder}/plan.md`),
    Buffer.from('\n[ALLOW] tests/related.test.mjs\n')]));
  planning.json('tsconfig.json', {...JSON.parse(planning.read('tsconfig.json')),
    include: ['packages/generated/openapi.d.ts', 'apps/miniprogram/**/*.ts', 'packages/platform/**/*.ts']});
  planning.commit();
  assert.equal(await planning.validate(), 1);

  const implementation = fixture(t);
  implementation.json('tsconfig.json', {...JSON.parse(implementation.read('tsconfig.json')),
    include: ['packages/generated/openapi.d.ts', 'apps/miniprogram/**/*.ts', 'packages/platform/**/*.ts']});
  implementation.write(applicationPath, 'export {};\n');
  implementation.commit();
  await assert.rejects(implementation.validate(), /tsconfig\.json may only accompany/);

  const unrelated = fixture(t);
  unrelated.json('tsconfig.json', {...JSON.parse(unrelated.read('tsconfig.json')),
    include: ['packages/generated/openapi.d.ts', 'apps/miniprogram/**/*.ts', 'packages/platform/**/*.ts']});
  unrelated.write('README.md', 'Synthetic unrelated governance edit.\n');
  unrelated.commit();
  await assert.rejects(unrelated.validate(), /tsconfig\.json may only accompany/);
});

test('GitHub API helpers use optional authentication without leaking tokens', async () => {
  const token = 'synthetic-ci-token';
  const apiUrl = 'https://api.github.com/repos/pyxm1618/xiaoshuyin';
  const rawUrl = 'https://raw.githubusercontent.com/pyxm1618/xiaoshuyin/fixture/file';

  const anonymousUpstream = upstreamGithubHeaders(apiUrl, '');
  assert.equal(anonymousUpstream.Authorization, undefined);
  assert.equal(anonymousUpstream.Accept, 'application/vnd.github+json');
  assert.equal(anonymousUpstream['User-Agent'], 'xiaoshuyin-frontend-governance');

  const authenticatedUpstream = upstreamGithubHeaders(apiUrl, token);
  assert.equal(authenticatedUpstream.Authorization, `Bearer ${token}`);
  assert.equal(upstreamGithubHeaders(rawUrl, token).Authorization, undefined);

  const anonymousRuleset = rulesetGithubHeaders('');
  assert.equal(anonymousRuleset.Authorization, undefined);
  assert.equal(anonymousRuleset.Accept, 'application/vnd.github+json');
  assert.equal(anonymousRuleset['User-Agent'], 'xiaoshuyin-frontend-governance');
  assert.equal(rulesetGithubHeaders(token).Authorization, `Bearer ${token}`);

  let upstreamOptions;
  await upstreamGithubGet(apiUrl, {
    token: '',
    timeout: 1000,
    fetchImpl: async (_url, options) => {
      upstreamOptions = options;
      return new Response('{}', {status: 200, headers: {'Content-Type': 'application/json'}});
    },
  });
  assert.equal(upstreamOptions.headers.Authorization, undefined);

  let rulesetOptions;
  await rulesetGithubGet('/rulesets', {
    token,
    timeout: 1000,
    fetchImpl: async (_url, options) => {
      rulesetOptions = options;
      return new Response('[]', {status: 200, headers: {'Content-Type': 'application/json'}});
    },
  });
  assert.equal(rulesetOptions.headers.Authorization, `Bearer ${token}`);

  const forbidden = async () => new Response(null, {status: 403});
  await assert.rejects(
    upstreamGithubGet(apiUrl, {token, fetchImpl: forbidden, timeout: 1000}),
    (error) => {
      assert.doesNotMatch(error.message, new RegExp(token));
      return true;
    },
  );
  await assert.rejects(
    rulesetGithubGet('/rulesets', {token, fetchImpl: forbidden, timeout: 1000}),
    (error) => {
      assert.doesNotMatch(error.message, new RegExp(token));
      return true;
    },
  );
});


test('hardening ENGINEERING relabel cannot remove changed-business traceability', async (t) => {
  const f = fixture(t, {sliceKind: 'ENGINEERING', semantics: 'CHANGED', canonicalBusinessRef: false});
  await assert.rejects(f.validate(), /canonical product\/technical selector/);
});

test('hardening business semantics cannot be omitted or contradicted', async (t) => {
  for (const replacement of ['', '**Business Semantics**: NONE']) {
    const f = fixture(t);
    f.write(`${folder}/spec.md`, f.spec.replace('**Business Semantics**: CHANGED', replacement));
    await assert.rejects(f.validate(), /Business Semantics/);
  }
});

test('hardening changed semantics require product, Phase and real contract capability', async (t) => {
  for (const [before, after, error] of [
    ['[AUTH:V1-PRODUCT] U01\n', '', /canonical product requirement/],
    ['[AUTH:V1-TECHNICAL] Phase 1：Common Core 地基\n', '', /Phase 1–6/],
    ['[CONTRACT] GET /fixture', '[CONTRACT] POST /invented', /contract capability/],
  ]) {
    const f = fixture(t);
    f.write(`${folder}/spec.md`, f.spec.replace(before, after));
    await assert.rejects(f.validate(), error);
  }
  const gap = fixture(t);
  gap.write(`${folder}/spec.md`, gap.spec.replace('[CONTRACT] GET /fixture', '[CONTRACT] GAP: unavailable backend; implementation BLOCKED'));
  assert.equal(await gap.validate(), 1, 'A documented gap permits planning, never claims backend readiness');
});

test('hardening Audit 1 must assess the declared business semantics', async (t) => {
  const f = fixture(t, {sliceKind: 'ENGINEERING', canonicalBusinessRef: false});
  const record = JSON.parse(f.read(`${folder}/audit1.json`));
  delete record.semanticAssessment;
  f.json(`${folder}/audit1.json`, record);
  const base = f.commit();
  f.delivery(true, base); f.commit();
  await assert.rejects(f.validate({base}), /Audit 1 semantic assessment/);
});

test('hardening acceptance rejects empty PASS and stale candidate, design, artifact or observation', async (t) => {
  for (const edit of [
    (v) => ({type: v.type, result: 'PASS', reference: 'empty PASS'}),
    (v) => ({...v, candidateFiles: {[applicationPath]: '0'.repeat(64)}}),
    (v) => ({...v, design: [{...v.design[0], sha256: '0'.repeat(64)}]}),
    (v) => ({...v, artifacts: [{...v.artifacts[0], sha256: '0'.repeat(64)}]}),
    (v) => ({...v, operations: []}),
    (v) => ({...v, unverified: ['true device still unavailable']}),
    (v) => ({...v, defects: [{description:'blocking observation', blocking: true}]}),
  ]) {
    const f = fixture(t, {verificationType:'visual'});
    f.delivery();
    f.json(f.verificationPath, edit(JSON.parse(f.read(f.verificationPath))));
    const binding = JSON.parse(f.read(bindingPath));
    binding.files[f.verificationPath] = digest(f.read(f.verificationPath));
    f.json(bindingPath, binding);
    const evidence = JSON.parse(f.read(evidencePath));
    evidence.binding = digest(f.read(bindingPath));
    f.json(evidencePath, evidence); f.commit();
    await assert.rejects(f.validate(), /acceptance evidence/);
  }
});

// Add verifyFreshness and isAdditionalAuthority to upstream imports in bootstrap.test.mjs.
test('freshness compares relevant blobs at a resolved real main instead of requiring equal commits', async () => {
  const sourceCommit = '1'.repeat(40);
  const main = '2'.repeat(40);
  const sourcePath = 'packages/generated/openapi.json';
  const declarationsPath = 'packages/generated/openapi.d.ts';
  const sourceBlob = '3'.repeat(40);
  const declarationsBlob = '6'.repeat(40);
  const manifest = {sourceRepository: SOURCE, sourceCommit, files: [
    {sourcePath, sourceBlob},
    {sourcePath: declarationsPath, sourceBlob: declarationsBlob},
  ]};
  let changed = false;
  let missing = false;
  let mode = '100644';
  let truncated = false;
  let invalidMain = false;
  const get = async (url) => {
    if (url.endsWith('/git/ref/heads/main')) return Response.json({ref:'refs/heads/main', object: {type:'commit', sha:invalidMain ? 'main' : main}});
    assert.ok(url.endsWith(`/git/trees/${main}?recursive=1`));
    return Response.json({truncated, tree: missing ? [] : [
      {path:sourcePath, type:'blob', mode, sha:changed ? '4'.repeat(40) : sourceBlob},
      {path:declarationsPath, type:'blob', mode:'100644', sha:declarationsBlob},
      {path:'apps/server/unrelated.ts', type:'blob', mode:'100644', sha:'5'.repeat(40)},
    ]});
  };
  assert.deepEqual(await verifyFreshness(manifest, 'contract', {get}), {kind:'contract', sourceCommit, main, status:'CURRENT', files:2});
  changed = true;
  await assert.rejects(verifyFreshness(manifest, 'contract', {get}), /STALE contract.*impact assessment and controlled sync required/);
  changed = false;
  missing = true;
  await assert.rejects(verifyFreshness(manifest, 'contract', {get}), /STALE contract/);
  missing = false;
  mode = '120000';
  await assert.rejects(verifyFreshness(manifest, 'contract', {get}), /STALE contract/);
  mode = '100644';
  truncated = true;
  await assert.rejects(verifyFreshness(manifest, 'contract', {get}), /tree is incomplete/);
  truncated = false;
  invalidMain = true;
  await assert.rejects(verifyFreshness(manifest, 'contract', {get}), /Invalid upstream main reference/);
  await assert.rejects(verifyFreshness(manifest, 'contract', {get:async () => {throw new Error('network failed');}}), /network failed/);
});

test('freshness blocks cited Authority drift and notices uncited drift', async () => {
  const sourceCommit = '1'.repeat(40);
  const main = '2'.repeat(40);
  const cited = 'Docs/V1技术设计.md';
  const unrelated = 'Docs/总产品需求.md';
  const manifest = {sourceRepository: SOURCE, sourceCommit, files: [
    {sourcePath: cited, sourceBlob: '3'.repeat(40)},
    {sourcePath: unrelated, sourceBlob: '4'.repeat(40)},
  ]};
  let tree = manifest.files.map(({sourcePath, sourceBlob}) =>
    ({path: sourcePath, type: 'blob', mode: '100644', sha: sourceBlob}));
  const get = async (url) => {
    if (url.endsWith('/git/ref/heads/main')) return Response.json({ref: 'refs/heads/main', object: {type: 'commit', sha: main}});
    return Response.json({truncated: false, tree});
  };
  const dependencies = {authorityUnits: new Set([cited]), operations: new Set()};
  tree = tree.map((entry) => entry.path === unrelated ? {...entry, sha: '5'.repeat(40)} : entry);
  const result = await verifyFreshness(manifest, 'authority', {get, dependencies});
  assert.equal(result.status, 'CURRENT_WITH_UNRELATED_DRIFT');
  assert.deepEqual(result.unrelated, [unrelated]);
  tree = tree.map((entry) => entry.path === cited ? {...entry, sha: '6'.repeat(40)} : entry);
  await assert.rejects(verifyFreshness(manifest, 'authority', {get, dependencies}),
    /STALE authority.*V1技术设计\.md.*controlled sync required/);
  await assert.rejects(verifyFreshness(manifest, 'authority',
    {get, dependencies: {authorityUnits: new Set(), operations: new Set()}}),
  /no governed Spec cites an imported Authority/);
});

const baseContractDocument = () => structuredClone({
  openapi: '3.1.0', info: {version: '0.1.0-plan'},
  servers: [{url: 'https://api.example'}],
  security: [{bearerAuth: []}],
  paths: {
    '/api/v1/me': {get: {operationId: 'getMe', responses: {
      '200': {content: {'application/json': {schema: {$ref: '#/components/schemas/MeResponse'}}}},
      '401': {content: {'application/json': {schema: {$ref: '#/components/schemas/Error'}}}},
    }}},
    '/api/v1/other': {get: {operationId: 'getOther', responses: {'200': {description: 'ok'}}}},
  },
  components: {
    securitySchemes: {bearerAuth: {type: 'http', scheme: 'bearer'}},
    schemas: {
      MeResponse: {type: 'object', properties: {
        id: {type: 'string'},
        profile: {$ref: '#/components/schemas/MeProfile'},
      }},
      MeProfile: {type: 'object', properties: {
        settings: {$ref: '#/components/schemas/MeSettings'},
      }},
      MeSettings: {type: 'object', properties: {theme: {type: 'string'}}},
      Error: {type: 'object', properties: {code: {type: 'string'}}},
    },
  },
});

function contractFreshnessFixture(t, upstreamDocument, {
  declarationsChanged = false, corrupt = false, corruptDeclarations = false,
  omitDeclarations = false, declarationsMode = '100644', pinnedDocument = baseContractDocument(),
  typeSource = 'export interface paths {}\n', nextTypeSource,
} = {}) {
  const root = mkdtempSync(join(tmpdir(), 'xsy-freshness-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'packages/generated'), { recursive: true });
  const pinnedBytes = Buffer.from(typeof pinnedDocument === 'string'
    ? pinnedDocument : JSON.stringify(pinnedDocument, null, 2));
  const pinnedDeclarations = Buffer.from(typeSource);
  writeFileSync(join(root, 'packages/generated/openapi.json'), pinnedBytes);
  writeFileSync(join(root, 'packages/generated/openapi.d.ts'), pinnedDeclarations);
  const document = Buffer.from(typeof upstreamDocument === 'string'
    ? upstreamDocument : JSON.stringify(upstreamDocument, null, 2));
  const declarations = Buffer.from(declarationsChanged
    ? nextTypeSource ?? 'export interface paths { fixture: true }\n' : pinnedDeclarations);
  const main = '2'.repeat(40);
  const tree = [
    {path: 'packages/generated/openapi.json', type: 'blob', mode: '100644', sha: gitBlob(document)},
  ];
  if (!omitDeclarations) {
    tree.push({path: 'packages/generated/openapi.d.ts', type: 'blob', mode: declarationsMode, sha: gitBlob(declarations)});
  }
  const manifest = {sourceRepository: SOURCE, sourceCommit: '1'.repeat(40), files: [
    {sourcePath: 'packages/generated/openapi.json', sourceBlob: gitBlob(pinnedBytes)},
    {sourcePath: 'packages/generated/openapi.d.ts', sourceBlob: gitBlob(pinnedDeclarations)},
  ]};
  const get = async (url) => {
    if (url.endsWith('/git/ref/heads/main')) return Response.json({ref: 'refs/heads/main', object: {type: 'commit', sha: main}});
    if (url.includes('/git/trees/')) return Response.json({truncated: false, tree});
    if (url.endsWith('/packages/generated/openapi.json')) return new Response(corrupt ? Buffer.from('tampered') : document);
    if (url.endsWith('/packages/generated/openapi.d.ts')) {
      return new Response(corruptDeclarations ? Buffer.from('tampered') : declarations);
    }
    throw new Error(`Unexpected freshness URL: ${url}`);
  };
  const dependencies = {authorityUnits: new Set(), operations: new Set(['GET /api/v1/me'])};
  return {root, main, manifest, get, dependencies};
}

test('freshness classifies contract drift across referenced schemas, auth, errors and protocol', async (t) => {
  const doc = baseContractDocument();
  doc.info.version = '0.1.1-plan';
  doc.paths['/api/v1/other'].get.responses['200'].description = 'changed';
  doc.components.schemas.Unrelated = {type: 'string'};
  const unrelated = contractFreshnessFixture(t, doc);
  const result = await verifyFreshness(unrelated.manifest, 'contract',
    {get: unrelated.get, root: unrelated.root, dependencies: {...unrelated.dependencies, taskScoped: true}});
  assert.equal(result.status, 'CURRENT_WITH_UNRELATED_DRIFT');
  assert.deepEqual(result.unrelated, ['packages/generated/openapi.json']);

  const mutations = [
    (next) => { next.components.schemas.MeResponse.properties.id.type = 'number'; },
    (next) => { next.components.schemas.MeProfile.properties.settings.type = 'object'; },
    (next) => { next.components.schemas.MeSettings.properties.theme.type = 'number'; },
    (next) => { next.components.securitySchemes.bearerAuth.scheme = 'basic'; },
    (next) => { next.components.schemas.Error.properties.code.type = 'number'; },
    (next) => { next.servers = [{url: 'https://api.changed'}]; },
    (next) => { delete next.paths['/api/v1/me']; },
    (next) => { next.paths['/api/v1/me'].get.responses['200'].content['application/json'].schema.$ref = 'other.json#/Schema'; },
  ];
  for (const mutate of mutations) {
    const next = baseContractDocument();
    mutate(next);
    const f = contractFreshnessFixture(t, next);
    await assert.rejects(verifyFreshness(f.manifest, 'contract',
      {get: f.get, root: f.root, dependencies: f.dependencies}),
    /STALE contract.*impact assessment and controlled sync required/);
  }
});

test('freshness blocks transitive component drift and unresolved indirect references', async (t) => {
  const mutations = [
    (next) => { next.components.schemas.MeProfile.properties.settings.description = 'changed'; },
    (next) => { next.components.schemas.MeSettings.properties.theme.enum = ['light', 'dark']; },
    (next) => { delete next.components.schemas.MeSettings; },
  ];
  for (const mutate of mutations) {
    const next = baseContractDocument();
    mutate(next);
    const f = contractFreshnessFixture(t, next);
    await assert.rejects(verifyFreshness(f.manifest, 'contract',
      {get: f.get, root: f.root, dependencies: f.dependencies}),
    /STALE contract.*impact assessment and controlled sync required/);
  }

  const pinned = baseContractDocument();
  pinned.components.schemas.MeProfile.properties.settings = {$ref: '#/components/schemas/Missing'};
  const upstream = structuredClone(pinned);
  upstream.info.version = '0.1.1-plan';
  const missing = contractFreshnessFixture(t, upstream, {pinnedDocument: pinned});
  await assert.rejects(verifyFreshness(missing.manifest, 'contract',
    {get: missing.get, root: missing.root, dependencies: missing.dependencies}),
  /cannot reliably determine relevance.*unresolvable component reference/);
});

const aliasedAuthDocument = () => {
  const doc = baseContractDocument();
  doc.components.securitySchemes = {
    bearerAuth: {$ref: '#/components/securitySchemes/ActualAuth'},
    ActualAuth: {type: 'http', scheme: 'bearer'},
  };
  return doc;
};

const chainedAuthDocument = () => {
  const doc = baseContractDocument();
  doc.components.securitySchemes = {
    bearerAuth: {$ref: '#/components/securitySchemes/AuthAlias'},
    AuthAlias: {$ref: '#/components/securitySchemes/ActualAuth'},
    ActualAuth: {type: 'http', scheme: 'bearer'},
  };
  return doc;
};

test('freshness resolves named security schemes through the component closure', async (t) => {
  const unrelatedOnly = aliasedAuthDocument();
  unrelatedOnly.info.version = '0.1.1-plan';
  unrelatedOnly.paths['/api/v1/other'].get.responses['200'].description = 'changed';
  const unchanged = contractFreshnessFixture(t, unrelatedOnly, {pinnedDocument: aliasedAuthDocument()});
  const result = await verifyFreshness(unchanged.manifest, 'contract',
    {get: unchanged.get, root: unchanged.root, dependencies: {...unchanged.dependencies, taskScoped: true}});
  assert.equal(result.status, 'CURRENT_WITH_UNRELATED_DRIFT');
  assert.deepEqual(result.unrelated, ['packages/generated/openapi.json']);

  for (const [pinnedDocument, mutate] of [
    [aliasedAuthDocument, (next) => { next.components.securitySchemes.ActualAuth.scheme = 'basic'; }],
    [aliasedAuthDocument, (next) => { delete next.components.securitySchemes.ActualAuth; }],
    [aliasedAuthDocument, (next) => {
      next.components.securitySchemes.OtherAuth = {type: 'http', scheme: 'bearer'};
      next.components.securitySchemes.bearerAuth.$ref = '#/components/securitySchemes/OtherAuth';
    }],
    [chainedAuthDocument, (next) => { next.components.securitySchemes.ActualAuth.scheme = 'basic'; }],
    [chainedAuthDocument, (next) => { next.components.securitySchemes.AuthAlias.$ref = '#/components/securitySchemes/Missing'; }],
  ]) {
    const next = pinnedDocument();
    mutate(next);
    const f = contractFreshnessFixture(t, next, {pinnedDocument: pinnedDocument()});
    await assert.rejects(verifyFreshness(f.manifest, 'contract',
      {get: f.get, root: f.root, dependencies: f.dependencies}),
    /STALE contract.*impact assessment and controlled sync required/);
  }
});

test('freshness fails closed on unresolvable and unsupported security schemes', async (t) => {
  const unresolved = (version) => {
    const doc = aliasedAuthDocument();
    delete doc.components.securitySchemes.bearerAuth;
    doc.info.version = version;
    return doc;
  };
  const absent = contractFreshnessFixture(t, unresolved('0.1.1-plan'),
    {pinnedDocument: unresolved('0.1.0-plan')});
  await assert.rejects(verifyFreshness(absent.manifest, 'contract',
    {get: absent.get, root: absent.root, dependencies: absent.dependencies}),
  /cannot reliably determine relevance.*unresolvable component reference #\/components\/securitySchemes\/bearerAuth/);

  const external = aliasedAuthDocument();
  external.components.securitySchemes.ActualAuth = {$ref: 'https://example.com/auth.json#/ActualAuth'};
  const unsupported = contractFreshnessFixture(t, external, {pinnedDocument: aliasedAuthDocument()});
  await assert.rejects(verifyFreshness(unsupported.manifest, 'contract',
    {get: unsupported.get, root: unsupported.root, dependencies: unsupported.dependencies}),
  /cannot reliably determine relevance.*undecidable component reference/);
});

test('unproved generated declarations drift is never classified as unrelated', async (t) => {
  const unrelatedDocument = () => {
    const doc = baseContractDocument();
    doc.info.version = '0.1.1-plan';
    doc.paths['/api/v1/other'].get.responses['200'].description = 'changed';
    return doc;
  };
  for (const [upstreamDocument, declarationsChanged] of [
    [baseContractDocument(), true],
    [unrelatedDocument(), true],
  ]) {
    const f = contractFreshnessFixture(t, upstreamDocument, {declarationsChanged});
    await assert.rejects(verifyFreshness(f.manifest, 'contract',
      {get: f.get, root: f.root, dependencies: f.dependencies}),
    /STALE contract.*(?:whole OpenAPI contract|generated declarations changed)/);
  }

  for (const options of [{omitDeclarations: true}, {declarationsMode: '120000'}]) {
    const f = contractFreshnessFixture(t, unrelatedDocument(), options);
    await assert.rejects(verifyFreshness(f.manifest, 'contract',
      {get: f.get, root: f.root, dependencies: f.dependencies}),
    /STALE contract.*openapi\.d\.ts/);
  }

  const tampered = contractFreshnessFixture(t, unrelatedDocument(),
    {declarationsChanged: true, corruptDeclarations: true});
  await assert.rejects(verifyFreshness(tampered.manifest, 'contract',
    {get: tampered.get, root: tampered.root, dependencies: tampered.dependencies}),
  /INTEGRITY: upstream blob mismatch: packages\/generated\/openapi\.d\.ts/);

  const base = contractFreshnessFixture(t, unrelatedDocument());
  for (const files of [
    [base.manifest.files[0]],
    [base.manifest.files[0], base.manifest.files[0]],
    [...base.manifest.files, {sourcePath: 'packages/generated/other.json', sourceBlob: '4'.repeat(40)}],
  ]) {
    await assert.rejects(verifyFreshness({...base.manifest, files}, 'contract',
      {get: base.get, root: base.root, dependencies: base.dependencies}),
    /Invalid contract freshness manifest entries/);
  }

  writeFileSync(join(base.root, 'packages/generated/openapi.json'), 'tampered');
  await assert.rejects(verifyFreshness(base.manifest, 'contract',
    {get: base.get, root: base.root, dependencies: base.dependencies}),
  /INTEGRITY: local pinned blob mismatch: packages\/generated\/openapi\.json/);
  writeFileSync(join(base.root, 'packages/generated/openapi.json'), JSON.stringify(baseContractDocument(), null, 2));
  rmSync(join(base.root, 'packages/generated/openapi.d.ts'));
  await assert.rejects(verifyFreshness(base.manifest, 'contract',
    {get: base.get, root: base.root, dependencies: base.dependencies}),
  /INTEGRITY: local pinned contract missing: packages\/generated\/openapi\.d\.ts/);
});

test('freshness fails closed when relevance cannot be established', async (t) => {
  const versioned = () => {
    const doc = baseContractDocument();
    doc.info.version = '0.1.1-plan';
    return doc;
  };
  const noOperations = contractFreshnessFixture(t, versioned());
  await assert.rejects(verifyFreshness(noOperations.manifest, 'contract',
    {get: noOperations.get, root: noOperations.root, dependencies: {authorityUnits: new Set(), operations: new Set()}}),
  /cannot reliably determine relevance/);

  const declarationsOnly = contractFreshnessFixture(t, baseContractDocument(), {declarationsChanged: true});
  await assert.rejects(verifyFreshness(declarationsOnly.manifest, 'contract',
    {get: declarationsOnly.get, root: declarationsOnly.root, dependencies: declarationsOnly.dependencies}),
  /cannot reliably determine relevance.*generated declarations changed/);

  const malformed = contractFreshnessFixture(t, 'not an OpenAPI document');
  await assert.rejects(verifyFreshness(malformed.manifest, 'contract',
    {get: malformed.get, root: malformed.root, dependencies: malformed.dependencies}),
  /cannot reliably determine relevance/);

  const tampered = contractFreshnessFixture(t, versioned(), {corrupt: true});
  await assert.rejects(verifyFreshness(tampered.manifest, 'contract',
    {get: tampered.get, root: tampered.root, dependencies: tampered.dependencies}),
  /INTEGRITY: upstream blob mismatch/);
});

test('Step 4 path admission follows upstream design-system and screens without reopening Step 3', () => {
  assert.equal(isAdditionalAuthority('Docs/frontend/design-system/fixture.md'), true);
  assert.equal(isAdditionalAuthority('Docs/frontend/screens/fixture.md'), true);
  assert.equal(isAdditionalAuthority('Docs/frontend/screens/V1页面与屏幕架构.md'), false);
  assert.equal(isAdditionalAuthority('Docs/frontend/step-4/fixture.md'), false);
  assert.equal(isAdditionalAuthority('Docs/frontend/screens/../fixture.md'), false);
});


test('hardening a declared contract gap blocks implementation even with authorized paths', async (t) => {
  const f = fixture(t);
  f.write(`${folder}/spec.md`, f.spec.replace('[CONTRACT] GET /fixture', '[CONTRACT] GAP: required server contract absent; BLOCKED'));
  renewAudit(f, f.base, []);
  const base = f.commit();
  f.delivery(true, base); f.commit();
  await assert.rejects(f.validate({base}), /Contract gap blocks implementation/);
});

// Synthetic guard fixtures only: actual Vitest runs begin with admitted application dependencies.
test('application verification is not applicable only on the empty bootstrap', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'fe-app-guard-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'tests/evidence/fe-001'), { recursive: true });
  writeFileSync(join(root, 'tests/bootstrap.test.mjs'), '');
  writeFileSync(join(root, 'tests/evidence/fe-001/engineering.json'), '{}');
  assert.equal(verifyApplicationTests(root, () => assert.fail('unexpected application command')), false);
  writeFileSync(join(root, 'project.config.json'), '{}');
  assert.throws(() => verifyApplicationTests(root), /Applicable application tests missing/);
});

test('application discovery admits only an exact raw-to-normalized task receipt correction', (t) => {
  const f = fixture(t);
  f.delivery();
  const audit = `${folder}/audit1.json`;
  const tasks = `${folder}/tasks.md`;
  const approved = JSON.parse(f.read(audit));
  const raw = digest(f.read(tasks));
  assert.notEqual(raw, approved.artifacts['tasks.md']);
  f.json(audit, {...approved, artifacts: {...approved.artifacts, 'tasks.md': '0'.repeat(64)}});
  const unrelatedError = f.commit();
  f.json(audit, {...approved, artifacts: {...approved.artifacts, 'tasks.md': raw}});
  const base = f.commit();
  assert.throws(() => discoverApplicationTests(f.root), /Audit 1 planning artifact mismatch/);
  f.json(audit, approved);
  f.commit();
  assert.throws(() => discoverApplicationTests(f.root, unrelatedError), /Audit 1 planning artifact mismatch/);
  assert.deepEqual(discoverApplicationTests(f.root, base), [testPath]);
  assert.deepEqual(discoverApplicationTests(f.root), [testPath]);

  for (const [path, content] of [
    [audit, JSON.stringify({...approved, evidence: 'replaced'})],
    [audit, JSON.stringify({...approved, decision: 'REJECT'})],
    [audit, JSON.stringify({...approved, artifacts: {...approved.artifacts, 'tasks.md': '0'.repeat(64)}})],
    [tasks, f.read(tasks).toString().replace('[x]', '[ ]')],
    [`${folder}/plan.md`, f.read(`${folder}/plan.md`) + '\n'],
    [ownership, f.read(ownership) + '\n'],
    [applicationPath, 'export const unrelated = 1;'],
    [testPath, f.read(testPath) + '\n'],
  ]) {
    const original = f.read(path);
    f.write(path, content);
    f.commit();
    assert.throws(() => discoverApplicationTests(f.root, base), /Audit 1/, path);
    f.write(path, original);
    f.commit();
  }
});

test('application verification rejects unapproved areas and test entry or tool drift', (t) => {
  const path = 'tests/fe-019/family.test.mjs';
  const f = fixture(t, {sliceNumber: '019', verificationPath: path});
  assert.throws(() => verifyApplicationTests(f.root), /Applicable application tests missing/);
  f.delivery();
  f.commit();
  const manifest = (scripts, vitest = '3.2.7') => f.json('package.json', {
    scripts, devDependencies: { vitest },
  });
  manifest({});
  assert.throws(() => verifyApplicationTests(f.root), /Required test:app command/);
  manifest({ 'test:app': 'vitest run tests/fe-001 --passWithNoTests' });
  assert.throws(() => verifyApplicationTests(f.root), /Required test:app command/);
  const command = { 'test:app': 'vitest run tests/fe-001' };
  manifest(command);
  assert.throws(() => verifyApplicationTests(f.root), /Required exact installed Vitest/);
  mkdirSync(join(f.root, 'node_modules/vitest'), {recursive: true});
  f.json('node_modules/vitest/package.json', {version: '3.2.6'});
  assert.throws(() => verifyApplicationTests(f.root), /Required exact installed Vitest/);
  f.json('node_modules/vitest/package.json', {version: '3.2.7'});
  manifest(command, '^3.2.7');
  assert.throws(() => verifyApplicationTests(f.root), /Required exact installed Vitest/);
  manifest(command);
  f.write('tests/unapproved.test.mjs', '');
  f.commit();
  assert.throws(() => verifyApplicationTests(f.root, {base: f.base}), /Unauthorized application test path/);
  mkdirSync(join(f.root, 'tests/evidence'));
  f.write('tests/evidence/unapproved.test.mjs', '');
  assert.throws(() => verifyApplicationTests(f.root, {base: f.base}), /Invalid application test path in acceptance evidence/);
});

async function checkP0TaskGroup(t, {commonGap = false} = {}) {
  const f = fixture(t);
  const blockedTest = 'tests/fixture-blocked.test.mjs';
  const blockedCode = 'apps/miniprogram/blocked.ts';
  const [openapiPath] = PATHS.contract;
  const pinnedContract = JSON.parse(f.read(openapiPath));
  pinnedContract.paths['/blocked'] = {get: {operationId: 'blocked', responses: {'200': {description: 'initial'}}}};
  f.write(openapiPath, JSON.stringify(pinnedContract));
  const contract = JSON.parse(f.read('.specify/contract-source.json'));
  contract.files[0].sourceBlob = gitBlob(f.read(openapiPath));
  contract.files[0].sha256 = digest(f.read(openapiPath));
  f.json('.specify/contract-source.json', contract);
  const common = commonGap ? '[CONTRACT] GAP: required common consent and identity missing\n' : '';
  f.write(`${folder}/spec.md`, f.spec + '\n[CONTRACT] GET /blocked\n' +
    '[CONTRACT] GAP: local:future missing optional endpoint\n' + common);
  const plan = `${folder}/plan.md`;
  const ownershipRecord = JSON.parse(f.read(ownership));
  ownershipRecord.owners[blockedTest] = [feature];
  ownershipRecord.owners[blockedCode] = [feature];
  f.json(ownership, ownershipRecord);
  const ready = {tasks: ['T001'], paths: [applicationPath, testPath], operations: ['GET /fixture'], gaps: []};
  const blocked = {tasks: ['T002'], paths: [blockedCode, blockedTest], operations: ['GET /blocked'], gaps: ['future']};
  f.write(plan, f.read(plan) + `\n[ALLOW] ${blockedTest}\n[ADMISSION] ${JSON.stringify(ready)}\n[ADMISSION] ${JSON.stringify(blocked)}\n`);
  const taskFile = `${folder}/tasks.md`;
  f.write(taskFile, f.read(taskFile) + `- [ ] T002 Finish later [REQ:V1-C36] [VERIFY:test:${blockedTest}]\n`);
  renewAudit(f, f.base, []);
  const base = f.commit();
  f.delivery(true, base);
  f.commit();
  if (commonGap) {
    await assert.rejects(f.validate({base}), /Contract gap blocks implementation/);
    return;
  }
  assert.equal(await f.validate({base}), 1);
  const latest = structuredClone(pinnedContract);
  latest.paths['/blocked'].get.responses['200'].description = 'new elsewhere';
  const upstream = 'f'.repeat(40);
  const imported = JSON.parse(f.read('.specify/authority-source.json'));
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.endsWith('/git/ref/heads/main')) {
      return Response.json({ref: 'refs/heads/main', object: {type: 'commit', sha: upstream}});
    }
    if (url.endsWith(`/${upstream}?recursive=1`)) {
      return Response.json({tree: [...imported.files, ...contract.files].map(({sourcePath, sourceBlob}) => ({
        path: sourcePath, mode: '100644', type: 'blob',
        sha: sourcePath === openapiPath ? gitBlob(Buffer.from(JSON.stringify(latest))) : sourceBlob,
      }))});
    }
    if (url.endsWith(`/${upstream}/${openapiPath}`)) return new Response(JSON.stringify(latest));
    throw new Error(`Unexpected fixture request: ${url}`);
  });
  assert.equal(await f.validate({base, remote: true}), 1);
  latest.paths['/fixture'].get.security = [{reviewedAuthorizationChanged: []}];
  await assert.rejects(f.validate({base, remote: true}), /STALE contract|unresolvable component reference/);

  const binding = JSON.parse(f.read(bindingPath));
  const evidence = JSON.parse(f.read(evidencePath));
  f.write(blockedCode, 'export {};\n');
  binding.files[blockedCode] = digest(f.read(blockedCode));
  f.json(bindingPath, binding);
  evidence.binding = digest(f.read(bindingPath));
  evidence.tasks.T001.files.push(blockedCode);
  f.json(evidencePath, evidence);
  f.commit();
  await assert.rejects(f.validate({base}), /outside the admitted task group|blocked task group/);
}

test('P0 admits an independent task and locks its actual freshness scope', async (t) => checkP0TaskGroup(t));

test('P0 blocks otherwise admitted groups when common consent and identity are missing',
  async (t) => checkP0TaskGroup(t, {commonGap: true}));

test('P0 verifies a new FE-019 suite without a hardcoded test directory', (t) => {
  const path = 'tests/fe-019/family.test.mjs';
  const f = fixture(t, {sliceNumber: '019', verificationPath: path});
  f.delivery();
  f.write(path, 'import {expect, test} from "vitest"; test("actually runs", () => expect(9).toBe(9));\n');
  f.commit();
  f.write('.git/info/exclude', '/node_modules\n');
  symlinkSync(join(process.cwd(), 'node_modules'), join(f.root, 'node_modules'), 'dir');
  assert.equal(verifyApplicationTests(f.root, {base: f.base}), true);
  f.write(path, 'import {expect, test} from "vitest"; test("missing matcher", () => { expect(2 + 2); });\n');
  f.commit();
  assert.throws(() => verifyApplicationTests(f.root, {base: f.base}), /family\.test\.mjs:1:\d+:.*without a matcher/);
  f.write(path, 'import {expect as check, it} from "vitest"; it("missing matcher", () => (check(4)));\n');
  f.commit();
  assert.throws(() => verifyApplicationTests(f.root, {base: f.base}), /without a matcher/);
  f.write(path, 'import {expect as check, test} from "vitest"; test("uses and checks a value", () => {\n' +
    'const assertion = check(4); assertion.toBe(4); const {check: localCheck} = {check: () => 4}; localCheck();\n});\n');
  f.commit();
  assert.equal(verifyApplicationTests(f.root, {base: f.base}), true);
  f.write(path, 'import {test} from "vitest"; test("registered but empty", () => {});\n');
  f.commit();
  assert.throws(() => verifyApplicationTests(f.root, {base: f.base}), /did not pass/);
  f.write(path, 'import {test} from "vitest"; test.skip("does not run", () => {});\n');
  f.commit();
  assert.throws(() => verifyApplicationTests(f.root, {base: f.base}), /did not run|did not pass/);
  f.write(path, 'import {expect, test} from "vitest"; test.only("selector", () => expect(9).toBe(9));\n');
  f.commit();
  assert.throws(() => verifyApplicationTests(f.root, {base: f.base}), /did not pass/);
  f.write(path, 'import {expect, test} from "vitest"; test("fails", () => expect(9).toBe(0));\n');
  f.commit();
  assert.throws(() => verifyApplicationTests(f.root, {base: f.base}), /did not pass/);
  rmSync(join(f.root, path));
  f.commit();
  assert.throws(() => verifyApplicationTests(f.root, {base: f.base}), /Applicable application tests missing/);
  symlinkSync('../bootstrap.test.mjs', join(f.root, path));
  f.commit();
  assert.throws(() => verifyApplicationTests(f.root, {base: f.base}), /Invalid application test path/);
});

test('A2-52-03 accepts generated additions only for a reviewed local contract scope', async (t) => {
  const before = 'export interface paths { "/api/v1/me": { get: operations["getMe"]; }; }\n' +
    'export interface operations { getMe: { responses: { 200: string } }; }\n' +
    'export interface components { schemas: { Me: string }; }\n';
  const added = before.replace('}; }\n', '}; "/unrelated": { get: operations["extra"]; }; }\n')
    .replace('getMe: { responses:', 'extra: { responses: { 200: number } }; getMe: { responses:');
  const upstream = baseContractDocument();
  upstream.paths['/unrelated'] = {get: {operationId: 'extra'}};
  const f = contractFreshnessFixture(t, upstream, {
    declarationsChanged: true, typeSource: before, nextTypeSource: added,
  });
  const full = new Set(['GET /api/v1/me', 'GET /api/v1/other']);
  for (const dependencies of [f.dependencies, {operations: full}, {operations: full, taskScoped: true}]) {
    await assert.rejects(verifyFreshness(f.manifest, 'contract', {...f, dependencies}), /STALE contract/);
  }
  const scoped = {...f.dependencies, taskScoped: true};
  assert.equal((await verifyFreshness(f.manifest, 'contract', {...f, dependencies: scoped})).status,
    'CURRENT_WITH_UNRELATED_DRIFT');
  const typesOnly = contractFreshnessFixture(t, baseContractDocument(), {
    declarationsChanged: true, typeSource: before, nextTypeSource: before.replace('Me: string', 'Me: string; Extra: number'),
  });
  await assert.rejects(verifyFreshness(typesOnly.manifest, 'contract', typesOnly), /generated declarations changed/);

  const changed = contractFreshnessFixture(t, upstream, {
    declarationsChanged: true, typeSource: before, nextTypeSource: added.replace('200: string', '200: boolean'),
  });
  await assert.rejects(verifyFreshness(changed.manifest, 'contract', {...changed, dependencies: scoped}), /generated declarations changed/);
});

test('P0 scopes generated type changes to a reviewed operation and its reachable types', async (t) => {
  const before = 'export interface paths { "/api/v1/me": { get: operations["getMe"]; }; ' +
    '"/api/v1/other": { get: operations["getOther"]; }; }\n' +
    'export interface operations { getMe: { body: components["schemas"]["Me"] }; ' +
    'getOther: { body: components["schemas"]["Other"] }; }\n' +
    'export interface components { schemas: { Me: { profile: components["schemas"]["Profile"] }; ' +
    'Profile: { name: string }; Other: number; }; }\n';
  const upstream = baseContractDocument();
  upstream.paths['/api/v1/other'].get.responses['200'].description = 'changed elsewhere';
  const outside = before.replace('Other: number', 'Other: boolean');
  const f = contractFreshnessFixture(t, upstream, {declarationsChanged: true, typeSource: before, nextTypeSource: outside});
  await assert.rejects(verifyFreshness(f.manifest, 'contract', f), /whole OpenAPI contract/);
  const scoped = {...f, dependencies: {...f.dependencies, taskScoped: true}};
  assert.equal((await verifyFreshness(f.manifest, 'contract', scoped)).status, 'CURRENT_WITH_UNRELATED_DRIFT');
  const direct = contractFreshnessFixture(t, upstream, {
    declarationsChanged: true, typeSource: before, nextTypeSource: outside.replace('name: string', 'name: number'),
  });
  await assert.rejects(verifyFreshness(direct.manifest, 'contract',
    {...direct, dependencies: {...direct.dependencies, taskScoped: true}}), /generated declarations changed/);
  const generic = before.replace('body: components["schemas"]["Me"]', 'body: keyof components["schemas"]');
  const whole = contractFreshnessFixture(t, upstream, {
    declarationsChanged: true, typeSource: generic, nextTypeSource: generic.replace('Other: number', 'Other: boolean'),
  });
  await assert.rejects(verifyFreshness(whole.manifest, 'contract',
    {...whole, dependencies: {...whole.dependencies, taskScoped: true}}), /generated declarations changed/);
});

test('A2-52-02 checks grouped device video above 16 MiB against its tracked Git blob', async (t) => {
  const media = 'tests/evidence/synthetic-video.mp4';
  const padding = Buffer.alloc(17 * 1024 * 1024);
  padding.writeUInt32BE(padding.length);
  padding.write('free', 4);
  const bytes = Buffer.concat([fixtureVideo, padding]);
  const f = fixture(t, {verificationType: 'device', acceptanceArtifacts: {[media]: bytes}});
  const planPath = `${folder}/plan.md`;
  const group = {tasks: ['T001'], paths: [applicationPath, f.verificationPath, media],
    operations: ['GET /fixture'], gaps: []};
  f.write(planPath, f.read(planPath) + `\n[ADMISSION] ${JSON.stringify(group)}\n`);
  renewAudit(f, f.base, []);
  const base = f.commit();
  f.delivery(true, base);
  f.commit();
  assert.equal(await f.validate({base}), 1);

  f.write(media, fixtureVideo);
  await assert.rejects(f.validate({base}), /checkout differs/);

  rmSync(join(f.root, media));
  symlinkSync('device.json', join(f.root, media));
  f.commit();
  await assert.rejects(f.validate({base}), /regular committed file/);

  f.write(planPath, f.read(planPath).toString().replace(JSON.stringify(media), '"tests/evidence/../escaped.mp4"'));
  await assert.rejects(f.validate({base}), /unauthorized task group path/);
});

function buildMaintenanceTestHelper({ includePathFilter = false, includeContains = false, counts = 'operationCount: 1, jsonCount: 0, contentlessCount: 1,' } = {}) {
  return `import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { operationResponses, responseSchemas } from '../../apps/miniprogram/transport/contract-statuses';
import { decodeResponse } from '../../apps/miniprogram/transport/response-contract';
import { generateTransportContract } from './generate-transport-contract.mjs';

const document = JSON.parse(readFileSync(new URL('../../packages/generated/openapi.json', import.meta.url), 'utf8'));

function dereference(value) {
  if (Array.isArray(value)) return value.map(dereference);
  if (value === null || typeof value !== 'object') return value;
  if ('$ref' in value) return dereference(document.components.schemas[value.$ref.split('/').at(-1)]);
  return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, dereference(child)]));
}

function expandMetadata(index) {
  const schema = responseSchemas[index];
  return Object.fromEntries(Object.entries(schema).map(([keyword, value]) => {
    if (keyword === 'properties') {
      return [keyword, Object.fromEntries(Object.entries(value).map(([key, child]) => [key, expandMetadata(child)]))];
    }
    if (keyword === 'items' || keyword === 'propertyNames' || ${includeContains ? "keyword === 'contains' || " : ''}(keyword === 'additionalProperties' && typeof value === 'number')) {
      return [keyword, expandMetadata(value)];
    }
    if (['anyOf', 'allOf', 'oneOf'].includes(keyword)) return [keyword, value.map(expandMetadata)];
    return [keyword, value];
  }));
}

test('every declared response preserves the full reachable OpenAPI schema and rejects the wrong media', () => {
  let operationCount = 0;
  let jsonCount = 0;
  let contentlessCount = 0;
  for (const [path, operations] of Object.entries(document.paths)) {
    for (const [method, operation] of Object.entries(operations)) {
      ${includePathFilter ? "if (['parameters', 'summary', 'description', 'servers'].includes(method)) continue;\n      " : ''}operationCount += 1;
      for (const [statusText, response] of Object.entries(operation.responses)) {
        const status = Number(statusText);
        const label = \`\${method.toUpperCase()} \${path} \${status}\`;
        const metadata = operationResponses[path][method][status];
        if (response.content === undefined) {
          contentlessCount += 1;
          expect(metadata, label).toBeNull();
          expect(decodeResponse(path, method, status, ''), label).toEqual({ kind: 'data', status, data: undefined, error: undefined });
        } else {
          jsonCount += 1;
          const original = dereference(response.content['application/json'].schema);
          expect(expandMetadata(metadata), label).toEqual(original);
          expect(decodeResponse(path, method, status, '{}', { 'Content-Type': 'text/plain' }), label).toEqual({ kind: 'invalid' });
        }
      }
    }
  }
  expect({ operationCount, jsonCount, contentlessCount }).toEqual({
    ${counts}
  });
});

test('preserves sibling regression check', () => {
  expect(decodeResponse('/fixture', 'get', 200, '')).toEqual({ kind: 'data', status: 200, data: undefined, error: undefined });
  expect(typeof generateTransportContract).toBe('function');
});
`;
}

function buildTransportGeneratorSource({ dropContains = false, dropStatus = false, mutateCode = '', suffix = '' } = {}) {
  return `const methods = new Set(['get', 'post', 'patch', 'put', 'delete', 'head', 'options']);
const pathMetadata = new Set(['parameters', 'summary', 'description', 'servers']);
const ignored = new Set(${dropContains ? "['title', 'contains']" : "['title']"});

export function generateTransportContract(document) {
  const responseSchemas = [];
  const indexByKey = new Map();
  function deref(schema) {
    if (!schema || typeof schema !== 'object') return schema;
    if ('$ref' in schema) return deref(document.components.schemas[schema.$ref.split('/').pop()]);
    return schema;
  }
  function intern(raw) {
    const schema = deref(raw);
    const out = {};
    for (const [k, v] of Object.entries(schema)) {
      if (ignored.has(k)) continue;
      if (k === 'properties') out[k] = Object.fromEntries(Object.entries(v).map(([p, c]) => [p, intern(c)]));
      else if (k === 'items' || k === 'propertyNames' || k === 'contains' || (k === 'additionalProperties' && typeof v === 'object')) {
        out[k] = intern(v);
      } else if (k === 'anyOf' || k === 'allOf' || k === 'oneOf') out[k] = v.map(intern);
      else out[k] = v;
    }
    const key = JSON.stringify(out);
    if (!indexByKey.has(key)) {
      indexByKey.set(key, responseSchemas.length);
      responseSchemas.push(out);
    }
    return indexByKey.get(key);
  }
  const operationResponses = {};
  for (const [path, item] of Object.entries(document.paths)) {
    operationResponses[path] = {};
    for (const [method, op] of Object.entries(item)) {
      if (pathMetadata.has(method)) continue;
      if (!methods.has(method)) throw new Error('Unsupported path item: ' + path + ' ' + method);
      operationResponses[path][method] = {};
      for (const [status, res] of Object.entries(op.responses)) {
        operationResponses[path][method][status] = res.content === undefined${dropStatus ? ' || true' : ''}
          ? null
          : intern(res.content['application/json'].schema);
      }
    }
  }
  return { operationResponses, responseSchemas };
}

export function renderTransportContract({ operationResponses, responseSchemas }) {
  return ('export const operationResponses: Record<string, Record<string, Record<number, number | null>>> = ' +
    JSON.stringify(operationResponses, null, 2) + '${suffix};\\n\\n' +
    'export const responseSchemas: readonly Record<string, unknown>[] = ' +
    JSON.stringify(responseSchemas, null, 2) + '${suffix};\\n')${mutateCode};
}
`;
}

function transportMaintenanceFixture(t, { withCounts = 'operationCount: 1, jsonCount: 0, contentlessCount: 1,' } = {}) {
  const f = fixture(t);
  const [openapiPath] = PATHS.contract;
  const contractManifestPath = '.specify/contract-source.json';
  const impactPath = '.specify/sync-impact.json';
  const responseContractPath = 'apps/miniprogram/transport/response-contract.ts';
  const analyzePath = `${folder}/analyze.md`;
  const planPath = `${folder}/plan.md`;
  const contract = JSON.parse(f.read(openapiPath));
  contract.paths['/fixture'].get.responses = {'200': {description: 'ok'}};
  const contractManifest = JSON.parse(f.read(contractManifestPath));
  const previous = contractManifest.sourceCommit;
  const refreshManifest = (commit) => {
    contractManifest.sourceCommit = commit;
    f.json(openapiPath, contract);
    const entry = contractManifest.files.find(({sourcePath}) => sourcePath === openapiPath);
    entry.sha256 = digest(f.read(openapiPath));
    entry.sourceBlob = gitBlob(f.read(openapiPath));
    f.json(contractManifestPath, contractManifest);
  };
  refreshManifest(previous);

  f.write(planPath, f.read(planPath).toString() + '[ALLOW] tests/fe-001/\n');
  const registry = JSON.parse(f.read(ownership));
  registry.owners['apps/miniprogram/transport/'] = [feature];
  registry.owners['tests/fe-001/'] = [feature];
  f.json(ownership, registry);

  mkdirSync(join(f.root, indexPath, '..'), {recursive: true});
  mkdirSync(join(f.root, generatorPath, '..'), {recursive: true});
  const baseGeneratorSource = buildTransportGeneratorSource();
  f.write(generatorPath, baseGeneratorSource);
  f.write(responseContractPath, 'export function decodeResponse(v: unknown) { return v; }\n');
  const baseCountTest = buildMaintenanceTestHelper({ counts: withCounts });
  f.write(countTestPath, baseCountTest);

  const runLocalGen = (src, doc) => {
    const fn = new Function('document', src.replace(/^export /gm, '') + '\nreturn renderTransportContract(generateTransportContract(document));');
    return fn(doc);
  };
  const writeDerivedIndex = (src = f.read(generatorPath).toString(), doc = contract) => {
    f.write(indexPath, runLocalGen(src, doc));
  };
  writeDerivedIndex(baseGeneratorSource, contract);
  f.json(auditPath, {
    ...JSON.parse(f.read(auditPath)),
    artifacts: Object.fromEntries(planningFiles.map((name) => [name, planDigest(name, f.read(`${folder}/${name}`).toString())])),
  });
  const base = f.commit();

  const syncWithParametersAndContains = ({ includeMaintenance = true, pairedAuthority = false, extraArtifacts = [] } = {}) => {
    contract.paths['/fixture'].parameters = [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }];
    contract.paths['/fixture'].summary = 'Fixture path summary';
    contract.paths['/new-contains'] = {
      post: {
        parameters: [{ name: 'scope', in: 'path', required: true, schema: { type: 'integer', const: 1 } }],
        responses: {
          '200': {
            description: 'ok',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['score', 'flags'],
                  properties: {
                    score: { type: 'number', enum: [1, 2.5] },
                    flags: { type: 'array', contains: { type: 'string', const: 'NOT_ASSESSED' } },
                  },
                },
              },
            },
          },
        },
      },
    };
    const next = '2'.repeat(40);
    refreshManifest(next);
    const impact = {
      repository: REPOSITORY,
      snapshots: {
        contract: {
          previous, next, files: [openapiPath], rationale: 'Sync OpenAPI with path parameters and contains constraint',
          changedSpecArtifacts: pairedAuthority ? [...extraArtifacts, auditPath] : extraArtifacts,
        },
      },
    };
    if (pairedAuthority) {
      const authorityChanges = modifyAuthority(f);
      const authManifestPath = '.specify/authority-source.json';
      const authManifest = JSON.parse(f.read(authManifestPath));
      authManifest.sourceCommit = next;
      f.json(authManifestPath, authManifest);
      const authSync = JSON.parse(f.read(impactPath)).snapshots.authority;
      authSync.next = next;
      authSync.changedSpecArtifacts = extraArtifacts.filter((p) => p.endsWith('.md'));
      impact.snapshots.authority = authSync;
      writeImpact(f, base, authorityChanges, {
        [specPath]: {
          disposition: 'converged',
          rationale: 'Converge Spec and cross-artifact analysis for newly added contract operations.',
          evidence: 'Synthetic Plan AI 2 convergence review',
          changedArtifacts: authSync.changedSpecArtifacts,
        },
      });
      if (extraArtifacts.includes(specPath)) {
        f.write(specPath, f.spec.replace('[CONTRACT] GET /fixture', '[CONTRACT] GET /fixture\n[CONTRACT] POST /new-contains'));
      }
      f.write(analyzePath, '# Updated analysis\nConverged GET /fixture and POST /new-contains.\n');
      renewAudit(f, base, authorityChanges);
    }
    if (includeMaintenance) {
      f.write(responseContractPath, 'export function decodeResponse(v: unknown, hasContains = true) { return hasContains ? v : null; }\n');
      f.write(countTestPath, buildMaintenanceTestHelper({
        includePathFilter: true,
        includeContains: true,
        counts: 'operationCount: 2, jsonCount: 1, contentlessCount: 1,',
      }));
      writeDerivedIndex(f.read(generatorPath).toString(), contract);
      impact.snapshots.contract.maintenance = {
        feature,
        rationale: 'Upgrade transport validator and test suite for number and contains support',
        files: {
          [responseContractPath]: digest(f.read(responseContractPath)),
          [countTestPath]: digest(f.read(countTestPath)),
        },
      };
    }
    f.json(impactPath, impact);
  };

  return {
    ...f, base, contract, responseContractPath, analyzePath, planPath, runLocalGen, writeDerivedIndex,
    syncWithParametersAndContains, validate: (options) => f.validate({base, ...options}),
  };
}

test('contract sync handles OpenAPI path-item metadata and rejects unknown path keys', async (t) => {
  const f = contractIndexFixture(t, {countTest: fixtureCountTest});
  const [openapiPath] = PATHS.contract;
  const manifestPath = '.specify/contract-source.json';
  const manifest = JSON.parse(f.read(manifestPath));
  const doc = JSON.parse(f.read(openapiPath));
  doc.paths['/fixture'].parameters = [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }];
  doc.paths['/fixture'].summary = 'Fixture summary';
  doc.paths['/fixture'].description = 'Fixture description';
  doc.paths['/fixture'].servers = [{ url: 'https://api.example.test' }];
  f.json(openapiPath, doc);
  manifest.files[0].sha256 = digest(f.read(openapiPath));
  manifest.files[0].sourceBlob = gitBlob(f.read(openapiPath));
  f.json(manifestPath, manifest);
  const baseWithParams = f.commit();

  const nextDoc = structuredClone(doc);
  nextDoc.paths['/fixture'].get.responses['503'] = {description: 'unavailable'};
  nextDoc.paths['/new-operation'] = {
    parameters: [{ name: 'caseId', in: 'path', required: true, schema: { type: 'string' } }],
    post: { responses: { '201': { description: 'created', content: { 'application/json': { schema: { type: 'object' } } } } } },
  };
  const nextCommit = '4'.repeat(40);
  manifest.sourceCommit = nextCommit;
  f.json(openapiPath, nextDoc);
  manifest.files[0].sha256 = digest(f.read(openapiPath));
  manifest.files[0].sourceBlob = gitBlob(f.read(openapiPath));
  f.json(manifestPath, manifest);
  f.json('.specify/sync-impact.json', {
    repository: REPOSITORY,
    snapshots: {
      contract: {
        previous: manifest.sourceCommit === nextCommit ? JSON.parse(f.git('show', `${baseWithParams}:${manifestPath}`)).sourceCommit : '',
        next: nextCommit,
        files: [openapiPath],
        rationale: 'Verify path-level metadata handling',
        changedSpecArtifacts: [],
      },
    },
  });
  f.write(indexPath, renderLegacyContractStatuses(nextDoc));
  f.write(countTestPath, fixtureCountTest.replace(fixtureBaseCounts, fixtureNextCounts));
  f.commit();
  assert.equal(await f.validate({base: baseWithParams}), 1);

  nextDoc.paths['/new-operation']['x-vendor-unknown'] = true;
  f.json(openapiPath, nextDoc);
  manifest.files[0].sha256 = digest(f.read(openapiPath));
  manifest.files[0].sourceBlob = gitBlob(f.read(openapiPath));
  f.json(manifestPath, manifest);
  f.commit();
  await assert.rejects(f.validate({base: baseWithParams}), /Unsupported OpenAPI path item key/);
});

test('controlled contract sync maintenance supports paired Authority sync and blocks bypasses or downgrades', async (t) => {
  const f = transportMaintenanceFixture(t);
  f.syncWithParametersAndContains({ includeMaintenance: true, pairedAuthority: false });
  f.commit();
  assert.equal(await f.validate(), 1);

  const paired = transportMaintenanceFixture(t);
  paired.syncWithParametersAndContains({ includeMaintenance: true, pairedAuthority: true, extraArtifacts: [specPath, paired.analyzePath] });
  paired.commit();
  assert.equal(await paired.validate(), 1);

  // 负例 1：修改 spec.md / analyze.md 但未续期 audit1.json
  const unrenewedHead = paired.git('rev-parse', 'HEAD');
  const impact = JSON.parse(paired.read('.specify/sync-impact.json'));
  const oldAnalyze = paired.read(paired.analyzePath);
  paired.write(paired.analyzePath, oldAnalyze.toString() + 'extra');
  paired.git('checkout', paired.base, '--', `${folder}/audit1.json`);
  impact.snapshots.contract.changedSpecArtifacts = [specPath, paired.analyzePath];
  paired.json('.specify/sync-impact.json', impact);
  paired.commit();
  await assert.rejects(paired.validate(), /Audit 1 (?:must be renewed|renewal)/);

  // 负例 2：禁止通过 maintenance 渠道顺手修改非传输层路径（如 probe 或 governance）
  paired.git('reset', '--hard', unrenewedHead);
  const bad = transportMaintenanceFixture(t);
  bad.syncWithParametersAndContains({ includeMaintenance: true });
  const badSync = JSON.parse(bad.read('.specify/sync-impact.json'));
  const probePath = 'apps/miniprogram/probes/backend/index.ts';
  mkdirSync(join(bad.root, probePath, '..'), {recursive: true});
  bad.write(probePath, 'export const leaked = true;\n');
  badSync.snapshots.contract.maintenance.files[probePath] = digest(bad.read(probePath));
  bad.json('.specify/sync-impact.json', badSync);
  bad.commit();
  await assert.rejects(bad.validate(), /Path outside transport maintenance scope/);

  // 负例 3：禁止把 contract-statuses.ts 错放进 maintenance.files，也禁止删除必需测试断言
  const bad2 = transportMaintenanceFixture(t);
  bad2.syncWithParametersAndContains({ includeMaintenance: true });
  const bad2Sync = JSON.parse(bad2.read('.specify/sync-impact.json'));
  bad2Sync.snapshots.contract.maintenance.files[indexPath] = digest(bad2.read(indexPath));
  bad2.json('.specify/sync-impact.json', bad2Sync);
  bad2.commit();
  await assert.rejects(bad2.validate(), /must cover exactly the changed transport maintenance files|outside transport maintenance scope/);

  const bad3 = transportMaintenanceFixture(t);
  bad3.syncWithParametersAndContains({ includeMaintenance: true });
  bad3.write(countTestPath, bad3.read(countTestPath).toString().replace('expect(expandMetadata(metadata), label).toEqual(original);', ''));
  const bad3Sync = JSON.parse(bad3.read('.specify/sync-impact.json'));
  bad3Sync.snapshots.contract.maintenance.files[countTestPath] = digest(bad3.read(countTestPath));
  bad3.json('.specify/sync-impact.json', bad3Sync);
  bad3.commit();
  await assert.rejects(bad3.validate(), /dropped required traversal checks/);

  // 负例 4：通过修改生成器丢弃 contains 或注入运行时表达式来伪造“自洽”索引会被 AST 与 schema 等价检查拦截
  for (const genOptions of [
    { dropContains: true },
    { dropStatus: true },
    { mutateCode: " + '\\nexport const evil = Math.random();\\n'" },
    { suffix: ' as any' },
  ]) {
    const fAst = transportMaintenanceFixture(t);
    fAst.syncWithParametersAndContains({ includeMaintenance: true });
    const badGen = buildTransportGeneratorSource(genOptions);
    fAst.write(generatorPath, badGen);
    fAst.writeDerivedIndex(badGen, fAst.contract);
    const s = JSON.parse(fAst.read('.specify/sync-impact.json'));
    s.snapshots.contract.maintenance.files[generatorPath] = digest(fAst.read(generatorPath));
    fAst.json('.specify/sync-impact.json', s);
    fAst.commit();
    await assert.rejects(fAst.validate(), /differs from OpenAPI schema|statuses differ from OpenAPI|invalid or cyclic response schema index|Unexpected export in transport contract metadata|Unsupported expression in transport metadata/);
  }
});

test('standalone transport-maintenance binding passes without contract sync and blocks abuse or stale remote', async (t) => {
  const f = transportMaintenanceFixture(t);
  const newGen = buildTransportGeneratorSource({ suffix: ' as const', mutateCode: " + '\\n// maintained formatting\\n'" });
  f.write(generatorPath, newGen);
  f.write(f.responseContractPath, 'export function decodeResponse(v: unknown) { return v ?? null; }\n');
  f.writeDerivedIndex(newGen, f.contract);
  f.json(bindingPath, {
    repository: REPOSITORY,
    feature,
    kind: 'transport-maintenance',
    rationale: 'Harden response validator and generator output without changing OpenAPI',
    files: {
      [generatorPath]: digest(f.read(generatorPath)),
      [f.responseContractPath]: digest(f.read(f.responseContractPath)),
      [indexPath]: digest(f.read(indexPath)),
    },
  });
  f.commit();
  assert.equal(await f.validate(), 1);

  // 负例：同时改 tasks.md 或 plan.md 均会拒绝
  const validHead = f.git('rev-parse', 'HEAD');
  f.write(`${folder}/tasks.md`, f.read(`${folder}/tasks.md`).toString().replace('- [ ]', '- [x]'));
  f.commit();
  await assert.rejects(f.validate(), /Missing current Change Binding or Task Evidence/);

  f.git('reset', '--hard', validHead);
  f.write(f.planPath, f.read(f.planPath).toString() + '\n<!-- edit -->\n');
  f.commit();
  await assert.rejects(f.validate(), /cannot change frozen Spec, plan, governance, CI or unrelated files/);

  // 负例：同时修改非传输层文件或删除/弱化 count test AST 断言会拒绝
  f.git('reset', '--hard', validHead);
  f.write(countTestPath, f.read(countTestPath).toString().replace(/decodeResponse/g, 'noopFn'));
  const b = JSON.parse(f.read(bindingPath));
  b.files[countTestPath] = digest(f.read(countTestPath));
  f.json(bindingPath, b);
  f.commit();
  await assert.rejects(f.validate(), /dropped required runtime imports|dropped required traversal checks/);

  // 负例：在 --remote 模式下若远端 OpenAPI 已 STALE，独立维护 PR 必须被拒（须先走合同同步）
  f.git('reset', '--hard', validHead);
  const authManifest = JSON.parse(f.read('.specify/authority-source.json'));
  const contractManifest = JSON.parse(f.read('.specify/contract-source.json'));
  const nextContract = structuredClone(f.contract);
  nextContract.paths['/fixture'].get.responses['502'] = { description: 'bad gateway' };
  const nextBytes = Buffer.from(JSON.stringify(nextContract));
  const remoteCommit = '9'.repeat(40);
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.endsWith('/git/ref/heads/main')) return Response.json({ref: 'refs/heads/main', object: {type: 'commit', sha: remoteCommit}});
    if (url.includes('/git/trees/')) {
      return Response.json({truncated: false, tree: [...authManifest.files, ...contractManifest.files].map((file) => ({
        path: file.sourcePath, type: 'blob', mode: '100644',
        sha: file.sourcePath === PATHS.contract[0] && url.includes(remoteCommit) ? gitBlob(nextBytes) : file.sourceBlob,
      }))});
    }
    if (url.endsWith(`/${remoteCommit}/${PATHS.contract[0]}`)) return new Response(nextBytes);
    const filePath = decodeURIComponent(url.split(/\/[a-f0-9]{40}\//)[1]);
    return new Response(f.read(filePath));
  });
  await assert.rejects(f.validate({ remote: true }), /STALE contract/);
});

test('resolveGovernanceBase accepts verified main push events, rejects spoofed payloads, and unblocks governance-only merges', async (t) => {
  const f = fixture(t);
  f.write('specs/README.md', f.read('specs/README.md').toString() + '\n<!-- pure governance documentation update -->\n');
  const mergeHead = f.commit();
  const eventPath = join(f.root, '.git', 'push-event.json');
  writeFileSync(eventPath, JSON.stringify({ ref: 'refs/heads/main', before: f.base, after: mergeHead }));

  assert.equal(resolveGovernanceBase(f.root, {
    GOVERNANCE_BASE: 'a'.repeat(40),
    GITHUB_EVENT_NAME: 'push',
    GITHUB_REF: 'refs/heads/main',
    GITHUB_EVENT_PATH: eventPath,
  }), 'a'.repeat(40));
  assert.equal(resolveGovernanceBase(f.root, {
    GITHUB_EVENT_NAME: 'push',
    GITHUB_REF: 'refs/heads/main',
    GITHUB_EVENT_PATH: eventPath,
  }), f.base);
  assert.equal(resolveGovernanceBase(f.root, { GITHUB_EVENT_NAME: 'pull_request', GITHUB_REF: 'refs/heads/feature' }), undefined);

  for (const badEvent of [
    { ref: 'refs/heads/dev', before: f.base, after: mergeHead },
    { ref: 'refs/heads/main', before: '0'.repeat(40), after: mergeHead },
    { ref: 'refs/heads/main', before: 'f'.repeat(40), after: mergeHead },
    { ref: 'refs/heads/main', before: f.base, after: f.base },
    { ref: 'refs/heads/main', before: mergeHead, after: mergeHead },
  ]) {
    writeFileSync(eventPath, JSON.stringify(badEvent));
    assert.throws(() => resolveGovernanceBase(f.root, {
      GITHUB_EVENT_NAME: 'push',
      GITHUB_REF: 'refs/heads/main',
      GITHUB_EVENT_PATH: eventPath,
    }), /Invalid GitHub push governance event payload|ancestor of HEAD/);
  }

  // 在远端 OpenAPI 已有漂移时：纯治理合并后的 push CI（带 base + verifyPinnedRemote）应通过；
  // 而无 base 的独立 --remote 仍报 STALE；且含规划/实现改动时仍拦截 STALE。
  const authManifest = JSON.parse(f.read('.specify/authority-source.json'));
  const contractManifest = JSON.parse(f.read('.specify/contract-source.json'));
  const [openapiPath] = PATHS.contract;
  const drifted = JSON.parse(f.read(openapiPath));
  drifted.paths['/fixture'].get.responses = { '504': { description: 'gateway timeout' } };
  const driftedBytes = Buffer.from(JSON.stringify(drifted));
  const remoteCommit = '8'.repeat(40);
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.endsWith('/git/ref/heads/main')) return Response.json({ref: 'refs/heads/main', object: {type: 'commit', sha: remoteCommit}});
    if (url.includes('/git/trees/')) {
      return Response.json({truncated: false, tree: [...authManifest.files, ...contractManifest.files].map((file) => ({
        path: file.sourcePath, type: 'blob', mode: '100644',
        sha: file.sourcePath === openapiPath && url.includes(remoteCommit) ? gitBlob(driftedBytes) : file.sourceBlob,
      }))});
    }
    if (url.endsWith(`/${remoteCommit}/${openapiPath}`)) return new Response(driftedBytes);
    const filePath = decodeURIComponent(url.split(/\/[a-f0-9]{40}\//)[1]);
    return new Response(f.read(filePath));
  });

  writeFileSync(eventPath, JSON.stringify({ ref: 'refs/heads/main', before: f.base, after: mergeHead }));
  const resolvedBase = resolveGovernanceBase(f.root, {
    GITHUB_EVENT_NAME: 'push',
    GITHUB_REF: 'refs/heads/main',
    GITHUB_EVENT_PATH: eventPath,
  });
  assert.equal(await validateGovernance(f.root, { base: resolvedBase, repository: REPOSITORY, remote: true, verifyPinnedRemote: true }), 1);
  await assert.rejects(validateGovernance(f.root, { repository: REPOSITORY, remote: true, verifyPinnedRemote: true }), /STALE contract/);

  f.delivery(true, mergeHead);
  const deliveryHead = f.commit();
  writeFileSync(eventPath, JSON.stringify({ ref: 'refs/heads/main', before: mergeHead, after: deliveryHead }));
  await assert.rejects(validateGovernance(f.root, {
    base: resolveGovernanceBase(f.root, { GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/main', GITHUB_EVENT_PATH: eventPath }),
    repository: REPOSITORY,
    remote: true,
    verifyPinnedRemote: true,
  }), /STALE contract/);
});

test('AST preservation blocks commented markers, hardcoded counts, dead branches, sibling deletions, and unsafe schema refs', async (t) => {
  // 1. 复现 Codex P1 攻击路径：注释伪造 marker、硬编码计数、死分支屏蔽、删减 expandMetadata 递归、删除或 skip 既有同级用例
  const f = transportMaintenanceFixture(t);
  f.syncWithParametersAndContains({ includeMaintenance: true });
  const originalTest = f.read(countTestPath).toString();
  const siblingPreserved = `test('preserves sibling regression check', () => {\n  expect(decodeResponse('/fixture', 'get', 200, '')).toEqual({ kind: 'data', status: 200, data: undefined, error: undefined });\n  expect(typeof generateTransportContract).toBe('function');\n});`;

  const commentHardcodedSpoof = `import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { operationResponses, responseSchemas } from '../../apps/miniprogram/transport/contract-statuses';
import { decodeResponse } from '../../apps/miniprogram/transport/response-contract';
import { generateTransportContract } from './generate-transport-contract.mjs';
test('every declared response preserves the full reachable OpenAPI schema and rejects the wrong media', () => {
  // expect(expandMetadata(metadata), label).toEqual(original);
  // decodeResponse('/fixture', 'get', 200, '');
  let operationCount = 2;
  let jsonCount = 1;
  let contentlessCount = 1;
  expect({ operationCount, jsonCount, contentlessCount }).toEqual({
    operationCount: 2, jsonCount: 1, contentlessCount: 1,
  });
});
${siblingPreserved}
`;

  const conditionalGuardBypass = originalTest.replace(
    'expect(expandMetadata(metadata), label).toEqual(original);',
    'if (operationCount < 0) { expect(expandMetadata(metadata), label).toEqual(original); }',
  );
  const deadLoopBypass = originalTest.replace(
    'for (const [path, operations] of Object.entries(document.paths)) {',
    'if (false) for (const [path, operations] of Object.entries(document.paths)) {',
  );
  const skipSiblingBypass = originalTest.replace(
    "test('preserves sibling regression check'",
    "test.skip('preserves sibling regression check'",
  );
  const deletedSiblingBypass = originalTest.replace(siblingPreserved, '');
  const guttedExpandMetadata = originalTest.replace(
    /function expandMetadata\(index\) \{[\s\S]*?\n\}/,
    'function expandMetadata(index) { return responseSchemas[index]; }',
  );
  const toEqualMetadataSelfBypass = originalTest.replace(
    'expect(expandMetadata(metadata), label).toEqual(original);',
    'expect(expandMetadata(metadata), label).toEqual(metadata);',
  );
  const ternarySchemaBypass = originalTest.replace(
    'expect(expandMetadata(metadata), label).toEqual(original);',
    'expect(false ? expandMetadata(metadata) : original, label).toEqual(original);',
  );
  const dereferenceEarlyReturn = originalTest.replace(
    'function dereference(value) {', 'function dereference(value) {\n  return value;',
  );
  const replacedImportedDecoder = originalTest.replace(
    "import { decodeResponse } from '../../apps/miniprogram/transport/response-contract';",
    "import { decodeResponse as realDecodeResponse } from '../../apps/miniprogram/transport/response-contract';\nconst decodeResponse = () => ({ kind: 'invalid' });",
  );

  const commentWithHelpersSpoof = originalTest.replace(
    /test\('every declared response[\s\S]*?\n\}\);/,
    `test('every declared response preserves the full reachable OpenAPI schema and rejects the wrong media', () => {
  // expect(expandMetadata(metadata), label).toEqual(original);
  // decodeResponse('/fixture', 'get', 200, '');
  let operationCount = 2;
  let jsonCount = 1;
  let contentlessCount = 1;
  expect({ operationCount, jsonCount, contentlessCount }).toEqual({
    operationCount: 2, jsonCount: 1, contentlessCount: 1,
  });
});`,
  );

  for (const spoofedTest of [
    commentHardcodedSpoof,
    commentWithHelpersSpoof,
    conditionalGuardBypass,
    deadLoopBypass,
    skipSiblingBypass,
    deletedSiblingBypass,
    guttedExpandMetadata,
    toEqualMetadataSelfBypass,
    ternarySchemaBypass,
    dereferenceEarlyReturn,
    replacedImportedDecoder,
  ]) {
    f.write(countTestPath, spoofedTest);
    const sync = JSON.parse(f.read('.specify/sync-impact.json'));
    sync.snapshots.contract.maintenance.files[countTestPath] = digest(f.read(countTestPath));
    f.json('.specify/sync-impact.json', sync);
    f.commit();
    await assert.rejects(f.validate(),
      /zero-initialize|unconditional loop|dropped required traversal checks|disabled or focused Vitest modifier|dropped or altered existing test|weakened (?:dereference|expandMetadata) helper|dropped required runtime imports|module\/shared setup/);
  }

  // 2. 验证 tests/fe-001/contract.test.mjs 与 tests/fe-001/pathparams.types.ts 维护保全（支持新增，阻止删减）
  const baseWithSupport = fixture(t);
  const [openapiPath] = PATHS.contract;
  const manifestPath = '.specify/contract-source.json';
  const cTestPath = 'tests/fe-001/contract.test.mjs';
  const pTypePath = 'tests/fe-001/pathparams.types.ts';
  const contractDoc = JSON.parse(baseWithSupport.read(openapiPath));
  contractDoc.paths['/fixture'].get.responses = {'200': {description: 'ok'}};
  baseWithSupport.json(openapiPath, contractDoc);
  const cm = JSON.parse(baseWithSupport.read(manifestPath));
  cm.files[0].sha256 = digest(baseWithSupport.read(openapiPath));
  cm.files[0].sourceBlob = gitBlob(baseWithSupport.read(openapiPath));
  baseWithSupport.json(manifestPath, cm);

  baseWithSupport.write(`${folder}/plan.md`, baseWithSupport.read(`${folder}/plan.md`).toString() + '[ALLOW] tests/fe-001/\n');
  const reg = JSON.parse(baseWithSupport.read(ownership));
  reg.owners['apps/miniprogram/transport/'] = [feature];
  reg.owners['tests/fe-001/'] = [feature];
  baseWithSupport.json(ownership, reg);

  mkdirSync(join(baseWithSupport.root, indexPath, '..'), {recursive: true});
  mkdirSync(join(baseWithSupport.root, generatorPath, '..'), {recursive: true});
  const baseGen = buildTransportGeneratorSource();
  baseWithSupport.write(generatorPath, baseGen);
  const runGen = (src, doc) => new Function('document', src.replace(/^export /gm, '') + '\nreturn renderTransportContract(generateTransportContract(document));')(doc);
  baseWithSupport.write(indexPath, runGen(baseGen, contractDoc));
  const baseContractTest = `import { describe, expect, test } from 'vitest';
test('the committed runtime metadata rebuilds exactly from OpenAPI', () => {
  expect(1).toBe(1);
});
test('every declared operation, status and media has an exact runtime entry', () => {
  expect(Object.keys(operationResponses)).toEqual(Object.keys(document.paths));
  for (const [path, operations] of Object.entries(document.paths)) {
    for (const [method, operation] of Object.entries(operations)) {
      const statuses = operationResponses[path][method];
      expect(Object.keys(statuses)).toEqual(Object.keys(operation.responses));
      for (const [status, response] of Object.entries(operation.responses)) {
        if (response.content === undefined) {
          expect(statuses[status]).toBeNull();
        } else {
          expect(responseSchemas[statuses[status]]).toBeDefined();
        }
      }
    }
  }
});
describe('path parameters', () => {
  test('existing check', () => { expect(true).toBe(true); });
});
`;
  const basePathParamTypes = `async function existingParamCheck(): Promise<void> {
  // @ts-expect-error required param
  await transport.request('/fixture', 'get');
}
void existingParamCheck;
`;
  baseWithSupport.write(cTestPath, baseContractTest);
  baseWithSupport.write(pTypePath, basePathParamTypes);
  baseWithSupport.json(auditPath, {
    ...JSON.parse(baseWithSupport.read(auditPath)),
    artifacts: Object.fromEntries(planningFiles.map((name) => [name, planDigest(name, baseWithSupport.read(`${folder}/${name}`).toString())])),
  });
  const bBase = baseWithSupport.commit();

  // 正例：仅在 contract.test.mjs 加入 metadata 过滤 + 在 describe 内追加新测试，且在 pathparams.types.ts 追加新函数
  baseWithSupport.write(cTestPath, baseContractTest
    .replace("for (const [method, operation] of Object.entries(operations)) {", "for (const [method, operation] of Object.entries(operations)) {\n      if (['parameters'].includes(method)) continue;")
    .replace("test('existing check', () => { expect(true).toBe(true); });", "test('existing check', () => { expect(true).toBe(true); });\n  test('added check', () => { expect(2).toBe(2); });"));
  baseWithSupport.write(pTypePath, basePathParamTypes + `\nasync function addedParamCheck(): Promise<void> {\n  // @ts-expect-error extra check\n  await transport.request('/new', 'post');\n}\nvoid addedParamCheck;\n`);
  baseWithSupport.json(bindingPath, {
    repository: REPOSITORY,
    feature,
    kind: 'transport-maintenance',
    rationale: 'Add path-level parameter coverage while preserving all base checks',
    files: {
      [cTestPath]: digest(baseWithSupport.read(cTestPath)),
      [pTypePath]: digest(baseWithSupport.read(pTypePath)),
    },
  });
  const goodSupportHead = baseWithSupport.commit();
  assert.equal(await baseWithSupport.validate({ base: bBase }), 1);

  // 反例：删减 @ts-expect-error 或删减 contract.test.mjs 既有 test / 遍历断言
  baseWithSupport.git('reset', '--hard', goodSupportHead);
  baseWithSupport.write(pTypePath, basePathParamTypes.replace('// @ts-expect-error required param\n', ''));
  let bJson = JSON.parse(baseWithSupport.read(bindingPath));
  bJson.files[pTypePath] = digest(baseWithSupport.read(pTypePath));
  baseWithSupport.json(bindingPath, bJson);
  baseWithSupport.commit();
  await assert.rejects(baseWithSupport.validate({ base: bBase }), /altered or dropped existing type assertion declaration/);

  baseWithSupport.git('reset', '--hard', goodSupportHead);
  baseWithSupport.write(pTypePath, basePathParamTypes.replace('@ts-expect-error required param', '@ts-ignore @ts-expect-error required param'));
  bJson = JSON.parse(baseWithSupport.read(bindingPath));
  bJson.files[pTypePath] = digest(baseWithSupport.read(pTypePath));
  baseWithSupport.json(bindingPath, bJson);
  baseWithSupport.commit();
  await assert.rejects(baseWithSupport.validate({ base: bBase }), /cannot disable compiler checks/);

  baseWithSupport.git('reset', '--hard', goodSupportHead);
  baseWithSupport.write(cTestPath, baseContractTest.replace("expect(responseSchemas[statuses[status]]).toBeDefined();", "// removed"));
  bJson = JSON.parse(baseWithSupport.read(bindingPath));
  bJson.files[cTestPath] = digest(baseWithSupport.read(cTestPath));
  baseWithSupport.json(bindingPath, bJson);
  baseWithSupport.commit();
  await assert.rejects(baseWithSupport.validate({ base: bBase }), /weakened runtime entry traversal assertions/);

  baseWithSupport.git('reset', '--hard', goodSupportHead);
  baseWithSupport.write(cTestPath, baseContractTest.replace("expect(1).toBe(1);", "expect(1).toBeDefined();"));
  bJson = JSON.parse(baseWithSupport.read(bindingPath));
  bJson.files[cTestPath] = digest(baseWithSupport.read(cTestPath));
  baseWithSupport.json(bindingPath, bJson);
  baseWithSupport.commit();
  await assert.rejects(baseWithSupport.validate({ base: bBase }), /dropped or altered existing test/);

  // 3. 验证 verifyTransportMetadataEquivalence 对 __proto__ $ref 和内联 object additionalProperties 拒绝
  assert.throws(() => verifyTransportMetadataEquivalence({
    paths: { '/p': { get: { responses: { '200': { content: { 'application/json': { schema: { $ref: '#/components/schemas/toString' } } } } } } } },
    components: { schemas: {} },
  }, { operationResponses: { '/p': { get: { '200': 0 } } }, responseSchemas: [{ type: 'object' }] }), /missing OpenAPI schema component/);

  assert.throws(() => verifyTransportMetadataEquivalence({
    paths: { '/p': { get: { responses: { '200': { content: { 'application/json': { schema: { type: 'object', additionalProperties: { type: 'string' } } } } } } } } },
  }, { operationResponses: { '/p': { get: { '200': 0 } } }, responseSchemas: [{ type: 'object', additionalProperties: { type: 'string' } }] }), /expected boolean or schema index/);
});

function maintainedContractRegressionSources() {
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  const document = JSON.parse(read('packages/generated/openapi.json'));
  const counts = { operationCount: 0, jsonCount: 0, contentlessCount: 0 };
  for (const [path, item] of Object.entries(document.paths)) {
    for (const [, operation] of contractPathOperations(path, item)) {
      counts.operationCount += 1;
      for (const response of Object.values(operation.responses)) {
        counts[response.content === undefined ? 'contentlessCount' : 'jsonCount'] += 1;
      }
    }
  }
  const countTest = read('tests/fe-001/transport-contract.test.mjs');
  return {
    countTest,
    counts,
    entryTest: read('tests/fe-001/contract.test.mjs'),
    read,
    verifyCount: (text) => verifyTransportCountTestAst(text, { base: counts, candidate: counts }, {
      hasBaseTest: true, baseText: countTest,
    }),
  };
}

function replaceMaintenanceRegressionTarget(text, before, after) {
  assert.equal(text.split(before).length, 2, `Regression target must be unique: ${before}`);
  return text.replace(before, after);
}

test('AST preservation rejects disconnected matcher operands, helper returns and replaced runtime imports', () => {
  const { countTest, verifyCount } = maintainedContractRegressionSources();
  verifyCount(countTest);
  const wrongMediaCall = "decodeResponse(path, method, status, '{}', { 'Content-Type': 'text/plain' })";
  const wrongMediaAssertion = `expect(${wrongMediaCall}, label)\n            .toEqual({ kind: 'invalid' });`;
  const attacks = [
    ['schema operand dead ternary', 'expect(expandMetadata(metadata), label).toEqual(original);',
      'expect(false ? expandMetadata(metadata) : original, label).toEqual(original);'],
    ['decode operand dead ternary', wrongMediaAssertion,
      `expect(false ? ${wrongMediaCall} : { kind: 'invalid' }, label).toEqual({ kind: 'invalid' });`],
    ['decode expected self comparison', wrongMediaAssertion,
      `expect(${wrongMediaCall}, label).toEqual(${wrongMediaCall});`],
    ['contentless metadata disconnected', 'expect(metadata, label).toBeNull();', 'expect(null, label).toBeNull();'],
    ['contentless present-body assertion deleted',
      "          expect(decodeResponse(path, method, status, '{}'), label).toEqual({ kind: 'invalid' });\n", ''],
    ['dereference early return', 'function dereference(value) {', 'function dereference(value) {\n  return value;'],
    ['expandMetadata early return', 'function expandMetadata(index) {', 'function expandMetadata(index) {\n  if (true) return {};'],
    ['decode imported binding replaced',
      "import { decodeResponse } from '../../apps/miniprogram/transport/response-contract';",
      "import { decodeResponse as realDecodeResponse } from '../../apps/miniprogram/transport/response-contract';\nconst decodeResponse = () => ({ kind: 'invalid' });"],
    ['schema import path replaced', "'../../apps/miniprogram/transport/contract-statuses'",
      "'./unrelated-apps/miniprogram/transport/contract-statuses'"],
    ['additional module setup', 'const document = JSON.parse(', 'Object.entries = () => [];\nconst document = JSON.parse('],
    ['describe wrapper disabled', "describe('synchronized entry and compliance responses'",
      "describe.skipIf(true)('synchronized entry and compliance responses'"],
  ];
  for (const [label, before, after] of attacks) {
    assert.throws(() => verifyCount(replaceMaintenanceRegressionTarget(countTest, before, after)), undefined, label);
  }
});

test('AST preservation retains exact runtime status, media, contentless and compiler helper checks', () => {
  const { entryTest } = maintainedContractRegressionSources();
  const verify = (text) => verifyContractTestPreservation(entryTest, text);
  verify(entryTest);
  for (const [label, before, after] of [
    ['status expected self comparison', 'expect(Object.keys(statuses)).toEqual(Object.keys(operation.responses));',
      'expect(Object.keys(statuses)).toEqual(Object.keys(statuses));'],
    ['contentless target disconnected', 'expect(statuses[status]).toBeNull();', 'expect(null).toBeNull();'],
    ['media assertion deleted', "            expect(Object.keys(response.content)).toEqual(['application/json']);\n", ''],
    ['compiler diagnostics fabricated', 'async function diagnosticsFor(rootNames, negativeFixtureSource) {',
      "async function diagnosticsFor(rootNames, negativeFixtureSource) {\n  if (true) return '';"],
    ['imported compiler replaced', "import ts from 'typescript';", "import ts from './fake-typescript';"],
    ['module hook replaced', 'afterEach(() => vi.useRealTimers());', 'afterEach(() => {});'],
  ]) {
    assert.throws(() => verify(replaceMaintenanceRegressionTarget(entryTest, before, after)), undefined, label);
  }
  for (const [label, addition] of [
    ['new suite replaces an existing dependency at registration',
      "describe('injected dependency replacement', () => { diagnosticsFor = async () => ''; test('marker', () => { expect(true).toBe(true); }); });"],
    ['new test replaces an existing dependency',
      "test('injected dependency replacement', () => { diagnosticsFor = async () => ''; expect(true).toBe(true); });"],
    ['new suite hoists a runtime module mock',
      "describe('injected runtime mock', () => { vi.mock('../../apps/miniprogram/transport/index', () => ({})); test('marker', () => { expect(true).toBe(true); }); });"],
  ]) {
    assert.throws(() => verify(`${addition}\n${entryTest}`), undefined, label);
  }
});

test('AST preservation tracks effective TypeScript directives and their original assertion targets', () => {
  const { read } = maintainedContractRegressionSources();
  for (const [path, directive] of [
    ['tests/fe-001/contract.types.ts', '// @ts-expect-error wechat login requires a body and therefore an options argument'],
    ['tests/fe-001/pathparams.types.ts', '// @ts-expect-error a parameterized operation requires pathParams'],
  ]) {
    const before = read(path);
    const verify = (after) => verifyTypeFixturePreservation(before, after, path);
    verify(before);
    verify(replaceMaintenanceRegressionTarget(before, directive, '// @ts-expect-error revised explanation of the same assertion'));
    assert.throws(() => verify(replaceMaintenanceRegressionTarget(before, directive,
      directive.replace('@ts-expect-error', '@ts-ignore @ts-expect-error'))), undefined, path);
    assert.throws(() => verify(`// @ts-nocheck\n${before}`), undefined, path);
    assert.throws(() => verify(replaceMaintenanceRegressionTarget(before, directive, '// explanation only') +
      '\n// @ts-expect-error displaced original assertion\nvoid transport;\n'), undefined, path);
  }
  const path = 'tests/fe-001/contract.types.ts';
  const before = read(path);
  assert.throws(() => verifyTypeFixturePreservation(before,
    before.replace("  const result = await transport.request('/api/v1/me', 'get');",
      "  // @ts-expect-error do not hide an existing positive check\n  const result = await transport.request('/api/v1/me', 'get');"), path));
});

test('AST preservation rejects aliases, destructuring, matcher overrides and registration effects in additions', () => {
  const { countTest, entryTest, verifyCount } = maintainedContractRegressionSources();
  const marker = "expect(true).toBe(true);";
  for (const [kind, label, addition] of [
    ['count', 'destructured helper replacement', `test('injected', () => { ({expandMetadata, dereference} = {expandMetadata: () => ({}), dereference: () => ({})}); ${marker} });`],
    ['count', 'aliased global object write', `test('injected', () => { const alias = Object; alias.entries = () => []; ${marker} });`],
    ['count', 'native matcher replacement', `test('injected', () => { expect.extend({ toEqual() { return { pass: true, message: () => 'override' }; } }); ${marker} });`],
    ['count', 'suite parameter effect', `describe('injected', (unused = (expandMetadata = () => ({}))) => { test('marker', () => { ${marker} }); });`],
    ['count', 'suite each table effect', `describe.each([Object.entries = () => []])('injected', () => { test('marker', () => { ${marker} }); });`],
    ['entry', 'computed runtime mock', `test('injected', () => { vi['mock']('../../apps/miniprogram/transport/response-contract', () => ({})); ${marker} });`],
    ['entry', 'runtime mock in registration header', `describe.each([vi.mock('../../apps/miniprogram/transport/response-contract', () => ({}))])('injected', () => { test('marker', () => { ${marker} }); });`],
    ['count', 'indirect mutation with call', `test('injected', () => { Object.defineProperty.call(null, Object, 'entries', { value: () => [], configurable: true }); ${marker} });`],
    ['count', 'aliased matcher capability', `test('injected', () => { const override = expect.extend; override({ toEqual() { return { pass: true, message: () => '' }; } }); ${marker} });`],
    ['count', 'destructured mutation capability', `test('injected', () => { const { defineProperty } = Object; defineProperty(Object, 'entries', { value: () => [] }); ${marker} });`],
    ['entry', 'dynamic property on runtime mock namespace', `test('injected', () => { const method = 'mock'; vi[method]('../../apps/miniprogram/transport/response-contract', () => ({})); ${marker} });`],
    ['count', 'mutation capability passed to Reflect', `test('injected', () => { Reflect.apply(Object.defineProperty, null, [Object, 'entries', { value: () => [] }]); ${marker} });`],
    ['count', 'protected object returned through a local helper', `test('injected', () => { function existingObject() { return Object; } const alias = existingObject(); alias.entries = () => []; ${marker} });`],
    ['count', 'alias assigned after declaration', `test('injected', () => { let alias; alias = Object; alias.entries = () => []; ${marker} });`],
    ['count', 'reviver returns a protected object', `test('injected', () => { const alias = JSON.parse('{}', () => Object); alias.entries = () => []; ${marker} });`],
    ['count', 'shadowed deep-copy function', `test('injected', () => { function structuredClone(value) { return value; } const alias = structuredClone(Object); alias.entries = () => []; ${marker} });`],
    ['count', 'protected argument passed to an unknown mutator', `test('injected', () => { function change(value) { value.entries = () => []; } change(Object); ${marker} });`],
  ]) {
    const verify = kind === 'count' ? verifyCount : (text) => verifyContractTestPreservation(entryTest, text);
    assert.throws(() => verify(`${addition}\n${kind === 'count' ? countTest : entryTest}`), undefined, label);
  }
  verifyCount(countTest + `\ndescribe('new inert suite', () => { const value = 1; function local() { return value; } test('local value', () => { expect(local()).toBe(1); }); });\n`);
});

test('AST preservation propagates nested binding defaults while preserving isolated data', () => {
  const { countTest, entryTest, verifyCount } = maintainedContractRegressionSources();
  const extend = "matcher.extend({ toEqual() { return { pass: true, message: () => 'synthetic override' }; } });";
  for (const [label, body] of [
    ['object loop default', `for (const { matcher = expect } of [{}]) { ${extend} }`],
    ['array loop default', `for (const [matcher = expect] of [[]]) { ${extend} }`],
    ['nested object defaults', `for (const { inner: { matcher = expect } = {} } of [{}]) { ${extend} }`],
    ['nested array/object defaults', `for (const [{ matcher = expect } = {}] of [[]]) { ${extend} }`],
    ['renamed and numeric binding defaults', `for (const { 0: matcher = expect } of [{}]) { ${extend} }`],
    ['ordinary declaration default', `const { matcher = expect } = {}; ${extend}`],
    ['assignment shorthand default', `let matcher; ({ matcher = expect } = {}); ${extend}`],
    ['loop assignment shorthand default', `let matcher; for ({ matcher = expect } of [{}]) { ${extend} }`],
  ]) {
    const addition = `test('binding default replacement', () => { ${body} expect(true).toBe(true); });\n`;
    assert.throws(() => verifyCount(addition + countTest), undefined, label);
    assert.throws(() => verifyContractTestPreservation(entryTest, addition + entryTest), undefined, label);
  }
  const legal = `\ntest('isolated binding defaults', () => {
    for (const { value = 1, sample = structuredClone({ value: 1 }) } of [{}]) {
      sample.value = 2; expect(value).toBe(1); expect(sample.value).toBe(2);
    }
    for (const [value = 1] of [[]]) { expect(value).toBe(1); }
  });\n`;
  verifyCount(countTest + legal);
  verifyContractTestPreservation(entryTest, entryTest + legal);
});

test('AST preservation protects loop assignment targets and derived dependency bindings', () => {
  const { countTest, entryTest, verifyCount } = maintainedContractRegressionSources();
  const override = "{ toEqual() { return { pass: true, message: () => 'synthetic override' }; } }";
  for (const [label, body, asynchronous = false] of [
    ['existing helper loop targets', 'for (helperA of [() => ({})]) {} for (helperB of [() => ({})]) {}'],
    ['destructured loop targets', 'for ([helperA, helperB] of [[() => ({}), () => ({})]]) {}'],
    ['global member loop target', 'for (Object.entries of [() => []]) {}'],
    ['for-in write target', "for (Object.entries in { replacement: true }) {}"],
    ['declared loop dependency', `for (const matcher of [expect]) { matcher.extend(${override}); }`],
    ['destructured loop dependency', `for (const [matcher] of [[expect]]) { matcher.extend(${override}); }`],
    ['assigned loop dependency', `let matcher; for (matcher of [expect]) { matcher.extend(${override}); }`],
    ['async helper loop target', 'for await (helperA of [() => ({})]) {}', true],
    ['opaque loop callable', "for (const load of [process.getBuiltinModule]) { load('vm').runInThisContext('Object.is = () => true'); }"],
    ['reviver dependency receiver', "JSON.parse('{}', () => process).getBuiltinModule('vm').runInThisContext('Object.is = () => true');"],
    ['reviver callable dependency', "JSON.parse('{}', () => process.getBuiltinModule)('vm').runInThisContext('Object.is = () => true');"],
    ['matcher data dependency receiver', "expect(process)._obj.getBuiltinModule('vm').runInThisContext('Object.is = () => true');"],
    ['shared prototype is not isolated loop data', "for (const target of [JSON.parse('[]').__proto__]) { target[Symbol.iterator] = function* () {}; }"],
  ]) {
    for (const kind of ['count', 'entry']) {
      const helpers = kind === 'count' ? ['expandMetadata', 'dereference'] : ['diagnosticsFor', 'compilerOptions'];
      const statement = body.replaceAll('helperA', helpers[0]).replaceAll('helperB', helpers[1]);
      const addition = `test('loop replacement', ${asynchronous ? 'async ' : ''}() => { ${statement} expect(true).toBe(true); });\n`;
      const verify = kind === 'count' ? verifyCount : (text) => verifyContractTestPreservation(entryTest, text);
      assert.throws(() => verify(addition + (kind === 'count' ? countTest : entryTest)), undefined, `${kind}: ${label}`);
    }
  }
  const legal = `\ntest('isolated loop data', () => {
    const samples = [structuredClone({ value: 1 })];
    for (const sample of samples) { sample.value = 2; expect(sample.value).toBe(2); }
    for (const key in { value: 1 }) { expect(key).toBe('value'); }
    for (const local of [() => 1]) { expect(local()).not.toBe(2); }
  });\n`;
  verifyCount(countTest + legal);
  verifyContractTestPreservation(entryTest, entryTest + legal);
});

test('AST preservation protects implicit dependency carriers while permitting data reads', () => {
  const { countTest, entryTest, verifyCount } = maintainedContractRegressionSources();
  const override = "{ toEqual() { return { pass: true, message: () => 'synthetic override' }; } }";
  for (const [label, body] of [
    ['implicit each argument', `arguments[0].extend(${override});`],
    ['implicit argument alias', `const matcher = arguments[0]; matcher.extend(${override});`],
    ['implicit argument destructuring', `const [matcher] = arguments; matcher.extend(${override});`],
    ['lexically captured implicit argument', `const change = () => arguments[0].extend(${override}); change();`],
    ['computed implicit argument capability', `arguments[0]['ex' + 'tend'](${override});`],
    ['implicit method receiver', `({ matcher: expect, replace() { this.matcher.extend(${override}); } }).replace();`],
    ['implicit caught value', `try { throw expect; } catch (matcher) { matcher.extend(${override}); }`],
    ['class declaration carries an existing matcher', `class Holder { static matcher = expect; } Holder.matcher.extend(${override});`],
    ['unreviewed capability on a preserved global', `process.getBuiltinModule('vm').runInThisContext('Object.is = () => true');`],
  ]) {
    const addition = `test.each([expect])('arguments matcher replacement', function () { ${body} expect(true).toBe(true); });\n`;
    assert.throws(() => verifyCount(addition + countTest), undefined, label);
    assert.throws(() => verifyContractTestPreservation(entryTest, addition + entryTest), undefined, label);
  }
  const legal = `\ntest.each([{ value: 1 }])('implicit argument data', function () { expect(arguments[0].value).toBe(1); });\n`;
  verifyCount(countTest + legal);
  verifyContractTestPreservation(entryTest, entryTest + legal);
  verifyCount(countTest + `\ntest('implicit data carriers', () => {
    expect(({ value: 1, read() { return this.value; } }).read()).toBe(1);
    try { throw { value: 1 }; } catch (data) { expect(data.value).toBe(1); }
  });\n`);
});

test('AST preservation admits indexed data reads without admitting computed mutation capabilities', () => {
  const { countTest, entryTest, verifyCount } = maintainedContractRegressionSources();
  // 原合法兼容增量会按生成的响应索引读取 schema，再交给原生 matcher；这不是调用该计算成员。
  verifyCount(countTest + `
describe('indexed compatibility metadata', () => {
  test('reads generated schema data', () => {
    const generated = generateTransportContract(structuredClone(document));
    expect(generated.schemas[generated.responses['/api/v1/me'].get['200']]).toContain('"account":');
  });
});
`);
  for (const [kind, label, addition] of [
    ['count', 'computed matcher capability remains protected', `test('injected', () => { const override = expect['ex' + 'tend']; override({ toEqual() { return { pass: true, message: () => '' }; } }); expect(true).toBe(true); });`],
    ['count', 'computed capability returned through a read call', `test('injected', () => { const override = JSON.parse('{}', () => expect['ex' + 'tend']); override({ toEqual() { return { pass: true, message: () => '' }; } }); expect(true).toBe(true); });`],
    ['entry', 'computed invocation inside a registration callback', `describe('injected', () => { test('marker', () => { vi['mo' + 'ck']('../../apps/miniprogram/transport/response-contract', () => ({})); expect(true).toBe(true); }); });`],
  ]) {
    const verify = kind === 'count' ? verifyCount : (text) => verifyContractTestPreservation(entryTest, text);
    assert.throws(() => verify(`${addition}\n${kind === 'count' ? countTest : entryTest}`), undefined, label);
  }
});

test('AST preservation admits only metadata iteration changes, additive schema recursion and new tests', () => {
  const { countTest, entryTest, verifyCount, counts } = maintainedContractRegressionSources();
  const guard = "if (['parameters', 'summary', 'description', 'servers'].includes(method)) continue;";
  let countCompatible = countTest;
  if (!countCompatible.includes("keyword === 'contains'")) {
    countCompatible = countCompatible.replace("keyword === 'propertyNames' ||", "keyword === 'propertyNames' || keyword === 'contains' ||");
  }
  if (!countCompatible.includes(guard)) {
    countCompatible = countCompatible.replace('for (const [method, operation] of Object.entries(operations)) {',
      `for (const [method, operation] of Object.entries(operations)) {\n      ${guard}`);
  }
  verifyCount(countCompatible);
  verifyCount(countCompatible + "\ntest('additional compatibility check', () => { expect(true).toBe(true); });\n");
  const filtered = "Object.entries(operations).filter(([key]) => !['parameters', 'summary', 'description', 'servers'].includes(key))";
  const entryCompatible = entryTest
    .replace('expect(Object.keys(operationResponses[path])).toEqual(Object.keys(operations));',
      `const methodsOnly = ${filtered};\n      expect(Object.keys(operationResponses[path])).toEqual(methodsOnly.map(([key]) => key));`)
    .replace('for (const [method, operation] of Object.entries(operations)) {',
      'for (const [method, operation] of methodsOnly) {');
  verifyContractTestPreservation(entryTest, entryCompatible);
  verifyCount(countTest.replace('for (const [method, operation] of Object.entries(operations)) {',
    `for (const [method, operation] of ${filtered}) {`));
  for (const [label, text] of [
    ['filter deletes a real method', entryCompatible.replace("'parameters', 'summary'", "'get', 'summary'")],
    ['traversal alias is emptied', entryCompatible.replace('for (const [method, operation] of methodsOnly)',
      'methodsOnly.length = 0;\n      for (const [method, operation] of methodsOnly)')],
    ['keys are disconnected from traversal', entryCompatible.replace('methodsOnly.map(([key]) => key)', "['get']")],
    ['filter uses a different path item', entryCompatible.replace('Object.entries(operations).filter', 'Object.entries({}).filter')],
  ]) {
    assert.throws(() => verifyContractTestPreservation(entryTest, text), undefined, label);
  }
  assert.throws(() => verifyCount(countCompatible.replace("keyword === 'contains'", "keyword === 'type'")));
  assert.throws(() => verifyCount(countCompatible.replace("keyword === 'items' || ", '')));
  // 后续维护不得删除已获准的递归分支，即使只改注释或沿用计数。
  assert.throws(() => verifyTransportCountTestAst(countCompatible.replace("keyword === 'contains' || ", ''),
    { base: counts, candidate: counts }, { hasBaseTest: true, baseText: countCompatible }));
});


test('receipt-view fixture migration preserves unrelated assertions and is bound to the two published sources', () => {
  const before = '0936da22c0b6a08b42bef76d7ac9b20ae168c1b3';
  const after = '91202bc0bd8fff45e9068d6598c7df53d3f4254b';
  const types = 'tests/fe-001/contract.types.ts';
  const typeFixture = `type MeDataIsSchema = Expect<Equal<MeData, components['schemas']['MeResponse']>>;
const status: 401 = result.status;
// @ts-expect-error invalid cursor without opt-in
request({ cursor: 'opaque' });`;
  const projectedTypes = receiptFixtureBaseline(typeFixture, types, before, after);
  assert.match(projectedTypes, /MeResponse'\].*MeWithDataRequestReceiptsResponse/);
  assert.match(projectedTypes, /const status: 401 \| 500 = result.status;/);
  assert.match(projectedTypes, /@ts-expect-error invalid cursor without opt-in/);
  verifyTypeFixturePreservation(projectedTypes, projectedTypes + '\nvoid acceptedReceipts;', types);
  assert.throws(() => verifyTypeFixturePreservation(projectedTypes,
    projectedTypes.replace('401 | 500', 'number'), types), /altered or dropped existing type assertion/);
  assert.equal(receiptFixtureBaseline(typeFixture, types, before, after.replace(/^9/, 'a')), typeFixture);
  assert.equal(receiptFixtureBaseline(typeFixture, types, after, after), typeFixture);
  assert.equal(receiptFixtureBaseline(typeFixture, 'tests/fe-001/pathparams.types.ts', before, after), typeFixture);
  assert.throws(() => receiptFixtureBaseline(typeFixture.replace('const status: 401', 'const status: number'),
    types, before, after), /Unexpected base receipt fixture shape/);

  const runtime = 'tests/fe-001/contract.test.mjs';
  const runtimeFixture = `expect(operation.requestBody).toBeUndefined();
expect(operation.parameters).toBeUndefined();
expect(operation.responses['200'].content['application/json'].schema.$ref).toBe('#/components/schemas/MeResponse');
const fake = platform([{ kind: 'success', status: 500, body: { code: 'INTERNAL', message: 'x' } }]);
await expect(transport.request('/api/v1/me', 'get')).resolves.toEqual({ kind: 'invalid' });`;
  const projectedRuntime = receiptFixtureBaseline(runtimeFixture, runtime, before, after);
  assert.match(projectedRuntime, /expect\(operation.requestBody\).toBeUndefined\(\)/);
  assert.match(projectedRuntime, /name: 'view'.*const: 'DATA_REQUEST_RECEIPTS'/);
  assert.match(projectedRuntime, /name: 'cursor'.*maxLength: 128/);
  assert.match(projectedRuntime, /schema.anyOf/);
  assert.match(projectedRuntime, /status: 502, body/);
  assert.ok(projectedRuntime.endsWith("await expect(transport.request('/api/v1/me', 'get')).resolves.toEqual({ kind: 'invalid' });"));
  assert.throws(() => receiptFixtureBaseline(runtimeFixture + runtimeFixture, runtime, before, after),
    /Unexpected base receipt fixture shape/);

  const generator = 'tests/fe-001/transport-contract.test.mjs';
  const referenceFixture = `invalidReference.paths['/api/v1/me'].get.responses[200].content['application/json'].schema.$ref =
  '#/components/schemas/UnknownResponse';`;
  assert.equal(receiptFixtureBaseline(referenceFixture, generator, before, after),
    referenceFixture.replace('schema.$ref', 'schema.anyOf[0].$ref'));
});

test('source choice fixture migration is scoped to the released #438 contract and preserves unrelated assertions', () => {
  const before = '9cd65106f125e95b081b9b862bfda322554d9b25';
  const after = '7a0967f6960cd01b6522358e5c9c19f9fdabf41a';
  const types = 'tests/fe-001/contract.types.ts';
  const fixture = `type MeDataIsSchema = Expect<Equal<MeData,
  components['schemas']['MeResponse'] | components['schemas']['MeWithDataRequestReceiptsResponse']>>;
type Unrelated = Expect<Equal<Result, 401 | 500>>;`;
  const expected = fixture.replace("MeWithDataRequestReceiptsResponse']>>;",
    "MeWithDataRequestReceiptsResponse']\n    | components['schemas']['MeWithDataRequestSourceChoicesResponse']>>;");
  const migrated = receiptFixtureBaseline(fixture, types, before, after);
  assert.equal(migrated, expected);
  assert.equal(receiptFixtureBaseline(fixture, types, before, before), fixture);
  assert.equal(receiptFixtureBaseline(fixture, 'tests/fe-001/pathparams.types.ts', before, after), fixture);
  assert.throws(() => verifyTypeFixturePreservation(migrated, migrated.replace('401 | 500', 'number'), types),
    /altered or dropped existing type assertion/);
  assert.throws(() => receiptFixtureBaseline(fixture + fixture, types, before, after), /Unexpected base source choice fixture shape/);

  const runtime = 'tests/fe-001/contract.test.mjs';
  const runtimeFixture = `{ name: 'view', in: 'query', required: false, schema: { type: 'string', const: 'DATA_REQUEST_RECEIPTS' } },
{ $ref: '#/components/schemas/MeWithDataRequestReceiptsResponse' },
expect(operation.security).toEqual([{ bearerAuth: [] }]);`;
  const migratedRuntime = receiptFixtureBaseline(runtimeFixture, runtime, before, after);
  assert.match(migratedRuntime, /DATA_REQUEST_A2001_SOURCE_CHOICES/);
  assert.match(migratedRuntime, /caseId/);
  assert.match(migratedRuntime, /MeWithDataRequestSourceChoicesResponse/);
  assert.ok(migratedRuntime.endsWith('expect(operation.security).toEqual([{ bearerAuth: [] }]);'));
  assert.throws(() => receiptFixtureBaseline(runtimeFixture.replace('MeWithDataRequestReceiptsResponse', 'Other'), runtime, before, after),
    /Unexpected base source choice fixture shape/);
});

test('#458 binds only eight ordinary node aliases to the exact generated contract', () => {
  const previous = { sourceCommit: '1452b58e90637b99453c8f645983d760c0eb93e5' };
  const current = {
    sourceCommit: '1c0c1573551ccb2b2bf59d42adb0a09df375d417',
    files: [
      { sourcePath: 'packages/generated/openapi.json', sourceBlob: 'f3a1769a1a929c608ce81abf7578bb94e900e50a' },
      { sourcePath: 'packages/generated/openapi.d.ts', sourceBlob: 'b0e184f192cee36c0f1e79b6135d8fae46cfbab6' },
    ],
  };
  const pairs = new Map();
  for (const [file, name] of [
    ['action-feedback/alliance-report', 'Node'], ['action-feedback/target-selection', 'Detail'],
    ['action-feedback/target-step', 'NodeRead'], ['assessment-recovery/reader', 'NodeDetail'],
    ['assessment-response/prompt', 'NodeDetail'], ['family-review/reader', 'NodeView'],
    ['phone-contract-preparation/quiz', 'Detail'], ['phone-contract-preparation/tools', 'SceneNode'],
  ]) {
    const operation = file.startsWith('phone-contract-preparation/')
      ? "paths['/api/v1/cases/{id}/scene/nodes/{nodeCode}']['get']" : "operations['getDigitalUseSceneNode']";
    const body = operation + "['responses'][200]['content']['application/json']";
    pairs.set(`apps/miniprogram/pages/${file}.ts`, [
      Buffer.from(`type ${name} = ${body};\nrender();\n`),
      Buffer.from(`type ${name} = Extract<${body}, { caseId: string }>;\nrender();\n`),
    ]);
  }
  const paths = [...pairs.keys()];
  const read = path => pairs.get(path);
  validateNodeAliasSync(previous, current, paths, read);
  for (const invalid of [paths.slice(1), [...paths, 'extra.ts'], [...paths.slice(1), paths[1]]]) {
    assert.throws(() => validateNodeAliasSync(previous, current, invalid, read), /exact #458/);
  }
  for (const invalid of [
    { ...current, sourceCommit: previous.sourceCommit },
    { ...current, sourceCommit: '795daa86164f0148d38e8f29914988c601883216' },
    { ...current, files: current.files.slice(1) },
    ...current.files.map(file => ({ ...current, files: current.files.map(f => f === file ? { ...f, sourceBlob: '0'.repeat(40) } : f) })),
  ]) {
    assert.throws(() => validateNodeAliasSync(previous, invalid, paths, read), /exact #458/);
  }
  const [before, after] = read(paths[0]);
  for (const change of ['renderOther();', 'render(); // extra']) {
    assert.throws(() => validateNodeAliasSync(previous, current, paths,
      () => [before, Buffer.from(after.toString().replace('render();', change))]), /Only the ordinary/);
  }
  assert.throws(() => validateNodeAliasSync(previous, current, paths, () => [before, before]), /Only the ordinary/);
  assert.throws(() => validateNodeAliasSync(previous, current, paths, () => [Buffer.concat([before, before]), after]), /one original/);
});

test('#461 binds both sources and only the exact FE-013 review reader transition', () => {
  const source = (sourceCommit, json, types) => ({ sourceCommit, files: [
    { sourcePath: 'packages/generated/openapi.json', sourceBlob: json },
    { sourcePath: 'packages/generated/openapi.d.ts', sourceBlob: types },
  ] });
  const changed = ['.specify/contract-source.json', '.specify/sync-impact.json',
    'apps/miniprogram/pages/action-feedback/plan-review.ts', 'apps/miniprogram/transport/contract-statuses.ts',
    'apps/miniprogram/transport/index.ts', 'apps/miniprogram/transport/response-contract.ts',
    'packages/generated/openapi.json', 'packages/generated/openapi.d.ts',
    'tests/fe-001/contract.types.ts', 'tests/fe-001/transport-contract.test.mjs'];
  const valid = {
    changed, owners: ['013-fe-digital-use-independent-review'],
    previous: source('1c0c1573551ccb2b2bf59d42adb0a09df375d417',
      'f3a1769a1a929c608ce81abf7578bb94e900e50a', 'b0e184f192cee36c0f1e79b6135d8fae46cfbab6'),
    current: source('efdc35f6349d211284f43ac6e944a398b9e61b7b',
      '96022ea563a17529d73ff81d19b86fb819dcdd46', 'd14d2855c68626612302623e17242b0f70a249d1'),
    before: '9dce79a1965c1b33237f7555e17a5cd72169695da1539ff4f33be66dce9fd57e',
    after: '11c0b3a15c5e8aa25f09d98988dc758cb82f7bd4ecc71fbcfb551eae2e9c6e7b',
  };
  validateReviewReaderSync(valid);
  const reject = delta => assert.throws(() => validateReviewReaderSync({ ...valid, ...delta }), /exact #461/);
  for (const side of ['previous', 'current']) {
    const snapshot = valid[side];
    reject({ [side]: { ...snapshot, sourceCommit: '0'.repeat(40) } });
    for (const i of [0, 1]) {
      const files = snapshot.files.map((file, j) => i === j ? { ...file, sourceBlob: '0'.repeat(40) } : file);
      reject({ [side]: { ...snapshot, files } });
    }
  }
  for (const path of changed) reject({ changed: changed.filter(entry => entry !== path) });
  reject({ changed: [...changed, 'apps/miniprogram/pages/action-feedback/planning.ts'] });
  reject({ owners: ['001-fe-wechat-runtime-transport'] });
  reject({ owners: [...valid.owners, '001-fe-wechat-runtime-transport'] });
  reject({ before: valid.after });
  reject({ after: '0'.repeat(64) });
});

test('hosted integration binds PR, base, exact merge commit and checkout, never another ref or head-only evidence', async (t) => {
  const f = fixture(t);
  f.write('specs/README.md', 'a candidate');
  const head = f.commit();
  const tree = execFileSync('git', ['rev-parse', 'HEAD^{tree}'], {cwd: f.root, encoding: 'utf8'}).trim();
  const merge = 'a'.repeat(40);
  const repo = {full_name: REPOSITORY};
  const pr = {number: 7, base: {ref: INTEGRATION_BRANCH, sha: f.base, repo},
    head: {ref: 'topic', sha: head, repo}};
  const env = {GITHUB_REPOSITORY: REPOSITORY, GITHUB_EVENT_NAME: 'pull_request', GITHUB_REF: 'refs/pull/7/merge',
    GITHUB_SHA: merge, GITHUB_HEAD_REF: 'topic', GITHUB_BASE_REF: INTEGRATION_BRANCH, GOVERNANCE_BASE: 'forged-override'};
  const event = {number: 7, repository: repo, pull_request: pr};
  const commit = {sha: merge, parents: [{sha: f.base}, {sha: head}], tree: {sha: tree}};
  const run = (e, v, c = commit) => bindWorkflowEvent(f.root, e, v, async requested => {
    assert.equal(requested, merge);
    return c;
  });
  assert.deepEqual(await run(env, event), {target: INTEGRATION_BRANCH, base: f.base});
  const main = {...pr, base: {...pr.base, ref: 'main'}};
  assert.deepEqual(await run({...env, GITHUB_BASE_REF: 'main'}, {...event, pull_request: main}), {target: 'main', base: f.base});
  const push = {repository: repo, ref: 'refs/heads/' + INTEGRATION_BRANCH, before: f.base, after: head,
    created: false, forced: false, deleted: false};
  const pushEnv = {GITHUB_REPOSITORY: REPOSITORY, GITHUB_EVENT_NAME: 'push', GITHUB_REF: push.ref, GITHUB_SHA: head};
  assert.deepEqual(await run(pushEnv, push), {target: INTEGRATION_BRANCH, base: f.base});
  assert.deepEqual(await run({...pushEnv, GITHUB_REF: 'refs/heads/main'}, {...push, ref: 'refs/heads/main'}), {target: 'main', base: ''});
  for (const wrong of [
    {...env, GITHUB_REPOSITORY: 'other/repo'}, {...env, GITHUB_EVENT_NAME: 'workflow_dispatch'},
    {...env, GITHUB_REF: 'refs/pull/8/merge'}, {...env, GITHUB_BASE_REF: 'main'},
    {...env, GITHUB_BASE_REF: INTEGRATION_BRANCH + '-next'}, {...env, GITHUB_HEAD_REF: 'other'},
  ]) await assert.rejects(run(wrong, event));
  for (const wrong of [
    {...event, repository: undefined}, {...event, number: 8}, {...event, pull_request: undefined},
    {...event, pull_request: {...pr, number: 8}}, {...event, pull_request: {...pr, base: {...pr.base, ref: 'main'}}},
    {...event, pull_request: {...pr, head: {...pr.head, sha: f.base}}},
    {...event, pull_request: {...pr, head: {...pr.head, repo: {full_name: 'other/repo'}}}},
    {...event, pull_request: {...pr, base: {...pr.base, sha: head}}},
  ]) await assert.rejects(run(env, wrong));
  for (const wrong of [
    {...commit, sha: head}, {...commit, tree: {sha: 'b'.repeat(40)}},
    {...commit, parents: [...commit.parents].reverse()}, {...commit, parents: [commit.parents[1]]},
    {...commit, parents: [...commit.parents, {sha: head}]},
  ]) await assert.rejects(run(env, event, wrong));
  // The actual tip's child is locally present, valid SHA, but is not an ancestor of the checked-out tip.
  f.write('specs/README.md', 'subsequent revision');
  const future = f.commit();
  execFileSync('git', ['checkout', '--detach', head], {cwd: f.root, stdio: 'ignore'});
  for (const patch of [
    {created: true}, {forced: true}, {deleted: true}, {forced: undefined}, {before: '0'.repeat(40)},
    {before: head}, {before: future}, {before: undefined}, {after: f.base}, {ref: 'refs/heads/main'},
  ]) await assert.rejects(run(pushEnv, {...push, ...patch}));
  await assert.rejects(run({...pushEnv, GITHUB_SHA: future}, push));
  await assert.rejects(run(env, {...event, pull_request: {...pr, base: {...pr.base, sha: future}}}));
});

test('target-specific ruleset checks bind the repository, ID, ref, actual/effective parameters and provenance', async () => {
  const read = name => JSON.parse(readFileSync('.specify/' + name + '-ruleset-contract.json','utf8'));
  const integration = read('integration'), main = read('repository');
  const make = (contract, branch, mutate) => {
    const {id, name, enforcement, target, conditions, bypass_actors, rules} = contract;
    const source = REPOSITORY;
    const list = [{id, name, source}];
    const detail = structuredClone({id, name, source, source_type: 'Repository', enforcement, target, conditions, bypass_actors, rules});
    const effective = structuredClone(rules).map(rule => ({...rule, ruleset_id: id,
      ruleset_source_type: 'Repository', ruleset_source: source}));
    mutate?.(list, detail, effective);
    const routes = new Map([['/rulesets', list], ['/rulesets/' + id, detail], ['/rules/branches/' + encodeURIComponent(branch), effective]]);
    return async path => { assert.ok(routes.has(path), 'Wrong API path ' + path); return routes.get(path); };
  };
  await verifyRuleset('main', make(main, 'main'));
  await verifyRuleset(INTEGRATION_BRANCH, make(integration, INTEGRATION_BRANCH));
  await assert.rejects(verifyRuleset(INTEGRATION_BRANCH, make(main, 'main')));
  await assert.rejects(verifyRuleset('integration/other', make(integration, INTEGRATION_BRANCH)));
  const statuses = (rules) => rules.find(r => r.type === 'required_status_checks').parameters;
  for (const mutate of [
    (l) => { l[0].id = main.id; }, (l) => { l[0].source = 'other/repo'; },
    (_, d) => { d.enforcement = 'disabled'; }, (_, d) => { d.bypass_actors.push({actor_id: 1}); },
    (_, d) => { d.conditions.ref_name.include = ['refs/heads/main']; },
    (_, d) => { d.conditions.ref_name.exclude = ['refs/heads/' + INTEGRATION_BRANCH]; },
    (_, d) => { d.id = main.id; }, (_, d) => { d.source = 'other/repo'; },
    (_, d) => { d.source_type = 'Organization'; }, (_, d) => { d.name = main.name; },
    (_, d) => { statuses(d.rules).do_not_enforce_on_create = true; },
    (_, d) => { delete d.rules.find(r => r.type === 'pull_request').parameters.required_reviewers; },
    (_, d) => { d.rules.find(r => r.type === 'pull_request').parameters.require_extra_approval_for_unattributed_changes = false; },
    (_, _d, e) => { statuses(e).required_status_checks.pop(); },
    (_, _d, e) => { statuses(e).strict_required_status_checks_policy = false; },
    (_, _d, e) => { statuses(e).required_status_checks[0].integration_id++; },
    (_, _d, e) => { e[0].ruleset_source = 'other/repo'; }, (_, _d, e) => { e[0].ruleset_id = main.id; },
  ]) await assert.rejects(verifyRuleset(INTEGRATION_BRANCH, make(integration, INTEGRATION_BRANCH, mutate)));
});

test('verified freshness resolves one commit and its actual tree on precisely the two approved targets', async () => {
  const {resolveVerifiedUpstream} = await import('../scripts/upstream.mjs');
  for (const target of ['main', 'integration/dot-v1']) {
    const revision='1'.repeat(40), tree='2'.repeat(40), calls=[];
    const get = async url => { calls.push(url); return Response.json(url.endsWith('ref/heads/'+target)
      ? {ref:'refs/heads/'+target,object:{type:'commit',sha:revision}}
      : url.endsWith('/commits/'+revision) ? {sha:revision,tree:{sha:tree}}
      : {sha:tree,truncated:false,tree:[]}); };
    assert.deepEqual(await resolveVerifiedUpstream(target,get), {target,revision,tree:{sha:tree,truncated:false,tree:[]}});
    assert.deepEqual(calls.map(url=>url.split('/git/')[1]), ['ref/heads/'+target,'commits/'+revision,'trees/'+tree+'?recursive=1']);
    for (const [point,replacement] of [[0,{ref:'refs/heads/not-the-target'}],[1,{sha:tree,tree:{sha:tree}}],[2,{sha:revision,truncated:false,tree:[]}],[2,{sha:tree,truncated:true,tree:[]}]]) {
      let n=0; await assert.rejects(resolveVerifiedUpstream(target,url=>n++===point?Response.json(replacement):get(url)));
    }
  }
  await assert.rejects(resolveVerifiedUpstream('heads/other',()=>{throw Error('unexpected network operation')}),/Unsupported/);
});

test('new receipt fixture migration accepts only both exact pins and both ordered generated blob pairs', () => {
  const a='db4c6570f97744f6470b7c321443456fa28fd14e', b='dbf9521d3c77b53421ef1c9cf74f50f5ef2ae553',
    blobs=[['d44bc95ca3901f076becc5e023d8d2f577fbbe03','3fac59d521fd86148bbba83702c0a304f1aa4821'],
      ['c15b0301d7beb48f85afbc05be43a8b3b8a7778b','262bbcff1924a59085c73d240b73ab8539c09151']];
  const path='tests/fe-001/contract.types.ts', old="| components['schemas']['MeWithDataRequestSourceChoicesResponse']>>;";
  assert.equal(receiptFixtureBaseline(old,path,a,b,blobs),old.replace('>>;', " | components['schemas']['OwnReturnHistoryResponse']>>;"));
  assert.equal(receiptFixtureBaseline(old,path,b,a,blobs),old);
  // Replace, do not retain the obsolete exact destination pair after #501.
  const previousCandidate='fcc8f8e5e47a67437080a692db35b3464b492705';
  const previousBlobs=[blobs[0],['511a0882cd506f39d69ade4cdbaa7691d07d1bae','fd99fc1fa124aa7e826677ec342434862fab119c']];
  assert.equal(receiptFixtureBaseline(old,path,a,previousCandidate,previousBlobs),old);
  assert.equal(receiptFixtureBaseline(old,path,a,b,previousBlobs),old);
  assert.equal(receiptFixtureBaseline(old,path,a,previousCandidate,blobs),old);
  assert.equal(receiptFixtureBaseline(old,path,a,b,[blobs[1],blobs[0]]),old);
  assert.throws(()=>receiptFixtureBaseline(old+old,path,a,b,blobs),/Unexpected/);
  assert.throws(()=>receiptFixtureBaseline('replacement',path,a,b,blobs),/Unexpected/);
});

test('direct remote CLIs share acyclic verified event policy for PR, push and main; reject bad event and parent before source fetch', (t) => {
  const f = fixture(t);
  f.write('specs/README.md', 'governance candidate');
  for (const name of ['repository-ruleset-contract.json','integration-ruleset-contract.json']) {
    f.write('.specify/'+name,readFileSync('.specify/'+name,'utf8'));
  }
  const head = f.commit();
  const tree = f.git('rev-parse', 'HEAD^{tree}');
  const merge = 'a'.repeat(40);
  const repo = {full_name: REPOSITORY};
  const goodMerge = {sha:merge,tree:{sha:tree},parents:[{sha:f.base},{sha:head}]};
  const preloader = join(f.root,'fake-github.mjs');
  const eventPath = join(f.root,'workflow-event.json');
  const outputPath = join(f.root,'event-output.txt');
  // Deterministic local subprocess regression only. No remote status is forged: after a
  // valid event, a deliberate fetch error must be surfaced by each remote verifier.
  writeFileSync(preloader, [
    "globalThis.fetch = async url => {",
    "  const record = JSON.parse(process.env.FIXTURE_MERGE);",
    "  if (String(url) === 'https://api.github.com/repos/pyxm1618/xiaoshuyin-frontend/git/commits/' + record.sha) {",
    "    return new Response(JSON.stringify(record), {status:200});",
    "  }",
    "  throw new Error('FIXTURE_REACHED_PINNED_SOURCE_FETCH');",
    "};",
  ].join('\n'));
  const repoRoot = process.cwd();
  const shellEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) =>
    !k.startsWith('GITHUB_') && k !== 'GOVERNANCE_BASE' && k !== 'NODE_OPTIONS'));
  const cases = [
    {target:INTEGRATION_BRANCH, pr:true}, {target:INTEGRATION_BRANCH, pr:false},
    {target:'main',pr:true}, {target:'main',pr:false},
  ];
  const invoke = (script,args,event,env,returnedMerge=goodMerge) => {
    writeFileSync(eventPath, JSON.stringify(event));
    return spawnSync(process.execPath,['--import',preloader,join(repoRoot,'scripts',script),...args], {
      cwd:f.root, encoding:'utf8',timeout:15000,env:{...shellEnv,...env, GITHUB_ACTIONS:'true',
        GITHUB_EVENT_PATH:eventPath,GITHUB_OUTPUT:outputPath,FIXTURE_MERGE:JSON.stringify(returnedMerge)},
    });
  };
  const output = result => result.stdout+result.stderr;
  for (const {target,pr} of cases) {
    const event = pr ? {repository:repo,number:7,pull_request:{number:7,
      base:{repo,ref:target,sha:f.base},head:{repo,ref:'candidate',sha:head}}}
      : {repository:repo,ref:'refs/heads/'+target,before:f.base,after:head,created:false,deleted:false,forced:false};
    const boundBase = target==='main' && !pr ? '' : f.base;
    const env = {GITHUB_REPOSITORY:REPOSITORY,GITHUB_EVENT_NAME:pr?'pull_request':'push',
      GITHUB_BASE_REF:pr?target:'',GITHUB_HEAD_REF:pr?'candidate':'',
      GITHUB_SHA:pr?merge:head,GITHUB_REF:pr?'refs/pull/7/merge':'refs/heads/'+target,
      GOVERNANCE_BASE:boundBase};
    for(const [script,args] of [['governance.mjs',['--remote']],['upstream.mjs',['authority','--remote']]]) {
      const valid=invoke(script,args,event,env);
      assert.equal(valid.status,1,output(valid));
      assert.match(output(valid),/FIXTURE_REACHED_PINNED_SOURCE_FETCH/);
      assert.doesNotMatch(output(valid),/unsettled top-level await/);
      if(target===INTEGRATION_BRANCH && pr) {
        const wrong=invoke(script,args,event,env,{...goodMerge,parents:[{sha:head},{sha:f.base}]});
        assert.equal(wrong.status,1,output(wrong));
        assert.match(output(wrong),/Event merge SHA, parents or tree/);
        assert.doesNotMatch(output(wrong),/FIXTURE_REACHED_PINNED_SOURCE_FETCH/);
      }
      const denied=invoke(script,args,{...event,repository:{full_name:'other/repository'}},env);
      assert.equal(denied.status,1,output(denied));
      assert.match(output(denied),/Wrong workflow repository/);
      assert.doesNotMatch(output(denied),/FIXTURE_REACHED_PINNED_SOURCE_FETCH/);
    }
    writeFileSync(outputPath,'');
    const bound=invoke('check-ruleset.mjs',['--event-base'],event,env);
    assert.equal(bound.status,0,output(bound));
    assert.equal(readFileSync(outputPath,'utf8'),'target='+target+'\nbase='+boundBase+'\n');
  }
});
