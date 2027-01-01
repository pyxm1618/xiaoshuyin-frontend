import type { AssessmentPrompt } from '../assessment-response/prompt';
import type { Transport } from '../../transport/index';
import { createKey } from '../action-feedback/command-key';
import { continueAfterAdvice } from '../assessment-response/command';
import { readAfterAdviceOffer, readAfterAdviceCurrent, type AfterAdviceOffer } from '../assessment-recovery/reader';

import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner, CancellationSignal } from '../../transport/lifecycle';
import type {
  AuthorisedReadContext, CaseLocator, CurrentProblem, OwnProfile, PresentedUnderstanding, PublicEntry,
  ReturnDetail, createJourney,
} from './journey';
import type { Assessment, RecoveryView } from '../assessment-recovery/reader';

type ReadResult = PublicEntry | CurrentProblem | (Assessment & { presentedUnderstanding?: PresentedUnderstanding }) | ReturnDetail | OwnProfile;

export type ParentSection = 'home' | 'progress' | 'mine';

type AfterAdviceStage = 'checking' | 'available' | 'selected' | 'submitting' | 'uncertain' | 'unavailable' | 'recorded';


export type EntryView =
  | PublicEntry | Extract<Assessment, { kind: 'unknown' }> | { kind: 'assessment'; body: string | null; hasPrompt?: true; stopMessage?: string; canOpenUnderstanding?: true; afterAdvice?: { stage: AfterAdviceStage; notice: string } } | RecoveryView | Extract<OwnProfile, { kind: 'mine' }>
  | { kind: 'safety'; canReadReferral?: true; publicReason: string | null; supportText: string }
  | { kind: 'loading' | 'unconfigured' | 'no-current' }
  | { kind: 'current'; statusLabel: string; phaseLabel: string }
  | {
    kind: 'detail'; statusLabel: string; phaseLabel: string;
    focusUnderstanding?: true; focusRecheck?: true; canLocatePrevious?: true; canCheckRecheck?: true; canCheckSummary?: true; understandingLabel: string; caseChanges: string; supportText?: string;
    canReadAssessment: boolean; canCheckAfterAdvice?: true; canCheckPriorAssessment: boolean; canWriteInitialStatement: boolean;
  };

function supportText(resources: { label: string; contact: string }[]): string {
  return resources.map(({ label, contact }) => [label, contact].filter(Boolean).join(' ')).join('\n');
}

const statusLabels = {
  OPEN: '处理中', WAITING: '等待中', LOST_CONTACT: '联系中断', SAFETY_HOLD: '已暂停', CLOSED: '已结束',
};

const phaseLabels = {
  INTAKE: '初步了解', ASSESSMENT: '评估', PROBLEM_FORMULATION: '理解问题', GOALS: '确定目标',
  PLANNING: '制定方案', EXECUTION: '尝试方案', REVIEW: '回顾', MAINTENANCE: '维持', CLOSED: '结束',
};

