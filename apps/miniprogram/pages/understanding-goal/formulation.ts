import type { components } from '../../../../packages/generated/openapi';
import { createJourney } from '../family-entry/journey';
import type { CaseLocator, PresentedUnderstanding } from '../family-entry/journey';
import type { Transport, TransportSignal } from '../../transport/index';
import type { UnderstandingGoalContext } from './goal';

type Formulation = components['schemas']['ProblemFormulation'];
type ResponseBasis = { id: string; version: number; caseVersion: number };
type AiFragments = Partial<Record<Fragment, 'LABEL_REQUIRED' | 'AI_GENERATED'>>;
type Fragment = 'primary' | `factor.${number}` | `alternative.${number}`;
export type FormulationContext = UnderstandingGoalContext & {
  sourceDisclosure?: { caseId: string; caseVersion: number; formulationId: string; formulationVersion: number;
    aiFragments: Readonly<AiFragments> } };

type Disclosure = NonNullable<FormulationContext['sourceDisclosure']>;
const pendingCorrectionSource = new WeakMap<FormulationContext, ResponseBasis & { caseId: string }>();
const pendingCorrectionNotice = '暂时无法核实更正是否已记录。';
const settledCorrectionSource = new WeakMap<FormulationContext, Disclosure>();

function fragments(context: FormulationContext, formulation: Formulation, caseVersion: number): Readonly<AiFragments> {
  const matching = (source: Disclosure | undefined) => source?.caseId === formulation.caseId && source.caseVersion === caseVersion
    && source.formulationId === formulation.id && source.formulationVersion === formulation.version ? source.aiFragments : {};
  return { ...matching(settledCorrectionSource.get(context)), ...matching(context.sourceDisclosure) };
}

function sameEvidenceText(left: Formulation['primaryProblem'], right: Formulation['primaryProblem'] | undefined): boolean {
  return !!right && left.text === right.text && left.evidenceRefs.length === right.evidenceRefs.length
    && left.evidenceRefs.every((ref, index) => ref.type === right.evidenceRefs[index]?.type && ref.id === right.evidenceRefs[index]?.id);
}

function carryUnchanged(
  context: FormulationContext, before: Formulation, version: number, saved: Formulation,
  verified: Formulation, newCaseVersion: number, changedIndex: number,
): void {
  const old = fragments(context, before, version);
  const aiFragments: AiFragments = {};
  if (old.primary && sameEvidenceText(before.primaryProblem, saved.primaryProblem)
    && sameEvidenceText(before.primaryProblem, verified.primaryProblem)) aiFragments.primary = old.primary;
  before.keyFactors.forEach((factor, index) => {
    const key = `factor.${index}` as const;
    if (old[key] && sameEvidenceText(factor, saved.keyFactors[index]) && sameEvidenceText(factor, verified.keyFactors[index])) {
      aiFragments[key] = old[key];
    }
  });
  before.alternativeExplanations.forEach((item, index) => {
    const key = `alternative.${index}` as const;
    if (index !== changedIndex && old[key] && item.text === saved.alternativeExplanations[index]?.text
      && item.text === verified.alternativeExplanations[index]?.text) aiFragments[key] = old[key];
  });
  if (Object.keys(aiFragments).length) settledCorrectionSource.set(context, {
    caseId: verified.caseId, caseVersion: newCaseVersion, formulationId: verified.id, formulationVersion: verified.version, aiFragments,
  });
}

const correctionLabels = {
  alternativeExplanations: '可能的解释', sceneFit: '适用情况',
  reassessmentConditions: '何时重新评估', exitConditions: '何时结束',
} as const;
type CorrectionField = keyof typeof correctionLabels;
type CorrectionItem = { field: CorrectionField; index: number; text: string };
type CorrectionBasis = ResponseBasis & { items: CorrectionItem[] };

