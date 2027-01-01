import type { components, operations, paths } from '../../packages/generated/openapi';
import type { Transport } from '../../apps/miniprogram/transport/index';

declare const transport: Transport;

function acceptsMe(value: components['schemas']['MeResponse']): void {
  void value;
}

function acceptsError(value: components['schemas']['Error']): void {
  void value;
}

function acceptsCase(value: components['schemas']['CaseResponse']): void {
  void value;
}

function acceptsString(value: string | undefined): void {
  void value;
}

type Expect<T extends true> = T;
type Equal<Left, Right> = (<T>() => T extends Left ? 1 : 2) extends <T>() => T extends Right ? 1 : 2
  ? true
  : false;
type MeData = paths['/api/v1/me']['get']['responses'][200]['content']['application/json'];
type MeDataIsSchema = Expect<Equal<MeData,
  components['schemas']['MeResponse'] | components['schemas']['MeWithDataRequestReceiptsResponse']
    | components['schemas']['MeWithDataRequestSourceChoicesResponse'] | components['schemas']['OwnReturnHistoryResponse']>>;
type MeOperationIsGetMe = Expect<Equal<paths['/api/v1/me']['get'], operations['getMe']>>;

declare const createCaseBody: components['schemas']['CreateCaseRequest'];
declare const idempotencyKey: string;

declare const meOrCases: '/api/v1/me' | '/api/v1/cases';

async function positiveContract(): Promise<void> {
  const result = await transport.request('/api/v1/me', 'get');
  if (result.kind === 'data') {
    acceptsMe(result.data);
    const status: 200 = result.status;
    void status;
  } else if (result.kind === 'http') {
    acceptsError(result.error);
    const status: 401 | 500 = result.status;
    void status;
  }

  const read = await transport.request(meOrCases, 'get');
  await transport.request(meOrCases, 'get', { timeoutMs: 500 });
  if (read.kind === 'data') {
    const response: MeData | paths['/api/v1/cases']['get']['responses'][200]['content']['application/json'] = read.data;
    void response;
  }

  await transport.request('/api/v1/auth/wechat', 'post', { body: { code: 'synthetic' } });
  await transport.request('/api/v1/identity-bindings/pending', 'get', { query: { personId: 'synthetic' } });
  await transport.request('/api/v1/consents/{id}/revoke', 'post', {
    pathParams: { id: 'synthetic' }, header: { 'Idempotency-Key': idempotencyKey },
  });
  const logout = await transport.request('/api/v1/auth/logout', 'post');
  if (logout.kind === 'data') {
    const status: 204 = logout.status;
    const empty: undefined = logout.data;
    void status;
    void empty;
  }

  const created = await transport.request('/api/v1/cases', 'post', {
    header: { 'Idempotency-Key': idempotencyKey },
    body: createCaseBody,
  });
  if (created.kind === 'data') {
    acceptsCase(created.data);
  }
}

declare const readOrWriteCase: 'get' | 'post';
declare const pendingOrMe: '/api/v1/identity-bindings/pending' | '/api/v1/me';

async function negativeContract(): Promise<void> {
  // @ts-expect-error narrow the method before making a call with method-specific required fields
  await transport.request('/api/v1/cases', readOrWriteCase);
  // @ts-expect-error narrow the route before omitting options required by one of its possibilities
  await transport.request(pendingOrMe, 'get');
  // @ts-expect-error adding pending-only query does not make it legal for an unresolved route
  await transport.request(pendingOrMe, 'get', { query: { personId: 'synthetic' } });
  // @ts-expect-error POST must exist for every possible path
  await transport.request(meOrCases, 'post', { body: createCaseBody, header: { 'Idempotency-Key': idempotencyKey } });
  // @ts-expect-error POST-only fields do not make them legal for an unresolved GET or POST
  await transport.request('/api/v1/cases', readOrWriteCase, { body: createCaseBody, header: { 'Idempotency-Key': idempotencyKey } });
  // @ts-expect-error wechat login requires a body and therefore an options argument
  await transport.request('/api/v1/auth/wechat', 'post');
  // @ts-expect-error creating a case requires the generated idempotency header
  await transport.request('/api/v1/cases', 'post', { body: createCaseBody });
  // @ts-expect-error pending bindings requires a query containing personId
  await transport.request('/api/v1/identity-bindings/pending', 'get');
  // @ts-expect-error pending bindings requires personId inside the query object
  await transport.request('/api/v1/identity-bindings/pending', 'get', { query: {} });
  // @ts-expect-error idempotency header must carry the contract field
  await transport.request('/api/v1/cases', 'post', { body: createCaseBody, header: {} });
  // @ts-expect-error a required body cannot be replaced with an empty options object
  await transport.request('/api/v1/auth/wechat', 'post', {});
  // @ts-expect-error a body remains required even if the idempotency header is supplied
  await transport.request('/api/v1/cases', 'post', { header: { 'Idempotency-Key': idempotencyKey } });
  // @ts-expect-error path params alone are insufficient for a write that also requires a header
  await transport.request('/api/v1/consents/{id}/revoke', 'post', { pathParams: { id: 'synthetic' } });
  // @ts-expect-error the path is absent from the frozen contract
  await transport.request('/api/v1/unknown', 'get');
  // @ts-expect-error /api/v1/me declares no post operation
  await transport.request('/api/v1/me', 'post');
  // @ts-expect-error getMe declares no query parameters
  await transport.request('/api/v1/me', 'get', { query: { unexpected: 'x' } });
  // @ts-expect-error GET /api/v1/me declares no request body
  await transport.request('/api/v1/me', 'get', { body: createCaseBody });
  const result = await transport.request('/api/v1/me', 'get');
  if (result.kind === 'data') {
    // @ts-expect-error MeResponse has no top-level displayName field
    acceptsString(result.data.displayName);
  }
}

void transport;
void positiveContract;
void negativeContract;
void (null as unknown as MeDataIsSchema);
void (null as unknown as MeOperationIsGetMe);

async function followupResponseOptions(): Promise<void> {
  const path = '/api/v1/cases/{id}/followups';
  const pathParams = { id: 'synthetic-case' };
  const history = await transport.request(path, 'get', { pathParams, query: { planVersionId: 'synthetic-plan' } });
  if (history.kind === 'data') {
    const base: components['schemas']['CaregiverExecutionFollowupCollection'] = history.data;
    void base;
    // @ts-expect-error a Plan ID selects exact history, not a current-return projection
    void history.data.view;
  }

  const current = await transport.request(path, 'get', { pathParams, query: { view: 'CURRENT_CONFIRMED_RETURN' } });
  if (current.kind === 'data' && 'view' in current.data) {
    const view: 'CURRENT_CONFIRMED_RETURN' = current.data.view;
    void view;
  }
}
void followupResponseOptions;


async function meReceiptOptions(): Promise<void> {
  const identity = await transport.request('/api/v1/me', 'get');
  if (identity.kind === 'data') {
    acceptsMe(identity.data);
    // @ts-expect-error ordinary identity does not disclose a receipt list
    void identity.data.dataRequestReceipts;
  }

  const receiptResult = await transport.request('/api/v1/me', 'get', {
    query: { view: 'DATA_REQUEST_RECEIPTS', cursor: 'opaque' },
  });
  if (receiptResult.kind === 'data') {
    const receipts: components['schemas']['MeWithDataRequestReceiptsResponse']['dataRequestReceipts'] =
      receiptResult.data.dataRequestReceipts;
    void receipts;
  } else if (receiptResult.kind === 'http') {
    const status: 401 | 403 | 422 | 500 = receiptResult.status;
    void status;
  }

  // @ts-expect-error receipt pagination requires the opted-in view
  await transport.request('/api/v1/me', 'get', { query: { cursor: 'opaque' } });
}
void meReceiptOptions;


