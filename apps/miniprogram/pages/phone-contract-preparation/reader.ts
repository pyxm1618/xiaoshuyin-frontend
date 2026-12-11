import type { Transport, TransportSignal } from '../../transport/index';
import { createJourney } from '../family-entry/journey';
import type { CaseLocator } from '../family-entry/journey';
import { canReadPhoneContracts } from '../phone-contract/reader';
import type { PhoneContractContext } from '../phone-contract/reader';
import { quizEvidence } from './quiz';
import type { QuizEvidence } from './quiz';

export type PreparationStep = 'understanding' | 'template' | 'examples';

type TemplateSection = { code: string; label: string; body: string | null };
export type PreparationView =
  | { kind: 'unavailable' | 'not-reached' }
  | { kind: 'understanding'; version: string; heading: string; body: string | null;
      completed: boolean; questions: { id: string; statement: string }[]; options: string[]; quiz?: QuizEvidence }
  | { kind: 'examples'; version: string; examples: { id: string; title: string; sourceText: string }[] }
  | { kind: 'template'; version: string; sourceText: string; sections: TemplateSection[] };

const unavailable = { kind: 'unavailable' } as const;
const notReached = { kind: 'not-reached' } as const;

// Translate the eight structure codes of the frozen template. Headings locate
// exact passages in the returned source text, including line-wrapped headings.
const structure = [
  { code: 'CONTRACT_PARTIES', label: '约定双方', heading: /合约双方：/ },
  { code: 'PURPOSE', label: '约定目的', heading: /制订合约的\s*目的：/ },
  { code: 'PHONE_USE_RULES', label: '手机使用细则', heading: /手机使用细\s*则：/ },
  { code: 'EXECUTION_PERIOD', label: '执行周期', heading: /执行周期：/ },
  { code: 'PARENT_SUPPORT_MEASURES', label: '家长配合措施', heading: /家长的配合\s*措施：/ },
  { code: 'SUPERVISION_MEASURES', label: '监督措施', heading: /监督措施：/ },
  { code: 'INCENTIVES', label: '激励措施', heading: /激励措施：/ },
  { code: 'BREACH_RESPONSIBILITIES', label: '违约责任', heading: /违约责任：/ },
] as const;

function templateSections(codes: string[], source: string): TemplateSection[] | null {
  if (codes.length !== structure.length || !structure.every((section, index) => codes[index] === section.code)) {
    return null;
  }
  const headings = structure.map(section => section.heading.exec(source));
  const canLocate = headings.every((heading, index) =>
    heading !== null && (index === 0 || heading.index > (headings[index - 1]?.index ?? Infinity)));
  return structure.map(({ code, label }, index) => {
    const heading = headings[index];
    const body = canLocate && heading
      ? source.slice(heading.index + heading[0].length, headings[index + 1]?.index).trim()
      : null;
    return { code, label, body };
  });
}

export async function readContractPreparation(
  transport: Transport,
  context: PhoneContractContext,
  locator: CaseLocator,
  step: PreparationStep,
  signal?: TransportSignal,
): Promise<PreparationView> {
  if (!canReadPhoneContracts(context, locator)) return unavailable;
  const journey = createJourney(transport);
  const current = await journey.readAuthorisedCurrent(context, signal);
  if (current.kind !== 'current' || current.caseId !== locator.caseId
    || current.version !== locator.version || current.status !== 'OPEN') return unavailable;

  const options = { bearerToken: context.bearerToken, ...(signal ? { signal } : {}) };
  if (step === 'examples') {
    const result = await transport.request('/api/v1/cases/{id}/digital-use/contract/examples', 'get', {
      ...options, pathParams: { id: current.caseId },
    });
    if (result.kind === 'http' && result.error?.code === 'SCENE_NODE_UNREACHABLE') return notReached;
    if (result.kind !== 'data' || result.status !== 200) return unavailable;
    const { meta, examples } = result.data;
    if (!meta.approved || !meta.contentVersion.trim() || !meta.sourceBlob.trim() || examples.length !== 4
      || new Set(examples.map(example => example.id)).size !== 4
      || examples.some(example => !example.id.trim() || !example.title.trim() || !example.sourceText.trim())) return unavailable;
    const refreshed = await journey.readAuthorisedCurrent(context, signal);
    if (refreshed.kind !== 'current' || refreshed.caseId !== current.caseId
      || refreshed.version !== current.version || refreshed.status !== 'OPEN') return unavailable;
    return { kind: 'examples', version: meta.contentVersion, examples };
  }
  if (step === 'template') {
    const result = await transport.request('/api/v1/cases/{id}/digital-use/contract/template', 'get', {
      ...options, pathParams: { id: current.caseId },
    });
    if (result.kind === 'http' && result.error?.code === 'SCENE_NODE_UNREACHABLE') return notReached;
    if (result.kind !== 'data' || result.status !== 200) return unavailable;
    const { meta, sections, sourceText } = result.data;
    const readableText = sourceText.replace(/<PARSED TEXT FOR PAGE: \d+ \/ \d+>/g, '\n').trim();
    const items = templateSections(sections, readableText);
    if (!meta.approved || !meta.contentVersion.trim() || !meta.sourceBlob.trim() || !readableText || !items) {
      return unavailable;
    }
    // The template is generic, so its response does not carry the Case version.
    // Recheck the same adult/Case context before showing it.
    const refreshed = await journey.readAuthorisedCurrent(context, signal);
    if (refreshed.kind !== 'current' || refreshed.caseId !== current.caseId
      || refreshed.version !== current.version || refreshed.status !== 'OPEN') return unavailable;
    return { kind: 'template', version: meta.contentVersion, sections: items, sourceText: readableText };
  }

  const result = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}', 'get', {
    ...options, pathParams: { id: current.caseId, nodeCode: 'A4001' },
  });
  if (result.kind === 'http' && result.error?.code === 'SCENE_NODE_UNREACHABLE') return notReached;
  if (result.kind !== 'data' || result.status !== 200) return unavailable;
  const { caseId, caseVersion, node, content } = result.data;
  if (caseId !== current.caseId || caseVersion !== current.version
    || node.nodeCode !== 'A4001' || node.sourceNodeCode !== 'A4001' || content.nodeCode !== 'A4001') {
    return unavailable;
  }
  if (!['AVAILABLE', 'IN_PROGRESS', 'COMPLETED'].includes(node.status)) return notReached;
  const quiz = content.quiz;
  if (content.availability !== 'AVAILABLE' || content.authorityKind !== 'PRODUCT_FROZEN'
    || !content.contentVersion.trim() || content.provenance?.contentVersion !== content.contentVersion
    || !content.provenance.sourceBlob.trim() || content.missing.length || !quiz?.preparationSectionHeading.trim()
    || quiz.items.length !== 5 || new Set(quiz.items.map(item => item.id)).size !== 5
    || quiz.items.some(item => !item.statement.trim()) || quiz.options.length !== 2
    || new Set(quiz.options.map(option => option.value)).size !== 2
    || quiz.options.some(option => !option.label.trim())) return unavailable;
  const evidence = !context.readOnly ? quizEvidence(result.data, context) : undefined;
  return {
    kind: 'understanding', version: content.contentVersion, heading: quiz.preparationSectionHeading,
    body: content.body, completed: node.status === 'COMPLETED', questions: quiz.items,
    options: quiz.options.map(option => option.label),
    ...(evidence ? { quiz: evidence } : {}),
  };
}
