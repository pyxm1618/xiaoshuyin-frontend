import type { operations, paths } from '../../../packages/generated/openapi';
import { beginRequestDiagnostic, createRequestOwner, runOwnedRequest } from './lifecycle';
import type { CancellationSignal } from './lifecycle';
import {
  consentsPath, dataRequestsPath, decodeResponse, followupsPath, mePath, ownDataRequestPath,
  revokeConsentPath, tasksPath, selectedRead, validConsentRequest, validProtectionRequest,
  currentDraftLocatorPath, validCurrentDraftRequest,
  currentPendingLocatorPath, validCurrentPendingRequest,
  validStaffCapabilityTargetsRequest, validClosedExecutionReferenceRequest, validStaffOutcomeSelectionRequest,
  validStaffReleasedVersionsRequest,
  validStaffCurrentHoldRequest,
  staffDataRequestListPath, validStaffVerifiedProcessingRequest,
  memberPatchPath, ownObservedMemberNamesPath, validOwnObservedMemberRequest,
  decodeOwnObservedMemberResponse, hasMemberIfMatch,
  caseMessagesPath, validFirstGoalBaselineRequest, validBoundRequest,
} from './response-contract';
import { operationResponses } from './contract-statuses';

type OperationMethods<Path extends keyof paths> = {
  [Method in keyof paths[Path]]: [NonNullable<paths[Path][Method]>] extends [never]
    ? never
    : NonNullable<paths[Path][Method]> extends operations[keyof operations]
      ? Method
      : never;
}[keyof paths[Path]];

type OperationFor<Path extends keyof paths, Method extends OperationMethods<Path>> = Extract<
  NonNullable<paths[Path][Method & keyof paths[Path]]>,
  operations[keyof operations]
>;

type RequiredKeys<Fields> = {
  [Key in keyof Fields]-?: {} extends Pick<Fields, Key> ? never : Key;
}[keyof Fields];

type ParametersOf<Operation> = Operation extends { parameters: infer Parameters } ? Parameters : never;

type ParameterOption<Parameters, Location extends keyof Parameters, Option extends string = Extract<Location, string>> =
  [RequiredKeys<NonNullable<Parameters[Location]>>] extends [never]
    ? { [Key in Option]?: NonNullable<Parameters[Location]> }
    : { [Key in Option]: NonNullable<Parameters[Location]> };

type BodyOption<Operation> = Operation extends { requestBody?: infer RequestBody }
  ? [NonNullable<RequestBody>] extends [never]
    ? { body?: never }
    : NonNullable<RequestBody> extends { content: { 'application/json': infer Body } }
      ? Operation extends { requestBody: RequestBody } ? { body: Body } : { body?: Body }
      : { body?: never }
  : { body?: never };

type ContractOptions<Operation, Parameters = ParametersOf<Operation>> =
  ParameterOption<Parameters, 'query' & keyof Parameters>
  & ParameterOption<Parameters, 'header' & keyof Parameters>
  & ParameterOption<Parameters, 'path' & keyof Parameters, 'pathParams'>
  & BodyOption<Operation>;

type RequestArguments<Path extends keyof paths, Method extends OperationMethods<Path>> =
  [RequiredKeys<RequestOptions<Path, Method>>] extends [never]
    ? [options?: RequestOptions<Path, Method>]
    : [options: RequestOptions<Path, Method>];

type HasAlternatives<Value, Whole = Value> = Value extends Whole
  ? [Whole] extends [Value] ? false : true
  : never;

type AlternativeOptions<Path, Method> = Path extends keyof paths
  ? Method extends OperationMethods<Path>
    ? { accepts: (options: Path extends typeof mePath ? RequestOptions<Path, Method> & { query?: never }
      : RequestOptions<Path, Method>) => void }
    : 'unsupported'
  : never;

// A dynamic call must select a supported method and provide options that
// satisfy every possible operation.
type SharedRequestArguments<Alternatives> = 'unsupported' extends Alternatives
  ? never
  : [Alternatives] extends [{ accepts: (options: infer Options) => void }]
    ? {} extends Options ? [options?: Options] : [options: Options]
    : never;

type RequestCall<Path extends keyof paths, Method extends OperationMethods<Path>> =
  [Extract<Path,typeof ownObservedMemberNamesPath | SceneRoute | GoalRoute>] extends [never] ?
    [NodeResponseRoute] extends [Path] ? ['post'] extends [Method] ? never : OrdinaryRequestCall<Path,Method> :
    [typeof memberPatchPath] extends [Path] ? ['patch'] extends [Method] ? never : OrdinaryRequestCall<Path, Method>
    : OrdinaryRequestCall<Path, Method>
  : ['get'] extends [Method] ? never : OrdinaryRequestCall<Path, Method>;

type OrdinaryRequestCall<Path extends keyof paths, Method extends OperationMethods<Path>> =
  true extends HasAlternatives<Path> | HasAlternatives<Method>
    ? [path: Path, method: Method, ...args: SharedRequestArguments<AlternativeOptions<NoInfer<Path>, NoInfer<Method>>>]
    : [path: Path, method: Method, ...args: RequestArguments<NoInfer<Path>, NoInfer<Method>>];

type ResponsesOf<Operation> = Operation extends { responses: infer Responses } ? Responses : never;

type StatusOf<Operation> = Extract<keyof ResponsesOf<Operation>, number>;

type ResponseBodyOf<Operation, Status extends keyof ResponsesOf<Operation>> =
  ResponsesOf<Operation>[Status] extends { content: { 'application/json': infer Body } } ? Body : undefined;

type HttpResponseOf<Operation> = Operation extends unknown
  ? {
    [Status in StatusOf<Operation>]: `${Status}` extends `2${string}`
      ? { kind: 'data'; status: Status; data: ResponseBodyOf<Operation, Status>; error: undefined }
      : { kind: 'http'; status: Status; data: undefined; error: ResponseBodyOf<Operation, Status> };
  }[StatusOf<Operation>]
  : never;

export type TransportSignal = CancellationSignal;

type MeSourceQuery = { scopeKind?: never; view: 'DATA_REQUEST_A2001_SOURCE_CHOICES'; caseId: string; cursor?: string };
type MeExportHistoryQuery = { view: 'DATA_REQUEST_RECEIPTS'; scopeKind: 'OWN_CONFIRMED_RETURN'; cursor?: string; caseId?: never };
type MeReceiptQuery = { scopeKind?: never; caseId?: never; view: 'DATA_REQUEST_RECEIPTS'; cursor?: string };

type MessageBody = NonNullable<BodyOption<operations['createCaseMessage']>['body']>;
type MarkedBaselineBody = Extract<MessageBody,{mode:'FIRST_GOAL_BASELINE'}>;
type CurrentObservationBody = Extract<MessageBody,{mode:'CURRENT_GOAL_OBSERVATION'}>;
type LegacyMessageBody = Exclude<MessageBody,{mode:'FIRST_GOAL_BASELINE'} | {mode:unknown}>
  & {mode?:never} | Exclude<Extract<MessageBody,{mode:unknown}>,MarkedBaselineBody | CurrentObservationBody>;

