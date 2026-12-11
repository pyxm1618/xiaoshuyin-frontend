import type { Transport, TransportSignal } from '../../transport/index';
import type { CaseLocator } from '../family-entry/journey';
import { readPhoneContractVersions } from './reader';
import type { PhoneContractContext, Version } from './reader';

export type ContractFaq =
  | { kind: 'closed' | 'loading' | 'unavailable' }
  | { kind: 'available'; version: string; topics: string[]; sourceText: string };

const unavailable: ContractFaq = { kind: 'unavailable' };

export async function readPhoneContractFaq(
  transport: Transport, context: PhoneContractContext, locator: CaseLocator, selected: Version, signal: TransportSignal,
): Promise<ContractFaq> {
  const selectionIsCurrent = async (): Promise<boolean> => {
    const view = await readPhoneContractVersions(transport, context, locator, signal);
    return view.kind === 'available' && view.active?.id === selected.id && view.active.version === selected.version
      && view.active.revision === selected.revision;
  };
  if (!await selectionIsCurrent() || signal.cancelled) return unavailable;
  const result = await transport.request('/api/v1/cases/{id}/digital-use/contract/faq', 'get', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId },
  });
  if (result.kind !== 'data' || result.status !== 200) return unavailable;
  const { meta, topics, sourceText, contract } = result.data;
  if (!meta.approved || !meta.contentVersion.trim() || !meta.sourceBlob.trim() || !sourceText.trim()
    || !topics.length || topics.some(topic => !topic.trim()) || contract.status !== 'ACTIVE'
    || contract.id !== selected.id || contract.version !== selected.version || !await selectionIsCurrent()) return unavailable;
  return { kind: 'available', version: meta.contentVersion, topics, sourceText };
}