export function createEntryScreen(
  journey: ReturnType<typeof createJourney> | undefined,
  render: (view: EntryView, currentCase?: CaseLocator, prompt?: AssessmentPrompt, presented?: PresentedUnderstanding) => void,
  authorisation?: AuthorisedReadContext,
  renderNavigation?: (section: ParentSection, visible: boolean) => void,
  onSessionUnavailable?: (reason?: 'no-family') => void,
  afterAdvice?: { transport: Transport; expireSession(): void },
) {
  let owner: RequestOwner | undefined;
  let disposed = false;
  let locator: CaseLocator | undefined;
  let route: 'current' | 'understanding' | 'detail' | 'assessment' | 'after-advice' | undefined;
  let section: ParentSection = 'home';
  let navigationVisible = false;

  function updateNavigation(visible: boolean): void {
    navigationVisible = visible;
    renderNavigation?.(section, visible);
  }
  let canReadAssessment = false;
  let assessmentCorrection: string | undefined;
  let presentedUnderstanding: PresentedUnderstanding | undefined;
  let checkingUnderstanding = false;
  let canCheckAfterAdvice = false;
  let afterAdviceStage: AfterAdviceStage | undefined;
  let afterAdviceOffer: AfterAdviceOffer | undefined;
  let pendingAfterAdvice: { offer: AfterAdviceOffer; key: string } | undefined;


  function cancelRequest() {
    owner?.cancel();
    locator = undefined;
    route = undefined;
    canReadAssessment = false;
    assessmentCorrection = undefined;
    presentedUnderstanding = undefined;
    checkingUnderstanding = false;
    canCheckAfterAdvice = false;
    afterAdviceStage = undefined;
    afterAdviceOffer = undefined;
    pendingAfterAdvice = undefined;
  }

  function project(facts: Exclude<ReadResult, { kind: 'session-unavailable' }>, focusUnderstanding?: PresentedUnderstanding, focusRecheck = false) {
    if (facts.kind === 'unavailable') updateNavigation(false);
    if (facts.kind === 'current' || facts.kind === 'return-detail' || facts.kind === 'safety'
      || facts.kind === 'no-current' || facts.kind === 'assessment' || facts.kind === 'assessment-recovery' || facts.kind === 'mine') {
      updateNavigation(true);
    }
    if (facts.kind === 'assessment' || facts.kind === 'assessment-recovery') route = 'assessment';
    if (facts.kind === 'assessment') {
      const { prompt, presentedUnderstanding: offeredUnderstanding, ...view } = facts;
      presentedUnderstanding = offeredUnderstanding;
      render({
        ...view,
        ...(prompt && !authorisation?.readOnly ? { hasPrompt: true } : {}),
        ...(offeredUnderstanding ? { canOpenUnderstanding: true } : {}),
      }, undefined, authorisation?.readOnly ? undefined : prompt);
      return;
    }
    if (facts.kind === 'assessment-recovery') {
      const { correction, ...view } = facts;
      assessmentCorrection = !authorisation?.readOnly && (view.opening === 'ready' || view.opening === 'retry') ? correction : undefined;
      render(authorisation?.readOnly ? { ...view, canOpen: false } : view);
      return;
    }
    if (facts.kind === 'current') {
      route = 'current';
      locator = { caseId: facts.caseId, version: facts.version };
      render({ kind: 'current', statusLabel: statusLabels[facts.status], phaseLabel: phaseLabels[facts.phase] }, locator);
      return;
    }
    if (facts.kind === 'return-detail') {
      const { record } = facts;
      route = focusUnderstanding || focusRecheck ? 'understanding' : 'detail';
      locator = { caseId: record.caseId, version: record.version };
      canReadAssessment = facts.canReadAssessment;
      canCheckAfterAdvice = Boolean(afterAdvice && !authorisation?.readOnly && !focusUnderstanding && record.status === 'OPEN' && record.phase === 'ASSESSMENT');

      const understanding = facts.understanding;
      const status = understanding?.status === 'CONFIRMED' ? '已确认'
        : understanding?.status === 'DISPUTED' ? '存在异议' : '已呈现';
      const understandingLabel = !focusUnderstanding && understanding
        ? `当前问题理解第 ${understanding.version} 版，${status}${understanding.needsReview ? '，待复核' : ''}。`
        : '';
      render({
        kind: 'detail', statusLabel: statusLabels[record.status], phaseLabel: phaseLabels[record.phase],
        ...(focusUnderstanding || focusRecheck ? { focusUnderstanding: true } : {}),
        ...(focusRecheck ? { focusRecheck:true } : {}),
        ...(!authorisation?.readOnly && record.status === 'OPEN' && !focusUnderstanding && !focusRecheck
          && ['ASSESSMENT','PROBLEM_FORMULATION','GOALS'].includes(record.phase)
          ? { canLocatePrevious:true } : {}),
        ...(!authorisation?.readOnly && !focusUnderstanding && !focusRecheck && record.status === 'OPEN'
          && (record.phase === 'GOALS' || record.phase === 'PROBLEM_FORMULATION')
          ? { canCheckRecheck:true } : {}),
        ...(!focusUnderstanding && record.status === 'OPEN'
          && ['GOALS', 'PLANNING', 'EXECUTION', 'REVIEW', 'MAINTENANCE'].includes(record.phase)
          ? { canCheckSummary: true } : {}),
        understandingLabel, caseChanges: facts.caseChanges.join('\n'),
        ...(facts.support.length ? { supportText: supportText(facts.support) } : {}),
        ...(canCheckAfterAdvice ? { canCheckAfterAdvice: true as const } : {}),
        canReadAssessment, canCheckPriorAssessment: !authorisation?.readOnly && record.status === 'OPEN' && record.phase === 'INTAKE',
        canWriteInitialStatement: !authorisation?.readOnly && facts.initialStatementAllowed,
      }, locator, undefined, focusUnderstanding);
      return;
    }
    if (facts.kind === 'safety') {
      const view = {
        kind: 'safety', publicReason: facts.publicReason,
        supportText: supportText(facts.support),
      } as const;
      if (facts.referralLocator) render({ ...view, canReadReferral: true }, facts.referralLocator);
      else render(view);
      return;
    }
    render(facts);
  }

  async function load(
    read: (signal: CancellationSignal) => Promise<ReadResult>,
    assessmentLocator?: CaseLocator | (() => CaseLocator),
  ): Promise<void> {
    if (disposed) return;
    cancelRequest();
    const requestOwner = createRequestOwner();
    owner = requestOwner;
    render({ kind: 'loading' });
    const facts = await read(requestOwner.signal);
    if (!requestOwner.active) return;
    if (facts.kind === 'session-unavailable') {
      authorisation = undefined;
      onSessionUnavailable?.('reason' in facts ? facts.reason : undefined);
      if (requestOwner.signal.cancelled) return;
      section = 'home';
      updateNavigation(false);
      await refresh();
      return;
    }
    if (facts.kind === 'assessment-recovery' || facts.kind === 'assessment') {
      locator = typeof assessmentLocator === 'function' ? assessmentLocator() : assessmentLocator;
    }
    project(facts);
  }

  async function refresh(): Promise<void> {
    if (disposed) return;
    if (!journey) {
      render({ kind: 'unconfigured' });
      return;
    }
    if (!authorisation) {
      await load(signal => journey.readPublicEntry(signal));
      return;
    }
    const context = authorisation;
    if (section === 'mine') {
      await load(signal => journey.readOwnProfile(context, signal));
      return;
    }
    const requestedSection = section;
    await load(async signal => {
      const current = await journey.readAuthorisedCurrent(context, signal);
      return current.kind === 'current' && current.status !== 'CLOSED' && (requestedSection === 'progress' || current.status === 'SAFETY_HOLD')
        ? journey.readAuthorisedReturn(context, current, signal)
        : current;
    });
  }

  async function open(selected = route === 'current' ? locator : undefined): Promise<void> {
    if (!journey || !authorisation || !selected) return;
    const context = authorisation;
    section = 'progress';
    updateNavigation(true);
    await load(signal => journey.readAuthorisedReturn(context, selected, signal));
  }

  async function readAssessment(): Promise<void> {
    if (!journey || !authorisation || !locator || route !== 'detail' || !canReadAssessment) return;
    const selected = locator;
    const context = authorisation;
    await load(signal => journey.readAuthorisedAssessment(context, selected, signal), selected);
  }

  function renderAfterAdvice(stage: AfterAdviceStage, notice: string): void {
    afterAdviceStage = stage;
    // Never hand a Case, target, revisions, or request key to Page data.
    render({ kind: 'assessment', body: null, afterAdvice: { stage, notice } });
  }
  function expireAfterAdvice(request: RequestOwner): void {
    if (!request.active || owner !== request || route !== 'after-advice') return;
    cancelRequest();
    render({ kind: 'loading' });
    afterAdvice?.expireSession();
  }
  async function readAfterAdvice(): Promise<void> {
    if (!afterAdvice || !journey || !authorisation || authorisation.readOnly || !locator || route !== 'detail' || !canCheckAfterAdvice) return;
    const selected = locator;
    const context = authorisation;
    cancelRequest();
    const request = createRequestOwner();
    owner = request; locator = selected; route = 'after-advice';
    renderAfterAdvice('checking', '正在核对当前问题。');
    const current = await readAfterAdviceCurrent(afterAdvice.transport, context, selected.caseId, request.signal, selected.version);
    if (!request.active || owner !== request) return;
    if (current.kind === 'session-unavailable') { expireAfterAdvice(request); return; }
    if (current.kind !== 'current' || current.status !== 'OPEN' || current.phase !== 'ASSESSMENT') {
      renderAfterAdvice('unavailable', '当前无法核实是否可以继续，请返回查看进展。'); return;
    }
    const result = await readAfterAdviceOffer(afterAdvice.transport, context, current, request.signal);
    if (!request.active || owner !== request) return;
    if (result.kind === 'session-unavailable') { expireAfterAdvice(request); return; }
    if (result.kind !== 'available') {
      renderAfterAdvice('unavailable', result.kind === 'uncertain' ? '暂时无法核对，请返回后重新查看。' : '当前没有可用的继续入口，请返回查看进展。'); return;
    }
    afterAdviceOffer = result.offer;
    renderAfterAdvice('available', '你可以明确选择是否继续解决当前手机使用问题。');
  }
  function chooseAfterAdvice(): void {
    if (route !== 'after-advice' || !owner?.active || afterAdviceStage !== 'available' || !afterAdviceOffer) return;
    renderAfterAdvice('selected', '已选择继续解决当前问题。请确认是否提交这次选择。');
  }
  async function confirmAfterAdvice(): Promise<void> {
    if (!afterAdvice || !authorisation || authorisation.readOnly || route !== 'after-advice' || !owner?.active) return;
    const request = owner;
    const context = authorisation;
    const replay = afterAdviceStage === 'uncertain' && !!pendingAfterAdvice;
    if (!replay && (afterAdviceStage !== 'selected' || !afterAdviceOffer || pendingAfterAdvice)) return;
    const selected = replay ? pendingAfterAdvice?.offer : afterAdviceOffer;
    if (!selected) return;
    renderAfterAdvice('submitting', replay ? '正在核对原提交结果。' : '正在核对后提交这次选择。');
    if (!replay) {
      const key = await createKey();
      if (!request.active || owner !== request) return;
      if (!key) { renderAfterAdvice('selected', '暂时无法提交，请再次确认后重试。'); return; }
      pendingAfterAdvice = { offer: selected, key };
    }
    const pending = pendingAfterAdvice;
    if (!pending) return;
    const result = await continueAfterAdvice(afterAdvice.transport, context, pending.offer, pending.key, request.signal, replay);
    if (!request.active || owner !== request) return;
    if (result.kind === 'session-unavailable') { expireAfterAdvice(request); return; }
    afterAdviceOffer = undefined;
    if (result.kind === 'uncertain') {
      // Retain only this one logical request in memory, never a fresh key or auto-POST.
      renderAfterAdvice('uncertain', '尚无法核实这次提交的结果。可以核对原提交，或返回查看当前进展。'); return;
    }
    pendingAfterAdvice = undefined;
    if (result.kind === 'recorded') renderAfterAdvice('recorded', '已核实这次选择。你可以返回当前问题进展。');
    else renderAfterAdvice('unavailable', '当前无法核实本次选择，请返回重新查看进展。');
  }

  async function openPreviousRelationship(): Promise<void> {
    if (!journey || !authorisation || authorisation.readOnly || !locator || route !== 'detail') return;
    const selected = locator, context = authorisation;
    await load(signal => journey.readAuthorisedAssessment(context, selected, signal, undefined, true), selected);
  }
  async function openRecheckUnderstanding(): Promise<void> {
    if (!journey || !authorisation || authorisation.readOnly || !locator || route !== 'detail' || !owner?.active || checkingUnderstanding) return;
    const request = owner, selected = locator;
    checkingUnderstanding = true;
    try {
      const detail = await journey.readAuthorisedReturn(authorisation, selected, request.signal);
      if (!request.active) return;
      if (detail.kind === 'session-unavailable') { await load(async () => detail); return; }
      if (detail.kind !== 'return-detail' || detail.record.status !== 'OPEN'
        || !(detail.record.phase === 'GOALS' || detail.record.phase === 'PROBLEM_FORMULATION')) {
        await open(selected); return;
      }
      cancelRequest();
      project(detail, undefined, true);
    } finally { if (request.active) checkingUnderstanding = false; }
  }

  async function openAssessmentCorrection(): Promise<void> {
    if (!journey || !authorisation || authorisation.readOnly || !locator || route !== 'assessment' || !assessmentCorrection) return;
    const selected = locator;
    const context = authorisation;
    const correction = assessmentCorrection;
    await load(signal => journey.readAuthorisedAssessment(context, selected, signal, correction), selected);
  }

  async function continueAssessment(): Promise<void> {
    if (!journey || !authorisation || route !== 'assessment' || !locator) return;
    const previous = locator;
    const context = authorisation;
    let updated = previous;
    await load(async signal => {
      const current = await journey.readAuthorisedCurrent(context, signal);
      if (current.kind === 'session-unavailable' || current.kind === 'unknown') return current;
      if (current.kind !== 'current' || current.caseId !== previous.caseId) return { kind: 'unknown' };
      if (current.status !== 'OPEN' || (current.phase !== 'ASSESSMENT' && current.phase !== 'PROBLEM_FORMULATION' && current.phase !== 'GOALS')) return journey.readAuthorisedReturn(context, current, signal);
      updated = current;
      return journey.readAuthorisedAssessment(context, current, signal);
    }, () => updated);
  }

  async function openAssessmentUnderstanding(): Promise<'opened' | 'unavailable' | undefined> {
    if (!journey || !authorisation || !owner?.active || route !== 'assessment' || !locator
      || !presentedUnderstanding || checkingUnderstanding) return undefined;
    const request = owner;
    const selected = locator;
    const offered = presentedUnderstanding;
    checkingUnderstanding = true;
    try {
      const detail = await journey.readAuthorisedReturn(authorisation, selected, request.signal);
      if (!request.active) return undefined;
      if (detail.kind === 'session-unavailable') {
        await load(async () => detail);
        return undefined;
      }
      if (detail.kind !== 'return-detail' || detail.record.status !== 'OPEN'
        || detail.record.phase !== 'PROBLEM_FORMULATION' || detail.understanding?.status !== 'PRESENTED'
        || detail.understanding.version !== offered.version || detail.understanding.needsReview) return 'unavailable';
      const latest = await journey.readPresentedUnderstanding(authorisation, selected, request.signal);
      if (!request.active) return undefined;
      if (latest?.kind === 'session-unavailable') {
        await load(async () => latest);
        return undefined;
      }
      if (latest?.id !== offered.id || latest.version !== offered.version) return 'unavailable';
      cancelRequest();
      project(detail, offered);
      return 'opened';
    } finally {
      if (request.active) checkingUnderstanding = false;
    }
  }

  async function readSavedSummary(signal: CancellationSignal) {
    if (!journey || !authorisation || !locator || route !== 'detail' || !owner?.active) return;
    const request = owner;
    const result = await journey.readAuthorisedSavedSummary(authorisation, locator, signal);
    if (!request.active || signal.cancelled) return;
    if (result.kind === 'session-unavailable') {
      await load(async () => result);
      return;
    }
    return result;
  }

  async function returnToProgress(): Promise<void> {
    if (!journey || !authorisation || !locator || (route !== 'understanding' && route !== 'assessment')) return;
    const previous = locator;
    const context = authorisation;
    await load(async signal => {
      const current = await journey.readAuthorisedCurrent(context, signal);
      if (current.kind === 'session-unavailable' || current.kind === 'unknown') return current;
      if (current.kind !== 'current' || current.caseId !== previous.caseId || current.version < previous.version) return { kind: 'unknown' };
      return journey.readAuthorisedReturn(context, current, signal);
    });
  }

  async function select(next: ParentSection): Promise<void> {
    if (disposed) return;
    if (!authorisation || !navigationVisible) return;
    section = next;
    updateNavigation(true);
    await refresh();
  }

  async function back(): Promise<void> {
    if (disposed) return;
    if (route === 'after-advice') { await refresh(); return; }

    if (route === 'understanding') await returnToProgress();
    else if (route === 'detail') await select('home');
    else await refresh();
  }

  function clear(): void {
    if (disposed) return;
    cancelRequest();
    updateNavigation(false);
    render({ kind: 'loading' });
  }

  // The replacing screen owns the next loading render. Discard this screen's
  // requests, capabilities and navigation without a second structural repaint.
  function dispose(): void {
    if (disposed) return;
    disposed = true;
    cancelRequest();
    authorisation = undefined;
    updateNavigation(false);
  }

  return { refresh, open, readAssessment, readAfterAdvice, chooseAfterAdvice, confirmAfterAdvice, openPreviousRelationship, openRecheckUnderstanding, openAssessmentCorrection, continueAssessment, openAssessmentUnderstanding, readSavedSummary, returnToProgress, select, back, clear, dispose };
}
