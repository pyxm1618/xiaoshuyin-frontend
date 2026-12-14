import type { operations } from '../../../../packages/generated/openapi';
import type { TargetCode, TargetStage } from './target-step';

type Node = Extract<operations['getDigitalUseSceneNode']['responses'][200]['content']['application/json'], { caseId: string }>;
type Target = Node['targets'][number];
export type Feasibility = NonNullable<Target['feasibility']>;
export type Progress = NonNullable<Target['progress']>;
export type AllianceReport = { kind: 'FEASIBILITY'; feasibility: Feasibility } | { kind: 'PROGRESS'; progress: Progress };

type Field = { key: string; label: string; max: number; hasState: boolean };
type Fields = Field[];
type Unresolved = 'UNKNOWN' | 'NOT_COLLECTED' | 'DECLINED' | 'CONFLICT' | 'NOT_APPLICABLE';
export const stateOptions = [
  { value: '', label: '按填写内容' }, { value: 'UNKNOWN', label: '不知道' },
  { value: 'NOT_COLLECTED', label: '未收集' }, { value: 'DECLINED', label: '不愿回答' },
  { value: 'CONFLICT', label: '记录有分歧' }, { value: 'NOT_APPLICABLE', label: '不适用' },
] as const;
export const adjustOptions = [
  { value: 'NOT_DECIDED', label: '还未决定' }, { value: 'YES', label: '是' }, { value: 'NO', label: '否' },
] as const;

const problemLabels = {
  concreteBehavior: '具体行为', need: '需求', motivationBenefit: '动机与获益',
  abilityConditions: '能力与条件', challengeResistance: '挑战与阻力',
};
const replacementLabels = {
  concreteQuantified: '具体或可量化的目标', need: '需求（1–10）', motivationBenefit: '动机与获益（1–10）',
  abilityPossibility: '能力与可能性（1–10）', challengeResistance: '挑战与阻力（1–10）',
};
const matrixLabels = {
  needMatch: '需要', motivationMatch: '动机', abilityMatch: '能力与条件', challengeResistance: '挑战与阻力',
};
const matrixSources = {
  communication: '与孩子沟通', childFeedback: '转述孩子的反馈', userObservation: '家长自己的观察',
  otherFamilyFeedback: '转述其他家人的反馈',
};
const effectLabels = { intrinsicMotivation: '内在动机', selfEsteemConfidence: '自尊与自信', abilityPotential: '能力与潜力' };
const logLabels = { childEmotion: '孩子情绪', emotionFeedback: '情绪反馈', childStress: '孩子压力', selfGrowth: '自我成长' };

function field(key: string, label: string, max = 4000, hasState = true): Field {
  return { key, label, max, hasState };
}

function dimensions(prefix: string, label: string, labels: Record<string, string>): Fields {
  return Object.entries(labels).map(([key, title]) => field(prefix + '.' + key, label + ' · ' + title));
}

export function reportFields(code: TargetCode, stage: TargetStage): Fields {
  if (stage === 'feasibility') return [
    ...dimensions('problemBehavior', '从孩子视角记录的问题行为', problemLabels),
    ...dimensions('replacementBehavior', '对目标替代行为的自评', replacementLabels).map(item => ({
      ...item, max: item.key === 'replacementBehavior.concreteQuantified' ? 2000 : 2,
    })),
  ];
  if (stage !== 'feedback') return [];
  if (code === 'EMOTION_REGULATION_1') return [
    field('listening', '倾听次数（可填 0）', 10),
    field('affirmation', '三条肯定记录，各占一行（共三行，或选择未收集）', 3002),
    field('reducedEvaluation', '减少评价的次数（可填 0）', 10),
    field('selfRegulationJournal', '自我调节日记', 8000),
    field('selfCare', '自我关怀分钟数（可填 0）', 4),
    field('selfCare.activities', '做了哪些自我关怀活动，每行一项', 2000, false),
    ...dimensions('effectEvaluation', '家长自己观察到的变化', effectLabels),
  ];
  if (code === 'EMOTION_REGULATION_2') return [
    field('time', '这次观察的时间', 200, false),
    ...dimensions('entry', '家长记录', logLabels),
  ];
  return [field('taskPlan', '任务计划与实际进行情况'),
    ...Object.entries(matrixSources).flatMap(([key, label]) => dimensions(key, label, matrixLabels))];
}