function correctionItems(formulation: Formulation): CorrectionItem[] {
  return [
    ...(['alternativeExplanations', 'reassessmentConditions', 'exitConditions'] as const).flatMap(field =>
      formulation[field].map(({ text }, index) => ({ field, index, text }))),
    ...(formulation.sceneFit.trim() ? [{ field: 'sceneFit' as const, index: 0, text: formulation.sceneFit }] : []),
  ];
}
type Field = { key: number; label: string; text: string; aiGenerated?: boolean };
export type FormulationView = { kind: 'unavailable' } | {
  kind: 'present'; version: number; status: string; needsReview: boolean;
  primaryProblem: string; primaryAiGenerated: boolean; evidenceTypes: string; fields: Field[]; canDispute: boolean; canConfirm: boolean; correctableItems: { position: number; label: string; text: string }[];
};
type Snapshot = { view: FormulationView; notice?: string; basis?: ResponseBasis; correction?: CorrectionBasis };
type Readback = Snapshot & { notice: string; goalsReady?: true };
type Decision = 'confirm' | 'dispute';
const responseActions = {
  confirm: { path: '/api/v1/cases/{id}/problem-formulations/{version}/confirm',
    response: 'CONFIRM', status: 'CONFIRMED' },
  dispute: { path: '/api/v1/cases/{id}/problem-formulations/{version}/dispute',
    response: 'DISPUTE', status: 'DISPUTED' },
} as const;

const unavailable = { kind: 'unavailable' } as const;
const hidden = { view: unavailable };
const labels = { PRESENTED: '待家长查看', CONFIRMED: '已确认', DISPUTED: '已提出异议' };
const unknownLabels: Record<Formulation['unknowns'][number]['state'], string> = {
  UNKNOWN: '情况不明',
  NOT_COLLECTED: '尚未收集',
  DECLINED: '此前未提供',
  NOT_APPLICABLE: '不适用',
};
const evidenceLabels = { DIALOGUE_MESSAGE: '对话记录', ASSERTION: '陈述记录', OBSERVATION: '观察记录' };

async function readExact(
  transport: Transport, context: FormulationContext, locator: CaseLocator, signal: TransportSignal,
  presented?: PresentedUnderstanding, requireSameVersion = false,
): Promise<{ snapshot: Snapshot; formulation?: Formulation; caseVersion?: number; mayReview?: boolean; inGoals?: boolean }> {
  if (signal.cancelled) return { snapshot: hidden };
  const current = await createJourney(transport).readAuthorisedCurrent(context, signal, context.readOnly !== true);
  if (current.kind !== 'current' || current.caseId !== locator.caseId || current.version < locator.version
    || (requireSameVersion && current.version !== locator.version)
    || current.status === 'SAFETY_HOLD' || signal.cancelled) return { snapshot: hidden };
  if (presented && (current.version !== locator.version || current.status !== 'OPEN'
    || current.phase !== 'PROBLEM_FORMULATION')) return { snapshot: hidden };
  const response = await transport.request('/api/v1/cases/{id}/problem-formulations/current', 'get', {
    bearerToken: context.bearerToken, pathParams: { id: current.caseId }, signal,
  });
  if (response.kind !== 'data' || response.data.caseVersion !== current.version || signal.cancelled) return { snapshot: hidden };
  const formulation = response.data.current;
  if (!formulation || formulation.caseId !== current.caseId
    || formulation.status === 'DRAFT' || formulation.status === 'SUPERSEDED') return { snapshot: hidden };

  if (presented && (formulation.id !== presented.id || formulation.version !== presented.version
    || formulation.status !== 'PRESENTED' || formulation.reviewState !== 'CURRENT')) return { snapshot: hidden };
  const mayReview = context.readOnly !== true && current.status === 'OPEN' && current.phase === 'PROBLEM_FORMULATION'
    && formulation.reviewState === 'CURRENT';
  return { formulation, caseVersion: current.version, mayReview, inGoals: current.status === 'OPEN'
    && current.phase === 'GOALS', snapshot: projectFormulation(context, formulation, current.version, mayReview) };
}

