import './operations.css';
import { Refine, useMenu } from '@refinedev/core';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { createRequestOwner } from '../miniprogram/transport/lifecycle';
import { dataRightsAssignments, myPendingScope, processingStatusName, processingCategoryName, type VerifiedProcessingResult, type ScopeReceipt, type ScopeReceiptRecovery, type ClaimReceipt, type PendingDataRequests } from './assigned-data-requests';
import { referralCaseIds, isOriginalReferralGrant, type ContactChoice, type ContactWork, type AssignedReferralsResult } from './assigned-referrals';
import { ServiceScope } from './service-scope';
import { mountProfessionalCandidates, mountProfessionalReleasedVersions, professionalGrant } from './professional-candidates';
import { isServiceScopeGrant, isCurrentSafetyHoldAssignment, readCurrentAssignments, readCurrentReferrals, readCurrentSafetyHold, type SafetyHoldReading } from './staff-session';
import { ReferralOutcomePanel } from './referral-outcome-panel';
import type { ReferralOutcomeWork } from './referral-outcome';
import type { SessionSnapshot, StaffAssignment, StaffAssignmentsResult, StaffSessionStore } from './staff-session';

const assignmentHeading = '我的当前分派';
const assignmentAnchor = 'my-assignments';

const capabilityNames = {
  PROFESSIONAL_REVIEW: '专业内容审核',
  SAFETY_REVIEW: '安全审核',
  SAFETY_RESOLVE: '安全处置',
  DATA_RIGHTS: '数据权利处理',
  QUALITY_REVIEW: '质量抽查',
  EXCEPTION_SUPPORT: '异常事项支持',
  SERVICE_CONTROL: '服务运行控制',
} satisfies Record<StaffAssignment['capability'], string>;

const capabilityPaths = {
  PROFESSIONAL_REVIEW: 'M5 3h11v7M5 3v18h6M8 7h5M8 11h3M13 17l6-6 3 3-6 6-4 1z',
  SAFETY_REVIEW: 'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12l3 3 5-6',
  SAFETY_RESOLVE: 'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM9 12h6M12 9v6',
  DATA_RIGHTS: 'M6 2h8l6 6v12q0 2-2 2H6q-2 0-2-2V4q0-2 2-2zM13 2v5q0 2 2 2h5M8 13h8M8 17h5',
  QUALITY_REVIEW: 'M3 5l2 2 3-4M3 12l2 2 3-4M3 19l2 2 3-4M12 5h9M12 12h9M12 19h9',
  EXCEPTION_SUPPORT: 'M12 11C2 5 9 0 12 4c3-4 10 1 0 7ZM2 14h4v7H2zM6 15l4-2 5 2q1 2-1 2h-3M16 16l4-2q3 0 1 3l-6 4-9-2',
  SERVICE_CONTROL: 'M3 12h4v9H3zM10 3h4v18h-4zM17 8h4v13h-4z',
} satisfies Record<StaffAssignment['capability'], string>;

function OperationsNavigation() {
  const { menuItems } = useMenu();
  return <nav aria-label="运营导航">
    {menuItems.map((item) =>
      <a key={item.key} href={item.list} aria-current="location">{item.label}</a>)}
  </nav>;
}

function AssignmentList({ assignments, openReferrals, openDataRequests, openServiceScope, openProfessionalCandidates, canReadSafetyHold, openSafetyHold }: {
  canReadSafetyHold: boolean;
  openSafetyHold(assignment: StaffAssignment): void;
  openProfessionalCandidates(grantId: string): void;
  openServiceScope(assignment: StaffAssignment): void;
  assignments: StaffAssignment[];
  openReferrals(assignment: StaffAssignment): void;
  openDataRequests(assignment: StaffAssignment): void;
}) {
  const professional = professionalGrant(assignments);
  const cases = referralCaseIds(assignments);
  const dataRights = new Set(dataRightsAssignments(assignments).map(assignment => assignment.id));
  return <ul className="assignments">
    {assignments.map((assignment) =>
      <li key={assignment.id}>
        <div className="assignment-heading">
          <strong>
            <svg width="40" height="40" viewBox="0 0 24 24" aria-hidden="true"
              fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d={capabilityPaths[assignment.capability]} />
            </svg>
            {capabilityNames[assignment.capability]}
          </strong>
          <dl>
            <dt>范围</dt>
            <dd>{assignment.scope === 'GLOBAL' ? '全局' : '个案'}</dd>
          </dl>
        </div>
        <dl className="identifiers">
          {assignment.familyId !== null && <><dt>家庭编号</dt><dd><span className="identifier">{assignment.familyId}</span></dd></>}
          {assignment.caseId !== null && <><dt>个案编号</dt><dd><span className="identifier">{assignment.caseId}</span></dd></>}
        </dl>
        {assignment.caseId && assignment.capability === 'EXCEPTION_SUPPORT' && assignment.scope === 'CASE'
          && cases.has(assignment.caseId) && <button type="button"
            onClick={() => openReferrals(assignment)}>查看此案待处理转介</button>}
        {canReadSafetyHold && isCurrentSafetyHoldAssignment(assignment, assignments) && <button type="button"
          onClick={() => openSafetyHold(assignment)}>查看此案安全暂停登记</button>}
        {professional.kind === 'ready' && professional.id === assignment.id && <button type="button"
          onClick={() => openProfessionalCandidates(professional.id)}>查看专业知识候选版本</button>}
        {professional.kind === 'error' && assignment.capability === 'PROFESSIONAL_REVIEW' && assignment.scope === 'GLOBAL'
          && <p role="alert">暂时无法核实专业审核分派。</p>}
        {isServiceScopeGrant(assignment) && <button type="button"
          onClick={() => openServiceScope(assignment)}>查看家庭入口的开放说明</button>}
        {dataRights.has(assignment.id) && <button type="button"
          onClick={() => openDataRequests(assignment)}>查看此案待核对的资料申请</button>}
      </li>)}
  </ul>;
}