export function buildAllianceReport(
  code: TargetCode, stage: 'feasibility' | 'feedback', values: Record<string, unknown>,
  states: Record<string, number>, adjustIndex: number,
): AllianceReport | undefined {
  let invalid = false;
  let entered = false;
  const value = (key: string): string => {
    const raw = values[key];
    return typeof raw === 'string' ? raw.trim() : '';
  };
  const unresolved = (key: string): Unresolved | undefined => {
    const selected = stateOptions[states[key] ?? 0]?.value;
    if (selected) { entered = true; return selected; }
    return undefined;
  };
  function dimension<T extends object>(key: string, parse: (raw: string) => T | undefined): { state: 'KNOWN' } & T | { state: Unresolved } {
    const state = unresolved(key);
    const raw = value(key);
    if (state || !raw) return { state: state ?? 'NOT_COLLECTED' };
    entered = true;
    const data = parse(raw);
    if (!data) { invalid = true; return { state: 'NOT_COLLECTED' }; }
    return { state: 'KNOWN', ...data };
  }
  const text = (key: string, maximum = 4000) => dimension(key, raw => raw.length <= maximum ? { text: raw } : undefined);
  const integer = (raw: string, min: number, max: number) => {
    const number = Number(raw);
    return /^\d+$/.test(raw) && Number.isInteger(number) && number >= min && number <= max ? number : undefined;
  };
  const rating = (key: string) => dimension(key, raw => {
    const number = integer(raw, 1, 10);
    return number === undefined ? undefined : { rating: number };
  });
  const count = (key: string) => dimension(key, raw => {
    const number = integer(raw, 0, 2147483647);
    return number === undefined ? undefined : { count: number };
  });
  const lines = (raw: string) => raw.split('\n').map(line => line.trim()).filter(Boolean);
  if (stage === 'feasibility') {
    const feasibility: Feasibility = {
      problemBehavior: {
        concreteBehavior: text('problemBehavior.concreteBehavior'), need: text('problemBehavior.need'),
        motivationBenefit: text('problemBehavior.motivationBenefit'), abilityConditions: text('problemBehavior.abilityConditions'),
        challengeResistance: text('problemBehavior.challengeResistance'),
      },
      replacementBehavior: {
        concreteQuantified: dimension('replacementBehavior.concreteQuantified',
          raw => raw.length <= 2000 ? { concreteTargetText: raw } : undefined),
        need: rating('replacementBehavior.need'), motivationBenefit: rating('replacementBehavior.motivationBenefit'),
        abilityPossibility: rating('replacementBehavior.abilityPossibility'),
        challengeResistance: rating('replacementBehavior.challengeResistance'),
      },
    };
    return !invalid && entered ? { kind: 'FEASIBILITY', feasibility } : undefined;
  }
  const modifyTarget = adjustOptions[adjustIndex]?.value ?? 'NOT_DECIDED';
  let progress: Progress;
  if (code === 'EMOTION_REGULATION_1') {
    progress = {
      kind: 'EMOTION_REGULATION_1', modifyTarget, listening: count('listening'), reducedEvaluation: count('reducedEvaluation'),
      affirmation: dimension('affirmation', raw => {
        const observations = lines(raw);
        return observations.length === 3 && observations.every(line => line.length <= 1000) ? { observations } : undefined;
      }),
      selfRegulationJournal: text('selfRegulationJournal', 8000),
      selfCare: dimension('selfCare', raw => {
        const durationMinutes = integer(raw, 0, 1440);
        const activities = lines(value('selfCare.activities'));
        return durationMinutes !== undefined && activities.length >= 1 && activities.length <= 32
          && activities.every(line => line.length <= 1000) ? { durationMinutes, activities } : undefined;
      }),
      effectEvaluation: { intrinsicMotivation: text('effectEvaluation.intrinsicMotivation'),
        selfEsteemConfidence: text('effectEvaluation.selfEsteemConfidence'), abilityPotential: text('effectEvaluation.abilityPotential') },
    };
    if (value('selfCare.activities') && !value('selfCare') && !states.selfCare) invalid = true;
  } else if (code === 'EMOTION_REGULATION_2') {
    const time = value('time');
    if (!time || time.length > 200) return undefined;
    entered = true;
    progress = { kind: 'EMOTION_REGULATION_2_LOG', modifyTarget, entries: [{ time,
      childEmotion: text('entry.childEmotion'), emotionFeedback: text('entry.emotionFeedback'),
      childStress: text('entry.childStress'), selfGrowth: text('entry.selfGrowth'),
    }] };
  } else {
    const row = (name: string) => ({
      needMatch: text(name + '.needMatch'), motivationMatch: text(name + '.motivationMatch'),
      abilityMatch: text(name + '.abilityMatch'), challengeResistance: text(name + '.challengeResistance'),
    });
    progress = { kind: 'GENERAL_MATRIX', modifyTarget, taskPlan: text('taskPlan'), communication: row('communication'),
      childFeedback: row('childFeedback'), userObservation: row('userObservation'), otherFamilyFeedback: row('otherFamilyFeedback') };
  }
  return !invalid && (entered || modifyTarget !== 'NOT_DECIDED') ? { kind: 'PROGRESS', progress } : undefined;
}