function projectFormulation(context: FormulationContext, formulation: Formulation, caseVersion: number, mayReview: boolean): Snapshot {
  if (formulation.status === 'DRAFT' || formulation.status === 'SUPERSEDED') return hidden;
  const provenance = fragments(context, formulation, caseVersion);
  const pending = pendingCorrectionSource.get(context);
  if (pending?.caseId === formulation.caseId
    && (pending.id !== formulation.id || pending.version !== formulation.version || pending.caseVersion !== caseVersion)) {
    return { ...hidden, notice: pendingCorrectionNotice };
  }
  const primaryReadable = !!formulation.primaryProblem.text.trim() && provenance.primary !== 'LABEL_REQUIRED';
  const visibleFactors = formulation.keyFactors.flatMap((factor, index) => provenance[`factor.${index}`] === 'LABEL_REQUIRED' ? []
    : [{ label: '关键因素', text: factor.text, aiGenerated: provenance[`factor.${index}`] === 'AI_GENERATED' }]);
  const corrections = formulation.alternativeExplanations.flatMap((item, index) => item.text.trim()
    && provenance[`alternative.${index}`] !== 'LABEL_REQUIRED' ? [{ index, text: item.text }] : []);
  const fields = [
    ...visibleFactors,
    { label: '适用情况', text: formulation.sceneFit },
    ...formulation.unknowns.map(item => ({ label: '资料状态', text: item.topic + '：' + unknownLabels[item.state] })),
    ...formulation.conflicts.flatMap(item => item && typeof item === 'object'
      && 'topic' in item && typeof item.topic === 'string'
      ? [{ label: '资料不一致', text: item.topic }] : []),
    ...corrections.map(item => ({ label: '其他可能的解释', text: item.text,
      aiGenerated: provenance[`alternative.${item.index}`] === 'AI_GENERATED' })),
    ...formulation.reassessmentConditions.map(item => ({ label: '何时重新评估', text: item.text })),
    ...formulation.exitConditions.map(item => ({ label: '何时结束', text: item.text })),
  ].filter(field => field.text.trim()).map((field, key) => ({ ...field, key }));
  const evidenceRefs = [...formulation.evidenceRefs, ...formulation.primaryProblem.evidenceRefs,
    ...formulation.keyFactors.flatMap(factor => factor.evidenceRefs)];
  const coreReadable = primaryReadable && visibleFactors.length === formulation.keyFactors.length
    && visibleFactors.every(factor => factor.text.trim());
  const mayRespond = mayReview && formulation.status === 'PRESENTED';
  const correctableItems = mayReview
    && (formulation.status === 'PRESENTED' || formulation.status === 'DISPUTED')
    ? correctionItems(formulation).filter(item => item.field !== 'alternativeExplanations'
      || provenance[`alternative.${item.index}`] !== 'LABEL_REQUIRED') : [];
  const responseBasis = { id: formulation.id, version: formulation.version, caseVersion };
  const canDispute = mayRespond;
  const canConfirm = mayRespond && coreReadable;
  return {
    view: {
      kind: 'present', version: formulation.version, status: labels[formulation.status],
      needsReview: formulation.reviewState === 'NEEDS_REVIEW', primaryProblem: primaryReadable ? formulation.primaryProblem.text : '',
      primaryAiGenerated: provenance.primary === 'AI_GENERATED',
      evidenceTypes: [...new Set(evidenceRefs.map(ref => evidenceLabels[ref.type]))].join('、'),
      fields, canDispute, canConfirm,
      correctableItems: correctableItems.map(({ field, text }, position) => ({ position, label: correctionLabels[field], text })),
    },
    ...(canDispute || canConfirm ? { basis: responseBasis } : {}),
    ...(correctableItems.length ? { correction: { ...responseBasis, items: correctableItems } } : {}),
  };
}

export async function readPanelFormulation(
  transport: Transport, context: FormulationContext, locator: CaseLocator, signal: TransportSignal,
  presented: PresentedUnderstanding | undefined, retry: boolean,
): Promise<{ snapshot: Snapshot; temporary: boolean }> {
  // Journey also uses unknown for ambiguous identity. Observe only this round's actual result.
  let temporary = false;
  const request = new Proxy(transport.request, {
    async apply(target, _receiver, args: Parameters<Transport['request']>) {
      const result = await target.apply(transport, args);
      temporary = result.kind === 'network' || result.kind === 'timeout'
        || (result.kind === 'http' && result.status >= 500 && result.status < 600);
      return result;
    },
  });
  const { snapshot } = await readExact({ request }, context, locator, signal, presented, retry);
  return { snapshot, temporary: temporary && !signal.cancelled };
}

