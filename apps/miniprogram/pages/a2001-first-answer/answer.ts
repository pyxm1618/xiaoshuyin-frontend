import { createModelPurpose, type PurposeView } from './model-purpose';
import type { components } from '../../../../packages/generated/openapi';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { Transport, TransportSignal } from '../../transport/index';
import { createJourney } from '../family-entry/journey';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';
import { createOwnMessageDeletion } from '../parent-data-rights/own-message-deletion';
import type { OwnMessageDeletionView } from '../parent-data-rights/own-message-deletion';

type DialogueRequest = Extract<components['schemas']['CreateCaseMessageRequest'], { mode: 'DIALOGUE' }>;
type Prompt = {
  caseVersion: number; scenePackageVersion: string;
  target: string;
  source: string;
  body: string;
  question: string;
  option: string;
  challenge?: string;
};
type Attempt = { content: string; challenge: string; key: string };
export type AnswerView =
  | { kind: 'hidden' | 'loading' | 'blocked' | 'session-unavailable' }
  | { kind: 'recorded'; deletion?: OwnMessageDeletionView['status']; submittedAt?: string }
  | { kind: 'answer'; body: string; question: string; option: string; draft: string; replacement?: number; review: boolean;
      status: 'ready' | 'submitting' | 'unconfirmed' | 'retry-key' | 'unavailable' };