export type RequestOptions<Path extends keyof paths, Method extends OperationMethods<Path>> = {
  bearerToken?: string;
  signal?: TransportSignal;
  timeoutMs?: number;
  // Optional local failure classification for GET only; no acceptance of an invalid body.
  classifyReadFailure?: Method extends 'get' ? true : never;
  // Local-only signal at the real platform write dispatch boundary.
  onWriteDispatch?: Method extends 'post'|'patch'|'put'|'delete' ? ()=>void : never;
} & (Path extends typeof mePath
  ? Omit<ContractOptions<OperationFor<Path, Method>>, 'query'> & { query?: MeExportHistoryQuery | MeReceiptQuery | MeSourceQuery | { view?: never; cursor?: never; caseId?: never; scopeKind?: never } }
  : Path extends typeof staffDataRequestListPath
    ? Method extends 'get'
      ? Omit<ContractOptions<OperationFor<Path,Method>>,'query'> & {query?:{view?:'MY_CLAIMED_PENDING_SCOPE';cursor?:string};verifiedPendingProcessing?:never}
      : ContractOptions<OperationFor<Path,Method>>
    : Path extends typeof caseMessagesPath
    ? Method extends 'post'
      ? Omit<ContractOptions<OperationFor<Path,Method>>,'body'> & {body:LegacyMessageBody;firstGoalBaseline?:never;currentGoalObservation?:never}
      : ContractOptions<OperationFor<Path,Method>>
  : Path extends NodeResponseRoute ? NodeRequestOptions<OperationFor<Path,Method>>
  : Path extends StaffReferralsRoute
    ? Method extends 'get'
      ? Omit<ContractOptions<OperationFor<Path,Method>>,'query'> & {query?:{view?:'CONTACT_SELECTION'};outcomeSelection?:never}
      : ContractOptions<OperationFor<Path,Method>>
  : Path extends typeof consentsPath
    ? Method extends 'get'
      ? Omit<ContractOptions<OperationFor<Path, Method>>, 'query'> & { query?: ModelQuery | ModelHistoryQuery | GuardianQuery }
      : ContractOptions<OperationFor<Path, Method>>
  : Path extends typeof ownDataRequestPath
    ? Omit<ContractOptions<OperationFor<Path,Method>>, 'query'> & { query?: {view?: 'SCOPE_REVIEW_CLAIM'; scopeKind?: never} | {scopeKind: 'OWN_CONFIRMED_RETURN'; view?: never} }
  : Path extends typeof reviewsPath
    ? Method extends 'get'
      ? Omit<ContractOptions<OperationFor<Path, Method>>, 'query'> & { query: ReviewQuery }
      : ContractOptions<OperationFor<Path, Method>>
  : Path extends typeof tasksPath
    ? Omit<ContractOptions<OperationFor<Path, Method>>, 'query'> & { query: TaskQuery }
    : Path extends typeof followupsPath
      ? Omit<ContractOptions<OperationFor<Path, Method>>, 'query'> & { query: FollowupQuery }
      : ContractOptions<OperationFor<Path, Method>>);

type RawTransportResult<Path extends keyof paths, Method extends OperationMethods<Path>> =
  | HttpResponseOf<OperationFor<Path, Method>>
  | (Path extends typeof ownDataRequestPath ? Method extends 'get'
    ? { kind: 'progress'; status: 200; data: Extract<ResponseBodyOf<operations['getDataRequest'], 200>, { verifiedAt: string }>; error: undefined }
    : never : never)
  | { kind: 'network' }
  | { kind: 'timeout' }
  | { kind: 'cancelled' }
  | { kind: 'invalid'; readFailureStatus?: number };

type StaffDataRequestListRoute = typeof staffDataRequestListPath;
type StaffWorkRead = RawTransportResult<StaffDataRequestListRoute,'get'>;
type StaffLegacyProcessingResult = ConsentBranch<StaffWorkRead,{items:{submittedAt:string}[]}>;
export type StaffVerifiedProcessingResult = ConsentBranch<StaffWorkRead,{items:{verifiedAt:string}[]}>;
// Existing users of the default public list result must never acquire a verified
// processing row (the new branch is selected by an independent local position).
export type TransportResult<Path extends keyof paths, Method extends OperationMethods<Path>> =
  [Path,Method] extends [StaffDataRequestListRoute,'get'] ? StaffLegacyProcessingResult : RawTransportResult<Path,Method>;
type StaffVerifiedProcessingOptions = Omit<RequestOptions<StaffDataRequestListRoute,'get'>,'query'> &
  {query:{view:'MY_VERIFIED_PENDING_PROCESSING';cursor?:string};verifiedPendingProcessing?:never};
type LocalVerifiedPendingProcessing = {verifiedPendingProcessing:true};

type FirstGoalBaselineOptions = Omit<RequestOptions<typeof caseMessagesPath,'post'>,'body'>
  & {body:MarkedBaselineBody};
type LocalFirstGoalBaselineMode = {firstGoalBaseline:true};
type FirstGoalBaselineResultBase = TransportResult<typeof caseMessagesPath,'post'>;
export type FirstGoalBaselineRecordResult = Exclude<FirstGoalBaselineResultBase,{kind:'data'}>
  | (Extract<FirstGoalBaselineResultBase,{kind:'data'}> &
    {data:Extract<Extract<FirstGoalBaselineResultBase,{kind:'data'}>['data'],{id:string;caseId:string;recordedAt:string}>});

type SceneRoute = '/api/v1/cases/{id}/scene';
type CurrentFormulationRoute = '/api/v1/cases/{id}/problem-formulations/current';
type SceneReadResult = TransportResult<SceneRoute, 'get'>;
type FormulationReadResult = TransportResult<CurrentFormulationRoute, 'get'>;
type GoalRoute='/api/v1/cases/{id}/goals/current';
type NodeResponseRoute='/api/v1/cases/{id}/scene/nodes/{nodeCode}/responses';
type NodeBase=ContractOptions<operations['completeDigitalUseSceneNode']>;
type RecheckNodeBody=Extract<NodeBase['body'],{response:{action:'RECHECK_PROBLEM_FORMULATION'}}>;
type NodeLegacyBody=Exclude<NodeBase['body'],RecheckNodeBody> & {response:{
  expectedFormulationId?:never;expectedFormulationVersion?:never;manualReviewAction?:never;
}};
type NodeRequestOptions<Op> = Omit<ContractOptions<Op>,'body'|'pathParams'> & (
  {body:NodeLegacyBody;pathParams:NodeBase['pathParams']} |
  {body:RecheckNodeBody;pathParams:NodeBase['pathParams'] & {nodeCode:'01003'}});
type NodeOptions=RequestOptions<NodeResponseRoute,'post'>;
type RecheckKeys=keyof RecheckNodeBody['response'];
type NodeActionCheck<O extends NodeOptions> = O extends {body:{response:infer R};pathParams:{nodeCode:infer N}}
  ? R extends {action:infer A}
    ? A extends 'RECHECK_PROBLEM_FORMULATION'
      ? N extends '01003' ? O['body'] extends RecheckNodeBody
        ? Exclude<keyof R,RecheckKeys> extends never ? Exclude<keyof O['body'],keyof RecheckNodeBody> extends never ? unknown : never : never
        : never : never
      : N extends '01003' ? never : unknown
    : unknown : never;
type CurrentObservationOptions=Omit<FirstGoalBaselineOptions,'body'|'header'> & {
  body:CurrentObservationBody;header:NonNullable<ContractOptions<operations['createCaseMessage']>['header']> & {'If-Match':`"case-v${number}"`};
};
export type CurrentGoalObservationRecordResult=FirstGoalBaselineRecordResult;
type OwnMemberRead=TransportResult<typeof ownObservedMemberNamesPath,'get'>;
type MemberReadOptions=RequestOptions<typeof ownObservedMemberNamesPath,'get'>;
type OwnQuery=NonNullable<MemberReadOptions['query']>;
type GoalOptions=RequestOptions<GoalRoute,'get'>;
type GQ=NonNullable<GoalOptions['query']>;
type OnlyQuery<Q,K extends keyof Q> = Required<Pick<Q,K>> & {[P in Exclude<keyof Q,K>]?:never};
type BaseQuery=OnlyQuery<GQ,'baselineForGoalId'|'baselineForGoalVersion'>;
type ObsQuery=OnlyQuery<GQ,'observationForGoalId'|'observationForGoalVersion'|'observationKind'>;
type GoalRead=TransportResult<GoalRoute,'get'>;
type GoalData=Extract<GoalRead,{kind:'data'}>['data'];
type GoalPersonal='ownOriginalBaseline'|'ownCurrentObservation';
type GoalView<K extends GoalPersonal|never=never,Kind extends ObsQuery['observationKind']=ObsQuery['observationKind']>=
  Exclude<GoalRead,{kind:'data'}> | (Omit<Extract<GoalRead,{kind:'data'}>,'data'> & {data:Omit<GoalData,GoalPersonal> & {
    [P in K]-?:P extends 'ownCurrentObservation' ? (
      Extract<NonNullable<GoalData[P]>,{state:'UNAVAILABLE'}> |
      (Extract<NonNullable<GoalData[P]>,{state:'AVAILABLE'}> & {kind:Kind;proof:
        Kind extends 'PENDING' ? Extract<Extract<NonNullable<GoalData[P]>,{state:'AVAILABLE'}>['proof'],{kind:'DIRECT'}> :
        Extract<NonNullable<GoalData[P]>,{state:'AVAILABLE'}>['proof']})) : NonNullable<GoalData[P]>}});