export async function readProblemFormulation(
  transport: Transport, context: FormulationContext, locator: CaseLocator, signal: TransportSignal,
  presented?: PresentedUnderstanding,
): Promise<Snapshot> {
  return (await readExact(transport, context, locator, signal, presented)).snapshot;
}

function ownResponse(
  action: typeof responseActions[Decision],
  row: Formulation | null | undefined,
  displayed: ResponseBasis,
  personId: string,
  note: string,
) {
  const response = row?.userResponse;
  return row?.id === displayed.id && row.version === displayed.version && row.status === action.status
    && response?.kind === action.response && response.actorPersonId === personId && (response.note ?? '') === note
    && (action.response !== 'CONFIRM' || (row.confirmedBy === personId && row.confirmedAt === response.respondedAt))
    ? response : undefined;
}

export async function respondToDisplayedFormulation(
  decision: Decision, transport: Transport, context: FormulationContext, locator: CaseLocator,
  displayed: ResponseBasis, note: string, key: string, signal: TransportSignal,
): Promise<Readback> {
  const action = responseActions[decision];
  if (context.readOnly === true || !/^[a-f0-9]{32}$/.test(key)) {
    return { ...hidden, notice: '暂时无法查看或提交这版理解。' };
  }
  const latest = await readProblemFormulation(transport, context, locator, signal);
  const basis = latest.basis;
  if (latest.view.kind !== 'present' || (decision === 'confirm' ? !latest.view.canConfirm : !latest.view.canDispute)
    || !basis || displayed.id !== basis.id || displayed.version !== basis.version || displayed.caseVersion !== basis.caseVersion) {
    return { ...latest, notice: '问题理解已变化，请核对当前版本。' };
  }
  const trimmedNote = note.trim();
  const result = await transport.request(action.path, 'post', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId, version: basis.version },
    header: { 'If-Match': `"case-v${basis.caseVersion}"`, 'Idempotency-Key': key },
    body: trimmedNote ? { note: trimmedNote } : {},
  });
  if (signal.cancelled) return { ...hidden, notice: '' };
  if (result.kind === 'http' && (result.status === 401 || result.status === 404)) {
    return { ...hidden, notice: '暂时无法查看或提交这版理解。' };
  }
  const reread = await readExact(transport, context, {
    caseId: locator.caseId, version: result.kind === 'data' ? result.data.caseVersion : basis.caseVersion,
  }, signal);
  const written = result.kind === 'data' && result.data.caseVersion === basis.caseVersion + 1
    && result.data.current?.caseId === locator.caseId
    ? ownResponse(action, result.data.current, basis, context.personId, trimmedNote) : undefined;
  const verified = ownResponse(action, reread.formulation, basis, context.personId, trimmedNote);
  if (written && result.kind === 'data' && reread.caseVersion === result.data.caseVersion
    && verified?.respondedAt === written.respondedAt) {
    if (decision === 'dispute') return { ...reread.snapshot, notice: `已记录你对第 ${basis.version} 版提出的异议。` };
    if (reread.inGoals) return {
      ...reread.snapshot, notice: `已确认第 ${basis.version} 版理解，当前已进入目标阶段。`, goalsReady: true,
    };
  }
  const notice = result.kind === 'http' && result.status === 409 ? '问题理解已变化，请核对当前版本。'
    : decision === 'confirm' ? '暂时无法核实确认及目标阶段是否已更新。' : '暂时无法核实异议是否已记录。';
  return { ...reread.snapshot, notice };
}

export function disputeDisplayedFormulation(
  transport: Transport, context: FormulationContext, locator: CaseLocator, displayed: ResponseBasis,
  note: string, key: string, signal: TransportSignal,
): Promise<Readback> {
  return respondToDisplayedFormulation('dispute', transport, context, locator, displayed, note, key, signal);
}