export function createFirstAnswerScreen(
  transport: Transport,
  context: AuthorisedReadContext,
  locator: CaseLocator,
  render: (view: AnswerView) => void,
  createKey: () => Promise<string | undefined>,
  showPurpose?: (view: PurposeView | null) => void,
  expected?: { targetPersonId: string; nodeRevision: number; scenePackageVersion: string },
) {
  const journey = createJourney(transport);
  let owner: RequestOwner | undefined;
  let prompt: Prompt | undefined;
  let pending: Attempt | undefined;
  let draft = '';
  let replacement: number | undefined;
  let sequence = 0;
  let review = false;
  let writing = false;
  const model = showPurpose ? createModelPurpose(transport, context, locator.caseId, showPurpose, createKey,
    () => clear('session-unavailable')) : undefined;
  const deletion = createOwnMessageDeletion(transport, context, view => {
    if (!owner?.active) return;
    if (!view) {
      clear();
      return;
    }
    render({ kind: 'recorded', deletion: view.status, ...(view.submittedAt ? { submittedAt: view.submittedAt } : {}) });
  }, createKey, () => clear('session-unavailable'));

  async function readPrompt(signal: TransportSignal, afterConflict: boolean): Promise<Prompt | undefined> {
    const current = await journey.readAuthorisedCurrent(context, signal);
    if (current.kind !== 'current' || current.caseId !== locator.caseId || current.status !== 'OPEN'
      || current.phase !== 'ASSESSMENT' || current.version < locator.version
      || (!afterConflict && current.version !== locator.version)) return undefined;

    const response = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}', 'get', {
      bearerToken: context.bearerToken, pathParams: { id: current.caseId, nodeCode: 'A2001' }, signal,
    });
    if (response.kind !== 'data' || response.status !== 200) return undefined;
    const { caseId, caseVersion, recovery, node, activeNodes, reachableNodes, content, targetPersonId } = response.data;
    if (caseId !== current.caseId || caseVersion !== current.version || recovery !== null
      || node.nodeCode !== 'A2001' || node.sourceNodeCode !== 'A2001'
      || (node.status !== 'AVAILABLE' && node.status !== 'IN_PROGRESS')
      || !activeNodes.some(active => active.nodeCode === node.nodeCode && active.sourceNodeCode === node.sourceNodeCode
        && active.revision === node.revision && active.status === node.status)
      || !reachableNodes.some(reachable => reachable.nodeCode === node.nodeCode
        && reachable.sourceNodeCode === node.sourceNodeCode)) return undefined;

    if (!afterConflict && expected && (expected.targetPersonId !== targetPersonId || expected.nodeRevision !== node.revision
      || expected.scenePackageVersion !== response.data.scenePackageVersion)) return undefined;
    const { body, question, provenance, firstAnswerChallenge } = content;
    if (content.nodeCode !== node.nodeCode || content.availability !== 'AVAILABLE'
      || content.authorityKind !== 'PRODUCT_FROZEN' || provenance?.contentVersion !== content.contentVersion
      || provenance.authorityDocument !== 'Docs/V1产品需求.md'
      || provenance.sectionHeading !== '原始需求正文镜像 / A2001'
      || content.missing.some(item => item.contentKind !== 'CLARIFICATION_STATE_UNAVAILABLE')
      || !body?.trim() || !question?.text.trim()) return undefined;
    const approvedOption = question.selection === 'SINGLE' && question.submissionKind === 'CHOICE'
      && question.minSelections === 1 && question.maxSelections === 1 && question.options.length === 1
      && question.options[0]?.value === 'GENERAL_ADVICE' ? question.options[0].label : '';
    return {
      caseVersion, scenePackageVersion: response.data.scenePackageVersion,
      target: targetPersonId, source: JSON.stringify([provenance.sourceBlob, content.contentVersion]),
      body, question: question.text, option: approvedOption,
      ...(firstAnswerChallenge ? { challenge: firstAnswerChallenge } : {}),
    };
  }

  function showAnswer(status: Extract<AnswerView, { kind: 'answer' }>['status']): void {
    if (prompt) {
      const { body, question, option } = prompt;
      render({ kind: 'answer', body, question, option, draft, review, status, ...(replacement ? { replacement } : {}) });
    }
  }

  function resetAnswer(): void {
    prompt = undefined;
    pending = undefined;
    draft = '';
    replacement = undefined;
    review = false;
    writing = false;
  }

  function clear(next: 'hidden' | 'blocked' | 'recorded' | 'session-unavailable' = 'hidden'): void {
    owner?.cancel();
    owner = undefined;
    resetAnswer();
    model?.reset();
    deletion.clear();
    render({ kind: next });
  }

  async function open(): Promise<void> {
    if (context.readOnly) return;
    clear();
    const initial = createRequestOwner();
    owner = initial;
    const current = await readPrompt(initial.signal, false);
    if (!initial.active || !current?.challenge) return;
    prompt = current;
    model?.reset({ caseVersion: current.caseVersion, scenePackageVersion: current.scenePackageVersion });
    showAnswer('ready');
  }

  function setDraft(value: string): void {
    if (!writing && !pending && prompt?.challenge) {
      replacement = undefined;
      draft = value.slice(0, 8000);
      showAnswer('ready');
    }
  }

  function chooseOption(): void {
    if (!prompt?.option || writing || pending) return;
    if (!draft.trim() || draft === prompt.option) setDraft(prompt.option);
    else {
      replacement = ++sequence;
      showAnswer('ready');
    }
  }

  function resolveReplacement(token: unknown, replace: boolean): void {
    if (!replacement || token !== replacement || !prompt) return;
    setDraft(replace ? prompt.option : draft);
  }

  async function reloadAfterConflict(previous: Prompt, submission: RequestOwner): Promise<void> {
    prompt = undefined;
    pending = undefined;
    model?.reset();
    render({ kind: 'loading' });
    const current = await readPrompt(submission.signal, true);
    if (!submission.active) return;
    writing = false;
    if (current?.target !== previous.target) {
      clear('blocked');
      return;
    }
    if (current.source !== previous.source || current.question !== previous.question
      || current.option !== previous.option || current.body !== previous.body) draft = '';
    prompt = current;
    model?.reset({ caseVersion: current.caseVersion, scenePackageVersion: current.scenePackageVersion });
    review = true;
    showAnswer(current.challenge ? 'ready' : 'unavailable');
  }

  async function submit(): Promise<void> {
    if (replacement || model?.writing() || writing || !owner?.active || !prompt?.challenge || !draft.trim()) return;
    const current = prompt;
    const challenge = prompt.challenge;
    const submission = owner;
    writing = true;
    showAnswer('submitting');
    if (!pending) {
      const key = await createKey();
      if (!submission.active) return;
      if (!key) {
        writing = false;
        showAnswer('retry-key');
        return;
      }
      pending = { key, challenge, content: draft };
    }
    const body: DialogueRequest = {
      mode: 'DIALOGUE', content: pending.content, firstAnswerChallenge: pending.challenge,
    };
    const result = await transport.request('/api/v1/cases/{id}/messages', 'post', {
      bearerToken: context.bearerToken, signal: submission.signal, pathParams: { id: locator.caseId },
      header: { 'Idempotency-Key': pending.key }, body,
    });
    if (!submission.active) return;
    writing = false;
    if (result.kind === 'data' && result.status === 201 && 'persisted' in result.data && result.data.persisted) {
      model?.saved();
      resetAnswer();
      if (!deletion.offer({ caseId: locator.caseId, messageId: result.data.message_id })) clear('recorded');
    } else if (result.kind === 'http' && result.status === 409) {
      writing = true;
      await reloadAfterConflict(current, submission);
    } else if (result.kind === 'http' && (result.status === 401 || result.status === 404 || result.status === 422)) {
      clear('blocked');
    } else {
      showAnswer('unconfirmed');
    }
  }

  return { model, open, chooseOption, resolveReplacement, setDraft, submit, clear,
    chooseDeletion: deletion.choose, cancelDeletion: deletion.cancel, submitDeletion: deletion.submit };
}