type DefaultSceneRead = Exclude<SceneReadResult, {kind: 'data'}> | (Extract<SceneReadResult, {kind: 'data'}> & {
  data: Extract<Extract<SceneReadResult, {kind: 'data'}>['data'], {sceneCode: 'DIGITAL_USE'; nodes: unknown[]}>;
});
type DefaultFormulationRead = Exclude<FormulationReadResult, {kind: 'data'}> | (Extract<FormulationReadResult, {kind: 'data'}> & {
  data: Extract<Extract<FormulationReadResult, {kind: 'data'}>['data'], {caseVersion: number; current: unknown}>;
});
type StaffReferralsRoute = '/api/v1/staff/cases/{id}/referrals';
type StaffOutcomeRequestOptions = Omit<RequestOptions<StaffReferralsRoute,'get'>,'query'> &
  {query:{view:'OUTCOME_SELECTION'};outcomeSelection?:never};
type LocalOutcomeSelection = {outcomeSelection:true};
type ProjectedGet<Path extends keyof paths & (SceneRoute | CurrentFormulationRoute | StaffReferralsRoute | typeof mePath | typeof ownDataRequestPath), Shape> =
  ConsentBranch<Exclude<TransportResult<Path, Extract<'get', OperationMethods<Path>>>, {kind:'progress'}>, Shape>;
type HistoryReceiptResult = Exclude<MeResult, {kind:'data'} | {status:404 | 409}>
  | (MeSuccess & {data: Exclude<Extract<MeSuccess['data'], { dataRequestReceipts: unknown }>, {account:unknown}>});
type NodeRoute = '/api/v1/cases/{id}/scene/nodes/{nodeCode}';
type NodeResult = TransportResult<NodeRoute, 'get'>;
type DefaultNodeResult = Exclude<NodeResult, { kind: 'data' }> | {
  kind: 'data'; status: 200; error: undefined;
  data: Extract<Extract<NodeResult, { kind: 'data' }>['data'], { caseId: string }>;
};

