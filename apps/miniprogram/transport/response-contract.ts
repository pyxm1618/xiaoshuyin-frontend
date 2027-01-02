import { operationResponses, responseSchemas } from './contract-statuses';

type SchemaType = 'object' | 'array' | 'string' | 'integer' | 'number' | 'boolean' | 'null';
type Scalar = string | number | boolean | null;

// Child schemas are indices into the deduplicated metadata generated from OpenAPI.
export interface ResponseSchema {
  readonly type?: SchemaType | readonly SchemaType[];
  readonly nullable?: boolean;
  readonly const?: Scalar;
  readonly enum?: readonly Scalar[];
  readonly anyOf?: readonly number[];
  readonly allOf?: readonly number[];
  readonly oneOf?: readonly number[];
  readonly format?: 'uuid' | 'date-time';
  readonly pattern?: string;
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly minimum?: number;
  readonly exclusiveMinimum?: number;
  readonly maximum?: number;
  readonly items?: number;
  readonly contains?: number;
  readonly minItems?: number;
  readonly maxItems?: number;
  readonly uniqueItems?: boolean;
  readonly properties?: Readonly<Record<string, number>>;
  readonly required?: readonly string[];
  readonly additionalProperties?: boolean | number;
  readonly propertyNames?: number;
  readonly minProperties?: number;
}

type ParsedResponse =
  | { kind: 'progress'; status: 200; data: unknown; error: undefined }
  | { kind: 'data'; status: number; data: unknown; error: undefined; caseEtag?: string }
  | { kind: 'http'; status: number; data: undefined; error: unknown }
  | { kind: 'invalid' };

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const DATE_TIME = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])[Tt](?:[01][0-9]|2[0-3]):[0-5][0-9]:([0-5][0-9]|60)(?:\.[0-9]+)?([Zz]|[+-](?:[01][0-9]|2[0-3]):[0-5][0-9])$/;

// Positive leap seconds published by NIST. Update from its table when a new one is announced.
// https://www.nist.gov/pml/time-and-frequency-division/time-realization/leap-seconds
const UTC_LEAP_SECOND_DATES = new Set([
  '1972-06-30', '1972-12-31', '1973-12-31', '1974-12-31', '1975-12-31',
  '1976-12-31', '1977-12-31', '1978-12-31', '1979-12-31', '1981-06-30',
  '1982-06-30', '1983-06-30', '1985-06-30', '1987-12-31', '1989-12-31',
  '1990-12-31', '1992-06-30', '1993-06-30', '1994-06-30', '1995-12-31',
  '1997-06-30', '1998-12-31', '2005-12-31', '2008-12-31', '2012-06-30',
  '2015-06-30', '2016-12-31',
]);

// RFC 9110 §5.6.6 and §8.3.1, including token and quoted-string parameter values.
const HTTP_TOKEN = "[!#$%&'*+.^_`|~0-9a-z-]+";
const HTTP_QUOTED_STRING = /"(?:[\t !#-\[\]-~\x80-\xff]|\\[\t -~\x80-\xff])*"/.source;
const JSON_MEDIA_TYPE = new RegExp(
  '^[ \\t]*application/json(?:[ \\t]*;(?:[ \\t]*'
    + HTTP_TOKEN + '=(?:' + HTTP_TOKEN + '|' + HTTP_QUOTED_STRING + '))?)*[ \\t]*$',
  'i',
);