async function meRejectsUnsupportedOptions(): Promise<void> {
  const body = { timeoutMs: 1500, body: { caption: 'synthetic' } };
  const header = { timeoutMs: 1500, header: { 'X-Synthetic': 'value' } };
  const pathParams = { timeoutMs: 1500, pathParams: { id: 'synthetic' } };

  // @ts-expect-error the default identity request never accepts a body
  await transport.request('/api/v1/me', 'get', body);
  // @ts-expect-error the default identity request never accepts custom headers
  await transport.request('/api/v1/me', 'get', header);
  // @ts-expect-error the default identity request has no path parameters
  await transport.request('/api/v1/me', 'get', pathParams);

  const query = { view: 'DATA_REQUEST_RECEIPTS' } as const;
  const receiptBody = { ...body, query };
  const receiptHeader = { ...header, query };
  const receiptPath = { ...pathParams, query };
  // @ts-expect-error the receipt query does not authorize a GET request body
  await transport.request('/api/v1/me', 'get', receiptBody);
  // @ts-expect-error the receipt query does not authorize custom headers
  await transport.request('/api/v1/me', 'get', receiptHeader);
  // @ts-expect-error the receipt view has no path parameters
  await transport.request('/api/v1/me', 'get', receiptPath);
}
void meRejectsUnsupportedOptions;

