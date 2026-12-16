import type { AssessmentPrompt } from '../assessment-response/prompt';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner, CancellationSignal } from '../../transport/lifecycle';
import type {
  AuthorisedReadContext, CaseLocator, CurrentProblem, OwnProfile, PresentedUnderstanding, PublicEntry,
  ReturnDetail, createJourney,
} from './journey';
import type { Assessment, RecoveryView } from '../assessment-recovery/reader';

type ReadResult = PublicEntry | CurrentProblem | (Assessment & { presentedUnderstanding?: PresentedUnderstanding }) | ReturnDetail | OwnProfile;

export type ParentSection = 'home' | 'progress' | 'mine';

export type EntryView =
  | PublicEntry | Extract<Assessment, { kind: 'unknown' }> | { kind: 'assessment'; body: string | null; hasPrompt?: true; stopMessage?: string; canOpenUnderstanding?: true } | RecoveryView | Extract<OwnProfile, { kind: 'mine' }>
  | { kind: 'safety'; canReadReferral?: true; publicReason: string | null; supportText: string }
  | { kind: 'loading' | 'unconfigured' | 'no-current' }
  | { kind: 'current'; statusLabel: string; phaseLabel: string }
  | {
    kind: 'detail'; statusLabel: string; phaseLabel: string;
    focusUnderstanding?: true; canCheckSummary?: true; understandingLabel: string; caseChanges: string; supportText?: string;
    canReadAssessment: boolean; canCheckPriorAssessment: boolean; canWriteInitialStatement: boolean;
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
) {
  let owner: RequestOwner | undefined;
  let locator: CaseLocator | undefined;
  let route: 'current' | 'understanding' | 'detail' | 'assessment' | undefined;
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

  function cancelRequest() {
    owner?.cancel();
    locator = undefined;
    route = undefined;
    canReadAssessment = false;
    assessmentCorrection = undefined;
    presentedUnderstanding = undefined;
    checkingUnderstanding = false;
  }

  function project(facts: Exclude<ReadResult, { kind: 'session-unavailable' }>, focusUnderstanding?: PresentedUnderstanding) {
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
      route = focusUnderstanding ? 'understanding' : 'detail';
      locator = { caseId: record.caseId, version: record.version };
      canReadAssessment = facts.canReadAssessment;
      const understanding = facts.understanding;
      const status = understanding?.status === 'CONFIRMED' ? '已确认'
        : understanding?.status === 'DISPUTED' ? '存在异议' : '已呈现';
      const understandingLabel = !focusUnderstanding && understanding
        ? `当前问题理解第 ${understanding.version} 版，${status}${understanding.needsReview ? '，待复核' : ''}。`
        : '';
      render({
        kind: 'detail', statusLabel: statusLabels[record.status], phaseLabel: phaseLabels[record.phase],
        ...(focusUnderstanding ? { focusUnderstanding: true } : {}),
        ...(!focusUnderstanding && record.status === 'OPEN'
          && ['GOALS', 'PLANNING', 'EXECUTION', 'REVIEW', 'MAINTENANCE'].includes(record.phase)
          ? { canCheckSummary: true } : {}),
        understandingLabel, caseChanges: facts.caseChanges.join('\n'),
        ...(facts.support.length ? { supportText: supportText(facts.support) } : {}),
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
    if (!authorisation || !navigationVisible) return;
    section = next;
    updateNavigation(true);
    await refresh();
  }

  async function back(): Promise<void> {
    if (route === 'understanding') await returnToProgress();
    else if (route === 'detail') await select('home');
    else await refresh();
  }

  function clear(): void {
    cancelRequest();
    updateNavigation(false);
    render({ kind: 'loading' });
  }

  return { refresh, open, readAssessment, openAssessmentCorrection, continueAssessment, openAssessmentUnderstanding, readSavedSummary, returnToProgress, select, back, clear };
}
