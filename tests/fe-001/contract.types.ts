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