function CaseReferrals({ assignment, snapshot, source, returnToAssignments, loseAccess }: {
  assignment: StaffAssignment;
  snapshot: SessionSnapshot;
  source: StaffSessionStore;
  returnToAssignments(): void;
  loseAccess(kind: 'unauthenticated' | 'forbidden'): void;
}) {
  const caseId = assignment.caseId!;
  const [result, setResult] = useState<AssignedReferralsResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [outcomes,setOutcomes]=useState<ReferralOutcomeWork|null>(null);

  useEffect(() => readCurrentReferrals(source, snapshot, caseId, result => {
    if (result.kind === 'unauthenticated' || result.kind === 'forbidden') loseAccess(result.kind);
    else setResult(result);
  }), [attempt, caseId, snapshot, source]);

  function refresh() {
    setResult(null);
    setAttempt(current => current + 1);
  }

  useEffect(() => {
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);

  function openOutcomes() {
    if (source.getSnapshot()!==snapshot) return;
    const work=snapshot.session?.openReferralOutcome?.(assignment);
    if (work) setOutcomes(work);
  }
  if (outcomes) return <ReferralOutcomePanel work={outcomes} loseAccess={loseAccess}
    close={()=>{setOutcomes(null);refresh();}}/>;

  return <section aria-labelledby="referral-heading">
    <h2 id="referral-heading">此案待处理转介</h2>
    <p className="case-source">个案编号：<span className="identifier">{caseId}</span></p>
    {result === null && <p role="status">正在核对当前分派并读取转介…</p>}
    {result?.kind === 'error' && <p role="alert">暂时无法核实此案的转介记录。请重新读取。</p>}
    {result?.kind === 'ready' && (result.items.length === 0
      ? <p role="status">此案当前没有待处理转介。</p>
      : <>
        <p className="scope-note">以下为系统状态和记录时间。服务对象、资源和实际衔接情况仍待核对。</p>
        <ul>{result.items.map(item => <li key={item.referralId}>
          <strong>{item.status === 'ACCEPTED' ? '已接受' : '已记录联系尝试'}</strong>
          <dl>
            <dt>系统记录时间（UTC）</dt><dd><time dateTime={item.recordedAt}>{item.recordedAt}</time></dd>
            <dt>记录版本</dt><dd>{item.version}</dd>
          </dl>
        </li>)}</ul>
      </>)}
    <ContactPanel assignment={assignment} snapshot={snapshot} source={source} refreshRaw={refresh} loseAccess={loseAccess} />
    {snapshot.session?.openReferralOutcome && <button type="button" onClick={openOutcomes}
      disabled={result?.kind!=='ready'}>核对已发生的转介结果</button>}{' '}
    <button className="refresh" type="button" onClick={refresh} disabled={result === null}>重新读取此案</button>{' '}
    <button type="button" onClick={returnToAssignments}>返回我的分派</button>
  </section>;
}

type Confirmation = { row:ContactChoice; phase:'confirm'|'sending'|'unknown' };
function ContactPanel({ assignment, snapshot, source, refreshRaw, loseAccess }: {
  assignment:StaffAssignment; snapshot:SessionSnapshot; source:StaffSessionStore;
  refreshRaw():void; loseAccess(kind:'unauthenticated'|'forbidden'):void;
}) {
  const handle=useRef<ContactWork|null>(null);
  const lifetime=useRef<ReturnType<typeof createRequestOwner>|null>(null);
  const [rows,setRows]=useState<ContactChoice[]>([]);
  const [mode,setMode]=useState<'off'|'loading'|'ready'|'unavailable'|'error'>('off');
  const [confirmation,setConfirmation]=useState<Confirmation|null>(null);
  const [notice,setNotice]=useState('');
  const submitted=useRef(false);
  const activeRead=useRef(0);
  const scopeCheck=useRef<(()=>Promise<void>)|null>(null);
  const scopeLocked=useRef(false);
  const [scopeState,setScopeState]=useState<'ready'|'checking'|'unverified'>('ready');
  const confirmationRef=useRef<Confirmation|null>(null);
  const panel=useRef<HTMLDivElement>(null);
  const live=()=>!!lifetime.current?.active && source.getSnapshot()===snapshot;
  function show(value:Confirmation|null) { confirmationRef.current=value; setConfirmation(value); }
  async function load() {
    const w=handle.current, owner=lifetime.current;
    if (!w || !owner || !live() || scopeLocked.current || confirmationRef.current || submitted.current) return;
    const generation=++activeRead.current;
    setRows([]); setMode('loading');
    const r=await w.read(owner.signal);
    if (!live() || handle.current!==w || generation!==activeRead.current) return;
    if (r.kind==='unauthenticated' || r.kind==='forbidden') { loseAccess(r.kind); return; }
    if (r.kind==='ready') { setRows(r.items); setMode('ready'); }
    else setMode(r.kind==='unavailable'?'unavailable':'error');
  }
  useEffect(()=>{
    const owner=createRequestOwner(); lifetime.current=owner;
    const w=snapshot.session?.openReferralContact?.(assignment) ?? null; handle.current=w;
    if (w) void load();
    let focusSeq=0;
    const focus=async()=>{
      if (!w || !live() || !snapshot.session) return;
      const seq=++focusSeq; ++activeRead.current;
      scopeLocked.current=true;setScopeState('checking');setRows([]);setNotice('');
      if (confirmationRef.current?.phase==='confirm') {w.cancel();show(null);}
      const auth=await snapshot.session.readAssignments(owner.signal).catch(()=>({kind:'error' as const}));
      if (!live() || seq!==focusSeq) return;
      if (auth.kind==='error') {setScopeState('unverified');return;}
      if (auth.kind!=='ready' || !isOriginalReferralGrant(assignment,auth.assignments)) {
        w.dispose(); handle.current=null; setRows([]); show(null); setNotice(''); setMode('off');
        loseAccess(auth.kind==='unauthenticated'?'unauthenticated':'forbidden'); return;
      }
      scopeLocked.current=false;setScopeState('ready');
      if (!confirmationRef.current && !submitted.current) void load();
    };
    scopeCheck.current=focus;window.addEventListener('focus',focus);
    return ()=>{scopeCheck.current=null;window.removeEventListener('focus',focus);owner.cancel();w?.dispose();handle.current=null;};
  },[assignment,snapshot,source]);
  useLayoutEffect(()=>{if (confirmation && confirmation.phase!=='sending') panel.current?.focus();},[confirmation]);
  function pick(row:ContactChoice) {
    if (!live() || scopeLocked.current || confirmationRef.current || !handle.current?.confirm(row)) return;
    setNotice(''); show({row,phase:'confirm'});
  }
  async function submit() {
    const w=handle.current, owner=lifetime.current, c=confirmationRef.current;
    if (!w || !owner || !c || scopeLocked.current || submitted.current || !live()) return;
    submitted.current=true; show({...c,phase:'sending'});
    const r=await w.submit(owner.signal);
    submitted.current=false;
    if (!live() || handle.current!==w) return;
    if (r.kind==='unauthenticated' || r.kind==='forbidden') {loseAccess(r.kind);return;}
    if (r.kind==='unknown') {show({...c,phase:'unknown'});return;}
    if (r.kind==='busy') return;
    show(null);setRows([]);
    if (r.kind==='recorded') {
      setNotice('已登记联系尝试，未表示已接通。登记时间：'+r.at);
      refreshRaw(); void load(); return;
    }
    const reason=r.kind==='conflict'?'转介记录已变化，请重新选择。'
      :r.kind==='ineligible'?'原联系记录已不能办理，请重新核对。'
      :'暂时无法办理，请重新读取。';
    setNotice(reason);refreshRaw();void load();
  }
  if (mode==='off') return null;
  if (scopeState!=='ready') return <section aria-label="核对当前分派"><p role="status">{scopeState==='checking'
    ?'正在重新核对你的分派…':'暂时无法确认当前分派，不能办理。'}</p>
    {scopeState==='unverified' && <button type="button" onClick={()=>void scopeCheck.current?.()}>重新核对分派</button>}</section>;
  return <section aria-label="登记已发生的联系尝试">
    <h3>登记已发生的联系尝试</h3>
    {notice && <p role="status">{notice}</p>}
    {mode==='loading' && <p role="status">正在核对可办理记录…</p>}
    {mode==='unavailable' && <p role="status">目前没有可核实的联系来源，只能查看转介状态。</p>}
    {mode==='error' && <p role="alert">未能核对联系记录，暂不能登记。</p>}
    {mode==='ready' && !confirmation && rows.length===0 && <p>目前没有可登记的联系尝试。</p>}
    {mode==='ready' && !confirmation && rows.length>0 && <ul>{rows.map((r,index)=><li key={index}>
      <strong>{r.title}</strong> · <time dateTime={r.when}>{r.when}</time><p>{r.detail}</p>
      <button type="button" disabled={!r.available || confirmation!==null} onClick={()=>pick(r)}>
        {r.available?'选择这条联系记录':'无法准确辨认，暂不能登记'}</button>
    </li>)}</ul>}
    {confirmation && <div ref={panel} tabIndex={-1} role="group" aria-label="确认登记">
      {confirmation.phase==='confirm' && <><strong>{confirmation.row.title}</strong><p>{confirmation.row.detail} · {confirmation.row.when}</p></>}
      <p role="status">{confirmation.phase==='unknown'?'本次登记结果尚未确认。可用原请求再次核对，不会新增一次联系。':
        confirmation.phase==='sending'?'正在提交登记…':'仅登记这次已发生的尝试，不表示已经接通。'}</p>
      <button type="button" disabled={confirmation.phase==='sending'} onClick={()=>void submit()}>
        {confirmation.phase==='unknown'?'核对同一次登记':'确认登记联系尝试'}</button>
      {confirmation.phase==='confirm' && <button type="button" onClick={()=>{handle.current?.cancel();show(null);}}>取消</button>}
    </div>}
    {!confirmation && (mode==='error' || mode==='unavailable') && <button type="button" onClick={()=>void load()}>重新核对联系来源</button>}
  </section>;
}

type ClaimIntent = { action: 'claim' | 'verify'; requestId: string; submittedAt: string; key: string; state: 'confirm' | 'submitting' | 'unknown' };

// This is a read-only view of the current original handler's still-pending work.
// Its rows never enter the existing claim/verification UI or its original intent.
function VerifiedProcessingView({ assignment, snapshot, source, goBack, returnToAssignments, loseAccess }: {
  assignment: StaffAssignment;
  snapshot: SessionSnapshot;
  source: StaffSessionStore;
  goBack(): void;
  returnToAssignments(): void;
  loseAccess(kind: 'unauthenticated' | 'forbidden'): void;
}) {
  const [reading, setReading] = useState<VerifiedProcessingResult | null>(null);
  const [page, setPage] = useState<{ cursor?: string }>({});
  const active = useRef<ReturnType<typeof createRequestOwner> | null>(null);
  function reload(cursor?: string) {
    active.current?.cancel();
    setReading(null);
    setPage(cursor === undefined ? {} : { cursor });
  }
  useLayoutEffect(() => {
    const owner = createRequestOwner();
    active.current = owner;
    const accept = (result: VerifiedProcessingResult) => {
      if (!owner.active || source.getSnapshot() !== snapshot) return;
      if (result.kind === 'unauthenticated') {
        setReading(null);
        source.replace(null);
      } else if (result.kind === 'forbidden') {
        setReading(null);
        loseAccess('forbidden');
      } else setReading(result);
    };
    void snapshot.session?.readVerifiedProcessing(assignment, page.cursor, owner.signal)
      .then(accept, () => accept({ kind: 'error' }));
    return owner.cancel;
  }, [assignment, page, snapshot, source]);
  useEffect(() => {
    const recheck = () => reload();
    window.addEventListener('focus', recheck);
    return () => window.removeEventListener('focus', recheck);
  }, []);
  function leave(action: () => void) {
    active.current?.cancel();
    action();
  }
  return <section aria-labelledby="verified-processing-heading">
    <h2 id="verified-processing-heading">我已核实的办理进度</h2>
    <p className="case-source">个案编号：<span className="identifier">{assignment.caseId}</span></p>
    <p>只显示你已核实、仍需处理的申请。核实范围不代表删除已经完成。</p>
    {reading === null && <p role="status">正在核对当前分派并读取办理进度…</p>}
    {reading?.kind === 'error' && <p role="alert">暂时无法核实办理进度，请重新读取。</p>}
    {reading?.kind === 'invalidCursor' && <p role="alert">本页无法读取，请返回首页重新核对。</p>}
    {reading?.kind === 'ready' && <>
      {reading.page.items.length === 0
        ? <p role="status">{page.cursor ? '这一页没有你已核实、仍需处理的申请。' : '此案当前没有你已核实、仍需处理的申请。'}</p>
        : <ul className="requests">{reading.page.items.map(row => <li key={row.requestId}>
          <strong>{processingStatusName(row.status)}</strong>
          <p>申请编号：<span className="identifier">{row.requestId}</span></p>
          <p>核实时间（UTC）：<time dateTime={row.verifiedAt}>{row.verifiedAt}</time></p>
          <p>在线办理期限（UTC）：<time dateTime={row.onlineDueAt}>{row.onlineDueAt}</time></p>
          <p>仍需处理：{row.pendingCategories.map(processingCategoryName).join('、')}</p>
        </li>)}</ul>}
      {reading.page.nextCursor !== null && <button type="button" onClick={() => reload(reading.page.nextCursor!)}>下一页</button>}
    </>}
    {(page.cursor !== undefined || reading?.kind === 'invalidCursor') && <button type="button" onClick={() => reload()}>返回首页</button>}
    <button className="refresh" type="button" onClick={() => reload()} disabled={reading === null}>重新读取办理进度</button>{' '}
    <button type="button" onClick={() => leave(goBack)}>返回申请核对</button>{' '}
    <button type="button" onClick={() => leave(returnToAssignments)}>返回我的分派</button>
  </section>;
}

function CaseDataRequests({ assignment, snapshot, source, returnToAssignments, loseAccess }: {
  assignment: StaffAssignment;
  snapshot: SessionSnapshot;
  source: StaffSessionStore;
  returnToAssignments(): void;
  loseAccess(kind: 'unauthenticated' | 'forbidden'): void;
}) {
  const [result, setResult] = useState<PendingDataRequests | null>(null);
  const [progress, setProgress] = useState(false);
  const listOwner = useRef<ReturnType<typeof createRequestOwner> | null>(null);
  const [read, setRead] = useState<{ cursor?: string; mine: boolean }>({ mine: false });
  const [intent, setIntent] = useState<ClaimIntent | null>(null);
  const [verified, setVerified] = useState<ScopeReceipt | null>(null);
  const verifying = intent?.action === 'verify';
  const [receipt, setReceipt] = useState<ClaimReceipt | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const claimOwner = useRef<ReturnType<typeof createRequestOwner> | null>(null);
  const recovery = useRef<ScopeReceiptRecovery | null>(null);
  const [recovering, setRecovering] = useState(false);

  const claimPanel = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLButtonElement | null>(null);
  const requestsHeading = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    if (!intent) {
      if (returnFocus.current) {
        const trigger = returnFocus.current;
        returnFocus.current = null;
        (trigger.isConnected ? trigger : requestsHeading.current)?.focus();
      }
      return;
    }
    if (intent.state !== 'submitting' && result?.kind === 'ready') {
      claimPanel.current?.focus({ preventScroll: true });
      claimPanel.current?.scrollIntoView({ block: 'center' });
    }
  }, [intent, result]);

  function refresh(cursor?: string) {
    setResult(null);
    setRead(previous => ({ mine: previous.mine, ...(cursor ? { cursor } : {}) }));
  }

  function switchList() {
    setResult(null);
    setIntent(null);
    setReceipt(null);
    setVerified(null);
    setNotice(null);
    setRead({ mine: !read.mine });
  }

  useEffect(() => {
    if (progress) return;
    const owner = createRequestOwner();
    listOwner.current = owner;
    const accept = (reading: PendingDataRequests) => {
      if (!owner.active || source.getSnapshot() !== snapshot) return;
      if (reading.kind === 'unauthenticated' || reading.kind === 'forbidden') {
        loseAccess(reading.kind);
        return;
      }
      if (reading.kind === 'ready') {
        setIntent(current => current && current.state === 'confirm' && (read.mine || current.action === 'claim')
          && !reading.page.items.some(item => item.requestId === current.requestId && item.submittedAt === current.submittedAt)
          ? null : current);
      }
      setResult(reading);
    };
    void snapshot.session?.readDataRequests(assignment, read.cursor, owner.signal, read.mine ? myPendingScope : undefined)
      .then(accept, () => accept({ kind: 'error' }));
    return owner.cancel;
  }, [assignment, read, snapshot, source, progress]);

  useEffect(() => {
    const recheck = () => {
      if (claimOwner.current) return;
      setResult(null);
      setRead(previous => previous.mine ? { ...previous } : { mine: false });
    };
    window.addEventListener('focus', recheck);
    return () => {
      window.removeEventListener('focus', recheck);
      claimOwner.current?.cancel();
      recovery.current?.dispose();
      recovery.current = null;
    };
  }, []);

  async function recoverReceipt() {
    const handle = recovery.current;
    if (!handle || !intent || intent.action !== 'verify' || intent.state !== 'unknown'
      || result?.kind !== 'ready' || claimOwner.current || source.getSnapshot() !== snapshot) return;
    const owner = createRequestOwner();
    claimOwner.current = owner;
    setRecovering(true);
    setNotice(null);
    const reading = await handle.read(owner.signal).catch(() => ({ kind: 'unknown' } as const));
    if (!owner.active || source.getSnapshot() !== snapshot || recovery.current !== handle) return;
    claimOwner.current = null;
    setRecovering(false);
    if (reading.kind === 'unauthenticated' || reading.kind === 'forbidden') {
      handle.dispose();
      recovery.current = null;
      loseAccess(reading.kind);
    } else if (reading.kind === 'verified') {
      handle.dispose();
      recovery.current = null;
      setIntent(null);
      setReceipt(null);
      setVerified(reading.receipt);
      refresh(read.mine ? read.cursor : undefined);
    } else {
      setNotice('暂未取得本次核实回执，不能确认核实成功。查询不会重新办理。');
    }
  }

  async function submit() {
    if (!intent || intent.state === 'submitting' || claimOwner.current || result?.kind !== 'ready'
      || !snapshot.session || source.getSnapshot() !== snapshot) return;
    const target = read.mine
      ? result.page.items.find(item => item.requestId === intent.requestId && item.submittedAt === intent.submittedAt)
      : receipt;
    if (verifying ? !target || target.requestId !== intent.requestId : read.mine || receipt !== null) return;
    if (!verifying && intent.state === 'confirm' && !result.page.items.some(item => item.requestId === intent.requestId)) {
      setIntent(null);
      refresh();
      return;
    }

    const owner = createRequestOwner();
    claimOwner.current = owner;
    setIntent({ ...intent, state: 'submitting' });
    setNotice(null);
    const claim = await (verifying && target
      ? snapshot.session.verifyDataRequestScope(assignment, target, intent.key, owner.signal)
      : snapshot.session.claimDataRequest(assignment, intent.requestId, intent.key, owner.signal))
      .catch(() => ({ kind: 'unknown' } as const));
    if (!owner.active || source.getSnapshot() !== snapshot) {
      if (claim.kind === 'unknown' && 'recovery' in claim) claim.recovery?.dispose();
      return;
    }
    claimOwner.current = null;

    if (claim.kind === 'unauthenticated' || claim.kind === 'forbidden') {
      recovery.current?.dispose();
      recovery.current = null;
      loseAccess(claim.kind);
    } else if (claim.kind === 'unknown') {
      if (verifying && 'recovery' in claim && claim.recovery) {
        recovery.current?.dispose();
        recovery.current = claim.recovery;
      }
      setIntent({ ...intent, state: 'unknown' });
      refresh(read.mine ? read.cursor : undefined);
    } else {
      recovery.current?.dispose();
      recovery.current = null;
      setIntent(null);
      if (verifying) setReceipt(null);
      if (claim.kind === 'verified') setVerified(claim.receipt);
      else if (verifying) setNotice(claim.kind === 'conflict'
        ? '申请状态已变化，正在重新读取。' : '未能核实申请范围，正在重新读取。');
      else if (claim.kind === 'claimed') {
        setVerified(null);
        setReceipt(claim.receipt);
      }
      else if (claim.kind === 'conflict') setNotice('这条申请的接手状态已变化，正在重新读取。');
      else setNotice('暂时无法接手这条申请，请重新读取后再试。');
      refresh();
    }
  }

  const missingRetry = read.mine && intent?.state === 'unknown' && result?.kind === 'ready'
    && !result.page.items.some(item => item.requestId === intent.requestId && item.submittedAt === intent.submittedAt);
  if (progress) return <VerifiedProcessingView {...{ assignment, snapshot, source, returnToAssignments, loseAccess }}
    goBack={() => { setResult(null); setRead({ mine: read.mine }); setProgress(false); }} />;
  return <section aria-labelledby="data-requests-heading">
    <h2 id="data-requests-heading" tabIndex={-1} ref={requestsHeading}>{read.mine ? '我已接手，待核实范围' : '此案待核对的资料申请'}</h2>
    <button type="button" disabled={intent?.state === 'submitting' || intent?.state === 'unknown'} onClick={switchList}>
      {read.mine ? '查看待接手申请' : '我已接手，待核实范围'}
    </button>
    <button type="button" disabled={intent !== null || receipt !== null || recovering}
      onClick={() => { listOwner.current?.cancel(); setResult(null); setVerified(null); setNotice(null); setProgress(true); }}>查看我已核实的办理进度</button>
    <p className="case-source">个案编号：<span className="identifier">{assignment.caseId}</span></p>
    {notice && <p role="status">{notice}</p>}
    {result === null && <p role="status">{read.mine ? '正在读取我已接手的申请…' : '正在核对当前分派并读取申请…'}</p>}
    {result?.kind === 'error' && <p role="alert">{verified ? '范围已核实，尚未确认删除完成。' : ''}
      {read.mine ? '暂时无法读取我已接手的申请。' : '暂时无法核实此案的申请。'}请重新读取。</p>}
    {result?.kind === 'ready' && <>
      {verified && <p className="receipt" role="status">范围已核实，正在办理，尚未确认删除完成。
        <span>申请编号：{verified.requestId}</span>
        <span>核实时间（UTC）：<time dateTime={verified.verifiedAt}>{verified.verifiedAt}</time></span>
        <span>在线办理期限（UTC）：<time dateTime={verified.onlineDueAt}>{verified.onlineDueAt}</time></span>
      </p>}
      {receipt && <p className="receipt" role="status">已接手范围核对，请先核实这条申请，再接手下一条。
        <span>申请编号：<span className="receipt-value"><span className="identifier">{receipt.requestId}</span>。</span></span>
        <span>接手时间（UTC）：<time dateTime={receipt.claimedAt}>{receipt.claimedAt}</time></span>
      </p>}
      {receipt && <button type="button" disabled={intent !== null} onClick={event => {
        returnFocus.current = event.currentTarget;
        setIntent({ action: 'verify', requestId: receipt.requestId, submittedAt: receipt.claimedAt,
          key: crypto.randomUUID(), state: 'confirm' });
      }}>核实申请范围</button>}
      {result.page.items.length === 0
        ? <p role="status">{read.mine ? (read.cursor ? '这一页没有本人待核实的申请。' : '此案当前没有本人待核实的申请。')
          : read.cursor ? '这一页没有待接手的申请。' : '此案当前没有待接手的申请。'}</p>
        : <ul className="requests">{result.page.items.map(item => <li key={item.requestId}
          className={intent?.requestId === item.requestId ? 'selected' : undefined}>
          <strong>删除本人一条回答的申请</strong>
          <p>提交时间（UTC）：<time dateTime={item.submittedAt}>{item.submittedAt}</time></p>
          <p>申请编号：<span className="identifier">{item.requestId}</span></p>
          <button className="primary" type="button" disabled={intent !== null || receipt !== null || verified?.requestId === item.requestId}
            onClick={event => {
              returnFocus.current = event.currentTarget;
              setIntent({ action: read.mine ? 'verify' : 'claim', requestId: item.requestId, submittedAt: item.submittedAt,
                key: crypto.randomUUID(), state: 'confirm' });
            }}>{read.mine ? '核实申请范围' : '接手核对'}</button>
        </li>)}</ul>}
      {result.page.nextCursor !== null && <button type="button" disabled={intent !== null}
        onClick={() => refresh(result.page.nextCursor!)}>下一页</button>}
    </>}
    {missingRetry && !recovery.current && <p role="status">当前页已找不到这条申请，无法确认核实结果。请重新查看分派。</p>}
    {intent && (!missingRetry || recovery.current) && <div className="claim" role="group" aria-labelledby="claim-heading"
      ref={claimPanel} tabIndex={-1} onKeyDown={event => {
        if (event.key === 'Escape' && intent.state === 'confirm') setIntent(null);
      }}>
      <strong id="claim-heading">{verifying ? '核实申请范围' : '本次接手核对'}</strong>
      {intent.state === 'confirm' && result?.kind === 'ready' && <>
        <p>{verifying ? '确认核实这条申请的范围？' : '确认接手这条申请的范围核对？'}</p>
        <dl>
          <dt>申请范围</dt><dd>删除本人一条回答</dd>
          <dt>申请编号</dt><dd><span className="identifier">{intent.requestId}</span></dd>
          <dt>{verifying && !read.mine ? '接手' : '提交'}时间（UTC）</dt><dd><time dateTime={intent.submittedAt}>{intent.submittedAt}</time></dd>
        </dl>
        <p>{verifying ? '核实后开始计算办理时限，并停止使用已核实范围内的内容。核实不代表已删除回答。' : '此操作只接手核对。'}</p>
      </>}
      {intent.state === 'submitting' && <p role="status">{verifying ? '正在核实范围…' : '正在提交接手…'}</p>}
      {intent.state === 'unknown' && <p role="status">{verifying
        ? missingRetry ? '当前页已找不到这条申请，核实结果尚不明确。' : '核实结果尚不明确，可重试同一次核实。'
        : '尚未核实是否接手成功。可以重试同一次接手。'}</p>}
      {verifying && intent.state === 'unknown' && recovery.current && <button className="primary" type="button"
        disabled={recovering || result?.kind !== 'ready'} onClick={() => void recoverReceipt()}>
        {recovering ? '正在查询回执…' : '查询本次核实回执'}
      </button>}
      {!missingRetry && <button className="primary" type="button" disabled={recovering || intent.state === 'submitting' || result?.kind !== 'ready'}
        onClick={() => void submit()}>{verifying
          ? (intent.state === 'unknown' ? '重试同一次核实' : '确认核实范围')
          : intent.state === 'unknown' ? '重试同一次接手' : '确认接手核对'}</button>}
      {intent.state === 'confirm' && <button type="button" onClick={() => setIntent(null)}>取消</button>}
    </div>}
    <button className="refresh" type="button" disabled={recovering || result === null || intent?.state === 'submitting'}
      onClick={() => refresh(read.mine && intent?.state === 'unknown' ? read.cursor : undefined)}>重新读取此案</button>{' '}
    <button type="button" onClick={returnToAssignments}>返回我的分派</button>
  </section>;
}