async function releasedPlanViews(): Promise<void> {
  const pathParams = { id: 'synthetic-case' };
  const tasks = '/api/v1/cases/{id}/tasks';
  const followups = '/api/v1/cases/{id}/followups';
  const current = await transport.request(tasks, 'get', { pathParams, query: { view: 'CURRENT_CAREGIVER_PLAN' } });
  if (current.kind === 'data') {
    const view: 'CURRENT_CAREGIVER_PLAN' = current.data.view;
    const caseEtag: string | undefined = current.caseEtag;
    void [view, caseEtag];
  }
  const review = await transport.request(followups, 'get', { pathParams, query: { view: 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY' } });
  if (review.kind === 'data') {
    const view: 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY' = review.data.view;
    const caseEtag: string | undefined = review.caseEtag;
    void [view, caseEtag];
  }
  const date = await transport.request(followups, 'get', { pathParams, query: { view: 'CURRENT_CONFIRMED_RETURN' } });
  if (date.kind === 'data') {
    // @ts-expect-error the original date view does not provide an action version
    void date.caseEtag;
  }
  // @ts-expect-error a follow-up read requires an explicit selector
  await transport.request(followups, 'get', { pathParams });
  // @ts-expect-error exact Tasks does not allow an unknown query parameter
  await transport.request(tasks, 'get', { pathParams, query: { planVersionId: 'plan-id', extra: 'x' } });
  // @ts-expect-error current Tasks does not allow an unknown query parameter
  await transport.request(tasks, 'get', { pathParams, query: { view: 'CURRENT_CAREGIVER_PLAN', extra: 'x' } });
  // @ts-expect-error plan history and current Tasks are mutually exclusive
  await transport.request(tasks, 'get', { pathParams, query: { planVersionId: 'plan-id', view: 'CURRENT_CAREGIVER_PLAN' } });
  // @ts-expect-error plan history and the Review return view are mutually exclusive
  await transport.request(followups, 'get', { pathParams, query: { planVersionId: 'plan-id', view: 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY' } });
}
void releasedPlanViews;

async function releasedReceiptClaimView(): Promise<void> {
  const path = '/api/v1/data-requests/{id}';
  const pathParams = { id: 'synthetic-receipt' };
  const ordinary = await transport.request(path, 'get', { pathParams });
  if (ordinary.kind === 'data') {
    const base: components['schemas']['DataRequestDetails'] = ordinary.data;
    void base;
    // @ts-expect-error selection is required for the claim projection
    void ordinary.data.scopeReviewClaim;
  }
  const selected = await transport.request(path, 'get', { pathParams, query: { view: 'SCOPE_REVIEW_CLAIM' } });
  if (selected.kind === 'data') {
    const claim: { claimedAt: string } | null = selected.data.scopeReviewClaim;
    void claim;
  }
  // @ts-expect-error unknown queries are not part of the claim view
  await transport.request(path, 'get', { pathParams, query: { view: 'SCOPE_REVIEW_CLAIM', extra: 'x' } });
  const options = { pathParams, body: { note: 'synthetic' } };
  // @ts-expect-error the receipt read does not allow a body
  await transport.request(path, 'get', options);
}
void releasedReceiptClaimView;

async function releasedReviewWaitView(): Promise<void> {
  const path = '/api/v1/cases/{id}/reviews';
  const pathParams = { id: 'case-id' };
  const wait = await transport.request(path, 'get', { pathParams, query: { view: 'WAIT_FOR_OWN_OBSERVATION' } });
  if (wait.kind === 'data') {
    const view: 'WAIT_FOR_OWN_OBSERVATION' = wait.data.view;
    const caseEtag: string | undefined = wait.caseEtag;
    void [view, caseEtag];
  }
  const history = await transport.request(path, 'get', { pathParams, query: { planVersionId: 'plan-id' } });
  if (history.kind === 'data') {
    // @ts-expect-error the legacy history read does not expose a Case ETag
    void history.caseEtag;
  }
}
void releasedReviewWaitView;

async function releasedMaintenanceReads(): Promise<void> {
  const path = '/api/v1/cases/{id}/reviews';
  const pathParams = { id: 'case-id' };
  const history = await transport.request(path, 'get', { pathParams, query: { view: 'FULL_HISTORY' } });
  if (history.kind !== 'data') return;
  const planVersionId: string = history.data.planVersionId;
  void [history.caseEtag, history.data.items];
  const record = await transport.request(path, 'get', { pathParams, query: { view: 'MAINTENANCE', planVersionId } });
  if (record.kind === 'data') {
    const revision: 2 = record.data.review.version;
    void [record.caseEtag, record.data.enteredAt, revision];
  }
  // @ts-expect-error maintenance requires an exact plan
  await transport.request(path, 'get', { pathParams, query: { view: 'MAINTENANCE' } });
  // @ts-expect-error observation wait cannot select a plan
  await transport.request(path, 'get', { pathParams, query: { view: 'WAIT_FOR_OWN_OBSERVATION', planVersionId } });
}
void releasedMaintenanceReads;

async function protectionObservationFlow(body: components['schemas']['CaregiverProtectionObservationRequest']): Promise<void> {
  const path = '/api/v1/cases/{id}/reviews';
  const pathParams = { id: 'case-id' };
  const view = 'REVIEW_PROTECTION_OBSERVATIONS';
  // @ts-expect-error the server resolves the current plan for this read
  await transport.request(path, 'get', { pathParams, query: { view, planVersionId: body.planVersionId } });
  const read = await transport.request(path, 'get', { pathParams, query: { view } });
  if (read.kind !== 'data') return;
  const etag: string = read.caseEtag;
  if (read.data.state === 'UNAVAILABLE') {
    // @ts-expect-error no conditions may be disclosed
    void read.data.conditions;
    return;
  }
  const header = { 'If-Match': etag, 'Idempotency-Key': 'record-key' };
  const recorded = await transport.request(path, 'post', { pathParams, header, body });
  if (recorded.kind !== 'data') return;
  const receipt: components['schemas']['CaregiverProtectionObservationReceipt'] = recorded.data;
  const tag: string = recorded.caseEtag;
  void [tag, receipt.sourceRef];
  // @ts-expect-error unknown time cannot carry an invented timestamp
  await transport.request(path, 'post', { pathParams, header, body: { ...body, occurredTimeState: 'UNKNOWN', occurredAt: '2026-01-01T00:00:00Z' } });
  const entry = await transport.request(path, 'post', { pathParams, header: { ...header, 'Idempotency-Key': 'enter-key' },
    body: { operation: 'ENTER_MAINTENANCE', planVersionId: read.data.planVersionId, review: read.data.review,
      sourceRefs: [{ type: 'OBSERVATION', id: 'selected-observation' }] } });
  if (entry.kind === 'data') {
    const revision: 2 = entry.data.review.version;
    const current: string = entry.caseEtag;
    void [revision, current, entry.data.enteredAt];
  }
}
void protectionObservationFlow;
async function separateModelConsent(choice: operations['chooseA2001ModelProcessing']['requestBody']['content']['application/json']) {
  const path = '/api/v1/consents';
  const purpose = 'A2001_MODEL_PROCESSING';
  const caseId = choice.caseId;
  const guardian = await transport.request(path, 'get');
  if (guardian.kind === 'data') {
    void guardian.data.consentAdministrationRecovery;
    // @ts-expect-error default read does not supply a model-purpose decision
    void guardian.data.record;
  }
  const view = 'OWN_A2001_DECISIONS';
  const history = await transport.request(path, 'get', { query: { purpose, caseId, view } });
  if (history.kind === 'data') {
    for (const item of history.data.items) {
      const id: string = item.decisionId;
      void [id, item.isChainHead, item.revokedBySuccessor];
    }
    // @ts-expect-error the history is not a guardian administration list
    void history.data.consentAdministrationRecovery;
    // @ts-expect-error selecting a decision requires a separate precise read
    void history.data.canRevoke;
  }
  // @ts-expect-error discovery and a precise decision are mutually exclusive
  await transport.request(path, 'get', { query: { purpose, caseId, view, decisionId: 'other' } });
  // @ts-expect-error discovery needs the purpose and case
  await transport.request(path, 'get', { query: { view } });
  const current = await transport.request(path, 'get', { query: { purpose, caseId } });
  if (current.kind === 'data') {
    const node: string = current.data.scope.nodeId;
    void [node, current.data.canChoose, current.data.effective];
    // @ts-expect-error purpose reads do not list guardian records
    void current.data.items;
  }
  // @ts-expect-error the model purpose requires a case
  await transport.request(path, 'get', { query: { purpose } });
  // @ts-expect-error a case alone cannot request a consent list
  await transport.request(path, 'get', { query: { caseId } });
  const header = { 'Idempotency-Key': 'choice-key' };
  // @ts-expect-error initial and successor preconditions cannot be mixed
  await transport.request(path, 'post', { header, body: { ...choice, expectedDecisionId: null, expectedVersion: 1 } });
  const decision = await transport.request(path, 'post', { header, body: choice });
  if (decision.kind !== 'data') return;
  const status: 201 = decision.status;
  const decisionId = decision.data.decisionId;
  const exact = await transport.request(path, 'get', { query: { purpose, caseId, decisionId } });
  if (exact.kind !== 'data' || !exact.data.canRevoke || !exact.data.record) return;
  const revoke = await transport.request('/api/v1/consents/{id}/revoke', 'post', {
    pathParams: { id: decisionId }, header: { 'Idempotency-Key': 'withdraw-key' },
    body: { purpose, caseId, expectedVersion: exact.data.record.version },
  });
  if (revoke.kind === 'data') {
    const received: 200 = revoke.status;
    void [status, received, revoke.data.decisionId, revoke.data.visitId];
  }
}
void separateModelConsent;

async function publishedIntegrationReads(id:string) {
  const pathParams={id};
  const selected = await transport.request('/api/v1/staff/cases/{id}/referrals','get',{pathParams,query:{view:'CONTACT_SELECTION'}});
  if(selected.kind==='data') {
    acceptsString(selected.data.items[0]?.serviceLabel);
    // @ts-expect-error selection evidence is not the ordinary recordedAt row
    acceptsString(selected.data.items[0]?.recordedAt);
  }
  const old = await transport.request('/api/v1/staff/cases/{id}/referrals','get',{pathParams});
  if(old.kind==='data') {
    acceptsString(old.data.items[0]?.recordedAt);
    // @ts-expect-error no selected contact history in the original list
    acceptsString(old.data.items[0]?.serviceLabel);
  }
  const list=await transport.request('/api/v1/me','get',{query:{view:'DATA_REQUEST_RECEIPTS',scopeKind:'OWN_CONFIRMED_RETURN'}});
  if(list.kind==='data') {
    acceptsString(list.data.dataRequestReceipts.items[0]?.submittedAt);
    // @ts-expect-error this list deliberately omits identity
    acceptsMe(list.data);
  }
  const detail=await transport.request('/api/v1/data-requests/{id}','get',{pathParams,query:{scopeKind:'OWN_CONFIRMED_RETURN'}});
  if(detail.kind==='data') {
    if(detail.data.availability==='READY') acceptsString(detail.data.expiresAt);
    // @ts-expect-error UNAVAILABLE has no expiresAt
    else acceptsString(detail.data.expiresAt);
  }
  // @ts-expect-error export history cannot be a deletion claim
  await transport.request('/api/v1/data-requests/{id}','get',{pathParams,query:{scopeKind:'OWN_CONFIRMED_RETURN',view:'SCOPE_REVIEW_CLAIM'}});
  const historic=await transport.request('/api/v1/cases/{id}/problem-formulations/current','get',{pathParams,query:{view:'HISTORICAL_PRIMARY'}});
  if(historic.kind==='data') acceptsString(historic.data.sourceDisclosure);
  const advice=await transport.request('/api/v1/cases/{id}/scene','get',{pathParams,query:{view:'A2001_AFTER_ADVICE'}});
  if(advice.kind==='data') acceptsString(advice.data.status);
  const resumed=await transport.request('/api/v1/cases/{id}/followups','get',{pathParams,query:{view:'CURRENT_RESUMED_RETURN'}});
  if(resumed.kind==='data' && resumed.data.state==='SCHEDULED') acceptsString(resumed.data.trackingMode);
}
void publishedIntegrationReads;

async function publishedAfterAdviceWrite(targetPersonId:string, caseId:string, key:string) {
  const receipt = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}/responses','post',{
    pathParams:{id:caseId,nodeCode:'A2001'}, header:{'Idempotency-Key':key},
    body:{targetPersonId,expectedCaseVersion:2,expectedNodeRevision:1,expectedScenePackageVersion:'v1',
      response:{action:'CONTINUE_AFTER_ADVICE',choice:'CONTINUE_DIGITAL_USE',expectedAdviceRevision:0}},
  });
  // The new option changes the request only; there is no new advice projection in the POST result.
  if (receipt.kind==='data') {
    acceptsString(receipt.data.caseId);
    // @ts-expect-error the read-only selectable advice projection is not a write receipt
    acceptsString(receipt.data.allowedChoices);
  }
}
void publishedAfterAdviceWrite;


async function publishedRecurrenceSourceRead(id:string) {
  const pathParams={id};
  const read=await transport.request('/api/v1/cases/{id}/recurrences','get',{pathParams,query:{view:'SOURCE'}});
  if(read.kind==='data') {
    const view:'SOURCE'=read.data.view; void view;
    acceptsString(read.data.sourceCaseId);
    // @ts-expect-error source read does not return the creation receipt
    acceptsString(read.data.caseId);
  }
  // @ts-expect-error source selector is required
  await transport.request('/api/v1/cases/{id}/recurrences','get',{pathParams});
  // @ts-expect-error source selector is exact
  await transport.request('/api/v1/cases/{id}/recurrences','get',{pathParams,query:{view:'OTHER'}});
  // @ts-expect-error result id belongs in the path only
  await transport.request('/api/v1/cases/{id}/recurrences','get',{pathParams,query:{view:'SOURCE',caseId:id}});
}
void publishedRecurrenceSourceRead;

async function currentOwnDraftContract(caseId:string, id:string) {
  const found = await transport.request('/api/v1/cases/{id}/plans/current-draft','get',{pathParams:{id:caseId}});
  if (found.kind === 'data') {
    const tag: string = found.caseEtag; void tag;
    if (found.data.state === 'AVAILABLE') {
      acceptsString(found.data.caseId);
      acceptsString(found.data.id);
      acceptsString(found.data.contentHash);
    } else {
      // @ts-expect-error UNAVAILABLE has no Plan identity or creation decision
      acceptsString(found.data.id);
    }
  } else {
    // @ts-expect-error an error never reports a Case ETag
    acceptsString(found.caseEtag);
  }
  const strict = await transport.request('/api/v1/plans/{id}','get',{pathParams:{id},query:{view:'CURRENT_DRAFT'}});
  if (strict.kind === 'data') {
    const exact: components['schemas']['CaregiverPlanVersion'] = strict.data; void exact;
    // @ts-expect-error strict detail has no separate ETag contract
    acceptsString(strict.caseEtag);
  }
  const ordinary = await transport.request('/api/v1/plans/{id}','get',{pathParams:{id}});
  if (ordinary.kind === 'data') {
    const exact: components['schemas']['CaregiverPlanVersion'] = ordinary.data; void exact;
  }
  // @ts-expect-error locator has no query
  await transport.request('/api/v1/cases/{id}/plans/current-draft','get',{pathParams:{id:caseId},query:{view:'CURRENT_DRAFT'}});
  // @ts-expect-error nonexistent detail selector
  await transport.request('/api/v1/plans/{id}','get',{pathParams:{id},query:{view:'OTHER'}});
  // @ts-expect-error strict selector has no other query members
  await transport.request('/api/v1/plans/{id}','get',{pathParams:{id},query:{view:'CURRENT_DRAFT',other:caseId}});
  // @ts-expect-error strict read has no request body
  await transport.request('/api/v1/plans/{id}','get',{pathParams:{id},query:{view:'CURRENT_DRAFT'},body:{}});
}
void currentOwnDraftContract;

import type {RequestOptions} from '../../apps/miniprogram/transport/index';
declare const t:Transport;
const path='/api/v1/cases/{id}/tasks';
const pathParams={id:'a0000000-0000-4000-8000-000000000001'};
const planVersionId='a0000000-0000-4000-8000-000000000002';
const source={pathParams,query:{view:'OWN_CLOSED_EXECUTION_REFERENCE' as const}};
const legacy={pathParams,query:{planVersionId}};
const current={pathParams,query:{view:'CURRENT_CAREGIVER_PLAN' as const}};
const erasedEntire:{pathParams:{id:string}}=source;
const erasedQuery:{pathParams:{id:string};query:{}}=source;
// @ts-expect-error valid new-only view lacks required legacy exact selector
const wrongExact:{pathParams:{id:string};query:{planVersionId:string}}=source;
// @ts-expect-error valid new literal cannot be assigned to old current literal
const wrongCurrent:{pathParams:{id:string};query:{view:'CURRENT_CAREGIVER_PLAN'}}=source;
// The one ordinary structural erasure that IS possible hides extra fields
// in an already-invalid mixed raw query. It must fail before dispatch.
const mixed={pathParams,query:{planVersionId,view:'OWN_CLOSED_EXECUTION_REFERENCE' as const}};
const hiddenMixed:{pathParams:{id:string};query:{planVersionId:string}}=mixed;
const dynamic:RequestOptions<typeof path,'get'>=Math.random()?source:legacy;
async function t116ClosedExecutionReferenceTypes() {
 const r=await t.request(path,'get',source);
 if(r.kind==='data'){
  const view:'OWN_CLOSED_EXECUTION_REFERENCE'=r.data.view;void view;
  if(r.data.state==='AVAILABLE'){const id:string=r.data.planVersionId;void id;}
  else {
   // @ts-expect-error neutral unavailable has no historical id
   void r.data.planVersionId;
  }
  // @ts-expect-error new reference is not a task collection
  void r.data.items;
  // @ts-expect-error new locator never exposes an action version
  void r.caseEtag;
 }
 const old=await t.request(path,'get',legacy);
 if(old.kind==='data'){void old.data.items;void old.data.checkins;void old.data.planVersionId;}
 const cur=await t.request(path,'get',current);
 if(cur.kind==='data'){const v:'CURRENT_CAREGIVER_PLAN'=cur.data.view;void v;void cur.caseEtag;}
 const x=await t.request(path,'get',hiddenMixed);
 if(x.kind==='data'){void x.data.items;} // actual raw mixed intent must never dispatch
 const dyn=await t.request(path,'get',dynamic);
 if(dyn.kind==='data'){
  // @ts-expect-error dynamic potentially-new view cannot be a narrow exact collection
  void dyn.data.items;
 }
 // @ts-expect-error no default task selector exists
 await t.request(path,'get',erasedEntire);
 // @ts-expect-error erasing required selector leaves an invalid query
 await t.request(path,'get',erasedQuery);
 // @ts-expect-error new locator and exact selection are mutually exclusive
 await t.request(path,'get',{pathParams,query:{view:'OWN_CLOSED_EXECUTION_REFERENCE',planVersionId}});
 // @ts-expect-error no unknown locator fields
 await t.request(path,'get',{pathParams,query:{view:'OWN_CLOSED_EXECUTION_REFERENCE',other:planVersionId}});
 // @ts-expect-error no GET request body
 await t.request(path,'get',{pathParams,query:{view:'OWN_CLOSED_EXECUTION_REFERENCE'},body:{}});
 // @ts-expect-error new case id belongs only in path
 await t.request(path,'get',{pathParams,query:{view:'OWN_CLOSED_EXECUTION_REFERENCE',caseId:pathParams.id}});
}
void [t116ClosedExecutionReferenceTypes,wrongExact,wrongCurrent];

async function ownObservedMemberModeContract(id: string, personId: string) {
  const pathParams={id,personId}, route='/api/v1/families/{id}/members/{personId}';
  const warm={'Idempotency-Key':'test-key'};
  const lower={...warm,'if-match':'"ppv-test"'}, mixed={...warm,'iF-mAtCh':'"ppv-test"'}, canonical={...warm,'If-Match':'"ppv-test"'};
  const duplicate={...canonical,'if-match':'"ppv-test"'}, bad={...warm,'if-match':undefined};
  type Key={'Idempotency-Key':string};
  const wide:Record<string,string>&Key={...lower};
  const distinct: (Key&{'If-Match':string}) | (Key&{otherKey:string})=Math.random()?canonical:{...warm,otherKey:'yes'};
  const optional:Key&{'If-Match'?:string}=Math.random()?warm:canonical;
  const impossible:Key&{'If-Match'?:never}=warm;
  const goodValue={attribute:'DISPLAY_NAME',value:'test',source:'GUARDIAN_OBSERVATION'} as const;
  const selfValue={attribute:'DISPLAY_NAME',value:'test',source:'SELF_STATEMENT'} as const;
  const providerValue={...goodValue,providedByPersonId:personId};
  const coldMode={ownObservedMemberName:true as const};
  const old=await transport.request(route,'patch',{pathParams,header:warm,body:{values:[selfValue]}});
  if(old.kind==='data'){const status:200=old.status;void status;acceptsString(old.data.personId);}
  const old2=await transport.request(route,'patch',{pathParams,header:impossible,body:{values:[goodValue]}});
  if(old2.kind==='data'){const status:200=old2.status;void status;acceptsString(old2.data.personId);}
  for(const header of [canonical,lower,mixed]){
    const result=await transport.request(route,'patch',{pathParams,header,body:{values:[goodValue]}},coldMode);
    if(result.kind==='data'){const status:204=result.status;const empty:undefined=result.data;void status;void empty;}
  }
  const successful=await transport.request(route,'patch',{pathParams,header:lower,body:{values:[goodValue]}},coldMode);
  if(successful.kind==='data'){
    // @ts-expect-error explicit cold cannot report warm 200
    const no200:200=successful.status;void no200;
    // @ts-expect-error cold receipt contains no member profile
    acceptsString(successful.data.personId);
  }
  // @ts-expect-error known lowercase alias cannot be used without explicit mode
  await transport.request(route,'patch',{pathParams,header:lower,body:{values:[goodValue]}});
  // @ts-expect-error known mixed-case alias cannot be used without explicit mode
  await transport.request(route,'patch',{pathParams,header:mixed,body:{values:[goodValue]}});
  // @ts-expect-error multiple aliases are not a singleton match
  await transport.request(route,'patch',{pathParams,header:duplicate,body:{values:[goodValue]}},coldMode);
  // @ts-expect-error explicitly undefined match is not a warm header
  await transport.request(route,'patch',{pathParams,header:bad,body:{values:[goodValue]}});
  // @ts-expect-error cold mode requires the independent match header
  await transport.request(route,'patch',{pathParams,header:warm,body:{values:[goodValue]}},coldMode);
  // @ts-expect-error self statement does not belong to the cold guardian command
  await transport.request(route,'patch',{pathParams,header:lower,body:{values:[selfValue]}},coldMode);
  // @ts-expect-error no provider field in the cold singleton
  await transport.request(route,'patch',{pathParams,header:canonical,body:{values:[providerValue]}},coldMode);
  // @ts-expect-error no multiple values in the cold command
  await transport.request(route,'patch',{pathParams,header:mixed,body:{values:[goodValue,goodValue]}},coldMode);
  // @ts-expect-error dynamic headers cannot promise warm-only success
  await transport.request(route,'patch',{pathParams,header:wide,body:{values:[goodValue]}});
  // @ts-expect-error distinguishable union requires narrowing before mode choice
  await transport.request(route,'patch',{pathParams,header:distinct,body:{values:[goodValue]}});
  // @ts-expect-error optional match cannot promise warm-only success
  await transport.request(route,'patch',{pathParams,header:optional,body:{values:[goodValue]}});
  // @ts-expect-error mode is not a field of the options
  await transport.request(route,'patch',{pathParams,header:lower,body:{values:[goodValue]},ownObservedMemberName:true},coldMode);
  // @ts-expect-error mode in options is never sufficient
  await transport.request(route,'patch',{pathParams,header:lower,body:{values:[goodValue]},ownObservedMemberName:true});
  // @ts-expect-error false is not an explicit cold mode
  await transport.request(route,'patch',{pathParams,header:lower,body:{values:[goodValue]}},{ownObservedMemberName:false});
  // @ts-expect-error mode has no additional fields
  await transport.request(route,'patch',{pathParams,header:lower,body:{values:[goodValue]}},{ownObservedMemberName:true,extra:true});
  // @ts-expect-error generic fallback cannot bypass member mode
  await transport.request<typeof route,'patch'>(route,'patch',{pathParams,header:lower,body:{values:[goodValue]}});
  // @ts-expect-error other routes do not accept local member mode
  await transport.request('/api/v1/me','get',{},coldMode);
  type StructuralBase={pathParams:{id:string;personId:string};header:Key;body:components['schemas']['UpdateMemberRequest']};
  const actualMisplaced={pathParams,header:lower,ownObservedMemberName:true as const,body:{values:[goodValue]}};
  const erased:StructuralBase=actualMisplaced;
  const erasedResult=await transport.request(route,'patch',erased);
  // Real entry refuses erased flags/match, so the declared success remains sound.
  if(erasedResult.kind==='data'){const status:200=erasedResult.status;void status;}
  const result=await transport.request('/api/v1/families/{id}/own-observed-member-names','get',{pathParams:{id},query:{after:personId}});
  if(result.kind==='data') {
    if(result.data.state==='AVAILABLE') {
      acceptsString(result.data.items[0]?.valueId);
      acceptsString(result.data.items[0]?.personId);
    } else {
      // @ts-expect-error unavailable cannot expose identifiers or items
      acceptsString(result.data.items[0]?.personId);
    }
  }
  // @ts-expect-error only the original cursor is allowed
  await transport.request('/api/v1/families/{id}/own-observed-member-names','get',{pathParams:{id},query:{personId}});
}
void ownObservedMemberModeContract;


async function staffOutcomeLocalModeContract() {
  const t=transport;
  const route='/api/v1/staff/cases/{id}/referrals';
  const pathParams={id:'a0000000-0000-4000-8000-000000000001'};
  const source={pathParams,query:{view:'OUTCOME_SELECTION' as const}};
  const contact={pathParams,query:{view:'CONTACT_SELECTION' as const}};
  const explicitMode={outcomeSelection:true as const};
  const erased:{pathParams:{id:string}}=source;
  const misplaced={...source,outcomeSelection:true as const};
  const erasedMisplaced:{pathParams:{id:string}}=misplaced;
  const dynamic:{pathParams:{id:string};query:{view:'CONTACT_SELECTION'|'OUTCOME_SELECTION'}}=
   {pathParams,query:{view:Math.random()?'CONTACT_SELECTION':'OUTCOME_SELECTION'}};
  async function check(){
    const r=await t.request(route,'get',source,explicitMode);
    if(r.kind==='data')for(const row of r.data.items){
      const status:'CONTACTED'=row.status;void status;
      // @ts-expect-error raw field cannot be consumed from new exact query
      void row.recordedAt;
      // @ts-expect-error contact event projection is not this response
      void row.contactEvents;
      for(const choice of row.outcomes){
        if(choice.kind==='CONNECTED'){
          void choice.handoffEvidenceRef.recordId;
          // @ts-expect-error CONNECTED has no attempts group
          void choice.attempts;
        }else{
          void choice.attempts[0]?.evidenceRef.recordId;
          // @ts-expect-error UNREACHABLE has no single handoff reference
          void choice.handoffEvidenceRef;
        }
      }
    } else if(r.kind==='http') { const statuses:401|404|422|500|503=r.status;void statuses; }
    const raw=await t.request(route,'get',{pathParams});
    if(raw.kind==='data')for(const row of raw.data.items){const value:string=row.recordedAt;void value;}
    const old=await t.request(route,'get',contact);
    if(old.kind==='data')for(const row of old.data.items){const status:'ACCEPTED'=row.status;void status;void row.contactEvents;}
    // Plain structural erasure remains legal in TS; actual mode guard below must reject both hidden options before dispatch.
    const hidden=await t.request(route,'get',erased);
    if(hidden.kind==='data')for(const row of hidden.data.items){const value:string=row.recordedAt;void value;}
    const hiddenFlag=await t.request(route,'get',erasedMisplaced);
    if(hiddenFlag.kind==='data')for(const row of hiddenFlag.data.items){const value:string=row.recordedAt;void value;}
    // @ts-expect-error explicit new view requires fourth mode
    await t.request(route,'get',source);
    // @ts-expect-error dynamic possibly-new query cannot be a three-argument legacy result
    await t.request(route,'get',dynamic);
    // @ts-expect-error dynamic union not exact new selector even with mode
    await t.request(route,'get',dynamic,explicitMode);
    // @ts-expect-error old CONTACT view cannot use new mode
    await t.request(route,'get',contact,explicitMode);
    // @ts-expect-error mode alone cannot manufacture selector
    await t.request(route,'get',{pathParams},explicitMode);
    // @ts-expect-error explicit undefined mode not allowed
    await t.request(route,'get',source,undefined);
    // @ts-expect-error false mode is not explicit consent to new selection
    await t.request(route,'get',source,{outcomeSelection:false});
    // @ts-expect-error fresh extra mode key is forbidden
    await t.request(route,'get',source,{outcomeSelection:true,extra:true});
    // @ts-expect-error known mode placed in options is not sufficient
    await t.request(route,'get',misplaced);
    // @ts-expect-error even with fourth mode, known misplaced field is forbidden
    await t.request(route,'get',misplaced,explicitMode);
    // @ts-expect-error no fourth mode on unrelated endpoint
    await t.request('/api/v1/me','get',{},explicitMode);
    // @ts-expect-error generic explicit old call cannot bypass new mode
    await t.request<typeof route,'get'>(route,'get',source);
    // @ts-expect-error fifth argument is never permitted
    await t.request(route,'get',source,explicitMode,true);
    // @ts-expect-error old exported RequestOptions cannot label new view as legacy
    const invalidOptions:import('../../apps/miniprogram/transport/index').RequestOptions<typeof route,'get'>=source;void invalidOptions;
  }
  void check;
}
void staffOutcomeLocalModeContract;

async function combinedLocalModeTypeProof(id:string,personId:string) {
 const member='/api/v1/families/{id}/members/{personId}';
 const staff='/api/v1/staff/cases/{id}/referrals';
 const tasks='/api/v1/cases/{id}/tasks';
 const values:[{attribute:'DISPLAY_NAME';value:string;source:'GUARDIAN_OBSERVATION'}]=[
   {attribute:'DISPLAY_NAME',value:'synthetic',source:'GUARDIAN_OBSERVATION'}];
 const cold={pathParams:{id,personId},header:{'Idempotency-Key':'sample-key','if-match':'"ppv-synthetic"'},body:{values}};
 const outcome={pathParams:{id},query:{view:'OUTCOME_SELECTION' as const}};
 const reference={pathParams:{id},query:{view:'OWN_CLOSED_EXECUTION_REFERENCE' as const}};
 const mc={ownObservedMemberName:true as const},oc={outcomeSelection:true as const};
 const c=await transport.request(member,'patch',cold,mc);if(c.kind==='data'){const s:204=c.status;void s;}
 const o=await transport.request(staff,'get',outcome,oc);if(o.kind==='data')void o.data.items[0]?.outcomes;
 const l=await transport.request(tasks,'get',reference);if(l.kind==='data'){const v:'OWN_CLOSED_EXECUTION_REFERENCE'=l.data.view;void v;}
 // @ts-expect-error other independent mode is never accepted for member PATCH
 await transport.request(member,'patch',cold,oc);
 // @ts-expect-error other independent mode is never accepted for outcome GET
 await transport.request(staff,'get',outcome,mc);
 // @ts-expect-error T116 deliberately has no fourth local mode
 await transport.request(tasks,'get',reference,mc);
 // @ts-expect-error T116 deliberately has no other fourth local mode
 await transport.request(tasks,'get',reference,oc);
 // @ts-expect-error no fifth argument
 await transport.request(staff,'get',outcome,oc,mc);
 // @ts-expect-error excess literal mode keys
 await transport.request(staff,'get',outcome,{outcomeSelection:true,ownObservedMemberName:true});
}
void combinedLocalModeTypeProof;

async function currentOwnPendingLocatorContract(caseId:string,id:string){
 const loc='/api/v1/cases/{id}/plans/current-pending-confirmation';
 const found=await transport.request(loc,'get',{pathParams:{id:caseId}});
 if(found.kind==='data'){
  const tag:string=found.caseEtag;void tag;
  if(found.data.state==='AVAILABLE'){const plan:string=found.data.id;void plan;void found.data.caseId;void found.data.version;void found.data.contentHash;}
  else {
   // @ts-expect-error unavailable has no plan id
   void found.data.id;
  }
 } else {
  // @ts-expect-error actual error never exposes Case tag
  void found.caseEtag;
 }
 const result=await transport.request('/api/v1/plans/{id}','get',{pathParams:{id},query:{view:'CURRENT_PENDING_CONFIRMATION'}});
 if(result.kind==='data'){
  const dto:components['schemas']['CaregiverPlanVersion']=result.data;void dto;
  // @ts-expect-error details have no separate case tag
  void result.caseEtag;
 }
 // @ts-expect-error locator has no query
 await transport.request(loc,'get',{pathParams:{id:caseId},query:{view:'CURRENT_PENDING_CONFIRMATION'}});
 // @ts-expect-error locator no body
 await transport.request(loc,'get',{pathParams:{id:caseId},body:{}});
 // @ts-expect-error locator requires exact id
 await transport.request(loc,'get',{});
 // @ts-expect-error pending detail selector is strict
 await transport.request('/api/v1/plans/{id}','get',{pathParams:{id},query:{view:'CURRENT_PENDING_CONFIRMATION',extra:true}});
 // @ts-expect-error no HEAD endpoint
 await transport.request(loc,'head',{pathParams:{id:caseId}});
}
void currentOwnPendingLocatorContract;

import type { TransportResult, StaffVerifiedProcessingResult } from '../../apps/miniprogram/transport/index';
async function staffVerifiedProcessingContract(caseId:string,cursor:string,claimed:boolean) {
 const route='/api/v1/staff/cases/{caseId}/data-requests';
 const pathParams={caseId};
 const ordinary={pathParams,query:{...(claimed?{view:'MY_CLAIMED_PENDING_SCOPE' as const}:{}),cursor}};
 const ordinaryResult:TransportResult<typeof route,'get'>=await transport.request(route,'get',ordinary);
 if(ordinaryResult.kind==='data'){
  const old:string=ordinaryResult.data.items[0]!.submittedAt;void old;
  // @ts-expect-error old views do not expose verified-processing rows
  void ordinaryResult.data.items[0]!.verifiedAt;
 }
 const source={pathParams,query:{view:'MY_VERIFIED_PENDING_PROCESSING' as const,cursor}};
 const mode={verifiedPendingProcessing:true as const};
 const fresh:StaffVerifiedProcessingResult=await transport.request(route,'get',source,mode);
 if(fresh.kind==='data'){
  const item=fresh.data.items[0]!;
  const at:string=item.verifiedAt,due:string=item.onlineDueAt,id:string=item.requestId;
  const status:'IN_PROGRESS'|'FAILED'|'PARTIAL'=item.status;void at;void due;void id;void status;void item.pendingCategories;
  // @ts-expect-error new projection does not expose the old unverified submission field
  void item.submittedAt;
 }
 const erased:Omit<RequestOptions<typeof route,'get'>,'query'>=source;
 const erasedResult=await transport.request(route,'get',erased);
 if(erasedResult.kind==='data'){const value:string=erasedResult.data.items[0]!.submittedAt;void value;}
 // Whole-options erasure can compile, but actual runtime blocks the hidden selector (platform regression).
 // @ts-expect-error literal new selector always requires independent fourth position
 await transport.request(route,'get',source);
 // @ts-expect-error legacy mode cannot select the third projection
 await transport.request(route,'get',ordinary,mode);
 // @ts-expect-error ordinary options may not contain local mode
 await transport.request(route,'get',{...source,verifiedPendingProcessing:true});
 // @ts-expect-error misplaced flag when independent mode is present
 await transport.request(route,'get',{...source,verifiedPendingProcessing:true},mode);
 // @ts-expect-error literal false mode is unsupported
 await transport.request(route,'get',source,{verifiedPendingProcessing:false});
 // @ts-expect-error wrong independent local mode
 await transport.request(route,'get',source,{outcomeSelection:true});
 // @ts-expect-error wrong independent local mode
 await transport.request(route,'get',source,{ownObservedMemberName:true});
 // @ts-expect-error mixed mode
 await transport.request(route,'get',source,{verifiedPendingProcessing:true,outcomeSelection:true});
 // @ts-expect-error extra query field
 await transport.request(route,'get',{pathParams,query:{view:'MY_VERIFIED_PENDING_PROCESSING',status:'FAILED'}},mode);
 // @ts-expect-error invalid cursor type
 await transport.request(route,'get',{pathParams,query:{view:'MY_VERIFIED_PENDING_PROCESSING',cursor:23}},mode);
 // @ts-expect-error absent explicit selector
 await transport.request(route,'get',{pathParams},mode);
 // @ts-expect-error wrong path parameter
 await transport.request(route,'get',{pathParams:{id:caseId},query:source.query},mode);
 // @ts-expect-error no GET body
 await transport.request(route,'get',{...source,body:{}},mode);
 // @ts-expect-error no HEAD operation
 await transport.request(route,'head',source,mode);
 // @ts-expect-error cannot use this mode on unrelated route
 await transport.request('/api/v1/staff/cases/{id}/referrals','get',{pathParams:{id:caseId},query:{view:'OUTCOME_SELECTION'}},mode);
 // @ts-expect-error cannot supply a fifth position
 await transport.request(route,'get',source,mode,mode);
}
void staffVerifiedProcessingContract;


async function firstGoalBaselineOriginalContract(caseId:string,formulationId:string) {
  const route='/api/v1/cases/{id}/messages';
  const read='/api/v1/cases/{id}/messages/first-goal-baseline-receipt';
  const source={pathParams:{id:caseId},header:{'Idempotency-Key':'sample-key'},
    body:{mode:'FIRST_GOAL_BASELINE' as const,expectedCaseVersion:5,formulationId,formulationVersion:3,content:'原话'}};
  const mode={firstGoalBaseline:true as const};
  const result=await transport.request(route,'post',source,mode);
  if(result.kind==='data') {
    const id:string=result.data.id;void id;void result.data.caseId;void result.data.recordedAt;
    // @ts-expect-error explicit baseline does not return a dialogue receipt
    void result.data.run_id;
  }
  const recovered=await transport.request(read,'get',{pathParams:{id:caseId}});
  if(recovered.kind==='data'){
    if(recovered.data.state==='AVAILABLE'){
      const sourceId:string=recovered.data.formulationId;const original:string=recovered.data.content;
      void sourceId;void original;
    } else {
      // @ts-expect-error unavailable never exposes an original
      void recovered.data.messageId;
    }
  }
  const {pathParams,header}=source;
  const ordinary=await transport.request(route,'post',{pathParams,header,body:{content:'普通原话'}});
  if(ordinary.kind==='data' && 'message_id' in ordinary.data) void ordinary.data.run_id;
  await transport.request(route,'post',{pathParams,header,body:{mode:'DIALOGUE',content:'普通原话'}});
  await transport.request(route,'post',{pathParams,header,body:{mode:'INITIAL_PROBLEM_STATEMENT',content:'普通原话',expectedCaseVersion:1,source:'SELF_STATEMENT',submission:{kind:'CASE_SCOPED'}}});
  // @ts-expect-error explicit marker requires independent fourth mode
  await transport.request(route,'post',source);
  // @ts-expect-error original ordinary body cannot occupy explicit marker slot
  await transport.request(route,'post',{pathParams,header,body:{content:'普通原话'}},mode);
  // @ts-expect-error local mode not part of body/options
  await transport.request(route,'post',{...source,firstGoalBaseline:true},mode);
  // @ts-expect-error fourth mode only belongs to explicit POST
  await transport.request(read,'get',{pathParams},mode);
  // @ts-expect-error other local mode cannot select this receipt
  await transport.request(route,'post',source,{outcomeSelection:true});
  // @ts-expect-error receipt has no query
  await transport.request(read,'get',{pathParams,query:{messageId:'other'}});
  // @ts-expect-error receipt has no body
  await transport.request(read,'get',{pathParams,body:{}});
  // @ts-expect-error receipt requires a Case path
  await transport.request(read,'get',{});
  // @ts-expect-error no HEAD for this receipt
  await transport.request(read,'head',{pathParams});
  // @ts-expect-error typed marked body cannot join legacy exported options
  const legacy:import('../../apps/miniprogram/transport/index').RequestOptions<typeof route,'post'>=source;void legacy;
  // Structural erasure is still possible in ordinary TS. Runtime selects the
  // actual new purpose only with its separate explicit position.
  const ordinaryType:{content:string}=source.body;
  await transport.request(route,'post',{pathParams,header,body:ordinaryType});
}
void firstGoalBaselineOriginalContract;

async function independentVerifiedProcessingAndFirstBaselineContract(caseId:string,formulationId:string) {
 const list='/api/v1/staff/cases/{caseId}/data-requests';
 const message='/api/v1/cases/{id}/messages';
 const source={pathParams:{caseId},query:{view:'MY_VERIFIED_PENDING_PROCESSING' as const}};
 const record={pathParams:{id:caseId},header:{'Idempotency-Key':'example-key'},body:{mode:'FIRST_GOAL_BASELINE' as const,
    expectedCaseVersion:1,formulationId,formulationVersion:1,content:'合成原话'}};
 const listResult:StaffVerifiedProcessingResult=await transport.request(list,'get',source,{verifiedPendingProcessing:true});
 if(listResult.kind==='data')void listResult.data.items[0]?.onlineDueAt;
 const messageResult=await transport.request(message,'post',record,{firstGoalBaseline:true});
 if(messageResult.kind==='data')void messageResult.data.recordedAt;
 // @ts-expect-error list mode belongs only to the new exact staff GET
 await transport.request(message,'post',record,{verifiedPendingProcessing:true});
 // @ts-expect-error baseline write mode never applies to a staff list read
 await transport.request(list,'get',source,{firstGoalBaseline:true});
 // @ts-expect-error one independent local mode only
 await transport.request(message,'post',record,{firstGoalBaseline:true,verifiedPendingProcessing:true});
 // @ts-expect-error one independent local mode only
 await transport.request(list,'get',source,{firstGoalBaseline:true,verifiedPendingProcessing:true});
}
void independentVerifiedProcessingAndFirstBaselineContract;

// T025: the source-generated wire schema is deliberately broader than any one
// request. Neither a successful sibling view nor a minimal shared receipt gives
// access to another branch without selecting it at the original call site.
async function t025RequestBoundTypes(id:string,token:string){
  const member='/api/v1/families/{id}/own-observed-member-names',scene='/api/v1/cases/{id}/scene',
    node='/api/v1/cases/{id}/scene/nodes/{nodeCode}/responses',goal='/api/v1/cases/{id}/goals/current',
    message='/api/v1/cases/{id}/messages',o={pathParams:{id}},header={'Idempotency-Key':token};
  const created=await transport.request(member,'get',{...o,query:{view:'OWN_CREATED_UNNAMED',after:id}});
  if (created.kind==='data' && created.data.state!=='UNAVAILABLE'){
    acceptsString(created.data.items[0]?.creationRef);
    // @ts-expect-error not the already recorded name projected by the ordinary read
    acceptsString(created.data.items[0]?.valueId);
  }
  const earlier=await transport.request(scene,'get',{...o,query:{view:'A2001_AFTER_ADVICE'}});
  if(earlier.kind==='data' && earlier.data.status==='AVAILABLE'){
    acceptsString(earlier.data.allowedChoices[0]);
    // @ts-expect-error the same AVAILABLE spelling cannot widen after-advice into recheck
    acceptsString(earlier.data.manualReview);
  }
  const recheck=await transport.request(scene,'get',{...o,query:{view:'PROBLEM_FORMULATION_RECHECK'}});
  if(recheck.kind==='data' && recheck.data.status==='AVAILABLE'){
    acceptsString(recheck.data.allowedActions[0]);acceptsString(recheck.data.currentBasis.primaryProblem);
    // @ts-expect-error other AVAILABLE shape
    acceptsString(recheck.data.allowedChoices[0]);
  }
  if(recheck.kind==='data' && recheck.data.status==='PRESENTED_RECHECK'){
    acceptsString(recheck.data.formulationId);
    // @ts-expect-error presented has no action
    acceptsString(recheck.data.allowedActions[0]);
  }
  const a={targetPersonId:id,expectedCaseVersion:5,expectedNodeRevision:0,expectedScenePackageVersion:'v1',
    response:{action:'RECHECK_PROBLEM_FORMULATION',expectedFormulationId:id,expectedFormulationVersion:2,manualReviewAction:'RECHECK_CURRENT_BASIS'}} as const;
  await transport.request(node,'post',{pathParams:{id,nodeCode:'01003'},header,body:a});
  // @ts-expect-error no recheck on another node
  await transport.request(node,'post',{pathParams:{id,nodeCode:'A4011'},header,body:a});
  // @ts-expect-error reserved fields with wrong recheck action cannot enter generic legacy
  await transport.request(node,'post',{pathParams:{id,nodeCode:'01003'},header,body:{...a,response:{...a.response,action:'ALIEN'}}});
  // @ts-expect-error 01003's ordinary answer does not accept action
  await transport.request(node,'post',{pathParams:{id,nodeCode:'01003'},header,body:{...a,response:{action:'different'}}});
  // @ts-expect-error no omitted body with a reserved action on another node
  await transport.request(node,'post',{pathParams:{id,nodeCode:'01002'},header,body:{...a,response:{action:'RECHECK_PROBLEM_FORMULATION'}}});
  const leaked={...a,expectedIntakePublicationRef:'not-this-branch'};
  // @ts-expect-error a recheck cannot mix in publication credentials even via a variable
  await transport.request(node,'post',{pathParams:{id,nodeCode:'01003'},header,body:leaked});
  const bq={baselineForGoalId:id,baselineForGoalVersion:4},oq={observationForGoalId:id,observationForGoalVersion:4,observationKind:'PENDING'} as const;
  const normal=await transport.request(goal,'get',o),base=await transport.request(goal,'get',{...o,query:bq}),
    pending=await transport.request(goal,'get',{...o,query:oq});
  if(normal.kind==='data'){
    // @ts-expect-error no private block in default data
    acceptsString(normal.data.ownOriginalBaseline.state);
  }
  if(base.kind==='data'){
    acceptsString(base.data.ownOriginalBaseline.state);
    // @ts-expect-error other private block is not a baseline
    acceptsString(base.data.ownCurrentObservation.state);
  }
  if(pending.kind==='data' && pending.data.ownCurrentObservation.state==='AVAILABLE'){
    const k:'PENDING'=pending.data.ownCurrentObservation.kind;void k;
    acceptsString(pending.data.ownCurrentObservation.proof.selectionToken);
    // @ts-expect-error a pending observation is never a responsibility successor
    void pending.data.ownCurrentObservation.proof.adoptedGoalVersion;
  }
  // @ts-expect-error partial selector does not choose a response owner
  await transport.request(goal,'get',{...o,query:{baselineForGoalId:id}});
  // @ts-expect-error no mixed selectors (including non-literal input)
  await transport.request(goal,'get',{...o,query:{...oq,...bq}});
  // @ts-expect-error broad type arguments cannot bypass the response selector
  await transport.request<typeof goal,'get'>(goal,'get',{...o,query:{observationKind:'PENDING'}});
  const body={mode:'CURRENT_GOAL_OBSERVATION',expectedCaseVersion:5,formulationId:id,formulationVersion:2,goalId:id,
    goalVersion:4,content:'家庭观察',selection:{action:'RECORD_IF_NONE'}} as const;
  const opt={...o,header:{...header,'If-Match':'"case-v5"' as const},body};
  const recorded=await transport.request(message,'post',opt,{currentGoalObservation:true});
  if(recorded.kind==='data'){
    acceptsString(recorded.data.id); acceptsString(recorded.data.caseId);
    // @ts-expect-error not a dialogue run
    acceptsString(recorded.data.run_id);
  }
  // @ts-expect-error separate local opt-in is mandatory even for a variable
  await transport.request(message,'post',opt);
  // @ts-expect-error not a FIRST observation
  await transport.request(message,'post',opt,{firstGoalBaseline:true});
  // @ts-expect-error strong case tag required
  await transport.request(message,'post',{...opt,header},{currentGoalObservation:true});
  // @ts-expect-error wrong tag kind
  await transport.request(message,'post',{...opt,header:{...header,'If-Match':'W/"case-v5"'}},{currentGoalObservation:true});
  // @ts-expect-error no local selection flag in serialized options
  await transport.request(message,'post',{...opt,currentGoalObservation:true},{currentGoalObservation:true});
}
void t025RequestBoundTypes;
