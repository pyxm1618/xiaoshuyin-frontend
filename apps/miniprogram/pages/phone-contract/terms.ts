import type { components } from '../../../../packages/generated/openapi';

export type Terms = components['schemas']['PhoneUseContractDto']['terms'];

export const fieldLabels: Record<keyof Terms, string> = {
  purpose: '约定目的',
  phoneUseRules: '手机使用细则',
  executionPeriod: '执行周期',
  parentSupportMeasures: '家长配合措施',
  supervisionMeasures: '监督措施',
  incentives: '激励',
  breachResponsibilities: '违约责任',
};

export type TermField = keyof Terms;
export const termFields = (Object.keys(fieldLabels) as TermField[]).map(field => ({ field, label: fieldLabels[field] }));
export function isTermField(field: unknown): field is TermField {
  return typeof field === 'string' && Object.prototype.hasOwnProperty.call(fieldLabels, field);
}
export function projectPhoneAgreementTerms(terms: Terms): { label: string; value: string }[] {
  return (Object.keys(fieldLabels) as (keyof Terms)[]).map(field => {
    const term = terms[field];
    const value = term.state === 'VALUE' ? term.value
      : term.state === 'NOT_APPLICABLE' ? '不适用：' + term.reason
        : '待填写';
    return { label: fieldLabels[field], value };
  });
}