// Only the current React operations route owns this DOM subtree. The retained
// read-only component has no direct credential/transport or account authority.
function ProfessionalCandidatesView({ grantId, snapshot, source, returnToAssignments, loseAccess }: {
  grantId: string;
  snapshot: SessionSnapshot;
  source: StaffSessionStore;
  returnToAssignments(): void;
  loseAccess(kind: 'unauthenticated' | 'forbidden'): void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const actions = useRef({returnToAssignments, loseAccess});
  useLayoutEffect(() => { actions.current = {returnToAssignments, loseAccess}; }, [returnToAssignments, loseAccess]);
  useLayoutEffect(() => {
    const session = snapshot.session;
    if (!host.current || !session || source.getSnapshot() !== snapshot) return;
    const region = host.current;
    let generation = 0;
    let cleanup: (() => void) | undefined;
    const show = (view: 'candidates' | 'released') => {
      const opened = ++generation;
      cleanup?.();
      cleanup = undefined;
      if (source.getSnapshot() !== snapshot) return;
      const current = () => generation === opened && source.getSnapshot() === snapshot;
      const check = session.readAssignments.bind(session);
      const sharedActions = {
        subscribeSessionChange: (listener: () => void) => source.subscribe(listener),
        leave: () => { if (current()) actions.current.returnToAssignments(); },
        lost: (kind: 'unauthenticated' | 'forbidden') => {
          if (!current()) return;
          if (kind === 'unauthenticated') source.replace(null);
          else actions.current.loseAccess(kind);
        },
      };
      // Switching views disposes the old reader synchronously, including its
      // accepted page, cursor and late errors. Each visit starts at its own first page.
      cleanup = view === 'candidates'
        ? mountProfessionalCandidates(region, {
          current, check,
          fetchPage: (after, signal) => session.readProfessionalCandidatePage(after, signal),
        }, grantId, {
          ...sharedActions,
          openReleasedVersions: () => { if (current()) show('released'); },
        })
        : mountProfessionalReleasedVersions(region, {
          current, check,
          fetchPage: (after, signal) => session.readProfessionalReleasedVersionsPage(after, signal),
        }, grantId, {
          ...sharedActions,
          openCandidates: () => { if (current()) show('candidates'); },
        });
    };
    show('candidates');
    return () => { ++generation; cleanup?.(); };
  }, [grantId, snapshot, source]);
  return <div ref={host} />;
}

function CaseCurrentSafetyHold({ assignment, snapshot, source, returnToAssignments, loseAccess }: {
  assignment: StaffAssignment;
  snapshot: SessionSnapshot;
  source: StaffSessionStore;
  returnToAssignments(): void;
  loseAccess(kind: 'unauthenticated' | 'forbidden'): void;
}) {
  const [reading, setReading] = useState<SafetyHoldReading | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const actions = useRef({ returnToAssignments, loseAccess });
  const reload = useRef<() => void>(() => {});
  useLayoutEffect(() => { actions.current = { returnToAssignments, loseAccess }; }, [returnToAssignments, loseAccess]);
  useLayoutEffect(() => {
    let active = true, generation = 0;
    let cancel: (() => void) | undefined;
    const clear = () => { ++generation; cancel?.(); cancel = undefined; setReading(null); };
    const start = () => {
      clear();
      if (!active || source.getSnapshot() !== snapshot || document.visibilityState === 'hidden') return;
      const readGeneration = generation;
      cancel = readCurrentSafetyHold(source, snapshot, assignment, value => {
        if (!active || readGeneration !== generation || source.getSnapshot() !== snapshot
          || document.visibilityState === 'hidden') return;
        if (value.kind === 'unauthenticated' || value.kind === 'forbidden') {
          setReading(null);
          actions.current.loseAccess(value.kind);
        } else setReading(value);
      });
      if (!cancel) setReading({ kind: 'error' });
    };
    const onVisibility = () => document.visibilityState === 'hidden' ? clear() : start();
    reload.current = start;
    window.addEventListener('focus', start);
    document.addEventListener('visibilitychange', onVisibility);
    heading.current?.focus();
    start();
    return () => {
      active = false; ++generation; cancel?.();
      reload.current = () => {};
      window.removeEventListener('focus', start);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [assignment, snapshot, source]);

  const current = source.getSnapshot() === snapshot;
  const entry = current && reading?.kind === 'ready' ? reading.entry : null;
  return <section aria-labelledby="safety-hold-heading">
    <h2 id="safety-hold-heading" tabIndex={-1} ref={heading}>安全暂停登记</h2>
    {!current || reading === null ? <p role="status">正在核对当前分派与登记状态…</p>
      : reading.kind !== 'ready' ? <p role="alert">暂时无法读取安全暂停登记，请重试。</p>
      : entry?.state === 'REGISTERED' ? <>
        <p role="status">当前已登记安全暂停。</p>
        <p>登记时间（UTC）：<time dateTime={entry.recordedAt}>{entry.recordedAt}</time></p>
      </> : entry?.state === 'NOT_REGISTERED'
        ? <p role="status">当前未登记安全暂停。仅反映系统登记，不代表没有风险或安全处置已完成。</p>
        : entry?.state === 'UNAVAILABLE' ? <p role="status">当前无法确认安全暂停登记状态。</p>
          : <p role="alert">暂时无法读取安全暂停登记，请重试。</p>}
    <button type="button" onClick={() => reload.current()}>重新读取登记状态</button>{' '}
    <button type="button" onClick={returnToAssignments}>返回我的分派</button>
  </section>;
}

function SessionAssignments({ snapshot, source }: {
  snapshot: SessionSnapshot;
  source: StaffSessionStore;
}) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<StaffAssignmentsResult | null>(null);

  const [referralAssignment, setReferralAssignment] = useState<StaffAssignment | null>(null);
  const [dataRightsAssignment, setDataRightsAssignment] = useState<StaffAssignment | null>(null);
  const [professionalGrantId, setProfessionalGrantId] = useState<string | null>(null);
  const [serviceGrant, setServiceGrant] = useState<StaffAssignment | null>(null);
  const [safetyHoldAssignment, setSafetyHoldAssignment] = useState<StaffAssignment | null>(null);
  const [accessLost, setAccessLost] = useState<'referrals' | 'data-requests' | 'service-scope' | 'professional-candidates' | 'safety-hold' | null>(null);

  useEffect(() => readCurrentAssignments(source, snapshot, setResult), [attempt, snapshot, source]);

  function refresh() {
    setProfessionalGrantId(null);
    setServiceGrant(null);
    setReferralAssignment(null);
    setDataRightsAssignment(null);
    setSafetyHoldAssignment(null);
    setResult(null);
    setAttempt(current => current + 1);
  }

  function loseAccess(kind: 'unauthenticated' | 'forbidden', view: 'referrals' | 'data-requests' | 'service-scope' | 'professional-candidates' | 'safety-hold') {
    setProfessionalGrantId(null);
    setServiceGrant(null);
    setReferralAssignment(null);
    setDataRightsAssignment(null);
    setSafetyHoldAssignment(null);
    if (kind === 'unauthenticated') setResult({ kind });
    else {
      setAccessLost(view);
      refresh();
    }
  }

  // A returned-to-tab assignment list must not keep offering a withdrawn service scope.
  // Other case pages retain their existing refresh and cancellation behavior.
  const serviceEntryVisible = result?.kind === 'ready' && result.assignments.some(isServiceScopeGrant);
  const professionalEntryVisible = result?.kind === 'ready' && professionalGrant(result.assignments).kind !== 'forbidden';
  const canReadSafetyHold = !!snapshot.session?.readSafetyHold;
  const safetyHoldEntryVisible = canReadSafetyHold && result?.kind === 'ready'
    && result.assignments.some(row => isCurrentSafetyHoldAssignment(row, result.assignments));
  useEffect(() => {
    if (referralAssignment || dataRightsAssignment || serviceGrant || professionalGrantId || safetyHoldAssignment
      || (!serviceEntryVisible && !professionalEntryVisible && !safetyHoldEntryVisible)) return;
    const refreshList = () => { setResult(null); setAttempt(n => n + 1); };
    const onVisibility = () => { if (document.visibilityState !== 'hidden') refreshList(); };
    window.addEventListener('focus', refreshList);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', refreshList);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [referralAssignment, dataRightsAssignment, serviceGrant, serviceEntryVisible, professionalGrantId, professionalEntryVisible, safetyHoldAssignment, safetyHoldEntryVisible]);

  return <>
    {accessLost && <p role="alert">{accessLost === 'referrals' ? '此案的转介当前无法查看。'
      : accessLost === 'professional-candidates' ? '当前分派不能查看专业知识候选版本。'
      : accessLost === 'service-scope' ? '当前分派不能查看家庭入口的开放说明。'
      : accessLost === 'safety-hold' ? '此案的安全暂停登记当前无法查看。' : '此案的资料申请当前无法查看。'}正在更新你的分派。</p>}
    {professionalGrantId ? <ProfessionalCandidatesView grantId={professionalGrantId} snapshot={snapshot} source={source}
      returnToAssignments={refresh} loseAccess={kind => loseAccess(kind, 'professional-candidates')} />
      : serviceGrant ? <ServiceScope assignment={serviceGrant} source={source} snapshot={snapshot}
      returnToAssignments={refresh} loseAccess={kind => loseAccess(kind, 'service-scope')} />
      : dataRightsAssignment ? <CaseDataRequests key={dataRightsAssignment.id} assignment={dataRightsAssignment}
      snapshot={snapshot} source={source} returnToAssignments={() => {
        refresh();
        document.getElementById('assignments-heading')?.focus();
      }}
      loseAccess={kind => loseAccess(kind, 'data-requests')} /> : referralAssignment ? <CaseReferrals key={referralAssignment.id} assignment={referralAssignment} snapshot={snapshot} source={source}
      returnToAssignments={refresh} loseAccess={kind => loseAccess(kind, 'referrals')} />
      : safetyHoldAssignment ? <CaseCurrentSafetyHold key={safetyHoldAssignment.id} assignment={safetyHoldAssignment} snapshot={snapshot} source={source}
        returnToAssignments={() => { refresh(); document.getElementById('assignments-heading')?.focus(); }}
        loseAccess={kind => {
          if (source.getSnapshot() !== snapshot) return;
          if (kind === 'unauthenticated') source.replace(null);
          else loseAccess(kind, 'safety-hold');
        }} /> : <>
      {result === null && <p role="status">正在读取当前分派…</p>}
      {result?.kind === 'unauthenticated' && <p role="alert">当前会话已失效或未获认证。请从获准的入口重新进入。</p>}
      {result?.kind === 'forbidden' && <p role="alert">当前会话无权读取分派。请检查账户是否有权进入运营端。</p>}
      {result?.kind === 'error' && <p role="alert">暂时无法读取当前分派。请重试。</p>}
      {result?.kind === 'ready' && (result.assignments.length === 0
        ? <p role="status">你当前没有有效分派。</p>
        : <AssignmentList assignments={result.assignments} canReadSafetyHold={canReadSafetyHold} openSafetyHold={assignment => {
          setAccessLost(null);
          setSafetyHoldAssignment(assignment);
        }} openProfessionalCandidates={grantId => {
          setAccessLost(null);
          setProfessionalGrantId(grantId);
        }} openServiceScope={assignment => {
          setAccessLost(null);
          setServiceGrant(assignment);
        }} openReferrals={assignment => {
          setAccessLost(null);
          setReferralAssignment(assignment);
        }} openDataRequests={assignment => {
          setAccessLost(null);
          setDataRightsAssignment(assignment);
        }} />)}
      <button className="refresh" type="button" onClick={() => { setAccessLost(null); refresh(); }}
        disabled={result === null || result.kind === 'unauthenticated'}>重新读取</button>{' '}
    </>}
    <button className="exit" type="button" onClick={() => source.replace(null)}>退出运营页</button>
  </>;
}

function Operations({ source }: { source: StaffSessionStore }) {
  const snapshot = useSyncExternalStore(source.subscribe, source.getSnapshot);
  useEffect(() => {
    const clearSession = () => source.replace(null);
    window.addEventListener('pagehide', clearSession);
    return () => window.removeEventListener('pagehide', clearSession);
  }, [source]);

  return <Refine
    resources={[{ name: 'staff-me', list: '#' + assignmentAnchor, meta: { label: assignmentHeading } }]}
    options={{ disableTelemetry: true }}
  >
    <div className="operations">
      <header>
        <span className="brand">
          <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
            <path fill="currentColor" d="M15 29v-8C6 21 2 16 2 9c8 0 13 4 14 10 1-7 6-12 14-12 0 8-4 13-13 14v8z" />
            <path fill="#47a68c" d="M16 15Q9 9 16 1q7 8 0 14" />
          </svg>
          小树荫 · 运营
        </span>
        <OperationsNavigation />
      </header>
      <main id={assignmentAnchor}>
        <div className="heading">
          <h1 id="assignments-heading" tabIndex={-1}>{assignmentHeading}</h1>
          <span>独立运营端</span>
        </div>
        {snapshot.session === null
          ? <div className="entry">
            <svg width="68" height="76" viewBox="0 0 68 76" aria-hidden="true">
              <path fill="#d6eee6" stroke="#94cabb" strokeWidth="2" d="M34 3Q47 12 63 14v16q0 28-29 42Q5 58 5 30V14Q21 12 34 3Z" />
              <path fill="#279377" d="M33 51Q16 47 16 30q17 3 17 21M35 51q-3-23 18-28-1 22-18 28" />
            </svg>
            <p role="status"><strong>尚未进入运营端。</strong>请从获准的工作账户入口打开运营页。</p>
          </div>
          : <SessionAssignments key={snapshot.revision} snapshot={snapshot} source={source} />}
      </main>
    </div>
  </Refine>;
}

/** Called by the operations entry or the approved Account session host. */
export function mountOperations(container: HTMLElement, source: StaffSessionStore) {
  const root = createRoot(container);
  root.render(<Operations source={source} />);
  return () => root.unmount();
}
