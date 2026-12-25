import assert from 'node:assert/strict';
import { appendFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { bindWorkflowEvent, INTEGRATION_BRANCH, REPOSITORY } from './governance.mjs';

const mainContract = JSON.parse(readFileSync('.specify/repository-ruleset-contract.json', 'utf8'));
const integrationContract = JSON.parse(readFileSync('.specify/integration-ruleset-contract.json', 'utf8'));
assert.equal(mainContract.repository, REPOSITORY);
assert.equal(integrationContract.repository, REPOSITORY);
const url = `https://api.github.com/repos/${REPOSITORY}`;

export function githubHeaders(token = process.env.GITHUB_TOKEN) {
  return {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'xiaoshuyin-frontend-governance',
    ...(token ? {Authorization: `Bearer ${token}`} : {}),
  };
}

export async function githubGet(path, { token = process.env.GITHUB_TOKEN, fetchImpl = fetch, timeout = 15000 } = {}) {
  const response = await fetchImpl(url + path, {
    headers: githubHeaders(token),
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new Error(`GitHub GET ${path}: HTTP ${response.status}`);
  return response.json();
}

export async function verifyRuleset(target = 'main', get = githubGet) {
  assert.ok(target === 'main' || target === INTEGRATION_BRANCH, 'Unknown Ruleset target');
  const integration = target === INTEGRATION_BRANCH;
  const desired = integration ? integrationContract : mainContract;
  const [rulesets, effective] = await Promise.all([get('/rulesets'), get('/rules/branches/' + encodeURIComponent(target))]);
  const matches = rulesets.filter(({ name, source }) => name === desired.name && source === REPOSITORY);
  assert.equal(matches.length, 1, 'Expected a single frontend-only Ruleset');
  const [{ id: rulesetId }] = matches;
  assert.equal(rulesetId, desired.id, "Unexpected frontend Ruleset ID");
  const actual = await get(`/rulesets/${rulesetId}`);
  for (const field of ['source', 'target', 'enforcement']) {
    assert.equal(actual[field], field === 'source' ? REPOSITORY : desired[field]);
  }
  assert.deepEqual(actual.conditions.ref_name, desired.conditions.ref_name);
  // GitHub only exposes bypass_actors to authenticated readers with edit permission.
  if (actual.bypass_actors !== undefined) assert.deepEqual(actual.bypass_actors, []);
  const active = effective.filter(({ ruleset_id }) => ruleset_id === rulesetId);
  assert.deepEqual(active.map(({ type }) => type).sort(), desired.rules.map(({ type }) => type).sort());
  for (const { type, parameters } of desired.rules) {
    if (!parameters) continue;
    const observed = active.find((rule) => rule.type === type).parameters;
    for (const [key, value] of Object.entries(parameters)) {
      if (key === 'required_status_checks') {
        const sort = (checks) => checks.toSorted((first, second) => first.context.localeCompare(second.context));
        assert.deepEqual(sort(observed[key]), sort(value));
      } else assert.deepEqual(observed[key], value);
    }
  }
  if (integration) {
    assert.equal(actual.id, desired.id);
    assert.equal(actual.name, desired.name);
    assert.equal(actual.source_type, 'Repository');
    assert.deepEqual(actual.conditions, {ref_name: {include: ['refs/heads/' + target], exclude: []}});
    assert.deepEqual(actual.conditions, desired.conditions);
    assert.deepEqual(desired.bypass_actors, []);
    assert.ok(active.every(rule => rule.ruleset_source === REPOSITORY && rule.ruleset_source_type === 'Repository'),
      'Unexpected effective Ruleset source');
    // Compare full rule objects (including fields not present in the legacy main contract).
    // Rules and status checks are unordered in the API; do not discard additional parameters.
    const canonical = (rules) => rules.map(({type, parameters}) => {
      if (!parameters) return {type};
      if (!parameters.required_status_checks) return {type, parameters};
      return {type, parameters: {...parameters, required_status_checks:
        parameters.required_status_checks.toSorted((a, b) => a.context.localeCompare(b.context))}};
    }).toSorted((a, b) => a.type.localeCompare(b.type));
    assert.deepEqual(canonical(actual.rules), canonical(desired.rules));
    assert.deepEqual(canonical(active), canonical(desired.rules));
  }
  const bypass = actual.bypass_actors === undefined ? 'not visible; independent admin read required' : 'verified empty';
  console.log(`Active frontend Ruleset ${rulesetId} protects ${target}; bypass actors: ${bypass}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] === '--event-base') {
    const env = process.env;
    const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8'));
    const {target, base} = await bindWorkflowEvent(process.cwd(), env, event, (sha) => githubGet('/git/commits/' + sha));
    appendFileSync(env.GITHUB_OUTPUT, `target=${target}\nbase=${base}\n`);
    console.log(JSON.stringify({event: env.GITHUB_EVENT_NAME, target, pr: event.number, ref: env.GITHUB_REF,
      base: base || event.before, head: event.pull_request?.head.sha || event.after, eventSha: env.GITHUB_SHA}));
  } else {
    if (process.env.GITHUB_ACTIONS === 'true') assert.ok(process.env.RULESET_TARGET, 'Missing verified Ruleset target');
    await verifyRuleset(process.env.RULESET_TARGET ?? 'main');
  }
}
