import { useLayoutEffect, useRef, useState } from 'react';
import { createRequestOwner } from '../miniprogram/transport/lifecycle';
import { isServiceScopeGrant, type SessionSnapshot, type StaffAssignment, type StaffSessionStore, type ServiceScopeResult } from './staff-session';
import { StaffCapabilityTargetPickerForSession } from './staff-capability-target-picker';

type Props = {
  assignment: StaffAssignment;
  source: StaffSessionStore;
  snapshot: SessionSnapshot;
  loseAccess(kind: 'unauthenticated' | 'forbidden'): void;
  returnToAssignments(): void;
};

type Entry = Extract<ServiceScopeResult, { kind: 'ready' }>['entry'];
const availabilityText = { SERVICE_OPENING_NOT_VERIFIED: '尚未核实' } satisfies Record<Entry['availability']['reason'], string>;
const authorizationText = { ENTRY_AUTHORIZATION_SCOPE_NOT_APPROVED: '尚未获批' } satisfies Record<Entry['necessaryAuthorization']['reason'], string>;

function ServiceScopeFacts({ entry }: { entry: Entry }) {
  return <dl>
    <dt>当前内容版本</dt><dd>{entry.contentVersion}</dd>
    <dt>家庭看到的服务范围</dt><dd>{entry.serviceScope}</dd>
    <dt>向家庭展示的 AI 告知</dt><dd>{entry.aiDisclosure}</dd>
    <dt>服务是否开放</dt><dd>{availabilityText[entry.availability.reason]}</dd>
    <dt>入口所需授权范围</dt><dd>{authorizationText[entry.necessaryAuthorization.reason]}</dd>
  </dl>;
}

export function ServiceScope({assignment, source, snapshot, loseAccess, returnToAssignments}: Props) {
  const [opened,setOpened]=useState<{snapshot:SessionSnapshot;id:string}|null>(null);
  const isCurrent=source.getSnapshot()===snapshot&&!!snapshot.session?.openCapabilityTargetPicker&&isServiceScopeGrant(assignment);
  const pickerOpen=isCurrent&&opened?.snapshot===snapshot&&opened.id===assignment.id;
  const [result, setResult] = useState<ServiceScopeResult | null>(null);
  const reload = useRef<() => void>(() => {});
  const heading = useRef<HTMLHeadingElement>(null);
  // Keep the owner alive across unrelated parent renders; callbacks do not confer authority.
  const onLost = useRef(loseAccess);
  useLayoutEffect(() => { onLost.current = loseAccess; }, [loseAccess]);
  useLayoutEffect(() => {
    heading.current?.focus();
    let pending: ReturnType<typeof createRequestOwner> | undefined;
    const clear = () => { pending?.cancel(); pending = undefined; setResult(null); };
    const read = () => {
      clear();
      const session = snapshot.session;
      if (!session || source.getSnapshot() !== snapshot || document.visibilityState === 'hidden') return;
      const owner = createRequestOwner();
      pending = owner;
      const publish = (next: ServiceScopeResult) => {
        if (!owner.active || pending !== owner || source.getSnapshot() !== snapshot) return;
        if (next.kind === 'unauthenticated' || next.kind === 'forbidden') onLost.current(next.kind);
        else setResult(next);
      };
      void session.readServiceScope(assignment, owner.signal).then(publish, () => publish({kind: 'error'}));
    };
    reload.current = read;
    const onVisibility = () => { if (document.visibilityState === 'hidden') clear(); else read(); };
    window.addEventListener('focus', read);
    document.addEventListener('visibilitychange', onVisibility);
    read();
    return () => {
      pending?.cancel();
      reload.current = () => {};
      window.removeEventListener('focus', read);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [assignment, snapshot, source]);

  return <section aria-labelledby="service-scope-heading">
    <h2 tabIndex={-1} ref={heading} id="service-scope-heading">家庭入口的开放说明</h2>
    {result === null && <p role="status">正在核对分派并读取家庭入口…</p>}
    {result?.kind === 'error' && <p role="alert">暂时无法读取家庭入口的开放说明，请重新读取。</p>}
    {result?.kind === 'ready' && <ServiceScopeFacts entry={result.entry} />}
    <button type="button" className="refresh" onClick={() => reload.current()} disabled={result === null}>重新读取开放说明</button>{' '}
    {isCurrent&&!pickerOpen&&<button type="button" onClick={()=>setOpened({snapshot,id:assignment.id})}>管理工作人员授权</button>}
    {pickerOpen&&<StaffCapabilityTargetPickerForSession source={source} snapshot={snapshot} assignment={assignment}/>}
    <button type="button" onClick={returnToAssignments}>返回我的分派</button>
  </section>;
}