type FollowupsResult = TransportResult<typeof followupsPath, 'get'>;
type FollowupHistoryOptions = RequestOptions<typeof followupsPath, 'get'> & {
  query: { planVersionId: string; view?: never };
};
type FollowupHistoryResult = Exclude<FollowupsResult, { kind: 'data' }> | {
  kind: 'data'; status: 200; data: Extract<Extract<FollowupsResult, { kind: 'data' }>['data'], { planVersionId: string; items: unknown[] }>;
  error: undefined;
};
type FollowupView = 'CURRENT_CONFIRMED_RETURN' | 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY' | 'CURRENT_RESUMED_RETURN';
type FollowupQuery = { planVersionId: string; view?: never } | { view: FollowupView; planVersionId?: never };
type FollowupViewOptions<View extends FollowupView> = RequestOptions<typeof followupsPath, 'get'> & {
  query: { view: View; planVersionId?: never };
};
type FollowupViewResult<View extends FollowupView> = Exclude<FollowupsResult, { kind: 'data' }> | {
  kind: 'data'; status: 200; data: Extract<Extract<FollowupsResult, { kind: 'data' }>['data'], { view: View }>;
  error: undefined;
} & (View extends 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY' ? { caseEtag?: string } : unknown);
type ExportOptions = FollowupViewOptions<'CURRENT_CONFIRMED_RETURN'> & { exportVersion: true };
type ExportResult = FollowupViewResult<'CURRENT_CONFIRMED_RETURN'> & { caseEtag?: string };
type TasksResult = TransportResult<typeof tasksPath, 'get'>;
type TaskHistoryQuery = { planVersionId: string; view?: never };
type CurrentTaskQuery = { view: 'CURRENT_CAREGIVER_PLAN'; planVersionId?: never };
type ClosedExecutionReferenceQuery = { view: 'OWN_CLOSED_EXECUTION_REFERENCE'; planVersionId?: never };
type TaskQuery = TaskHistoryQuery | CurrentTaskQuery | ClosedExecutionReferenceQuery;
type TaskOptions<Query extends TaskQuery> = RequestOptions<typeof tasksPath, 'get'> & { query: Query };
type TaskResult<Query extends TaskQuery> = Exclude<TasksResult, { kind: 'data' }> | {
  kind: 'data'; status: 200; data: Query extends { view: 'CURRENT_CAREGIVER_PLAN' }
    ? Extract<Extract<TasksResult, { kind: 'data' }>['data'], { view: 'CURRENT_CAREGIVER_PLAN' }>
    : Query extends { view: 'OWN_CLOSED_EXECUTION_REFERENCE' }
      ? Extract<Extract<TasksResult, { kind: 'data' }>['data'], { view: 'OWN_CLOSED_EXECUTION_REFERENCE' }>
      : Exclude<Extract<TasksResult, { kind: 'data' }>['data'], { view: 'CURRENT_CAREGIVER_PLAN' | 'OWN_CLOSED_EXECUTION_REFERENCE' }>;
  error: undefined;
} & (Query extends { view: 'CURRENT_CAREGIVER_PLAN' } ? { caseEtag?: string } : unknown);
type MeResult = TransportResult<typeof mePath, 'get'>;
type MeSuccess = Extract<MeResult, { kind: 'data' }>;
type MeReceiptsResult = Exclude<MeResult, { kind: 'data' } | { status: 404 | 409 }> | (MeSuccess & {
  data: Extract<MeSuccess['data'], { account: unknown; person: unknown; dataRequestReceipts: unknown }>;
});
type MeIdentityResult = Exclude<MeResult, { kind: 'data' } | { status: 403 | 404 | 409 | 422 }> | (MeSuccess & {
  data: Exclude<MeSuccess['data'], { dataRequestReceipts: unknown } | { dataRequestSourceChoices: unknown }>;
});
type MeSourcesResult = Exclude<MeResult, { kind: 'data' }> | (MeSuccess & {
  data: Extract<MeSuccess['data'], { dataRequestSourceChoices: unknown }>;
});
type MeSourcesOptions = RequestOptions<typeof mePath, 'get'> & { query: MeSourceQuery };
type MeReceiptsOptions = RequestOptions<typeof mePath, 'get'> & { query: MeReceiptQuery };
type MeIdentityOptions = RequestOptions<typeof mePath, 'get'> & { query?: { view?: never; cursor?: never; scopeKind?: never; caseId?: never } };

type SubmitOptions = RequestOptions<typeof dataRequestsPath, 'post'>;
type SubmitType = SubmitOptions['body']['type'];
type SubmitResult = TransportResult<typeof dataRequestsPath, 'post'>;
type SubmitSuccess = Extract<SubmitResult, { kind: 'data' }>;
type ReceiptResult<T extends SubmitType> = Exclude<SubmitResult, SubmitSuccess>
  | (SubmitSuccess & { data: Extract<SubmitSuccess['data'], { type: T }> });

type OwnDataRequestResult = TransportResult<typeof ownDataRequestPath, 'get'>;
type OwnDataRequestSuccess = Extract<OwnDataRequestResult, { kind: 'data' }>;
type OwnDataRequestOptions = RequestOptions<typeof ownDataRequestPath, 'get'>;
type OwnClaimOptions = OwnDataRequestOptions & { query: { view: 'SCOPE_REVIEW_CLAIM' } };
type OwnReceiptOptions = OwnDataRequestOptions & { query?: { view?: never; scopeKind?: never } };
type OwnClaimDetail = Extract<OwnDataRequestSuccess['data'], { scopeReviewClaim: unknown }>;
type OwnDetailResult<Detail> = Exclude<OwnDataRequestResult, { kind: 'data' | 'progress' }>
  | (OwnDataRequestSuccess & { data: Extract<Detail, { status: 'PENDING' }> })
  | { kind: 'progress'; status: 200; data: Exclude<Detail, { status: 'PENDING' }>; error: undefined };

type ModelQuery = { purpose: 'A2001_MODEL_PROCESSING'; caseId: string; decisionId?: string; view?: never };
type ModelHistoryQuery = { purpose: 'A2001_MODEL_PROCESSING'; caseId: string; view: 'OWN_A2001_DECISIONS'; decisionId?: never };
type GuardianQuery = { purpose?: never; caseId?: never; decisionId?: never; view?: never };
type ConsentReadOptions = RequestOptions<typeof consentsPath, 'get'>;
type RevokeOptions = RequestOptions<typeof revokeConsentPath, 'post'>;
type ModelWithdrawal = Extract<RevokeOptions['body'], { purpose: ModelQuery['purpose'] }>;
type ConsentBranch<Result, Shape> = Result extends { kind: 'data'; data: infer Data }
  ? Omit<Result, 'data'> & { data: Extract<Data, Shape> }
  : Result;
type ConsentRead = TransportResult<typeof consentsPath, 'get'>;
type ConsentWithdrawal = TransportResult<typeof revokeConsentPath, 'post'>;

const reviewsPath = '/api/v1/cases/{id}/reviews';
type ReviewReadResult = TransportResult<typeof reviewsPath, 'get'>;
type ReviewReadSuccess = Extract<ReviewReadResult, { kind: 'data' }>;
type ReviewQuery =
  | { view?: never; planVersionId: string }
  | { view: 'FULL_HISTORY' | 'VOLUNTARY_PAUSE'; planVersionId?: string }
  | { view: 'WAIT_FOR_OWN_OBSERVATION'; planVersionId?: never }
  | { view: 'REVIEW_PROTECTION_OBSERVATIONS'; planVersionId?: never }
  | { view: 'MAINTENANCE'; planVersionId: string };
type MaintenanceQuery = { view: 'FULL_HISTORY'; planVersionId?: never } | { view: 'MAINTENANCE'; planVersionId: string };
type MaintenanceOptions<Q extends MaintenanceQuery> = RequestOptions<typeof reviewsPath, 'get'> & { query: Q };
type MaintenanceResult<Q extends MaintenanceQuery> = Exclude<ReviewReadResult, ReviewReadSuccess> | (ReviewReadSuccess & {
  data: Extract<ReviewReadSuccess['data'], Q extends { view: 'MAINTENANCE' } ? { enteredAt: string } : { items: unknown[] }>;
  caseEtag?: string;
});
type ReviewWaitOptions = RequestOptions<typeof reviewsPath, 'get'> & {
  query: { view: 'WAIT_FOR_OWN_OBSERVATION'; planVersionId?: never };
};
type ReviewWaitResult = Exclude<ReviewReadResult, ReviewReadSuccess> | (ReviewReadSuccess & {
  data: Extract<ReviewReadSuccess['data'], { view: 'WAIT_FOR_OWN_OBSERVATION' }>;
  caseEtag?: string;
});

type ProtectionReadOptions = RequestOptions<typeof reviewsPath, 'get'> & {
  query: { view: 'REVIEW_PROTECTION_OBSERVATIONS'; planVersionId?: never };
};
type ProtectionAction = 'RECORD_REVIEW_PROTECTION_OBSERVATION' | 'ENTER_MAINTENANCE';
type ProtectionWriteOptions<A extends ProtectionAction> =
  RequestOptions<typeof reviewsPath, 'post'> & { body: { operation: A } };
type ProtectionResult<M extends 'get' | 'post', Shape> =
  Exclude<TransportResult<typeof reviewsPath, M>, { kind: 'data' }> | {
    kind: 'data'; status: 200; error: undefined; caseEtag: string;
    data: Extract<Extract<TransportResult<typeof reviewsPath, M>, { kind: 'data' }>['data'], Shape>;
  };

const returnFilePath = '/api/v1/data-requests/{id}/download';
type ReturnFileOptions = RequestOptions<typeof returnFilePath, 'get'> & { originalAttachment: true; bearerToken: string };
type ReturnFileBase = TransportResult<typeof returnFilePath, 'get'>;
type ReturnFileResult = Exclude<ReturnFileBase, {kind:'data'}>
  | (Extract<ReturnFileBase, {kind:'data'}> & { originalBytes: ArrayBuffer });

type CurrentPendingLocatorOptions = RequestOptions<typeof currentPendingLocatorPath, 'get'>;
type CurrentPendingLocatorBase = TransportResult<typeof currentPendingLocatorPath, 'get'>;
type CurrentPendingLocatorResult = Exclude<CurrentPendingLocatorBase, {kind:'data'}>
  | (Extract<CurrentPendingLocatorBase, {kind:'data'}> & {caseEtag: string});

type CurrentDraftLocatorOptions = RequestOptions<typeof currentDraftLocatorPath, 'get'>;
type CurrentDraftLocatorBase = TransportResult<typeof currentDraftLocatorPath, 'get'>;
type CurrentDraftLocatorResult = Exclude<CurrentDraftLocatorBase, {kind:'data'}>
  | (Extract<CurrentDraftLocatorBase, {kind:'data'}> & {caseEtag: string});

// A local mode occupies a distinct fourth argument. TypeScript can erase
// surplus keys on ordinary option objects, so the actual entry also refuses
// a hidden If-Match or misplaced mode before dispatching a warm command.
type MemberBase = Omit<RequestOptions<typeof memberPatchPath, 'patch'>, 'header'> & {
  header: { 'Idempotency-Key': string };
  ownObservedMemberName?: never;
};
type MemberColdValue = {
  attribute: 'DISPLAY_NAME'; value: string; source: 'GUARDIAN_OBSERVATION';
  providedByPersonId?: never; observedAt?: never;
};
type MemberColdBase = MemberBase & { body: { values: [MemberColdValue] } };
type LocalMemberColdMode = { ownObservedMemberName: true };
type MatchKeys<H> = { [K in keyof H & string]: Lowercase<K> extends 'if-match' ? K : never }[keyof H & string];
type RelevantMatchKeys<H> = { [K in MatchKeys<H>]: {} extends Pick<H,K>
  ? [Exclude<H[K],undefined>] extends [never] ? never : K : K }[MatchKeys<H>];
type RequiredMatchKeys<H> = { [K in RelevantMatchKeys<H>]: {} extends Pick<H,K> ? never : K }[RelevantMatchKeys<H>];
type MemberHeaderMode<H> = H extends unknown ? string extends keyof H ? 'unknown'
  : [RelevantMatchKeys<H>] extends [never] ? 'warm'
  : true extends HasAlternatives<RelevantMatchKeys<H>> ? 'invalid'
  : [RequiredMatchKeys<H>] extends [never] ? 'unknown'
  : H[RequiredMatchKeys<H>] extends string ? 'cold' : 'invalid' : never;
type WarmMemberCheck<O extends MemberBase> = [MemberHeaderMode<O['header']>] extends ['warm'] ? unknown : never;
type ColdMemberCheck<O extends MemberColdBase> = [MemberHeaderMode<O['header']>] extends ['cold'] ? unknown : never;
type MemberPatchResult = TransportResult<typeof memberPatchPath, 'patch'>;
type WarmMemberResult = Exclude<MemberPatchResult, {status: 204 | 503}>;
type ColdMemberResult = Exclude<MemberPatchResult, {status: 200}>;

export interface Transport {
  request<const O extends NodeOptions>(path:NodeResponseRoute, method:'post',
    options:O & NodeActionCheck<NoInfer<O>>): Promise<TransportResult<NodeResponseRoute,'post'>>;
  request(path:typeof caseMessagesPath, method:'post', options:CurrentObservationOptions, localMode:{currentGoalObservation:true}): Promise<CurrentGoalObservationRecordResult>;
  request(path:typeof ownObservedMemberNamesPath, method:'get', options:MemberReadOptions & {query:OwnQuery & {view:'OWN_CREATED_UNNAMED'}}): Promise<ConsentBranch<OwnMemberRead,{state:'OWN_CREATED_UNNAMED'|'UNAVAILABLE'}>>;
  request(path:typeof ownObservedMemberNamesPath, method:'get', options:MemberReadOptions & {query?:OwnQuery & {view?:never}}): Promise<ConsentBranch<OwnMemberRead,{state:'AVAILABLE'|'UNAVAILABLE'}>>;
  request(path:SceneRoute, method:'get', options:RequestOptions<SceneRoute,'get'> & {query:{view:'PROBLEM_FORMULATION_RECHECK'}}): Promise<ProjectedGet<SceneRoute,{manualReview:unknown} | {status:'UNAVAILABLE'}>>;
  request(path:GoalRoute, method:'get', options:GoalOptions & {query?:OnlyQuery<GQ,never>}): Promise<GoalView>;
  request(path:GoalRoute, method:'get', options:GoalOptions & {query:BaseQuery}): Promise<GoalView<'ownOriginalBaseline'>>;
  request<K extends ObsQuery['observationKind']>(path:GoalRoute, method:'get', options:GoalOptions & {query:ObsQuery & {observationKind:K}}): Promise<GoalView<'ownCurrentObservation',K>>;
  request(path:typeof caseMessagesPath, method:'post', options:FirstGoalBaselineOptions,
    localMode:LocalFirstGoalBaselineMode): Promise<FirstGoalBaselineRecordResult>;
  request<const O extends MemberColdBase>(path: typeof memberPatchPath, method: 'patch',
    options: O & ColdMemberCheck<NoInfer<O>>, localMode: LocalMemberColdMode): Promise<ColdMemberResult>;
  request<const O extends MemberBase>(path: typeof memberPatchPath, method: 'patch',
    options: O & WarmMemberCheck<NoInfer<O>>): Promise<WarmMemberResult>;
  request(path: typeof currentPendingLocatorPath, method: 'get', options: CurrentPendingLocatorOptions): Promise<CurrentPendingLocatorResult>;
  request(path: typeof currentDraftLocatorPath, method: 'get', options: CurrentDraftLocatorOptions): Promise<CurrentDraftLocatorResult>;
  request(path: typeof returnFilePath, method: 'get', options: ReturnFileOptions): Promise<ReturnFileResult>;
  request(path: typeof reviewsPath, method: 'get', options: ProtectionReadOptions):
    Promise<ProtectionResult<'get', { view: 'REVIEW_PROTECTION_OBSERVATIONS' }>>;
  request<A extends ProtectionAction>(path: typeof reviewsPath, method: 'post', options: ProtectionWriteOptions<A>):
    Promise<ProtectionResult<'post', A extends 'ENTER_MAINTENANCE' ? { enteredAt: string } : { operation: A }>>;
  request(path: typeof consentsPath, method: 'get', options: ConsentReadOptions & { query: ModelHistoryQuery }):
    Promise<ConsentBranch<ConsentRead, { items: { decisionId: string }[] }>>;
  request(path: typeof consentsPath, method: 'get', options: ConsentReadOptions & { query: ModelQuery }):
    Promise<ConsentBranch<ConsentRead, { scope: unknown }>>;
  request(path: typeof consentsPath, method: 'get', options?: ConsentReadOptions & { query?: GuardianQuery }):
    Promise<ConsentBranch<ConsentRead, { consentAdministrationRecovery: unknown }>>;
  request(path: typeof revokeConsentPath, method: 'post', options: RevokeOptions & { body: ModelWithdrawal }):
    Promise<ConsentBranch<ConsentWithdrawal, { purpose: ModelQuery['purpose'] }>>;
  request(path: typeof revokeConsentPath, method: 'post', options: RevokeOptions & { body?: { reason?: string; purpose?: never } }):
    Promise<ConsentBranch<ConsentWithdrawal, { purpose: 'UNDER_14_GUARDIAN_CONSENT' }>>;
  request(path: typeof reviewsPath, method: 'get', options: ReviewWaitOptions): Promise<ReviewWaitResult>;
  request<Q extends MaintenanceQuery>(path: typeof reviewsPath, method: 'get', options: MaintenanceOptions<Q>): Promise<MaintenanceResult<Q>>;
  request<T extends SubmitType>(path: typeof dataRequestsPath, method: 'post',
    options: SubmitOptions & { body: { type: T } }): Promise<ReceiptResult<T>>;
  request(path: typeof ownDataRequestPath, method: 'get', options: OwnClaimOptions): Promise<OwnDetailResult<OwnClaimDetail>>;
  request(path: typeof ownDataRequestPath, method: 'get', options: OwnReceiptOptions): Promise<OwnDetailResult<Exclude<OwnDataRequestSuccess['data'], OwnClaimDetail | {availability: unknown}>>>;
  request(path: typeof followupsPath, method: 'get', options: ExportOptions): Promise<ExportResult>;
  request(path: typeof followupsPath, method: 'get', options: FollowupHistoryOptions): Promise<FollowupHistoryResult>;
  request<View extends FollowupView>(path: typeof followupsPath, method: 'get', options: FollowupViewOptions<View>): Promise<FollowupViewResult<View>>;
  request(path: typeof tasksPath, method: 'get', options: TaskOptions<ClosedExecutionReferenceQuery>): Promise<TaskResult<ClosedExecutionReferenceQuery>>;
  request(path: typeof tasksPath, method: 'get', options: TaskOptions<TaskHistoryQuery>): Promise<TaskResult<TaskHistoryQuery>>;
  request(path: typeof tasksPath, method: 'get', options: TaskOptions<CurrentTaskQuery>): Promise<TaskResult<CurrentTaskQuery>>;
  request(path: SceneRoute, method: 'get', options: RequestOptions<SceneRoute,'get'> & {query:{view:'A2001_AFTER_ADVICE'}}): Promise<ProjectedGet<SceneRoute,{allowedChoices:unknown} | {status:'UNAVAILABLE'}>>;
  request(path: CurrentFormulationRoute, method: 'get', options: RequestOptions<CurrentFormulationRoute,'get'> & {query:{view:'HISTORICAL_PRIMARY'}}): Promise<ProjectedGet<CurrentFormulationRoute,{sourceDisclosure:unknown}>>;
  request(path: StaffDataRequestListRoute, method:'get', options:StaffVerifiedProcessingOptions, localMode:LocalVerifiedPendingProcessing): Promise<StaffVerifiedProcessingResult>;
  request(path: StaffReferralsRoute, method:'get', options:StaffOutcomeRequestOptions, localMode:LocalOutcomeSelection): Promise<ProjectedGet<StaffReferralsRoute,{items:{outcomes:unknown}[]}>>;
  request(path: StaffReferralsRoute, method: 'get', options: RequestOptions<StaffReferralsRoute,'get'> & {query:{view:'CONTACT_SELECTION'}}): Promise<ProjectedGet<StaffReferralsRoute,{items:{serviceLabel:unknown;contactEvents:unknown}[]}>>;
  request(path: StaffReferralsRoute, method: 'get', options: RequestOptions<StaffReferralsRoute,'get'> & {query?:never}): Promise<ProjectedGet<StaffReferralsRoute,{items:{recordedAt:unknown}[]}>>;
  request(path: typeof mePath, method:'get', options: RequestOptions<typeof mePath,'get'> & {query:MeExportHistoryQuery}): Promise<HistoryReceiptResult>;
  request(path: typeof ownDataRequestPath, method:'get', options: OwnDataRequestOptions & {query:{scopeKind:'OWN_CONFIRMED_RETURN';view?:never}}): Promise<ProjectedGet<typeof ownDataRequestPath,{availability:'READY'|'UNAVAILABLE'}>>;
  request(path: SceneRoute, method: 'get', options: RequestOptions<SceneRoute, 'get'> & { query?: never }): Promise<DefaultSceneRead>;
  request(path: CurrentFormulationRoute, method: 'get', options: RequestOptions<CurrentFormulationRoute, 'get'> & { query?: never }): Promise<DefaultFormulationRead>;
  request(path: NodeRoute, method: 'get', options: RequestOptions<NodeRoute, 'get'> & { query?: never }): Promise<DefaultNodeResult>;
  request(path: typeof mePath, method: 'get', options: MeSourcesOptions): Promise<MeSourcesResult>;
  request(path: typeof mePath, method: 'get', options: MeReceiptsOptions): Promise<MeReceiptsResult>;
  request(path: typeof mePath, method: 'get', options?: MeIdentityOptions): Promise<MeIdentityResult>;
  request<Path extends keyof paths, Method extends OperationMethods<Path>>(
    ...call: RequestCall<Path, Method>
  ): Promise<TransportResult<Path, Method>>;
}

export interface PlatformResponse {
  statusCode: number;
  data: unknown;
  header?: Record<string, unknown>;
}

export interface PlatformRequestOptions {
  url: string;
  method: string;
  responseType: 'text' | 'arraybuffer';
  header: Record<string, string>;
  data?: string;
  timeout?: number;
  success(result: PlatformResponse): void;
  fail(error: { errMsg: string }): void;
}

export interface PlatformTask {
  abort(): void;
}

export interface Platform {
  request(options: PlatformRequestOptions): PlatformTask;
}

export interface TransportConfig {
  baseUrl: string;
  platform?: Platform;
}

interface RuntimeOptions {
  onWriteDispatch?: ()=>void;
  classifyReadFailure?: true;
  originalAttachment?: boolean;
  exportVersion?: boolean;
  query?: Record<string, unknown>;
  header?: Record<string, string>;
  body?: unknown;
  bearerToken?: string;
  signal?: TransportSignal;
  timeoutMs?: number;
  pathParams?: Record<string, unknown>;
}

const DEFAULT_TIMEOUT_MS = 15000;

const wechatPlatform: Platform = {
  request(options) {
    const init: WechatMiniprogram.RequestOption = {
      url: options.url,
      method: options.method as NonNullable<WechatMiniprogram.RequestOption['method']>,
      responseType: options.responseType,
      dataType: 'text',
      header: options.header,
      success: options.success,
      fail: options.fail,
    };
    if (options.data !== undefined) init.data = options.data;
    if (options.timeout !== undefined) init.timeout = options.timeout;
    return wx.request(init);
  },
};

// Replaces `{name}` path templates from the generated contract. Returns undefined
// if any template parameter is missing or any template token remains, so an
// unresolved path is never dispatched.
function resolvePath(template: string, params?: Record<string, unknown>): string | undefined {
  if (!template.includes('{')) return template;
  let unresolved = false;
  const filled = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined || value === null) {
      unresolved = true;
      return '';
    }
    return encodeURIComponent(String(value));
  });
  if (unresolved || /[{}]/.test(filled)) return undefined;
  return filled;
}

