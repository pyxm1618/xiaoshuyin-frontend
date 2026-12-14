import type { paths } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import type { CaseLocator } from '../family-entry/journey';
import type { PhoneContractContext } from '../phone-contract/reader';

type Detail = Extract<paths['/api/v1/cases/{id}/scene/nodes/{nodeCode}']['get']['responses'][200]['content']['application/json'], { caseId: string }>;

export interface QuizEvidence {
  targetPersonId: string;
  nodeRevision: number;
  scenePackageVersion: Detail['scenePackageVersion'];
  contentVersion: string;
  sourceBlob: string;
  optionValues: boolean[];
  feedback: { id: string; explanation: string }[];
}

export function quizEvidence(detail: Detail, context: PhoneContractContext): QuizEvidence | undefined {
  const { content, node, artifacts } = detail;
  const quiz = content.quiz;
  if (!quiz || content.contentVersion !== 'phone-use-contract-v1' || !content.provenance
    || quiz.items.some((item, index) => item.id !== 'Q' + (index + 1))) return undefined;
  const attempts = artifacts.filter(artifact => artifact.sourceNodeCode === 'A4001'
    && artifact.type === 'PHONE_USE_CONTRACT_QUIZ_ATTEMPT' && artifact.schemaVersion === 'v1'
    && node.outputRefs.some(ref => ref.type === 'SCENE_ARTIFACT' && ref.id === artifact.id)
    && artifact.data.actorAccountId === context.accountId && artifact.data.actorPersonId === context.personId
    && artifact.data.contentVersion === content.contentVersion && artifact.data.provenance === 'AUTHENTICATED_ACTOR_INPUT');
  const feedback: QuizEvidence['feedback'] = [];
  const results: unknown = attempts.length === 1 ? attempts[0]?.data.results : undefined;
  if (Array.isArray(results) && results.length === quiz.items.length) {
    for (const row of results) {
      if (row && typeof row === 'object' && row.correct === false && typeof row.explanation === 'string'
        && row.explanation.trim() && quiz.items.some(item => item.id === row.questionId)
        && !feedback.some(item => item.id === row.questionId)) {
        feedback.push({ id: row.questionId, explanation: row.explanation });
      }
    }
  }
  return {
    targetPersonId: detail.targetPersonId, nodeRevision: node.revision, scenePackageVersion: detail.scenePackageVersion,
    contentVersion: content.contentVersion, sourceBlob: content.provenance.sourceBlob,
    optionValues: quiz.options.map(option => option.value), feedback,
  };
}

export async function submitQuiz(
  transport: Transport, context: PhoneContractContext, locator: CaseLocator,
  quiz: QuizEvidence, answers: boolean[], key: string, signal: TransportSignal,
): Promise<'received' | 'changed' | 'unconfirmed'> {
  const result = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}/responses', 'post', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId, nodeCode: 'A4001' },
    header: { 'Idempotency-Key': key },
    body: { targetPersonId: quiz.targetPersonId, expectedCaseVersion: locator.version,
      expectedNodeRevision: quiz.nodeRevision, expectedScenePackageVersion: quiz.scenePackageVersion,
      response: { contentVersion: quiz.contentVersion, answers } },
  });
  if (result.kind === 'data' && result.status === 200 && result.data.caseId === locator.caseId
    && result.data.targetPersonId === quiz.targetPersonId) return 'received';
  if (result.kind === 'http' && [401, 403, 404, 409, 422].includes(result.status)) return 'changed';
  return 'unconfirmed';
}