function isDateTime(value: string): boolean {
  const match = DATE_TIME.exec(value);
  if (!match) return false;
  const [, yearText, monthText, dayText, second, zone] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = month === 2 ? (leapYear ? 29 : 28) : ([4, 6, 9, 11].includes(month) ? 30 : 31);
  if (Number(dayText) > days) return false;
  if (second !== '60') return true;

  // Convert the preceding second to UTC to account for the supplied offset.
  const previous = new Date((value.slice(0, 17) + '59.000' + zone).toUpperCase());
  return previous.getUTCHours() === 23 && previous.getUTCMinutes() === 59
    && UTC_LEAP_SECOND_DATES.has(previous.toISOString().slice(0, 10));
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

function hasOwn(value: object, key: PropertyKey): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function matchesType(value: unknown, type: SchemaType): boolean {
  if (type === 'object') return isObject(value);
  if (type === 'array') return Array.isArray(value);
  if (type === 'integer') return Number.isInteger(value);
  if (type === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (type === 'null') return value === null;
  return typeof value === type;
}

function matchesString(value: string, schema: ResponseSchema): boolean {
  if (schema.pattern !== undefined && !new RegExp(schema.pattern, 'u').test(value)) return false;
  if (schema.format === 'uuid' && !UUID.test(value)) return false;
  if (schema.format === 'date-time' && !isDateTime(value)) return false;
  if (schema.minLength === undefined && schema.maxLength === undefined) return true;
  const length = [...value].length;
  return length >= (schema.minLength ?? 0) && length <= (schema.maxLength ?? Infinity);
}

function equalJson(first: unknown, second: unknown): boolean {
  if (first === second) return true;
  if (Array.isArray(first) && Array.isArray(second)) {
    return first.length === second.length && first.every((item, index) => equalJson(item, second[index]));
  }
  if (!isObject(first) || !isObject(second)) return false;
  const keys = Object.keys(first);
  return keys.length === Object.keys(second).length
    && keys.every((key) => hasOwn(second, key) && equalJson(first[key], second[key]));
}

function matchesArray(value: readonly unknown[], schema: ResponseSchema): boolean {
  if (value.length < (schema.minItems ?? 0) || value.length > (schema.maxItems ?? Infinity)) return false;
  const { items, uniqueItems, contains } = schema;
  if (contains !== undefined && !value.some((item) => matchesSchema(item, contains))) return false;
  return value.every((item, index) => (items === undefined || matchesSchema(item, items))
    && (!uniqueItems || value.slice(0, index).every((previous) => !equalJson(previous, item))));
}

function matchesObject(value: Record<string, unknown>, schema: ResponseSchema): boolean {
  const keys = Object.keys(value);
  if (keys.length < (schema.minProperties ?? 0) || schema.required?.some((key) => !hasOwn(value, key))) return false;
  return keys.every((key) => {
    if (schema.propertyNames !== undefined && !matchesSchema(key, schema.propertyNames)) return false;
    if (schema.properties && hasOwn(schema.properties, key)) return matchesSchema(value[key], schema.properties[key]);
    const extra = schema.additionalProperties;
    return extra !== false && (typeof extra !== 'number' || matchesSchema(value[key], extra));
  });
}

function matchesSchema(value: unknown, schemaIndex: number | undefined): boolean {
  const schema = schemaIndex === undefined ? undefined : responseSchemas[schemaIndex];
  if (schema === undefined) return false;
  // Legacy nullable from the generated schema also appears on allOf wrappers.
  if (value === null && schema.nullable === true) return true;
  const type = schema.type;
  if (typeof type === 'string' && !matchesType(value, type)) return false;
  if (type !== undefined && typeof type !== 'string' && !type.some((choice) => matchesType(value, choice))) return false;
  if (schema.const !== undefined && value !== schema.const) return false;
  if (schema.enum && !schema.enum.some((choice) => value === choice)) return false;
  if (schema.anyOf && !schema.anyOf.some((branch) => matchesSchema(value, branch))) return false;
  if (schema.allOf && !schema.allOf.every((branch) => matchesSchema(value, branch))) return false;
  if (schema.oneOf && schema.oneOf.filter((branch) => matchesSchema(value, branch)).length !== 1) return false;
  if (typeof value === 'string') return matchesString(value, schema);
  if (typeof value === 'number') return Number.isFinite(value) && value > (schema.exclusiveMinimum ?? -Infinity) && value >= (schema.minimum ?? -Infinity) && value <= (schema.maximum ?? Infinity);
  if (Array.isArray(value)) return matchesArray(value, schema);
  if (isObject(value)) return matchesObject(value, schema);
  return true;
}

function isJsonMediaType(headers?: Record<string, unknown>): boolean {
  const values = Object.entries(headers ?? {}).filter(([name]) => name.toLowerCase() === 'content-type');
  const media = values[0]?.[1];
  return values.length === 1 && typeof media === 'string' && JSON_MEDIA_TYPE.test(media);
}

export const followupsPath = '/api/v1/cases/{id}/followups';
export const tasksPath = '/api/v1/cases/{id}/tasks';
export const mePath = '/api/v1/me';
export const dataRequestsPath = '/api/v1/data-requests';
export const ownDataRequestPath = '/api/v1/data-requests/{id}';

const observationView = 'REVIEW_PROTECTION_OBSERVATIONS';
const recordObservation = 'RECORD_REVIEW_PROTECTION_OBSERVATION';
const enterMaintenance = 'ENTER_MAINTENANCE';
const strongCaseTag = /^"case-v[1-9][0-9]{0,9}"$/;
const reviewId = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/i;

function validObservationValue(value: unknown): boolean {
  if (!isObject(value)) return false;
  const count = Object.keys(value).length;
  if (value.state !== 'KNOWN') {
    return count === 1 && typeof value.state === 'string'
      && ['UNKNOWN', 'NOT_COLLECTED', 'DECLINED', 'NOT_APPLICABLE'].includes(value.state);
  }
  if (value.type === 'TEXT') return count === 3 && typeof value.valueText === 'string';
  if (value.type === 'BOOLEAN') return count === 3 && typeof value.valueBoolean === 'boolean';
  return value.type === 'NUMBER' && Number.isFinite(value.valueNumber)
    && (hasOwn(value, 'unit') ? count === 4 && typeof value.unit === 'string' : count === 3);
}

// Validate the serialized command, so later edits to the form cannot change receipt matching.
export function validProtectionRequest(method: string, query: Record<string, unknown> | undefined,
  body: string | undefined, headers: Record<string, string>): boolean {
  if (method === 'get') {
    if (Array.isArray(query?.view) && query.view.includes(observationView)) return false;
    return query?.view !== observationView || (Object.keys(query).length === 1 && body === undefined);
  }
  if (method !== 'post' || !body) return true;
  const sent: unknown = JSON.parse(body);
  if (!isObject(sent) || (sent.operation !== recordObservation && sent.operation !== enterMaintenance)) return true;
  const id = (value: unknown) => typeof value === 'string' && reviewId.test(value);
  const key = headers['Idempotency-Key'];
  if (query || !strongCaseTag.test(headers['If-Match'] ?? '') || typeof key !== 'string' || key.length < 8 || key.length > 128
    || Object.keys(headers).filter(name => ['if-match', 'idempotency-key'].includes(name.toLowerCase())).length !== 2
    || !id(sent.planVersionId) || !isObject(sent.review) || Object.keys(sent.review).length !== 2
    || !id(sent.review.id) || sent.review.version !== 1) return false;
  if (sent.operation === enterMaintenance) {
    const refs = sent.sourceRefs;
    return Object.keys(sent).length === 4 && Array.isArray(refs) && refs.length > 0
      && refs.every(ref => isObject(ref) && Object.keys(ref).length === 2 && id(ref.id)
        && typeof ref.type === 'string' && ['ASSERTION', 'OBSERVATION', 'DIALOGUE_MESSAGE', 'CHECKIN'].includes(ref.type))
      && new Set(refs.map(ref => ref.type + ':' + ref.id)).size === refs.length;
  }
  return Object.keys(sent).length === 9 && isObject(sent.goal) && Object.keys(sent.goal).length === 2 && id(sent.goal.id)
    && typeof sent.goal.version === 'number' && Number.isInteger(sent.goal.version) && sent.goal.version > 0
    && sent.goal.version <= 2147483647 && typeof sent.conditionIndex === 'number'
    && Number.isSafeInteger(sent.conditionIndex) && sent.conditionIndex >= 0
    && typeof sent.definitionRef === 'string' && /^[a-f0-9]{64}$/.test(sent.definitionRef)
    && (sent.occurredTimeState === 'UNKNOWN' ? sent.occurredAt === null
      : sent.occurredTimeState === 'KNOWN' && typeof sent.occurredAt === 'string'
        && isDateTime(sent.occurredAt) && /T\d\d:\d\d:[0-5]\d(?:\.\d+)?Z$/.test(sent.occurredAt))
    && validObservationValue(sent.value);
}

function matchesProtectionReceipt(sent: unknown, receipt: Record<string, unknown>, requestUrl?: string, ifMatch?: string): boolean {
  if (!isObject(sent) || sent.planVersionId !== receipt.planVersionId || !isObject(sent.review)
    || !isObject(receipt.review) || sent.review.id !== receipt.review.id || sent.review.version !== 1) return false;
  if (sent.operation === enterMaintenance) {
    // A same-key replay returns the original transition, relative to the original If-Match.
    return hasOwn(receipt, 'enteredAt') && receipt.review.version === 2 && typeof receipt.caseVersion === 'number'
      && ifMatch === '"case-v' + (receipt.caseVersion - 1) + '"';
  }
  return sent.operation === recordObservation && receipt.operation === recordObservation
    && requestUrl?.endsWith('/cases/' + receipt.caseId + '/reviews') === true
    && ifMatch === '"case-v' + receipt.caseVersion + '"' && isObject(sent.goal) && isObject(receipt.goal)
    && receipt.goal.id === sent.goal.id && receipt.goal.version === sent.goal.version
    && receipt.conditionIndex === sent.conditionIndex && receipt.definitionRef === sent.definitionRef;
}

export const consentsPath = '/api/v1/consents';
export const revokeConsentPath = '/api/v1/consents/{id}/revoke';
const modelPurpose = 'A2001_MODEL_PROCESSING';
const decisionHistory = 'OWN_A2001_DECISIONS';
const consentId = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/i;
const scopeFields = ['purpose', 'caseId', 'caseVersion', 'nodeId', 'visitId', 'questionVersion', 'scenePackageVersion'];

function validConsentId(value: unknown): boolean {
  return typeof value === 'string' && consentId.test(value);
}

function validConsentVersion(value: unknown): boolean {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= 2147483647;
}

export function validConsentRequest(path: string, method: string, query: Record<string, unknown> | undefined,
  body: string | undefined, headers: Record<string, string>, id: unknown): boolean {
  if (method === 'get') {
    if (body !== undefined) return false;
    if (!query || Object.keys(query).length === 0) return true;
    if (query.purpose !== modelPurpose || !validConsentId(query.caseId)) return false;
    if (hasOwn(query, 'view')) return query.view === decisionHistory && Object.keys(query).length === 3;
    return (!hasOwn(query, 'decisionId') || validConsentId(query.decisionId))
      && Object.keys(query).every(name => ['purpose', 'caseId', 'decisionId'].includes(name));
  }
  if (query) return false;
  const sent: unknown = body === undefined ? {} : JSON.parse(body);
  if (!isObject(sent)) return false;
  if (path === revokeConsentPath && !hasOwn(sent, 'purpose')) {
    return Object.keys(sent).every(name => name === 'reason' && typeof sent.reason === 'string');
  }
  const key = headers['Idempotency-Key'];
  if (sent.purpose !== modelPurpose || !validConsentId(sent.caseId)
    || typeof key !== 'string' || key.length < 8 || key.length > 128
    || Object.keys(headers).filter(name => name.toLowerCase() === 'idempotency-key').length !== 1) return false;
  if (path === revokeConsentPath) {
    return Object.keys(sent).length === 3 && validConsentId(id) && validConsentVersion(sent.expectedVersion);
  }
  return Object.keys(sent).length === 13 && validConsentVersion(sent.caseVersion)
    && validConsentId(sent.nodeId) && validConsentId(sent.visitId)
    && ['questionVersion', 'scenePackageVersion', 'noticeVersion', 'policyVersion'].every(name => {
      const value = sent[name];
      return typeof value === 'string' && value.length > 0;
    })
    && typeof sent.noticeHash === 'string' && /^[a-f0-9]{64}$/.test(sent.noticeHash)
    && (sent.decision === 'GRANTED' || sent.decision === 'DECLINED')
    && ((sent.expectedDecisionId === null && sent.expectedVersion === null)
      || (validConsentId(sent.expectedDecisionId) && validConsentVersion(sent.expectedVersion)));
}

function matchesConsentRead(payload: Record<string, unknown>, url?: string): boolean {
  const query = url?.split('?')[1];
  if (!query) return hasOwn(payload, 'consentAdministrationRecovery') && hasOwn(payload, 'items');
  const fields = query.split('&');
  if (fields.includes('view=' + decisionHistory)) {
    const caseId = fields.find(field => field.startsWith('caseId='))?.slice(7);
    return fields.length === 3 && fields.includes('purpose=' + modelPurpose) && validConsentId(caseId)
      && !hasOwn(payload, 'consentAdministrationRecovery') && Array.isArray(payload.items)
      && payload.items.every(item => isObject(item) && item.caseId === caseId);
  }
  const scope = payload.scope;
  if (!isObject(scope) || !fields.includes('purpose=' + modelPurpose)
    || !fields.includes('caseId=' + scope.caseId)) return false;
  const record = payload.record;
  if (record !== null && (!isObject(record) || !scopeFields.every(name => scope[name] === record[name]))) return false;
  // The original grant is the lookup key. A revoked view may have no record.
  return fields.length === 2 || (fields.length === 3 && fields.some(field =>
    field.startsWith('decisionId=') && validConsentId(field.slice('decisionId='.length))));
}

function matchesConsentWrite(path: string, receipt: Record<string, unknown>, body?: string): boolean {
  const sent: unknown = body === undefined ? {} : JSON.parse(body);
  if (!isObject(sent)) return false;
  if (path === revokeConsentPath && !hasOwn(sent, 'purpose')) return receipt.purpose === 'UNDER_14_GUARDIAN_CONSENT';
  if (receipt.purpose !== modelPurpose || sent.purpose !== modelPurpose || sent.caseId !== receipt.caseId) return false;
  if (path === revokeConsentPath) return receipt.decision === 'REVOKED';
  return [...scopeFields, 'noticeVersion', 'noticeHash', 'policyVersion', 'decision'].every(name => sent[name] === receipt[name]);
}

const sceneRead = '/api/v1/cases/{id}/scene';
const primaryRead = '/api/v1/cases/{id}/problem-formulations/current';
const referralRead = '/api/v1/staff/cases/{id}/referrals';
export const staffDataRequestListPath = '/api/v1/staff/cases/{caseId}/data-requests';
const verifiedProcessingView = 'MY_VERIFIED_PENDING_PROCESSING';
const recurrenceRead = '/api/v1/cases/{id}/recurrences';
const exportScope = 'OWN_CONFIRMED_RETURN';
type ReadQuery = Record<string,string>;

const staffCapabilityTargetsPath = '/api/v1/staff/capability-grants/targets';
function staffCapabilityTargetsUrl(url: string | undefined): boolean {
  if (url === staffCapabilityTargetsPath) return true;
  if (typeof url !== 'string') return false;
  const origin = /^https?:\/\/[^/?#\s]+/i.exec(url)?.[0];
  return origin !== undefined && url.slice(origin.length) === staffCapabilityTargetsPath;
}

// Only the C3 target read has this request contract. Reject before buildUrl can
// turn an illegal raw query into an empty serialized query.
export function validStaffCapabilityTargetsRequest(path: string, query: Record<string, unknown> | undefined,
  body: unknown, headers: Record<string, string>, url: string): boolean {
  if (path !== staffCapabilityTargetsPath) return true;
  if (!staffCapabilityTargetsUrl(url) || body !== undefined
    || (query !== undefined && (!isObject(query) || Object.keys(query).length !== 0))) return false;
  const lengths = Object.entries(headers).filter(([key]) => key.toLowerCase() === 'content-length');
  return !Object.keys(headers).some(key => key.toLowerCase() === 'transfer-encoding')
    && (lengths.length === 0 || (lengths.length === 1 && lengths[0]?.[1] === '0'));
}

// The observable field must express exactly private and no-store. Native Fetch
// may coalesce physical header lines; do not infer wire-line count from it.
function exactPrivateNoStore(headers: Record<string,unknown> | undefined): boolean {
  const fields = Object.entries(headers ?? {}).filter(([key]) => key.toLowerCase() === 'cache-control');
  if (fields.length !== 1 || typeof fields[0]?.[1] !== 'string') return false;
  const tokens = fields[0][1].split(',').map(token => token.replace(/^[ \t]+|[ \t]+$/g, ''));
  if (tokens.length !== 2 || !tokens.every(token => /^[A-Za-z-]+$/.test(token))) return false;
  const [a,b] = tokens.map(token => token.toLowerCase());
  return (a === 'private' && b === 'no-store') || (a === 'no-store' && b === 'private');
}

// Isolated read of release metadata. The generated schema is the authority for
// the page and every declared status; this guard only binds the request and
// required transport headers, leaving lifecycle/eligibility to the original UI.
const staffReleasedVersionsPath = '/api/v1/staff/professional-knowledge/released-versions';
const releasedVersionUuid = /^(?:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)(?![\s\S])/;
function releasedVersionsContext(url: string | undefined): {after?:string} | undefined {
  if (typeof url !== 'string') return undefined;
  const origin = /^https?:\/\/[^/?#\s]+/i.exec(url)?.[0];
  const relative = origin ? url.slice(origin.length) : url;
  if (relative === staffReleasedVersionsPath) return {};
  const prefix = staffReleasedVersionsPath + '?after=';
  if (!relative.startsWith(prefix)) return undefined;
  const after = relative.slice(prefix.length);
  return releasedVersionUuid.test(after) ? {after} : undefined;
}
export function validStaffReleasedVersionsRequest(path:string, query:unknown, params:unknown,
  body:unknown, init:{url:string;header:Record<string,string>;data?:string}):boolean {
  if (path !== staffReleasedVersionsPath) return true;
  const context = releasedVersionsContext(init.url);
  if (!context || params !== undefined || body !== undefined || init.data !== undefined) return false;
  if (query !== undefined && (!isObject(query) || Reflect.ownKeys(query).some(key => key !== 'after'))) return false;
  const after = isObject(query) ? Object.getOwnPropertyDescriptor(query,'after') : undefined;
  if (after && (!hasOwn(after,'value') || (!after.enumerable && after.value !== undefined))) return false;
  const cursor = after?.value;
  if (cursor !== context.after || (cursor !== undefined && (typeof cursor !== 'string' || !releasedVersionUuid.test(cursor)))) return false;
  const lengths = Object.entries(init.header).filter(([key]) => key.toLowerCase() === 'content-length');
  return !Object.keys(init.header).some(key => key.toLowerCase() === 'transfer-encoding')
    && (lengths.length === 0 || (lengths.length === 1 && lengths[0]?.[1] === '0'));
}

// Read only the currently registered hold receipt for the explicitly selected
// Case. The generated oneOf preserves all three real states without inference.
const staffCurrentHoldPath = '/api/v1/staff/cases/{caseId}/safety/current-hold';
function staffCurrentHoldResource(url:string | undefined):string | undefined {
  if (typeof url !== 'string') return undefined;
  const origin = /^https?:\/\/[^/?#\s]+/i.exec(url)?.[0];
  const relative = origin ? url.slice(origin.length) : url;
  const id = /^\/api\/v1\/staff\/cases\/([^/?#]+)\/safety\/current-hold(?![\s\S])/.exec(relative)?.[1];
  return id && staffListCaseId.test(id) ? id : undefined;
}
export function validStaffCurrentHoldRequest(path:string, params:unknown, query:unknown, body:unknown,
  init:{url:string;header:Record<string,string>;data?:string}):boolean {
  if (path !== staffCurrentHoldPath) return true;
  const id = staffCurrentHoldResource(init.url);
  if (!id || !isObject(params) || Reflect.ownKeys(params).length !== 1
    || (query !== undefined && (!isObject(query) || Reflect.ownKeys(query).length !== 0))
    || body !== undefined || init.data !== undefined) return false;
  const caseId = Object.getOwnPropertyDescriptor(params,'caseId');
  if (!caseId || !hasOwn(caseId,'value') || caseId.value !== id) return false;
  const lengths = Object.entries(init.header).filter(([key]) => key.toLowerCase() === 'content-length');
  return !Object.keys(init.header).some(key => key.toLowerCase() === 'transfer-encoding')
    && (lengths.length === 0 || (lengths.length === 1 && lengths[0]?.[1] === '0'));
}

export const memberPatchPath = '/api/v1/families/{id}/members/{personId}';
export const ownObservedMemberNamesPath = '/api/v1/families/{id}/own-observed-member-names';
const strongProfileValueTag = /^"(?:ppv|created)-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}"(?![\s\S])/;
type MemberRequestContext = {url: string; header: Record<string,string>; data?: string};

function exactKeys(value: unknown, keys: readonly string[]): value is Record<string,unknown> {
  return isObject(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => hasOwn(value,key));
}
function actualHeaderValues(headers: unknown, name: string): unknown[] {
  if (headers === undefined || headers === null) return [];
  return Object.getOwnPropertyNames(headers).filter(key => key.toLowerCase() === name)
    .map(key => Reflect.get(Object(headers), key));
}
export function hasMemberIfMatch(headers: unknown): boolean {
  return headers != null && Object.getOwnPropertyNames(headers).some(key => key.toLowerCase() === 'if-match');
}
function validColdMemberHeaders(headers: unknown): boolean {
  if (!isObject(headers)) return false;
  const tags = actualHeaderValues(headers,'if-match'), keys = actualHeaderValues(headers,'idempotency-key');
  return tags.length === 1 && typeof tags[0] === 'string' && strongProfileValueTag.test(tags[0])
    && keys.length === 1 && typeof keys[0] === 'string' && keys[0].length >= 8 && keys[0].length <= 128;
}
// Strictly bind each selector to the outgoing URL and to the raw object. The
// platform has no guaranteed URLSearchParams, and buildUrl can drop nulls.
function resourceAt(url:string|undefined, template:string):{params:Record<string,string>;q:ReadQuery}|false {
  if (!url) return false;
  const relative=url.replace(/^https?:\/\/[^/?#\\\s]+/i,'');
  if (relative.includes('#')) return false;
  const [pathname,query,...rest]=relative.split('?');
  if (!pathname || rest.length || query==='') return false;
  const segments=pathname.split('/'),expected=template.split('/');
  if (segments.length!==expected.length) return false;
  const params:Record<string,string>=Object.create(null),q:ReadQuery=Object.create(null);
  for (let i=0;i<segments.length;i++) {
    const field=expected[i]!,part=segments[i]!;
    if (field.startsWith('{')) { if (!part || part.includes('%')) return false; params[field.slice(1,-1)]=part; }
    else if (field!==part) return false;
  }
  if (query) for (const pair of query.split('&')) {
    const [k,v,...more]=pair.split('=');
    if (!k || !v || more.length || hasOwn(q,k)) return false;
    q[k]=v;
  }
  return {params,q};
}
function ownObservedResource(url:string,patch:boolean) {
  const parsed=resourceAt(url,patch?memberPatchPath:ownObservedMemberNamesPath);
  if (!parsed) return false;
  const {params:{id,personId},q}=parsed;
  if (!id || !UUID.test(id) || (patch && (!personId || !UUID.test(personId))) ||
    !Object.keys(q).every(k=>!patch && (k==='view'||k==='after')) ||
    (q.view!==undefined && q.view!=='OWN_CREATED_UNNAMED') || (q.after!==undefined && !UUID.test(q.after))) return false;
  return {id,personId,q};
}
function plainKeys(value:unknown,keys:readonly string[]):value is Record<string,unknown> {
  return exactKeys(value,keys) && keys.every(key=>{
    const d=Object.getOwnPropertyDescriptor(value,key);
    return !!d && d.enumerable && hasOwn(d,'value');
  });
}
function sameRawQuery(raw:unknown,q:ReadQuery):boolean {
  return raw===undefined ? Object.keys(q).length===0 :
    plainKeys(raw,Object.keys(q)) && Object.entries(q).every(([k,v])=>raw[k]===v ||
      (typeof raw[k]==='number' && baselineVersion(raw[k]) && String(raw[k])===v));
}
function sameHeader(raw:unknown,sent:Record<string,string>,name:string):boolean {
  const a=actualHeaderValues(raw,name),b=actualHeaderValues(sent,name);
  return a.length===b.length && a.every((v,i)=>b[i]===v);
}
function validMemberSingleton(body: unknown): boolean {
  if (!exactKeys(body,['values']) || !Array.isArray(body.values) || body.values.length !== 1
    || Reflect.ownKeys(body.values).length !== 2) return false;
  const value: unknown = body.values[0];
  return exactKeys(value,['attribute','value','source']) && value.attribute === 'DISPLAY_NAME'
    && value.source === 'GUARDIAN_OBSERVATION' && typeof value.value === 'string'
    && value.value.length >= 1 && value.value.length <= 120;
}
function validSerializedMemberRequest(init: MemberRequestContext, cold: boolean, patch: boolean): boolean {
  if (patch && !cold) return !hasMemberIfMatch(init.header);
  if (!ownObservedResource(init.url,patch)) return false;
  if (!patch) {
    const lengths = actualHeaderValues(init.header,'content-length');
    return init.data === undefined && actualHeaderValues(init.header,'transfer-encoding').length === 0
      && (lengths.length === 0 || (lengths.length === 1 && lengths[0] === '0'));
  }
  if (!validColdMemberHeaders(init.header) || typeof init.data !== 'string') return false;
  try { return validMemberSingleton(JSON.parse(init.data)); } catch { return false; }
}

// Validate raw inputs as well as the actual serialized request. This prevents
// buildUrl/JSON serialization from silently discarding illegal selector fields.
export function validOwnObservedMemberRequest(path: string, method: string, params: unknown, query: unknown,
  body: unknown, rawHeaders: unknown, init: MemberRequestContext, cold: boolean): boolean {
  const read = path === ownObservedMemberNamesPath && method === 'get';
  const patch = path === memberPatchPath && method === 'patch';
  if (!read && !patch) return !cold;
  if (!validSerializedMemberRequest(init,cold,patch)) return false;
  if (patch && !cold) return !hasMemberIfMatch(rawHeaders);
  const resource = ownObservedResource(init.url,patch);
  if (!resource || !exactKeys(params,patch ? ['id','personId'] : ['id']) || params.id !== resource.id) return false;
  if (patch) return params.personId === resource.personId && query === undefined && validColdMemberHeaders(rawHeaders)
    && validMemberSingleton(body) && equalJson(body,baselineSentBody(init.data))
    && sameHeader(rawHeaders,init.header,'if-match') && sameHeader(rawHeaders,init.header,'idempotency-key');
  return body===undefined && sameRawQuery(query,resource.q);
}

// Raw schema traversal deliberately has no call-mode context. Actual dispatch
// uses this context-required wrapper instead for the two U03 operations.
export function decodeOwnObservedMemberResponse(path: string, method: string, status: number, body: unknown,
  headers: Record<string,unknown> | undefined, request: MemberRequestContext, cold: boolean): ParsedResponse {
  const patch = path === memberPatchPath && method === 'patch';
  const read = path === ownObservedMemberNamesPath && method === 'get';
  if ((!patch && !read) || (read && cold) || !validSerializedMemberRequest(request,cold,patch)) return {kind:'invalid'};
  if ((patch && (cold ? status === 200 : status === 204 || status === 503))
    || ((read || (cold && (status === 204 || status === 503))) && !exactPrivateNoStore(headers))) return {kind:'invalid'};
  const result=decodeResponse(path,method,status,body,headers,request.url,request.data);
  if (read && result.kind==='data') {
    const resource=ownObservedResource(request.url,false), page=result.data;
    if (!resource || !isObject(page)) return {kind:'invalid'};
    if (page.state==='UNAVAILABLE') return result;
    const created=resource.q.view==='OWN_CREATED_UNNAMED';
    if (page.state!==(created?'OWN_CREATED_UNNAMED':'AVAILABLE') || !Array.isArray(page.items)) return {kind:'invalid'};
    const last:unknown=page.items[page.items.length-1];
    if (page.nextAfter!==null && (!isObject(last) || page.nextAfter!==last[created?'creationRef':'personId'])) return {kind:'invalid'};
  }
  return result;
}

export const currentDraftLocatorPath = '/api/v1/cases/{id}/plans/current-draft';
const currentDraftDetailPath = '/api/v1/plans/{id}';
const currentDraftView = 'CURRENT_DRAFT';

// Distinguish a strict opt-in from the unchanged historical read. Inspect the
// actual serialized URL, without relying on URLSearchParams in mini-programs.
function currentDraftResource(path: string, url?: string): {id: string; locator: boolean} | false | undefined {
  const locator = path === currentDraftLocatorPath;
  if (!locator && path !== currentDraftDetailPath) return undefined;
  const separator = url?.indexOf('?') ?? -1;
  const raw = separator < 0 ? undefined : url?.slice(separator + 1);
  if (locator) {
    if (raw !== undefined) return false;
  } else {
    if (raw === undefined) return undefined;
    const fields = raw.split('&');
    const isView = (field: string): boolean => {
      const key = field.split('=', 1)[0] ?? '';
      try { return decodeURIComponent(key.replace(/\+/g, ' ')) === 'view'; }
      catch { return false; }
    };
    if (!fields.some(isView)) return undefined;
    if (fields.length !== 1 || raw.includes('?') || raw.includes('#')) return false;
    try {
      const field = fields[0] ?? '';
      const equal = field.indexOf('=');
      if (equal < 1 || decodeURIComponent(field.slice(equal + 1)) !== currentDraftView) return false;
    } catch { return false; }
  }
  const resource = separator < 0 ? url : url?.slice(0, separator);
  const id = (locator ? /\/api\/v1\/cases\/([^/?#]+)\/plans\/current-draft$/
    : /\/api\/v1\/plans\/([^/?#]+)$/).exec(resource ?? '')?.[1];
  return id && consentId.test(id) ? { id: id.toLowerCase(), locator } : false;
}

export function validCurrentDraftRequest(path: string, query: Record<string, unknown> | undefined,
  body: unknown, headers: Record<string, string>, url: string): boolean {
  const locator = path === currentDraftLocatorPath;
  if (!locator && path !== currentDraftDetailPath) return true;
  // Reject a malformed opt-in before buildUrl can discard an empty value and
  // accidentally turn it into an ordinary authorized historical GET.
  if (locator) {
    if (query !== undefined && (!isObject(query) || Object.keys(query).length !== 0)) return false;
  } else {
    if (!query || !hasOwn(query, 'view')) return true;
    if (!isObject(query) || query.view !== currentDraftView || Object.keys(query).length !== 1) return false;
  }
  if (!currentDraftResource(path, url) || body !== undefined) return false;
  const lengths = Object.entries(headers).filter(([key]) => key.toLowerCase() === 'content-length');
  return !Object.keys(headers).some(key => key.toLowerCase() === 'transfer-encoding')
    && (lengths.length === 0 || (lengths.length === 1 && lengths[0]?.[1] === '0'));
}

export const currentPendingLocatorPath = '/api/v1/cases/{id}/plans/current-pending-confirmation';
const currentPendingView = 'CURRENT_PENDING_CONFIRMATION';

// Recognize the actual decoded pending opt-in even in invalid mixed or repeated
// queries. Unknown and existing DRAFT selectors continue to the original guard.
function requestsCurrentPending(url?: string): boolean {
  const separator = url?.indexOf('?') ?? -1;
  if (!url || separator < 0) return false;
  return url.slice(separator + 1).split('&').some(pair => {
    const equal = pair.indexOf('=');
    if (equal < 1) return false;
    try {
      return decodeURIComponent(pair.slice(0, equal)) === 'view'
        && decodeURIComponent(pair.slice(equal + 1)) === currentPendingView;
    } catch { return false; }
  });
}

type CurrentPendingResource = { id: string; locator: boolean };
function currentPendingResource(path: string, url?: string): CurrentPendingResource | false | undefined {
  const locator = path === currentPendingLocatorPath;
  if (!locator && (path !== currentDraftDetailPath || !requestsCurrentPending(url))) return undefined;
  if (typeof url !== 'string') return false;
  const origin = /^https?:\/\/[^/?#\s\\]+/i.exec(url)?.[0];
  const relative = origin ? url.slice(origin.length) : url;
  const sep = relative.indexOf('?');
  const resource = sep < 0 ? relative : relative.slice(0, sep);
  if (locator) {
    if (sep >= 0) return false;
  } else {
    const raw = relative.slice(sep + 1);
    if (sep < 0 || raw.includes('?') || raw.includes('#') || raw.includes('&')) return false;
    try {
      const eq = raw.indexOf('=');
      if (eq < 1 || decodeURIComponent(raw.slice(0, eq)) !== 'view'
        || decodeURIComponent(raw.slice(eq + 1)) !== currentPendingView) return false;
    } catch { return false; }
  }
  const id = (locator
    ? /^\/api\/v1\/cases\/([^/?#]+)\/plans\/current-pending-confirmation(?![\s\S])/
    : /^\/api\/v1\/plans\/([^/?#]+)(?![\s\S])/).exec(resource)?.[1];
  return id && id.length === 36 && consentId.test(id) ? { id, locator } : false;
}

// Undefined means the request has no pending intent at all. False cannot fall
// back to the historical read, including when serialization drops a raw field.
export function validCurrentPendingRequest(path: string, query: Record<string, unknown> | undefined,
  pathParams: Record<string, unknown> | undefined, body: unknown, headers: Record<string, string>, url: string): boolean | undefined {
  const locator = path === currentPendingLocatorPath;
  if (!locator && path !== currentDraftDetailPath) return undefined;
  const raw = query?.view;
  if (!locator && raw !== currentPendingView && !(Array.isArray(raw) && raw.includes(currentPendingView))
    && !requestsCurrentPending(url)) return undefined;
  const pending = currentPendingResource(path, url);
  if (!pending || !onlyOwnKey(pathParams, 'id') || pathParams.id !== pending.id || body !== undefined) return false;
  if (locator) {
    if (query !== undefined && (!isObject(query) || Reflect.ownKeys(query).length !== 0)) return false;
  } else if (!onlyOwnKey(query, 'view') || query.view !== currentPendingView) return false;
  const lengths = Object.entries(headers).filter(([key]) => key.toLowerCase() === 'content-length');
  return !Object.keys(headers).some(key => key.toLowerCase() === 'transfer-encoding')
    && (lengths.length === 0 || (lengths.length === 1 && lengths[0]?.[1] === '0'));
}

function pendingSuccess(pending: CurrentPendingResource, payload: unknown,
  headers?: Record<string, unknown>): ParsedResponse {
  const fields = Object.entries(headers ?? {});
  const cache = fields.filter(([key]) => key.toLowerCase() === 'cache-control');
  const tags = fields.filter(([key]) => key.toLowerCase() === 'etag');
  if (cache.length !== 1 || typeof cache[0]?.[1] !== 'string'
    || !/^[ \t]*no-store[ \t]*(?![\s\S])/i.test(cache[0][1]) || !isObject(payload)) return {kind:'invalid'};
  if (pending.locator) {
    const tag = tags[0]?.[1];
    if (tags.length !== 1 || typeof tag !== 'string' || !/^"case-v[1-9][0-9]{0,9}"(?![\s\S])/.test(tag)) return {kind:'invalid'};
    if (payload.state === 'AVAILABLE'
      && (typeof payload.caseId !== 'string' || payload.caseId.toLowerCase() !== pending.id.toLowerCase()
        || typeof payload.id !== 'string' || payload.id.length !== 36
        || typeof payload.contentHash !== 'string' || payload.contentHash.length !== 64)) return {kind:'invalid'};
    // The generated strict union already checked both exact locator shapes.
    // Apply the exact own-key cardinality to object adapters as well as JSON.
    if (Reflect.ownKeys(payload).length !== (payload.state === 'AVAILABLE' ? 5 : 1)) return {kind:'invalid'};
    return {kind:'data',status:200,data:payload,error:undefined,caseEtag:tag};
  }
  // The detail endpoint has no new ETag. Its original DTO is accepted only
  // when its actual pending state and original same-version feedback agree.
  if (tags.length !== 0 || typeof payload.id !== 'string' || payload.id.toLowerCase() !== pending.id.toLowerCase()
    || payload.status !== 'PENDING_CONFIRMATION' || payload.reviewState !== 'CURRENT'
    || payload.confirmation !== null || payload.followup !== null
    || typeof payload.caseId !== 'string' || !isObject(payload.intervention)
    || payload.intervention.caseId !== payload.caseId || payload.intervention.caseVersion !== payload.caseVersion
    || typeof payload.contentHash !== 'string' || payload.contentHash.length !== 64
    || !isObject(payload.feasibility) || payload.feasibility.version !== payload.version
    || payload.feasibility.contentHash !== payload.contentHash
    || payload.feasibility.answer !== 'CAN_EXECUTE' || payload.feasibility.outcome !== 'READY_TO_CONFIRM'
    || !Array.isArray(payload.feasibility.reasonCodes) || payload.feasibility.reasonCodes.length !== 0) return {kind:'invalid'};
  return {kind:'data',status:200,data:payload,error:undefined};
}

const closedExecutionReferenceView = 'OWN_CLOSED_EXECUTION_REFERENCE';

// Detect the new choice even in an invalid mixed or repeated serialized query.
// Do not turn an invalid new reference request into an old Tasks read.
function requestsClosedExecutionReference(url?: string): boolean {
  const separator = url?.indexOf('?') ?? -1;
  if (!url || separator < 0) return false;
  return url.slice(separator + 1).split('&').some(pair => {
    const equal = pair.indexOf('=');
    if (equal < 1) return false;
    try {
      return decodeURIComponent(pair.slice(0, equal)) === 'view'
        && decodeURIComponent(pair.slice(equal + 1)) === closedExecutionReferenceView;
    } catch { return false; }
  });
}

function closedExecutionReferenceCase(url?: string): string | undefined {
  // buildUrl serializes this fixed literal without escaping. Require the one
  // canonical path/query; no unrelated prefix, fragments or trailing bytes.
  const m = /^(?:https?:\/\/[^/?#\s\\]+)?\/api\/v1\/cases\/([0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12})\/tasks\?view=OWN_CLOSED_EXECUTION_REFERENCE(?![\s\S])/i.exec(url ?? '');
  const id = m?.[1];
  return id && consentId.test(id)
    && url?.endsWith('/api/v1/cases/' + id + '/tasks?view=' + closedExecutionReferenceView) ? id : undefined;
}

function onlyOwnKey(value: unknown, key: string): value is Record<string, unknown> {
  return isObject(value) && Reflect.ownKeys(value).length === 1 && hasOwn(value, key);
}

export function validClosedExecutionReferenceRequest(path: string, query: Record<string, unknown> | undefined,
  pathParams: Record<string, unknown> | undefined, body: unknown, headers: Record<string, string>, url: string): boolean {
  if (path !== tasksPath) return true;
  const raw = query?.view;
  if (raw !== closedExecutionReferenceView && !(Array.isArray(raw) && raw.includes(closedExecutionReferenceView))
    && !requestsClosedExecutionReference(url)) return true;
  const id = closedExecutionReferenceCase(url);
  if (!id || !onlyOwnKey(query, 'view') || query.view !== closedExecutionReferenceView
    || !onlyOwnKey(pathParams, 'id') || pathParams.id !== id || body !== undefined) return false;
  const lengths = Object.entries(headers).filter(([key]) => key.toLowerCase() === 'content-length');
  return !Object.keys(headers).some(key => key.toLowerCase() === 'transfer-encoding')
    && (lengths.length === 0 || (lengths.length === 1 && lengths[0]?.[1] === '0'));
}

function validClosedReferenceResponse(payload: unknown, headers?: Record<string, unknown>): boolean {
  if (!isObject(payload) || payload.view !== closedExecutionReferenceView) return false;
  // The generated oneOf already checked the allowed fields and exact types.
  // Enforce observable header cardinality without inferring physical lines.
  const fields = Object.entries(headers ?? {});
  const cache = fields.filter(([key]) => key.toLowerCase() === 'cache-control');
  return cache.length === 1 && typeof cache[0]?.[1] === 'string'
    && /^[ \t]*no-store[ \t]*(?![\s\S])/i.test(cache[0][1])
    && !fields.some(([key]) => key.toLowerCase() === 'etag')
    && (payload.state === 'UNAVAILABLE' ? Reflect.ownKeys(payload).length === 2
      : Reflect.ownKeys(payload).length === 3 && typeof payload.planVersionId === 'string'
        && payload.planVersionId.length === 36);
}

// Parse the exact outgoing URL. Mini-program JS need not provide URLSearchParams.
export function selectedRead(path: string, url?: string): ReadQuery | false | undefined {
  if (![sceneRead,primaryRead,referralRead,mePath,ownDataRequestPath,followupsPath,recurrenceRead,staffDataRequestListPath].includes(path)) return undefined;
  const q: ReadQuery = Object.create(null);
  const sep = url?.indexOf('?') ?? -1;
  const raw = sep < 0 ? undefined : url?.slice(sep + 1);
  if (raw !== undefined && (!raw || raw.includes('?') || raw.includes('#'))) return false;
  if (raw) {
    try {
      for (const pair of raw.split('&')) {
        const eq = pair.indexOf('=');
        const k = decodeURIComponent(pair.slice(0, eq));
        const v = decodeURIComponent(pair.slice(eq + 1));
        if (eq < 1 || !v || hasOwn(q,k)) return false;
        q[k]=v;
      }
    } catch { return false; }
  }
  const keys=Object.keys(q);
  const only = (...names: string[]) => keys.every(k=>names.includes(k));
  if (path === mePath) {
    if (!keys.length) return q;
    if (q.cursor !== undefined && (q.cursor.length === 0 || q.cursor.length > 128)) return false;
    if (q.view === 'DATA_REQUEST_RECEIPTS' && only('view','scopeKind','cursor')
        && (q.scopeKind === undefined || q.scopeKind === exportScope)) return q;
    if (q.view === 'DATA_REQUEST_A2001_SOURCE_CHOICES' && only('view','caseId','cursor') && q.caseId) return q;
    return false;
  }
  if (path === ownDataRequestPath) return !keys.length || (only('view') && q.view === 'SCOPE_REVIEW_CLAIM')
    || (only('scopeKind') && q.scopeKind === exportScope) ? q : false;
  if (path === recurrenceRead) return only('view') && q.view === 'SOURCE' ? q : false;
  if (path === followupsPath) return (only('planVersionId') && q.planVersionId)
    || (only('view') && ['CURRENT_CONFIRMED_RETURN','CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY','CURRENT_RESUMED_RETURN'].includes(q.view ?? '')) ? q : false;
  if (path===staffDataRequestListPath) return only('view','cursor')
    && (q.view===undefined || q.view==='MY_CLAIMED_PENDING_SCOPE' || q.view===verifiedProcessingView)
    && (q.cursor===undefined || (q.view===verifiedProcessingView ? validVerifiedProcessingCursor(q.cursor) : q.cursor.length<=128)) ? q : false;
  if (path===referralRead) return !keys.length
    || (only('view') && (q.view==='CONTACT_SELECTION' || q.view==='OUTCOME_SELECTION')) ? q : false;
  if (path===sceneRead) return !keys.length || (only('view') && (q.view==='A2001_AFTER_ADVICE' || q.view===recheckView)) ? q : false;
  const view = path===primaryRead ? 'HISTORICAL_PRIMARY' : 'CONTACT_SELECTION';
  return !keys.length || (only('view') && q.view===view) ? q : false;
}

// This exact path UUID rule matches the real generated path parameter (including
// the canonical nil/max forms), rather than the more permissive general matcher.
const staffListCaseId = /^(?:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)(?![\s\S])/;
function validVerifiedProcessingCursor(value: unknown): value is string {
  return typeof value==='string' && value.length>=5 && value.length<=128 && /^vp1\.[A-Za-z0-9_-]+(?![\s\S])/.test(value);
}
function staffDataRequestListContext(url: string | undefined): {caseId:string;query:ReadQuery;verified:boolean} | undefined {
  if (typeof url!=='string') return undefined;
  const origin=/^https?:\/\/[^/?#\s]+/i.exec(url)?.[0];
  const relative=origin ? url.slice(origin.length) : url;
  const resource=relative.split('?')[0];
  const caseId=/^\/api\/v1\/staff\/cases\/([^/?#]+)\/data-requests(?![\s\S])/.exec(resource ?? '')?.[1];
  const query=selectedRead(staffDataRequestListPath,url);
  if (!caseId || !staffListCaseId.test(caseId) || !query) return undefined;
  return {caseId,query,verified:query.view===verifiedProcessingView};
}

export function validStaffVerifiedProcessingRequest(path:string,method:string,params:unknown,
  query:unknown,body:unknown,headers:Record<string,string>,url:string,data:string|undefined,explicitlySelected:boolean): boolean {
  if (path!==staffDataRequestListPath || method!=='get') return !explicitlySelected;
  const context=staffDataRequestListContext(url);
  if (!context || context.verified!==explicitlySelected) return false;
  if (query!==undefined && !isObject(query)) return false;
  const rawView=isObject(query) ? Object.getOwnPropertyDescriptor(query,'view') : undefined;
  // No inherited/accessor/hidden selector can silently change a three-argument
  // legacy request. Genuine legacy query/cursor values retain their wire meaning.
  if (isObject(query) && 'view' in query && (!rawView || !hasOwn(rawView,'value'))) return false;
  if (!explicitlySelected) {
    // A concealed, non-enumerable or composite raw view must not be silently
    // discarded by serialization and turned into a different legacy request.
    const raw=rawView?.value;
    if (raw!==undefined && raw!=='MY_CLAIMED_PENDING_SCOPE') return false;
    return raw===context.query.view;
  }
  if (!isObject(params) || Reflect.ownKeys(params).length!==1 || !hasOwn(params,'caseId')
    || !isObject(query) || !rawView || rawView.value!==verifiedProcessingView || body!==undefined || data!==undefined) return false;
  const id=Object.getOwnPropertyDescriptor(params,'caseId');
  if (!id || !hasOwn(id,'value') || typeof id.value!=='string' || !staffListCaseId.test(id.value) || id.value!==context.caseId) return false;
  const keys=Reflect.ownKeys(query);
  if (keys.length!==1 && keys.length!==2 || keys.some(key=>key!=='view' && key!=='cursor')) return false;
  const rawCursor=Object.getOwnPropertyDescriptor(query,'cursor');
  if (rawCursor ? (!hasOwn(rawCursor,'value') || !validVerifiedProcessingCursor(rawCursor.value)
    || rawCursor.value!==context.query.cursor) : context.query.cursor!==undefined) return false;
  const lengths=Object.entries(headers).filter(([key])=>key.toLowerCase()==='content-length');
  return !Object.keys(headers).some(key=>key.toLowerCase()==='transfer-encoding')
    && (lengths.length===0 || (lengths.length===1 && lengths[0]?.[1]==='0'));
}

const processingCategories=['SOURCE','EVIDENCE','CASE_PLAN_TASK','AI_RUN_CONTEXT_CACHE','MEMORY_EMBEDDING_INDEX',
  'SCHEDULE_JOB','EXPORT','OBSERVABILITY','CONTROLLED_OBJECT'];
function verifiedProcessingPage(payload:unknown): boolean {
  if (!exactOutcomeKeys(payload,['items','nextCursor']) || !Array.isArray(payload.items)
    || (payload.nextCursor!==null && !validVerifiedProcessingCursor(payload.nextCursor))) return false;
  const seen=new Set<string>();
  for (const row of payload.items) {
    if (!exactOutcomeKeys(row,['requestId','status','verifiedAt','onlineDueAt','pendingCategories'])
      || typeof row.requestId!=='string' || !Array.isArray(row.pendingCategories)) return false;
    const id=row.requestId.toLowerCase();
    if (seen.has(id)) return false;
    seen.add(id);
    let previous=-1;
    for (const category of row.pendingCategories) {
      if (typeof category!=='string') return false;
      const index=processingCategories.indexOf(category);
      if (index<=previous) return false;
      previous=index;
    }
  }
  return true;
}

// Only the new explicit referral view gets these extra checks. In particular,
// the two existing views retain their previous request/response semantics.
function outcomeSelectionCase(url: string | undefined): string | undefined {
  if (typeof url !== 'string') return undefined;
  const origin = /^https?:\/\/[^/?#\s]+/i.exec(url)?.[0];
  const relative = origin ? url.slice(origin.length) : url;
  const id = /^\/api\/v1\/staff\/cases\/([^/?#]+)\/referrals\?view=OUTCOME_SELECTION(?![\s\S])/.exec(relative)?.[1];
  return id && UUID.test(id) ? id : undefined;
}

function exactOutcomeKeys(value: unknown, keys: readonly string[]): value is Record<string,unknown> {
  return isObject(value) && Reflect.ownKeys(value).length===keys.length && keys.every(key=>hasOwn(value,key));
}

export function validStaffOutcomeSelectionRequest(path: string, method: string, params: unknown,
  query: unknown, body: unknown, headers: Record<string,string>, url: string, explicitlySelected: boolean): boolean {
  if (path!==referralRead || method!=='get') return !explicitlySelected;
  const selected=selectedRead(path,url);
  if (selected===false) return false;
  const actualNew=selected?.view==='OUTCOME_SELECTION';
  const rawNew=query!==null && typeof query==='object' && 'view' in query && query.view==='OUTCOME_SELECTION';
  if (!explicitlySelected) return !actualNew && !rawNew;
  const id=outcomeSelectionCase(url);
  if (!actualNew || !rawNew || !id || !exactOutcomeKeys(params,['id']) || params.id!==id
    || !exactOutcomeKeys(query,['view']) || body!==undefined) return false;
  const lengths=Object.entries(headers).filter(([key])=>key.toLowerCase()==='content-length');
  return !Object.keys(headers).some(key=>key.toLowerCase()==='transfer-encoding')
    && (lengths.length===0 || (lengths.length===1 && lengths[0]?.[1]==='0'));
}

function outcomeNoStore(headers: Record<string,unknown> | undefined): boolean {
  const fields=Object.entries(headers ?? {}).filter(([key])=>key.toLowerCase()==='cache-control');
  return fields.length===1 && typeof fields[0]?.[1]==='string'
    && /^[ \t]*no-store[ \t]*(?![\s\S])/i.test(fields[0][1]);
}

// The generated closed schema has already checked the exact shape. Mirror the
// frozen source invariants which are not expressible in the generated union,
// preserving the supplied complete attempts order and never choosing a subset.
function matchesOutcomeSelection(payload: Record<string,unknown>, id: string): boolean {
  if (typeof payload.caseId!=='string' || payload.caseId.toLowerCase()!==id.toLowerCase()
    || !Array.isArray(payload.items)) return false;
  const rows=new Set<string>(), references=new Set<string>();
  const uniqueRef=(ref: unknown): boolean => {
    if (!isObject(ref)) return false;
    const key=JSON.stringify([ref.sourceId,ref.recordId,ref.recordVersion]);
    if (references.has(key)) return false;
    references.add(key);
    return true;
  };
  for (const row of payload.items) {
    if (!isObject(row) || row.status!=='CONTACTED' || typeof row.referralId!=='string'
      || !Array.isArray(row.outcomes) || row.outcomes.length===0) return false;
    const rowKey=row.referralId.toLowerCase();
    if (rows.has(rowKey)) return false;
    rows.add(rowKey);
    let kind: string | undefined;
    for (const item of row.outcomes) {
      if (!isObject(item) || (item.kind!=='CONNECTED' && item.kind!=='UNREACHABLE')
        || (kind!==undefined && kind!==item.kind)) return false;
      kind=item.kind;
      if (kind==='CONNECTED') {
        if (!uniqueRef(item.handoffEvidenceRef)) return false;
      } else {
        if (!Array.isArray(item.attempts) || item.attempts.length===0
          || !item.attempts.every(attempt=>isObject(attempt) && uniqueRef(attempt.evidenceRef))) return false;
      }
    }
  }
  return true;
}

function cacheProtected(headers: Record<string,unknown> | undefined, needsPrivate: boolean): boolean {
  const directives=Object.entries(headers ?? {}).filter(([k])=>k.toLowerCase()==='cache-control');
  if (directives.length!==1 || typeof directives[0]?.[1]!=='string') return false;
  const values=directives[0][1].toLowerCase().split(',').map(x=>x.trim());
  return values.includes('no-store') && !values.includes('public') && (!needsPrivate || values.includes('private'));
}

// The dedicated receipt and explicitly marked new message share only the
// existing case message contract. Ordinary message modes retain their decoder.
export const caseMessagesPath = '/api/v1/cases/{id}/messages';
export const firstGoalBaselineReceiptPath = '/api/v1/cases/{id}/messages/first-goal-baseline-receipt';
const firstGoalBaselineMode = 'FIRST_GOAL_BASELINE';
const baselineFields = ['mode','expectedCaseVersion','formulationId','formulationVersion','content'];
const baselineUuid = /^(?:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)(?![\s\S])/;
function baselineVersion(value:unknown):boolean {
  return typeof value==='number' && Number.isInteger(value) && value>=1 && value<=2147483647;
}
function baselineContent(value:unknown):boolean {
  if (typeof value!=='string' || value.length<1 || value.length>8000 || !value.trim()) return false;
  for (let i=0;i<value.length;i++) {
    const unit=value.charCodeAt(i);
    if (unit>=0xd800 && unit<=0xdbff) {
      const next=value.charCodeAt(++i);
      if (!(next>=0xdc00 && next<=0xdfff)) return false;
    } else if (unit>=0xdc00 && unit<=0xdfff) return false;
  }
  return true;
}
function baselineBody(value:unknown):value is Record<string,unknown> {
  if (!exactOutcomeKeys(value,baselineFields) || !baselineFields.every(key => {
    const descriptor=Object.getOwnPropertyDescriptor(value,key);
    return descriptor && hasOwn(descriptor,'value') && descriptor.enumerable===true;
  })) return false;
  return value.mode===firstGoalBaselineMode && baselineVersion(value.expectedCaseVersion)
    && typeof value.formulationId==='string' && baselineUuid.test(value.formulationId)
    && baselineVersion(value.formulationVersion) && baselineContent(value.content);
}
function baselineResource(path:string,url?:string):string|undefined {
  if (typeof url!=='string') return undefined;
  const origin=/^https?:\/\/[^/?#\s\\]+/i.exec(url)?.[0];
  const relative=origin ? url.slice(origin.length) : url;
  const encoded=(path===firstGoalBaselineReceiptPath
    ? /^\/api\/v1\/cases\/([^/?#]+)\/messages\/first-goal-baseline-receipt(?![\s\S])/
    : /^\/api\/v1\/cases\/([^/?#]+)\/messages(?![\s\S])/).exec(relative)?.[1];
  if (!encoded) return undefined;
  try {
    const id=decodeURIComponent(encoded);
    return encodeURIComponent(id)===encoded ? id : undefined;
  } catch { return undefined; }
}
function baselineSentBody(data?:string):unknown {
  return data===undefined ? undefined : JSON.parse(data);
}
function baselineNoStore(headers?:Record<string,unknown>):boolean {
  return outcomeNoStore(headers);
}
function baselineHeader(headers:Record<string,unknown>|undefined, name:string):boolean {
  return Object.keys(headers ?? {}).some(key=>key.toLowerCase()===name);
}

export function validFirstGoalBaselineRequest(path:string,method:string,params:unknown,
  query:unknown,body:unknown,init:{url:string;data?:string;header:Record<string,string>},
  explicitlySelected:boolean):boolean {
  const read=path===firstGoalBaselineReceiptPath && method==='get';
  const write=path===caseMessagesPath && method==='post';
  if (!read && !write) return !explicitlySelected;
  const sent=baselineSentBody(init.data);
  if (write && !explicitlySelected) {
    const rawHasMode=body!==null && typeof body==='object' && 'mode' in body;
    const sentHasMode=isObject(sent) && hasOwn(sent,'mode');
    if (rawHasMode!==sentHasMode) return false;
    if (!rawHasMode) return true;
    const descriptor=Object.getOwnPropertyDescriptor(body,'mode');
    return !!descriptor && hasOwn(descriptor,'value') && descriptor.enumerable===true
      && typeof descriptor.value==='string' && isObject(sent) && descriptor.value===sent.mode
      && sent.mode!==firstGoalBaselineMode;
  }
  const id=baselineResource(path,init.url);
  if (!id || !onlyOwnKey(params,'id') || typeof params.id!=='string' || params.id!==id
    || (query!==undefined && (!isObject(query) || Reflect.ownKeys(query).length!==0))) return false;
  if (read) {
    const lengths=Object.entries(init.header).filter(([key])=>key.toLowerCase()==='content-length');
    return body===undefined && init.data===undefined && !baselineHeader(init.header,'transfer-encoding')
      && (lengths.length===0 || (lengths.length===1 && lengths[0]?.[1]==='0'));
  }
  const keys=Object.entries(init.header).filter(([key])=>key.toLowerCase()==='idempotency-key');
  return keys.length===1 && typeof keys[0]?.[1]==='string'
    && keys[0][1].length>=8 && keys[0][1].length<=128
    && baselineBody(body) && baselineBody(sent) && baselineFields.every(key=>body[key]===sent[key]);
}

const goalsRead='/api/v1/cases/{id}/goals/current';
const sceneResponse='/api/v1/cases/{id}/scene/nodes/{nodeCode}/responses';
const recheckView='PROBLEM_FORMULATION_RECHECK', recheckAction='RECHECK_PROBLEM_FORMULATION';
const currentObservation='CURRENT_GOAL_OBSERVATION';
function canonicalUuid(value:unknown):value is string { return typeof value==='string' && baselineUuid.test(value); }
function sameId(a:unknown,b:unknown):boolean {
  return typeof a==='string' && typeof b==='string' && UUID.test(a) && a.toLowerCase()===b.toLowerCase();
}
function goalBranch(q:ReadQuery):'default'|'baseline'|'observation'|false {
  const keys=(names:string[])=>exactKeys(q,names);
  if (keys([])) return 'default';
  const version=(v:string|undefined)=>!!v && /^[1-9]\d{0,9}$/.test(v) && baselineVersion(Number(v));
  if (keys(['baselineForGoalId','baselineForGoalVersion']) && canonicalUuid(q.baselineForGoalId)
    && version(q.baselineForGoalVersion)) return 'baseline';
  if (keys(['observationForGoalId','observationForGoalVersion','observationKind']) && canonicalUuid(q.observationForGoalId)
    && version(q.observationForGoalVersion) && (q.observationKind==='PENDING'||q.observationKind==='ADOPTED')) return 'observation';
  return false;
}
function goalMatches(data:unknown,id:string,q:ReadQuery):boolean {
  if (!isObject(data) || !sameId(data.caseId,id)) return false;
  const branch=goalBranch(q);
  if (!branch || hasOwn(data,'ownOriginalBaseline')!==(branch==='baseline')
    || hasOwn(data,'ownCurrentObservation')!==(branch==='observation')) return false;
  if (branch==='default') return true;
  const own=branch==='baseline'?data.ownOriginalBaseline:data.ownCurrentObservation;
  if (!isObject(own)) return false;
  if (own.state==='UNAVAILABLE') return exactKeys(own,['state']);
  const form=data.currentFormulation,goal=data.goal;
  if (own.state!=='AVAILABLE' || !isObject(goal) || goal.state!=='PRESENT' || !isObject(form) || form.state!=='AVAILABLE'
    || !sameId(own.caseId,id) || data.caseVersion!==own.caseVersion || !sameId(form.formulationId,own.formulationId)
    || form.formulationVersion!==own.formulationVersion || !sameId(goal.goalId,own.goalId) || goal.goalVersion!==own.goalVersion
    || !isObject(goal.boundFormulation) || goal.boundFormulation.state!=='AVAILABLE'
    || !sameId(goal.boundFormulation.formulationId,own.formulationId) || goal.boundFormulation.formulationVersion!==own.formulationVersion) return false;
  if (branch==='baseline') return sameId(own.goalId,q.baselineForGoalId) && own.goalVersion===Number(q.baselineForGoalVersion);
  return sameId(own.goalId,q.observationForGoalId) && own.goalVersion===Number(q.observationForGoalVersion)
    && own.kind===q.observationKind && isObject(own.proof)
    && (own.proof.kind==='DIRECT' || (own.kind==='ADOPTED' && own.proof.kind==='RESPONSIBILITY_SUCCESSOR'
      && own.proof.adoptedGoalVersion===Number(own.goalVersion)-1));
}
function currentBody(v:unknown):v is Record<string,unknown> {
  return plainKeys(v,[...baselineFields,'goalId','goalVersion','selection']) && v.mode===currentObservation
    && baselineVersion(v.expectedCaseVersion) && canonicalUuid(v.formulationId) && baselineVersion(v.formulationVersion)
    && canonicalUuid(v.goalId) && baselineVersion(v.goalVersion) && baselineContent(v.content)
    && (plainKeys(v.selection,['action']) && v.selection.action==='RECORD_IF_NONE'
      || plainKeys(v.selection,['action','expectedSelectionToken']) && v.selection.action==='REPLACE_PENDING'
      && canonicalUuid(v.selection.expectedSelectionToken));
}
const reservedRecheck=['expectedFormulationId','expectedFormulationVersion','manualReviewAction'] as const;
function recheckIntent(b:unknown):boolean {
  if (!isObject(b) || !isObject(b.response)) return false;
  return b.response.action===recheckAction || reservedRecheck.some(k=>k in (b.response as Record<string,unknown>));
}
function recheckBody(b:unknown):b is Record<string,unknown> {
  return plainKeys(b,['targetPersonId','expectedCaseVersion','expectedNodeRevision','expectedScenePackageVersion','response'])
    && canonicalUuid(b.targetPersonId) && baselineVersion(b.expectedCaseVersion) && (b.expectedNodeRevision===0||baselineVersion(b.expectedNodeRevision))
    && b.expectedScenePackageVersion==='v1' && plainKeys(b.response,['action',...reservedRecheck]) && b.response.action===recheckAction
    && canonicalUuid(b.response.expectedFormulationId) && baselineVersion(b.response.expectedFormulationVersion)
    && (b.response.manualReviewAction==='RECHECK_CURRENT_BASIS'||b.response.manualReviewAction==='REVIEW_SEPARATELY');
}
function commandHeaders(raw:unknown,sent:Record<string,string>) {
  const keys=actualHeaderValues(sent,'idempotency-key');
  return sameHeader(raw,sent,'idempotency-key') && keys.length===1 && typeof keys[0]==='string' && keys[0].length>=8 && keys[0].length<=128
    && isJsonMediaType(sent);
}
export function validBoundRequest(path:string,method:string,params:unknown,query:unknown,body:unknown,
  rawHeaders:unknown,init:MemberRequestContext,current:boolean):boolean {
  if ((path===sceneRead || path===goalsRead) && method==='get') {
    const r=resourceAt(init.url,path);
    if (!r || !plainKeys(params,['id']) || params.id!==r.params.id || typeof params.id!=='string'
      || !(path===sceneRead ? UUID.test(params.id) : canonicalUuid(params.id)) ||
      !sameRawQuery(query,r.q) || body!==undefined || init.data!==undefined || actualHeaderValues(init.header,'transfer-encoding').length) return false;
    const lengths=actualHeaderValues(init.header,'content-length');
    if (lengths.length && !(lengths.length===1 && lengths[0]==='0')) return false;
    if (path===sceneRead) return selectedRead(path,init.url)!==false;
    const branch=goalBranch(r.q);
    return !!branch && (branch==='default' || (isObject(query) &&
      baselineVersion(query[branch==='observation'?'observationForGoalVersion':'baselineForGoalVersion'])));
  }
  if (path===sceneResponse && method==='post') {
    const sent=baselineSentBody(init.data), recheck=recheckIntent(body)||recheckIntent(sent);
    const r=resourceAt(init.url,path);
    if (!recheck) return !(r && r.params.nodeCode==='01003' && [body,sent].some(b=>isObject(b)&&isObject(b.response)&&'action' in b.response));
    return !!r && plainKeys(params,['id','nodeCode']) && typeof params.id==='string' && UUID.test(params.id) && params.id===r.params.id &&
      params.nodeCode==='01003' && r.params.nodeCode==='01003' && query===undefined && exactKeys(r.q,[])
      && commandHeaders(rawHeaders,init.header) && recheckBody(body) && recheckBody(sent) && equalJson(body,sent);
  }
  if (path!==caseMessagesPath || method!=='post') return !current;
  const sent=baselineSentBody(init.data);
  if (!current) return !(isObject(sent)&&sent.mode===currentObservation) && !(isObject(body)&&body.mode===currentObservation);
  const tag=actualHeaderValues(init.header,'if-match');
  return plainKeys(params,['id']) && canonicalUuid(params.id) && baselineResource(path,init.url)===params.id && query===undefined
    && commandHeaders(rawHeaders,init.header) && sameHeader(rawHeaders,init.header,'if-match')
    && currentBody(body) && currentBody(sent) && equalJson(body,sent)
    && tag.length===1 && tag[0]==='"case-v'+sent.expectedCaseVersion+'"';
}

export function decodeResponse(
  path: string,
  method: string,
  status: number,
  body: unknown,
  headers?: Record<string, unknown>,
  requestUrl?: string,
  requestBody?: string,
  exportVersion = false,
  ifMatch?: string,
): ParsedResponse {
  const schema = operationResponses[path]?.[method]?.[status];
  if (schema === undefined) return { kind: 'invalid' };
  // Both official current-entry reads require the existing exact private/no-store
  // semantics on success and on every declared error, before releasing any body.
  if (method === 'get' && (path === '/api/v1/cases/{id}/digital-use/roleplays/entry'
    || path === '/api/v1/cases/{id}/digital-use/review-entry/{nodeCode}') && !exactPrivateNoStore(headers)) return { kind: 'invalid' };

  let payload: unknown;
  let requiresCaseTag = false;
  if (schema === null) {
    if (body !== '' && body !== undefined) return { kind: 'invalid' };
  } else {
    try {
      if (!isJsonMediaType(headers)) return { kind: 'invalid' };
      payload = typeof body === 'string' ? JSON.parse(body) : body;
      if (!matchesSchema(payload, schema)) return { kind: 'invalid' };
      if (path===goalsRead && method==='get' && status===200) {
        const r=resourceAt(requestUrl,path);
        if (!r || !r.params.id || !outcomeNoStore(headers) || !goalMatches(payload,r.params.id,r.q)) return {kind:'invalid'};
      }
      if (path===sceneResponse && method==='post' && requestBody!==undefined) {
        const sent=baselineSentBody(requestBody);
        if (recheckIntent(sent)) {
          const r=resourceAt(requestUrl,path);
          // Authentication can fail before the handler classifies a submission.
          if (!r || r.params.nodeCode!=='01003' || !recheckBody(sent) ||
            ((status!==401 || baselineHeader(headers,'cache-control')) && !exactPrivateNoStore(headers))) return {kind:'invalid'};
          if (status===200 && (!isObject(payload) || !sameId(payload.caseId,r.params.id)
            || !sameId(payload.targetPersonId,sent.targetPersonId) || Number(payload.caseVersion)<Number(sent.expectedCaseVersion))) return {kind:'invalid'};
        }
      }
      if (path===firstGoalBaselineReceiptPath && method==='get') {
        const id=baselineResource(path,requestUrl);
        if (!id || requestBody!==undefined || !baselineNoStore(headers)) return {kind:'invalid'};
        if (status===200) {
          if (!UUID.test(id) || id.length!==36 || !isObject(payload) || baselineHeader(headers,'etag')) return {kind:'invalid'};
          if (payload.state==='AVAILABLE') {
            if (!exactOutcomeKeys(payload,['state','caseId','caseVersion','formulationId','formulationVersion','messageId','recordedAt','content'])
              || typeof payload.caseId!=='string' || payload.caseId.toLowerCase()!==id.toLowerCase()
              || !baselineContent(payload.content)) return {kind:'invalid'};
          } else if (payload.state!=='UNAVAILABLE' || !exactOutcomeKeys(payload,['state'])) return {kind:'invalid'};
        }
      }
      if (path===caseMessagesPath && method==='post' && status===201 && requestBody!==undefined) {
        const sent=baselineSentBody(requestBody);
        if (isObject(sent) && (sent.mode===firstGoalBaselineMode || sent.mode===currentObservation)) {
          const id=baselineResource(path,requestUrl);
          if (!id || id.length!==36 || !UUID.test(id) || !(sent.mode===currentObservation?currentBody(sent):baselineBody(sent))
            || !exactOutcomeKeys(payload,['id','caseId','recordedAt']) || typeof payload.caseId!=='string'
            || payload.caseId.toLowerCase()!==id.toLowerCase() || !baselineNoStore(headers)
            || baselineHeader(headers,'location')) return {kind:'invalid'};
        }
      }
      if (path === '/api/v1/cases/{id}/reviews' && method === 'post' && status === 200 && isObject(payload)) {
        const sent: unknown = requestBody && JSON.parse(requestBody);
        if (payload.operation === recordObservation || hasOwn(payload, 'enteredAt')
          || (isObject(sent) && (sent.operation === recordObservation || sent.operation === enterMaintenance))) {
          if (!matchesProtectionReceipt(sent, payload, requestUrl, ifMatch)) return { kind: 'invalid' };
          requiresCaseTag = true;
        }
      }
      if ((path === consentsPath || path === revokeConsentPath) && (status === 200 || status === 201)) {
        if (!isObject(payload) || !(method === 'get' ? matchesConsentRead(payload, requestUrl)
          : matchesConsentWrite(path, payload, requestBody))) return { kind: 'invalid' };
      }
      if (path === dataRequestsPath && method === 'post' && (status === 200 || status === 201)) {
        // Bind the receipt to what was sent, not a possibly edited draft.
        const sent: unknown = requestBody && JSON.parse(requestBody);
        if (!isObject(sent) || !isObject(payload) || sent.type !== payload.type) return { kind: 'invalid' };
      }
    } catch {
      return { kind: 'invalid' };
    }
  }
  if (path===staffDataRequestListPath && method==='get') {
    const context=staffDataRequestListContext(requestUrl);
    if (!context || (context.verified && (requestBody!==undefined || !exactPrivateNoStore(headers)))) return {kind:'invalid'};
    if (status===200) {
      // The real generated anyOf deliberately allows two empty page shapes. Pick
      // the branch from validated REQUEST intent, never from payload heuristics.
      const branches=schema===null ? undefined : responseSchemas[schema]?.anyOf;
      if (branches?.length!==2 || !matchesSchema(payload,branches[context.verified ? 1 : 0])
        || (context.verified && !verifiedProcessingPage(payload))) return {kind:'invalid'};
      return {kind:'data',status,data:payload,error:undefined};
    }
    return {kind:'http',status,data:undefined,error:payload};
  }
  if (path === tasksPath && method === 'get') {
    const selected = requestsClosedExecutionReference(requestUrl);
    const received = status === 200 && isObject(payload) && payload.view === closedExecutionReferenceView;
    if (selected && (!closedExecutionReferenceCase(requestUrl) || requestBody !== undefined)) return { kind: 'invalid' };
    if (status === 200 && (selected || received)) {
      // The third view can never be consumed as the existing task collection.
      // Real declared errors still take the original HTTP-error path below.
      if (!selected || !validClosedReferenceResponse(payload, headers)) return { kind: 'invalid' };
      return { kind: 'data', status, data: payload, error: undefined };
    }
  }
  if (path === staffCapabilityTargetsPath && method === 'get'
    && (!staffCapabilityTargetsUrl(requestUrl) || requestBody !== undefined || !exactPrivateNoStore(headers))) {
    return {kind:'invalid'};
  }
  if (path === staffReleasedVersionsPath && method === 'get'
    && (!releasedVersionsContext(requestUrl) || requestBody !== undefined || !exactPrivateNoStore(headers)
      || Object.keys(headers ?? {}).some(name => name.toLowerCase() === 'etag'))) return {kind:'invalid'};
  if (path === staffCurrentHoldPath && method === 'get'
    && (!staffCurrentHoldResource(requestUrl) || requestBody !== undefined || !exactPrivateNoStore(headers)
      || Object.keys(headers ?? {}).some(name => name.toLowerCase() === 'etag'))) return {kind:'invalid'};
  if (method === 'get') {
    const pending = currentPendingResource(path, requestUrl);
    if (pending === false || (pending && requestBody !== undefined)) return {kind:'invalid'};
    if (pending && status === 200) return pendingSuccess(pending, payload, headers);
    // Valid pending HTTP errors keep the prior declared error semantics; only
    // non-pending requests enter the original DRAFT/default resource guard.
    const draft = pending === undefined ? currentDraftResource(path, requestUrl) : undefined;
    if (draft === false || (draft && requestBody !== undefined)) return {kind:'invalid'};
    if (draft && status === 200) {
      const cache = Object.entries(headers ?? {}).filter(([name])=>name.toLowerCase()==='cache-control');
      if (cache.length !== 1 || typeof cache[0]?.[1] !== 'string'
        || cache[0][1].trim().toLowerCase() !== 'no-store' || !isObject(payload)) return {kind:'invalid'};
      if (draft.locator) {
        // The authoritative Case version accompanies BOTH exact locator states.
        if (payload.state === 'AVAILABLE' && String(payload.caseId).toLowerCase() !== draft.id) return {kind:'invalid'};
        requiresCaseTag = true;
      } else if (String(payload.id).toLowerCase() !== draft.id || payload.status !== 'DRAFT' || payload.confirmation !== null) {
        return {kind:'invalid'};
      }
    }
    const q = selectedRead(path, requestUrl);
    if (q === false) return {kind:'invalid'};
    if (q) {
      const scoped=q.scopeKind===exportScope;
      if (path===sceneRead && q.view && !exactPrivateNoStore(headers)) return {kind:'invalid'};
      const secret = scoped || q.view===recheckView || q.view==='A2001_AFTER_ADVICE'
        || (status === 200 && q.view==='HISTORICAL_PRIMARY');
      const noStore = secret || q.view==='CONTACT_SELECTION' || (status===200 && q.view==='CURRENT_RESUMED_RETURN');
      if (noStore && !cacheProtected(headers, secret)) return {kind:'invalid'};
      const outcomeCase = path===referralRead && q.view==='OUTCOME_SELECTION' ? outcomeSelectionCase(requestUrl) : undefined;
      if (path===referralRead && q.view==='OUTCOME_SELECTION'
        && (!outcomeCase || requestBody!==undefined || !outcomeNoStore(headers))) return {kind:'invalid'};
      // The new read explicitly promises Cache-Control: no-store for every declared response.
      if (path===recurrenceRead) {
        const cache = Object.entries(headers ?? {}).filter(([name])=>name.toLowerCase()==='cache-control');
        if (cache.length!==1 || typeof cache[0]?.[1]!=='string' || cache[0][1].trim().toLowerCase()!=='no-store')
          return {kind:'invalid'};
      }
      if (status === 200) {
        if (!isObject(payload)) return {kind:'invalid'};
        const resource = requestUrl?.split('?')[0];
        if (path===sceneRead || path===primaryRead) {
          const ordinary=path===sceneRead ? payload.sceneCode==='DIGITAL_USE' && Array.isArray(payload.nodes)
            : hasOwn(payload,'caseVersion') && hasOwn(payload,'current');
          if (Boolean(q.view)===ordinary) return {kind:'invalid'};
          if (path===sceneRead) {
            const r=resourceAt(requestUrl,path);
            if (!r || (payload.status!=='UNAVAILABLE' && !sameId(payload.caseId,r.params.id))) return {kind:'invalid'};
            if (q.view && payload.status!=='UNAVAILABLE' &&
              (q.view==='A2001_AFTER_ADVICE' ? !hasOwn(payload,'allowedChoices') : !hasOwn(payload,'manualReview'))) return {kind:'invalid'};
          }
        } else if (path===referralRead) {
          if (q.view==='OUTCOME_SELECTION') {
            if (!outcomeCase || !matchesOutcomeSelection(payload,outcomeCase)) return {kind:'invalid'};
          } else {
            const selection=q.view==='CONTACT_SELECTION';
            if (!Array.isArray(payload.items) || !payload.items.every(row=>isObject(row)
              && (selection ? hasOwn(row,'serviceLabel') && hasOwn(row,'contactEvents') : hasOwn(row,'recordedAt')))
              || (resource && !resource.toLowerCase().endsWith('/cases/'+String(payload.caseId).toLowerCase()+'/referrals'))) return {kind:'invalid'};
          }
        } else if (path===mePath && q.view==='DATA_REQUEST_RECEIPTS') {
          if ((hasOwn(payload,'account') && hasOwn(payload,'person'))===scoped) return {kind:'invalid'};
        } else if (path===ownDataRequestPath) {
          if (hasOwn(payload,'availability')!==scoped || (scoped
            && !resource?.toLowerCase().endsWith('/data-requests/'+String(payload.id).toLowerCase()))) return {kind:'invalid'};
        }
      }
    }
  }
  if (path === '/api/v1/data-requests/{id}/download' && status === 200) {
    const single = (name: string) => {
      const values = Object.entries(headers ?? {}).filter(([key]) => key.toLowerCase() === name);
      return values.length === 1 && typeof values[0]?.[1] === 'string' ? values[0][1].trim() : '';
    };
    const directives = single('cache-control').toLowerCase().split(',').map(item => item.trim());
    if (!directives.includes('private') || !directives.includes('no-store') || directives.includes('public')
      || single('content-disposition') !== 'attachment; filename="confirmed-return.json"') return { kind: 'invalid' };
  }
  if (path === '/api/v1/cases/{id}/scene/nodes/{nodeCode}' && method === 'get' && status === 200) {
    if (!isObject(payload)) return { kind: 'invalid' };
    const [resource, query] = (requestUrl ?? '').split('?');
    if (hasOwn(payload, 'contractVersionId')) {
      const fields = query?.split('&');
      const cache = Object.entries(headers ?? {}).filter(([name]) => name.toLowerCase() === 'cache-control');
      if (!resource?.endsWith('/scene/nodes/A4011') || fields?.length !== 3
        || !fields.includes('view=OWN_EXECUTION_FEEDBACK')
        || !fields.includes(`contractVersionId=${payload.contractVersionId}`)
        || !fields.includes(`contractVersion=${payload.contractVersion}`)
        || cache.length !== 1 || typeof cache[0]?.[1] !== 'string'
        || !/^private,\s*no-store$/i.test(cache[0][1].trim())) return { kind: 'invalid' };
    } else if (query) return { kind: 'invalid' };
  }
  let caseEtag: string | undefined;
  let exposesCaseEtag = false;
  if (path === '/api/v1/cases/{id}/reviews' && method === 'get' && status === 200) {
    if (!isObject(payload)) return { kind: 'invalid' };
    const fields = requestUrl?.split('?')[1]?.split('&') ?? [];
    const view = fields.find(field => field.startsWith('view='))?.slice(5);
    const plan = fields.find(field => field.startsWith('planVersionId='))?.slice(14);
    if (fields.length !== Number(Boolean(view)) + Number(Boolean(plan))) return { kind: 'invalid' };
    if (view === observationView) {
      if (plan || payload.view !== view || (payload.state === 'AVAILABLE'
        && !requestUrl?.endsWith('/cases/' + payload.caseId + '/reviews?view=' + observationView))) return { kind: 'invalid' };
      requiresCaseTag = true;
    } else if (view === 'MAINTENANCE') {
      if (!plan || !hasOwn(payload, 'enteredAt') || payload.planVersionId !== plan) return { kind: 'invalid' };
      exposesCaseEtag = true;
    } else if (view === 'WAIT_FOR_OWN_OBSERVATION' || view === 'VOLUNTARY_PAUSE') {
      if (payload.view !== view || (view === 'WAIT_FOR_OWN_OBSERVATION' && plan)) return { kind: 'invalid' };
      exposesCaseEtag = view === 'WAIT_FOR_OWN_OBSERVATION';
    } else {
      if ((view && view !== 'FULL_HISTORY') || !hasOwn(payload, 'items') || (plan && payload.planVersionId !== plan)) {
        return { kind: 'invalid' };
      }
      exposesCaseEtag = view === 'FULL_HISTORY' && !plan;
    }
  }
  if ((path === followupsPath || path === tasksPath) && method === 'get' && status === 200 && requestUrl) {
    const requestedView = /[?&]view=([^&]*)/.exec(requestUrl)?.[1];
    const exactPlanRequested = /[?&]planVersionId=/.test(requestUrl);
    if (Boolean(requestedView) === exactPlanRequested
      || (requestedView && (!isObject(payload) || payload.view !== requestedView))
      || (exactPlanRequested && (!isObject(payload) || hasOwn(payload, 'view') || !hasOwn(payload, 'items')))) {
      return { kind: 'invalid' };
    }
    exposesCaseEtag = requestedView === 'CURRENT_CAREGIVER_PLAN'
      || requestedView === 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY'
      || (exportVersion && requestedView === 'CURRENT_CONFIRMED_RETURN');
  }
  if (exposesCaseEtag || requiresCaseTag) {
    const etags = Object.entries(headers ?? {}).filter(([name]) => name.toLowerCase() === 'etag');
    const etag = etags[0]?.[1];
    if (etags.length === 1 && typeof etag === 'string' && strongCaseTag.test(etag)) {
      caseEtag = etag;
    }
    if (requiresCaseTag && (!caseEtag || !isObject(payload)
      || (hasOwn(payload, 'caseVersion') && caseEtag !== '"case-v' + payload.caseVersion + '"'))) return { kind: 'invalid' };
  }
  if (path === mePath && method === 'get') {
    const receiptsRequested = /[?&]view=DATA_REQUEST_RECEIPTS(?:&|$)/.test(requestUrl ?? '');
    const sourcesRequested = /[?&]view=DATA_REQUEST_A2001_SOURCE_CHOICES(?:&|$)/.test(requestUrl ?? '');
    if ((status === 200 && (!isObject(payload) || hasOwn(payload, 'dataRequestReceipts') !== receiptsRequested
      || hasOwn(payload, 'dataRequestSourceChoices') !== sourcesRequested))
      || (!sourcesRequested && (status === 404 || status === 409))
      || (!sourcesRequested && !receiptsRequested && (status === 403 || status === 422))) return { kind: 'invalid' };
  }
  if (path === ownDataRequestPath && method === 'get' && status === 200) {
    const claimRequested = /[?&]view=SCOPE_REVIEW_CLAIM(?:&|$)/.test(requestUrl ?? '');
    if (!isObject(payload) || hasOwn(payload, 'scopeReviewClaim') !== claimRequested) return { kind: 'invalid' };
    if (hasOwn(payload, 'verifiedAt')) return { kind: 'progress', status, data: payload, error: undefined };
  }
  return status >= 200 && status < 300
    ? { kind: 'data', status, data: payload, error: undefined, ...(caseEtag === undefined ? {} : { caseEtag }) }
    : { kind: 'http', status, data: undefined, error: payload };
}