export async function correctDisplayedField(
  transport: Transport, context: FormulationContext, locator: CaseLocator, displayed: CorrectionBasis,
  selected: number, replacement: string, key: string, signal: TransportSignal,
): Promise<Readback> {
  if (context.readOnly === true || !/^[a-f0-9]{32}$/.test(key)) {
    return { ...hidden, notice: '暂时无法查看或提交这版理解。' };
  }
  const originalRead = await readExact(transport, context, locator, signal);
  const before = originalRead.snapshot;
  const originalFormulation = originalRead.formulation;
  const current = before.correction;
  if (!originalFormulation || !current || current.id !== displayed.id || current.version !== displayed.version
    || current.caseVersion !== displayed.caseVersion || !sameCorrectionItems(current.items, displayed.items)) {
    return { ...before, notice: '问题理解已变化，请核对当前版本。' };
  }
  const text = replacement.trim();
  const original = current.items[selected];
  if (!Number.isInteger(selected) || !original || !text || original.text.trim() === text) {
    return { ...before, notice: '请填写与原文字不同的内容。' };
  }
  const corrected = correctionItems(originalFormulation).map(item =>
    item.field === original.field && item.index === original.index ? { ...item, text } : item);
  const changes: components['schemas']['ProblemFormulationContentChanges'] = original.field === 'sceneFit'
    ? { sceneFit: text }
    : { [original.field]: corrected.filter(item => item.field === original.field).map(({ text }) => ({ text })) };
  const updated = await transport.request('/api/v1/cases/{id}/problem-formulations/{version}/corrections', 'post', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId, version: current.version },
    header: { 'If-Match': `"case-v${current.caseVersion}"`, 'Idempotency-Key': key },
    body: { changes },
  });
  if (signal.cancelled) return { ...hidden, notice: '' };
  if (updated.kind === 'http' && (updated.status === 401 || updated.status === 404)) {
    return { ...hidden, notice: '暂时无法查看或提交这版理解。' };
  }
  const reread = await readExact(transport, context, {
    caseId: locator.caseId, version: updated.kind === 'data' ? updated.data.caseVersion : current.caseVersion,
  }, signal);
  const saved = updated.kind === 'data' && updated.status === 201 && updated.data.caseVersion === current.caseVersion + 1
    ? updated.data.current : null;
  const verified = reread.formulation;
  if (signal.cancelled) return { ...hidden, notice: '' };
  if (saved && updated.kind === 'data' && reread.caseVersion === updated.data.caseVersion && verified?.id === saved.id && saved.id !== current.id &&
    [saved, verified].every(row => row.caseId === locator.caseId && row.version === current.version + 1
      && row.supersedesVersion === current.version && row.status === 'PRESENTED'
      && row.userResponse?.kind === 'CORRECTION' && row.userResponse.actorPersonId === context.personId
      && row.userResponse.respondedAt === saved.userResponse?.respondedAt
      && sameCorrectionItems(correctionItems(row), corrected))) {
    pendingCorrectionSource.delete(context);
    carryUnchanged(context, originalFormulation, current.caseVersion, saved, verified, updated.data.caseVersion,
      original.field === 'alternativeExplanations' ? original.index : -1);
    return {
      ...projectFormulation(context, verified, updated.data.caseVersion, reread.mayReview === true),
      notice: `已记录你对第 ${current.version} 版的更正。请核对第 ${saved.version} 版理解。`,
    };
  }
  if (Object.keys(fragments(context, originalFormulation, current.caseVersion)).length) {
    pendingCorrectionSource.set(context, { caseId: locator.caseId, id: current.id,
      version: current.version, caseVersion: current.caseVersion });
    if (verified && reread.caseVersion !== undefined) {
      const snapshot = projectFormulation(context, verified, reread.caseVersion, reread.mayReview === true);
      if (snapshot.notice) return { ...snapshot, notice: snapshot.notice };
    }
  }
  const notice = updated.kind === 'http' && updated.status === 409 ? '问题理解已变化，请核对当前版本。'
    : '暂时无法核实更正是否已记录。';
  return { ...reread.snapshot, notice };
}

function sameCorrectionItems(left: CorrectionItem[], right: CorrectionItem[]): boolean {
  return left.length === right.length && left.every((item, index) =>
    item.field === right[index]?.field && item.index === right[index]?.index && item.text === right[index]?.text);
}