function buildUrl(baseUrl: string, path: string, query?: Record<string, unknown>): string {
  const pairs: string[] = [];
  if (query !== undefined) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      const values: unknown[] = Array.isArray(value) ? value : [value];
      for (const item of values) pairs.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(item))}`);
    }
  }
  return `${baseUrl}${path}${pairs.length > 0 ? `?${pairs.join('&')}` : ''}`;
}

function buildInit(
  baseUrl: string,
  resolvedPath: string,
  method: string,
  timeout: number,
  runtime?: RuntimeOptions,
): Omit<PlatformRequestOptions, 'success' | 'fail'> {
  const header: Record<string, string> = {};
  if (runtime?.body !== undefined) header['content-type'] = 'application/json';
  if (runtime?.bearerToken !== undefined) header.Authorization = `Bearer ${runtime.bearerToken}`;
  if (runtime?.header !== undefined) Object.assign(header, runtime.header);

  const init: Omit<PlatformRequestOptions, 'success' | 'fail'> = {
    url: buildUrl(baseUrl, resolvedPath, runtime?.query),
    method: method.toUpperCase(),
    responseType: 'text',
    header,
    timeout,
  };
  if (runtime?.body !== undefined) init.data = JSON.stringify(runtime.body);
  return init;
}

type DispatchResult = ReturnType<typeof decodeResponse> | {kind:'invalid';readFailureStatus?:number} | (Extract<ReturnType<typeof decodeResponse>,{kind:'data'}> & {originalBytes:ArrayBuffer}) | { kind: 'timeout' } | { kind: 'cancelled' } | { kind: 'network' };

function classifyFailure(errMsg: string): DispatchResult {
  const reason = errMsg.replace(/^request:fail\s*/i, '').trim().toLowerCase();
  if (/^timeout(?:$|[\s:])/.test(reason)) return { kind: 'timeout' };
  if (/^abort(?:$|[\s:])/.test(reason)) return { kind: 'cancelled' };
  return { kind: 'network' };
}

// ConfirmedReturn is a flat record with exactly three JSON-string members. Count
// its original member pairs too: JSON.parse alone would drop duplicate names.
const jsonStringToken = String.raw`"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[\da-fA-F]{4}))*"`;
const jsonMember = jsonStringToken + String.raw`\s*:\s*` + jsonStringToken;
const exactThreeMembers = new RegExp(String.raw`^\s*\{\s*` + jsonMember
  + '(?:' + String.raw`\s*,\s*` + jsonMember + '){2}' + String.raw`\s*\}\s*$`);
// Miniprogram runtimes do not universally expose TextDecoder. decodeURIComponent
// strictly rejects illegal, truncated and overlong UTF-8 without replacement.
function decodeReturnFile(status: number, data: unknown, header: Record<string, unknown> | undefined,
  url: string): DispatchResult {
  if (!(data instanceof ArrayBuffer) || data.byteLength > 131072) return {kind:'invalid'};
  try {
    const text = decodeURIComponent(Array.from(new Uint8Array(data),
      x => '%' + x.toString(16).padStart(2, '0')).join(''));
    if (status === 200) {
      if (!exactThreeMembers.test(text)) return {kind:'invalid'};
      const media = Object.entries(header ?? {}).filter(([name]) => name.toLowerCase() === 'content-type');
      if (media.length !== 1 || typeof media[0]?.[1] !== 'string'
        || !/^application\/json(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?$/i.test(media[0][1].trim())) return {kind:'invalid'};
    }
    const result = decodeResponse(returnFilePath,'get',status,text,header,url);
    return result.kind === 'data' && status === 200
      ? { ...result, originalBytes: data.slice(0) } : result;
  } catch { return {kind:'invalid'}; }
}

function dispatch(
  platform: Platform,
  init: Omit<PlatformRequestOptions, 'success' | 'fail'>,
  signal: CancellationSignal,
  path: string,
  method: string,
  exportVersion: boolean,
  ownObservedMemberName: boolean,
  classifyReadFailure: boolean,
  onWriteDispatch?: ()=>void,
): Promise<DispatchResult> {
  return new Promise((resolve) => {
    let settled = false;
    let abortRequested = false;
    let task: PlatformTask | undefined;

    const settle = (result: () => DispatchResult): void => {
      if (settled) return;
      settled = true;
      unsubscribe();
      resolve(result());
    };

    const abortTask = (): void => {
      try {
        task?.abort();
      } catch {
        // Ownership has already ended. A platform abort failure cannot change the terminal result.
      }
    };

    const unsubscribe = signal.subscribe((cancelled) => {
      if (!cancelled || settled) return;
      abortRequested = true;
      settle(() => ({ kind: 'cancelled' }));
      abortTask();
    });

    try {
      if(settled)return;
      // Validation, cancellation and ownership gating happened above. This
      // marks an actual handoff attempt only, never an HTTP success or receipt.
      try{onWriteDispatch?.();}catch{/* An internal observer cannot change whether the write is dispatched. */}
      task = platform.request({
        ...init,
        success: ({ statusCode, data, header }) => {
          settle(() => {
            const decoded=init.responseType === 'arraybuffer' ? decodeReturnFile(statusCode,data,header,init.url)
              : ((path === memberPatchPath && method === 'patch') || (path === ownObservedMemberNamesPath && method === 'get'))
                ? decodeOwnObservedMemberResponse(path, method, statusCode, data, header, init, ownObservedMemberName)
                : decodeResponse(path, method, statusCode, data, header, init.url, init.data, exportVersion, init.header['If-Match']);
            // A gateway 5xx (or a denied/conflicting read) can lack the
            // route's formal error schema or no-store header. Never decode
            // it as valid data; expose only the opted-in failure status to
            // the local editor, so it can withhold its own draft and retry.
            return classifyReadFailure&&decoded.kind==='invalid'&&Number.isInteger(statusCode)&&statusCode>=400&&statusCode<=599
              ? {kind:'invalid',readFailureStatus:statusCode} : decoded;
          });
        },
        fail: ({ errMsg }) => {
          settle(() => classifyFailure(errMsg));
        },
      });
    } catch {
      settle(() => ({ kind: 'network' }));
    }

    // A synchronous adapter may cancel the owner before returning its task.
    if (abortRequested) abortTask();
  });
}

export function createTransport(config: TransportConfig): Transport {
  const baseUrl = config.baseUrl.replace(/\/+$/, '');
  const platform = config.platform ?? wechatPlatform;

  function request<const O extends NodeOptions>(path:NodeResponseRoute, method:'post',
    options:O & NodeActionCheck<NoInfer<O>>): Promise<TransportResult<NodeResponseRoute,'post'>>;
  function request(path:typeof caseMessagesPath, method:'post', options:CurrentObservationOptions, localMode:{currentGoalObservation:true}): Promise<CurrentGoalObservationRecordResult>;
  function request(path:typeof ownObservedMemberNamesPath, method:'get', options:MemberReadOptions & {query:OwnQuery & {view:'OWN_CREATED_UNNAMED'}}): Promise<ConsentBranch<OwnMemberRead,{state:'OWN_CREATED_UNNAMED'|'UNAVAILABLE'}>>;
  function request(path:typeof ownObservedMemberNamesPath, method:'get', options:MemberReadOptions & {query?:OwnQuery & {view?:never}}): Promise<ConsentBranch<OwnMemberRead,{state:'AVAILABLE'|'UNAVAILABLE'}>>;
  function request(path:SceneRoute, method:'get', options:RequestOptions<SceneRoute,'get'> & {query:{view:'PROBLEM_FORMULATION_RECHECK'}}): Promise<ProjectedGet<SceneRoute,{manualReview:unknown} | {status:'UNAVAILABLE'}>>;
  function request(path:GoalRoute, method:'get', options:GoalOptions & {query?:OnlyQuery<GQ,never>}): Promise<GoalView>;
  function request(path:GoalRoute, method:'get', options:GoalOptions & {query:BaseQuery}): Promise<GoalView<'ownOriginalBaseline'>>;
  function request<K extends ObsQuery['observationKind']>(path:GoalRoute, method:'get', options:GoalOptions & {query:ObsQuery & {observationKind:K}}): Promise<GoalView<'ownCurrentObservation',K>>;
  function request(path:typeof caseMessagesPath, method:'post', options:FirstGoalBaselineOptions,
    localMode:LocalFirstGoalBaselineMode): Promise<FirstGoalBaselineRecordResult>;
  function request<const O extends MemberColdBase>(path: typeof memberPatchPath, method: 'patch',
    options: O & ColdMemberCheck<NoInfer<O>>, localMode: LocalMemberColdMode): Promise<ColdMemberResult>;
  function request<const O extends MemberBase>(path: typeof memberPatchPath, method: 'patch',
    options: O & WarmMemberCheck<NoInfer<O>>): Promise<WarmMemberResult>;
  function request(path: typeof currentPendingLocatorPath, method: 'get', options: CurrentPendingLocatorOptions): Promise<CurrentPendingLocatorResult>;
  function request(path: typeof currentDraftLocatorPath, method: 'get', options: CurrentDraftLocatorOptions): Promise<CurrentDraftLocatorResult>;
  function request(path: typeof returnFilePath, method: 'get', options: ReturnFileOptions): Promise<ReturnFileResult>;
  function request<T extends SubmitType>(path: typeof dataRequestsPath, method: 'post',
    options: SubmitOptions & { body: { type: T } }): Promise<ReceiptResult<T>>;
  function request(path: typeof ownDataRequestPath, method: 'get', options: OwnClaimOptions): Promise<OwnDetailResult<OwnClaimDetail>>;
  function request(path: typeof ownDataRequestPath, method: 'get', options: OwnReceiptOptions): Promise<OwnDetailResult<Exclude<OwnDataRequestSuccess['data'], OwnClaimDetail | {availability: unknown}>>>;
  function request(path: typeof reviewsPath, method: 'get', options: ProtectionReadOptions):
    Promise<ProtectionResult<'get', { view: 'REVIEW_PROTECTION_OBSERVATIONS' }>>;
  function request<A extends ProtectionAction>(path: typeof reviewsPath, method: 'post', options: ProtectionWriteOptions<A>):
    Promise<ProtectionResult<'post', A extends 'ENTER_MAINTENANCE' ? { enteredAt: string } : { operation: A }>>;
  function request(path: typeof consentsPath, method: 'get', options: ConsentReadOptions & { query: ModelHistoryQuery }):
    Promise<ConsentBranch<ConsentRead, { items: { decisionId: string }[] }>>;
  function request(path: typeof consentsPath, method: 'get', options: ConsentReadOptions & { query: ModelQuery }):
    Promise<ConsentBranch<ConsentRead, { scope: unknown }>>;
  function request(path: typeof consentsPath, method: 'get', options?: ConsentReadOptions & { query?: GuardianQuery }):
    Promise<ConsentBranch<ConsentRead, { consentAdministrationRecovery: unknown }>>;
  function request(path: typeof revokeConsentPath, method: 'post', options: RevokeOptions & { body: ModelWithdrawal }):
    Promise<ConsentBranch<ConsentWithdrawal, { purpose: ModelQuery['purpose'] }>>;
  function request(path: typeof revokeConsentPath, method: 'post', options: RevokeOptions & { body?: { reason?: string; purpose?: never } }):
    Promise<ConsentBranch<ConsentWithdrawal, { purpose: 'UNDER_14_GUARDIAN_CONSENT' }>>;
  function request(path: typeof reviewsPath, method: 'get', options: ReviewWaitOptions): Promise<ReviewWaitResult>;
  function request<Q extends MaintenanceQuery>(path: typeof reviewsPath, method: 'get', options: MaintenanceOptions<Q>): Promise<MaintenanceResult<Q>>;
  function request(path: typeof followupsPath, method: 'get', options: ExportOptions): Promise<ExportResult>;
  function request(path: typeof followupsPath, method: 'get', options: FollowupHistoryOptions): Promise<FollowupHistoryResult>;
  function request<View extends FollowupView>(path: typeof followupsPath, method: 'get', options: FollowupViewOptions<View>): Promise<FollowupViewResult<View>>;
  function request(path: typeof tasksPath, method: 'get', options: TaskOptions<ClosedExecutionReferenceQuery>): Promise<TaskResult<ClosedExecutionReferenceQuery>>;
  function request(path: typeof tasksPath, method: 'get', options: TaskOptions<TaskHistoryQuery>): Promise<TaskResult<TaskHistoryQuery>>;
  function request(path: typeof tasksPath, method: 'get', options: TaskOptions<CurrentTaskQuery>): Promise<TaskResult<CurrentTaskQuery>>;
  function request(path: SceneRoute, method: 'get', options: RequestOptions<SceneRoute,'get'> & {query:{view:'A2001_AFTER_ADVICE'}}): Promise<ProjectedGet<SceneRoute,{allowedChoices:unknown} | {status:'UNAVAILABLE'}>>;
  function request(path: CurrentFormulationRoute, method: 'get', options: RequestOptions<CurrentFormulationRoute,'get'> & {query:{view:'HISTORICAL_PRIMARY'}}): Promise<ProjectedGet<CurrentFormulationRoute,{sourceDisclosure:unknown}>>;
  function request(path: StaffDataRequestListRoute, method:'get', options:StaffVerifiedProcessingOptions, localMode:LocalVerifiedPendingProcessing): Promise<StaffVerifiedProcessingResult>;
  function request(path: StaffReferralsRoute, method:'get', options:StaffOutcomeRequestOptions, localMode:LocalOutcomeSelection): Promise<ProjectedGet<StaffReferralsRoute,{items:{outcomes:unknown}[]}>>;
  function request(path: StaffReferralsRoute, method: 'get', options: RequestOptions<StaffReferralsRoute,'get'> & {query:{view:'CONTACT_SELECTION'}}): Promise<ProjectedGet<StaffReferralsRoute,{items:{serviceLabel:unknown;contactEvents:unknown}[]}>>;
  function request(path: StaffReferralsRoute, method: 'get', options: RequestOptions<StaffReferralsRoute,'get'> & {query?:never}): Promise<ProjectedGet<StaffReferralsRoute,{items:{recordedAt:unknown}[]}>>;
  function request(path: typeof mePath, method:'get', options: RequestOptions<typeof mePath,'get'> & {query:MeExportHistoryQuery}): Promise<HistoryReceiptResult>;
  function request(path: typeof ownDataRequestPath, method:'get', options: OwnDataRequestOptions & {query:{scopeKind:'OWN_CONFIRMED_RETURN';view?:never}}): Promise<ProjectedGet<typeof ownDataRequestPath,{availability:'READY'|'UNAVAILABLE'}>>;
  function request(path: SceneRoute, method: 'get', options: RequestOptions<SceneRoute, 'get'> & { query?: never }): Promise<DefaultSceneRead>;
  function request(path: CurrentFormulationRoute, method: 'get', options: RequestOptions<CurrentFormulationRoute, 'get'> & { query?: never }): Promise<DefaultFormulationRead>;
  function request(path: NodeRoute, method: 'get', options: RequestOptions<NodeRoute, 'get'> & { query?: never }): Promise<DefaultNodeResult>;
  function request(path: typeof mePath, method: 'get', options: MeSourcesOptions): Promise<MeSourcesResult>;
  function request(path: typeof mePath, method: 'get', options: MeReceiptsOptions): Promise<MeReceiptsResult>;
  function request(path: typeof mePath, method: 'get', options?: MeIdentityOptions): Promise<MeIdentityResult>;
  function request<Path extends keyof paths, Method extends OperationMethods<Path>>(
    ...call: RequestCall<Path, Method>
  ): Promise<TransportResult<Path, Method>>;
  async function request(path: string, method: string, runtime?: RuntimeOptions, localMode?: unknown): Promise<DispatchResult> {
    // A single fourth argument selects exactly one route-specific local contract.
    // Inspect the own data descriptor without invoking accessors.
    const memberPatch = path === memberPatchPath && method === 'patch';
    const outcomeRead = path === '/api/v1/staff/cases/{id}/referrals' && method === 'get';
    const verifiedProcessingRead = path === staffDataRequestListPath && method === 'get';
    let ownObservedMemberName = false;
    let outcomeSelection = false;
    let verifiedPendingProcessing = false;
    let firstGoalBaseline = false;
    let currentGoalObservation = false;
    try {
      if (arguments.length > 4 || (runtime != null
        && ('ownObservedMemberName' in Object(runtime) || 'outcomeSelection' in Object(runtime)
          || 'verifiedPendingProcessing' in Object(runtime) || 'firstGoalBaseline' in Object(runtime) || 'currentGoalObservation' in Object(runtime)))) return {kind:'invalid'};
      if (arguments.length === 4) {
        if (typeof localMode !== 'object' || localMode === null
          || (Object.getPrototypeOf(localMode) !== Object.prototype && Object.getPrototypeOf(localMode) !== null)) return {kind:'invalid'};
        const keys = Reflect.ownKeys(localMode);
        if (keys.length !== 1 || typeof keys[0] !== 'string') return {kind:'invalid'};
        const name = keys[0];
        const descriptor = Object.getOwnPropertyDescriptor(localMode, name);
        if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')
          || descriptor.value !== true) return {kind:'invalid'};
        if (memberPatch && name === 'ownObservedMemberName') ownObservedMemberName = true;
        else if (outcomeRead && name === 'outcomeSelection') outcomeSelection = true;
        else if (verifiedProcessingRead && name === 'verifiedPendingProcessing') verifiedPendingProcessing = true;
        else if (path === caseMessagesPath && method === 'post' && name === 'firstGoalBaseline') firstGoalBaseline = true;
        else if (path===caseMessagesPath && method==='post' && name==='currentGoalObservation') currentGoalObservation=true;
        else return {kind:'invalid'};
      }
      if (memberPatch && hasMemberIfMatch(runtime?.header) !== ownObservedMemberName) return {kind:'invalid'};
    } catch { return {kind:'invalid'}; }

    const external = runtime?.signal;
    if (external?.cancelled) return { kind: 'cancelled' };
    if (operationResponses[path]?.[method] === undefined) return { kind: 'invalid' };

    const timeoutMs = runtime?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    if (!Number.isInteger(timeoutMs) || timeoutMs <= 0 || timeoutMs > 2_147_483_647) return { kind: 'invalid' };

    let init: ReturnType<typeof buildInit>;
    try {
      const resolvedPath = resolvePath(path, runtime?.pathParams);
      if (resolvedPath === undefined) return { kind: 'invalid' };
      init = buildInit(baseUrl, resolvedPath, method, timeoutMs, runtime);
      if (!validBoundRequest(path,method,runtime?.pathParams,runtime?.query,runtime?.body,runtime?.header,init,currentGoalObservation))
        return {kind:'invalid'};
      if (!validOwnObservedMemberRequest(path, method, runtime?.pathParams, runtime?.query, runtime?.body,
        runtime?.header, init, ownObservedMemberName)) return {kind:'invalid'};
      if (!validFirstGoalBaselineRequest(path,method,runtime?.pathParams,runtime?.query,runtime?.body,
        init,firstGoalBaseline)) return {kind:'invalid'};
      if (!validStaffOutcomeSelectionRequest(path,method,runtime?.pathParams,runtime?.query,runtime?.body,
        init.header,init.url,outcomeSelection)) return {kind:'invalid'};
      if (!validStaffVerifiedProcessingRequest(path,method,runtime?.pathParams,runtime?.query,runtime?.body,
        init.header,init.url,init.data,verifiedPendingProcessing)) return {kind:'invalid'};
      if (runtime?.originalAttachment !== undefined) {
        if (runtime.originalAttachment !== true || path !== returnFilePath || method !== 'get'
          || !runtime.bearerToken?.trim() || runtime.query !== undefined || runtime.body !== undefined
          || runtime.header !== undefined || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(String(runtime.pathParams?.id))) return {kind:'invalid'};
        init.responseType = 'arraybuffer';
      }
      if (method === 'get' && !validClosedExecutionReferenceRequest(path, runtime?.query,
        runtime?.pathParams, runtime?.body, init.header, init.url)) return { kind: 'invalid' };
      if (method === 'get' && !validStaffCapabilityTargetsRequest(path, runtime?.query, runtime?.body, init.header, init.url)) {
        return { kind:'invalid' };
      }
      if (method === 'get' && !validStaffReleasedVersionsRequest(path, runtime?.query,
        runtime?.pathParams, runtime?.body, init)) return {kind:'invalid'};
      if (method === 'get' && !validStaffCurrentHoldRequest(path, runtime?.pathParams,
        runtime?.query, runtime?.body, init)) return {kind:'invalid'};
      if (method === 'get') {
        const pending = validCurrentPendingRequest(path, runtime?.query, runtime?.pathParams, runtime?.body, init.header, init.url);
        if (pending === false || (pending === undefined && !validCurrentDraftRequest(path, runtime?.query, runtime?.body, init.header, init.url))
          || selectedRead(path, init.url) === false) return { kind:'invalid' };
      }
      if (path === reviewsPath && !validProtectionRequest(method, runtime?.query, init.data, init.header)) {
        return { kind: 'invalid' };
      }
      if ((path === consentsPath || path === revokeConsentPath)
        && !validConsentRequest(path, method, runtime?.query, init.data, init.header, runtime?.pathParams?.id)) {
        return { kind: 'invalid' };
      }
    } catch {
      return { kind: 'invalid' };
    }

    const owner = createRequestOwner();
    const unsubscribeExternal = external?.subscribe((cancelled) => {
      if (cancelled) owner.cancel();
    });
    if (external?.cancelled) owner.cancel();
    const diagnose = beginRequestDiagnostic(external);

    try {
      const result = await runOwnedRequest({
        owner,
        timeoutMs,
        execute: (signal) => dispatch(platform, init, signal, path, method, runtime?.exportVersion === true, ownObservedMemberName, method==='get'&&runtime?.classifyReadFailure===true, method!=='get'?runtime?.onWriteDispatch:undefined),
      });
      diagnose?.(result.kind);
      return result;
    } finally {
      unsubscribeExternal?.();
    }
  }

  return { request };
}