function readField(value: unknown, key: string): unknown {
  return key.split('.').reduce<unknown>((current, part) => current && typeof current === 'object'
    ? (current as Record<string, unknown>)[part] : undefined, value);
}

function describeField(value: unknown): string {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object' || !('state' in value)) return '';
  const state = value.state;
  if (state !== 'KNOWN') return stateOptions.find(option => option.value === state)?.label ?? '';
  const record = value as Record<string, unknown>;
  if (Array.isArray(record.activities)) return `${record.durationMinutes} 分钟 · ${record.activities.join('、')}`;
  if (Array.isArray(record.observations)) return record.observations.join('\n');
  return String(record.text ?? record.concreteTargetText ?? record.rating ?? record.count ?? '');
}

export function savedFields(
  code: TargetCode, stage: TargetStage, saved: Feasibility | Progress | null,
): { key: string; label: string; value: string }[] {
  if (!saved) return [];
  const fields = reportFields(code, stage);
  const rows = 'kind' in saved && saved.kind === 'EMOTION_REGULATION_2_LOG'
    ? saved.entries.flatMap((entry, index) => fields.map(item => ({
      key: item.key + index, label: item.label, value: describeField(readField({ time: entry.time, entry }, item.key)),
    })))
    : fields.map(item => ({ key: item.key, label: item.label, value: describeField(readField(saved, item.key)) }));
  if ('modifyTarget' in saved) rows.push({ key: 'modifyTarget', label: '是否考虑调整目标',
    value: adjustOptions.find(option => option.value === saved.modifyTarget)?.label ?? '' });
  return rows.filter(row => row.value);
}

export function sameAllianceRecord(first: unknown, second: unknown): boolean {
  if (first === second) return true;
  if (Array.isArray(first) && Array.isArray(second)) return first.length === second.length
    && first.every((value, index) => sameAllianceRecord(value, second[index]));
  if (!first || !second || typeof first !== 'object' || typeof second !== 'object' || Array.isArray(first) || Array.isArray(second)) return false;
  const left = Object.entries(first);
  const right = second as Record<string, unknown>;
  return left.length === Object.keys(right).length
    && left.every(([key, value]) => Object.prototype.hasOwnProperty.call(right, key) && sameAllianceRecord(value, right[key]));
}
