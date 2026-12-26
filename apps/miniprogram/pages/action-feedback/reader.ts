import type { operations } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import { createJourney } from '../family-entry/journey';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';

type Scene = Extract<operations['getDigitalUseScene']['responses'][200]['content']['application/json'], { sceneCode: 'DIGITAL_USE'; nodes: unknown[] }>;
type Target = Scene['targets'][number];
type Progress = NonNullable<Target['progress']>;
type GeneralProgress = Extract<Progress, { kind: 'GENERAL_MATRIX' }>;
type Narrative = GeneralProgress['taskPlan'];
type FeedbackField = { label: string; value: string };
type Action = { key: string; revision: number; selectionRevision: number; code: Target['targetCode']; title: string; text: string | null; feedback: (FeedbackField & { key: number })[] | null };

export type AllianceActions = { kind: 'unavailable' } | { kind: 'available'; actions: Action[] };

const titles: Record<Target['targetCode'], string> = {
  SLEEP: '睡眠与作息', EXERCISE: '运动', HOBBIES: '兴趣爱好', CHORES: '家务',
  FAMILY_GATHERING: '家庭聚会', OUTDOOR_ACTIVITY: '户外活动', EMOTION_REGULATION_1: '情绪调节技能 1',
  TIME_MANAGEMENT: '时间管理', FAMILY_RELATIONSHIP: '家庭关系', EMOTION_REGULATION_2: '情绪调节技能 2',
};

const unresolved: Record<Exclude<Narrative['state'], 'KNOWN'>, string> = {
  UNKNOWN: '不知道', NOT_COLLECTED: '尚未收集', DECLINED: '不愿回答', CONFLICT: '记录有分歧', NOT_APPLICABLE: '不适用',
};

function narrative(field: Narrative): string {
  return field.state === 'KNOWN' ? field.text : unresolved[field.state];
}

function feedback(progress: Progress): FeedbackField[] {
  if (progress.kind === 'GENERAL_MATRIX') {
    const rows = [
      ['沟通情况', progress.communication], ['孩子反馈', progress.childFeedback],
      ['家长观察', progress.userObservation], ['其他家庭成员反馈', progress.otherFamilyFeedback],
    ] as const;
    return [
      { label: '任务计划记录', value: narrative(progress.taskPlan) },
      ...rows.flatMap(([label, row]) => [
        { label: label + ' · 需求', value: narrative(row.needMatch) },
        { label: label + ' · 动机', value: narrative(row.motivationMatch) },
        { label: label + ' · 能力与条件', value: narrative(row.abilityMatch) },
        { label: label + ' · 困难与阻力', value: narrative(row.challengeResistance) },
      ]),
    ];
  }
  if (progress.kind === 'EMOTION_REGULATION_2_LOG') {
    return progress.entries.map(entry => ({
      label: entry.time,
      value: [
        '孩子情绪：' + narrative(entry.childEmotion),
        '情绪反馈：' + narrative(entry.emotionFeedback),
        '孩子压力：' + narrative(entry.childStress),
        '自我成长：' + narrative(entry.selfGrowth),
      ].join('\n'),
    }));
  }
  const { listening, affirmation, reducedEvaluation, selfRegulationJournal, selfCare, effectEvaluation } = progress;
  return [
    { label: '倾听次数', value: listening.state === 'KNOWN' ? String(listening.count) : unresolved[listening.state] },
    { label: '肯定记录', value: affirmation.state === 'KNOWN' ? affirmation.observations.join('\n') : unresolved[affirmation.state] },
    { label: '减少评价次数', value: reducedEvaluation.state === 'KNOWN' ? String(reducedEvaluation.count) : unresolved[reducedEvaluation.state] },
    { label: '自我调节日记', value: narrative(selfRegulationJournal) },
    { label: '自我关怀', value: selfCare.state === 'KNOWN'
      ? `${selfCare.durationMinutes} 分钟 · ${selfCare.activities.join('、')}` : unresolved[selfCare.state] },
    { label: '内在动机', value: narrative(effectEvaluation.intrinsicMotivation) },
    { label: '自尊与自信', value: narrative(effectEvaluation.selfEsteemConfidence) },
    { label: '能力与潜力', value: narrative(effectEvaluation.abilityPotential) },
  ];
}

export async function readAllianceActions(
  transport: Transport, context: AuthorisedReadContext, locator: CaseLocator, signal?: TransportSignal,
): Promise<AllianceActions> {
  const current = await createJourney(transport).openAuthorisedCurrent(context, locator, signal);
  if (current.kind !== 'current' || current.status === 'SAFETY_HOLD') return { kind: 'unavailable' };

  const result = await transport.request('/api/v1/cases/{id}/scene', 'get', {
    bearerToken: context.bearerToken, pathParams: { id: locator.caseId }, ...(signal ? { signal } : {}),
  });
  if (result.kind !== 'data' || result.status !== 200) return { kind: 'unavailable' };
  const scene = result.data;
  if (scene.caseId !== locator.caseId || scene.caseVersion !== locator.version || scene.recovery !== null) {
    return { kind: 'unavailable' };
  }

  return {
    kind: 'available',
    actions: scene.targets.filter(target => target.selected && target.selectionRevision === scene.targetSelectionRevision)
      .map(target => ({
        key: target.id, code: target.targetCode, revision: target.revision, selectionRevision: target.selectionRevision,
        title: titles[target.targetCode],
        text: target.concreteTargetText,
        feedback: target.progress ? [
          ...feedback(target.progress),
          { label: '是否考虑调整目标', value: { YES: '是', NO: '否', NOT_DECIDED: '尚未决定' }[target.progress.modifyTarget] },
        ].map((field, index) => ({ ...field, key: index })) : null,
      })),
  };
}
