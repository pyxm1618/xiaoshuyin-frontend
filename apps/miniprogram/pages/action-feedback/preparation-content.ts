// Frozen V1产品需求.md §用户自我评估（家庭联盟）. Field identities are
// the published FamilyAllianceSelfAssessmentResponse answer keys.
export const selfAssessmentQuestions = [
  { key: 'emotionAttention', text: '是否关注了孩子的情绪？' },
  { key: 'negotiatedAgreement', text: '是否和孩子协商，取得了孩子的同意？孩子是否表达了自己的想法？' },
  { key: 'trustsAgreement', text: '孩子对家长是否信任？（孩子同意的时候是真正同意还是表面应付？）' },
  { key: 'familyCoordination', text: '家庭成员是否能够协调一致？' },
  { key: 'parentEmotionFluctuation', text: '家长情绪是否经常波动' },
  { key: 'keepsPromises', text: '家长是否言出必行，说到做到？' },
] as const;

export const selfAssessmentOptions = [
  { value: 'YES', label: '是' }, { value: 'NO', label: '否' },
  { value: 'UNKNOWN', label: '不知道' }, { value: 'DECLINED', label: '不愿回答' },
] as const;

type Question = typeof selfAssessmentQuestions[number]['key'];
export type Answer = typeof selfAssessmentOptions[number]['value'] | 'NOT_COLLECTED';
export type Answers = Record<Question, Answer>;
