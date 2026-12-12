import { Refine, useMenu } from '@refinedev/core';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { createRequestOwner } from '../miniprogram/transport/lifecycle';
import { dataRightsAssignments, type ClaimReceipt, type PendingDataRequests } from './assigned-data-requests';
import { referralCaseIds, type AssignedReferralsResult } from './assigned-referrals';
import { readCurrentAssignments, readCurrentReferrals } from './staff-session';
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

function OperationsNavigation() {
  const { menuItems } = useMenu();
  return <nav aria-label="运营导航">
    {menuItems.map((item) =>
      <a key={item.key} href={item.list} aria-current="location">{item.label}</a>)}
  </nav>;
}

function AssignmentList({ assignments, openReferrals, openDataRequests }: {
  assignments: StaffAssignment[];
  openReferrals(caseId: string): void;
  openDataRequests(assignment: StaffAssignment): void;
}) {
  const cases = referralCaseIds(assignments);
  const dataRights = new Set(dataRightsAssignments(assignments).map(assignment => assignment.id));
  return <ul>
    {assignments.map((assignment) =>
      <li key={assignment.id}>
        <strong>{capabilityNames[assignment.capability]}</strong>
        <dl>
          <dt>范围</dt>
          <dd>{assignment.scope === 'GLOBAL' ? '全局' : '个案'}</dd>
          {assignment.familyId !== null && <><dt>家庭编号</dt><dd>{assignment.familyId}</dd></>}
          {assignment.caseId !== null && <><dt>个案编号</dt><dd>{assignment.caseId}</dd></>}
        </dl>
        {assignment.caseId && assignment.capability === 'EXCEPTION_SUPPORT' && assignment.scope === 'CASE'
          && cases.has(assignment.caseId) && <button type="button"
            onClick={() => openReferrals(assignment.caseId!)}>查看此案待处理转介</button>}
        {dataRights.has(assignment.id) && <button type="button"
          onClick={() => openDataRequests(assignment)}>查看此案待核对的资料申请</button>}
      </li>)}
  </ul>;
}

function CaseReferrals({ caseId, snapshot, source, returnToAssignments, loseAccess }: {
  caseId: string;
  snapshot: SessionSnapshot;
  source: StaffSessionStore;
  returnToAssignments(): void;
  loseAccess(kind: 'unauthenticated' | 'forbidden'): void;
}) {
  const [result, setResult] = useState<AssignedReferralsResult | null>(null);
  const [attempt, setAttempt] = useState(0);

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

  return <section aria-labelledby="referral-heading">
    <h2 id="referral-heading">此案待处理转介</h2>
    <p>个案编号：{caseId}</p>
    {result === null && <p role="status">正在核对当前分派并读取转介…</p>}
    {result?.kind === 'error' && <p role="alert">暂时无法核实此案的转介记录。请重新读取。</p>}
    {result?.kind === 'ready' && (result.items.length === 0
      ? <p role="status">此案当前没有待处理转介。</p>
      : <>
        <p>以下为系统状态和记录时间。服务对象、资源和实际衔接情况仍待核对。</p>
        <ul>{result.items.map(item => <li key={item.referralId}>
          <strong>{item.status === 'ACCEPTED' ? '已接受' : '已记录联系尝试'}</strong>
          <dl>
            <dt>系统记录时间（UTC）</dt><dd><time dateTime={item.recordedAt}>{item.recordedAt}</time></dd>
            <dt>记录版本</dt><dd>{item.version}</dd>
          </dl>
        </li>)}</ul>
      </>)}
    <button type="button" onClick={refresh} disabled={result === null}>重新读取此案</button>{' '}
    <button type="button" onClick={returnToAssignments}>返回我的分派</button>
  </section>;
}

type ClaimIntent = { requestId: string; submittedAt: string; key: string; state: 'confirm' | 'submitting' | 'unknown' };

function CaseDataRequests({ assignment, snapshot, source, returnToAssignments, loseAccess }: {
  assignment: StaffAssignment;
  snapshot: SessionSnapshot;
  source: StaffSessionStore;
  returnToAssignments(): void;
  loseAccess(kind: 'unauthenticated' | 'forbidden'): void;
}) {
  const [result, setResult] = useState<PendingDataRequests | null>(null);
  const [read, setRead] = useState<{ cursor: string | undefined }>({ cursor: undefined });
  const [intent, setIntent] = useState<ClaimIntent | null>(null);
  const [receipt, setReceipt] = useState<ClaimReceipt | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const claimOwner = useRef<ReturnType<typeof createRequestOwner> | null>(null);

  function refresh(cursor?: string) {
    setResult(null);
    setRead({ cursor });
  }

  useEffect(() => {
    const owner = createRequestOwner();
    const accept = (reading: PendingDataRequests) => {
      if (!owner.active || source.getSnapshot() !== snapshot) return;
      if (reading.kind === 'unauthenticated' || reading.kind === 'forbidden') {
        loseAccess(reading.kind);
        return;
      }
      if (reading.kind === 'ready') {
        setIntent(current => current?.state === 'confirm'
          && !reading.page.items.some(item => item.requestId === current.requestId) ? null : current);
      }
      setResult(reading);
    };
    void snapshot.session?.readDataRequests(assignment, read.cursor, owner.signal)
      .then(accept, () => accept({ kind: 'error' }));
    return owner.cancel;
  }, [assignment, read, snapshot, source]);

  useEffect(() => {
    const recheck = () => refresh();
    window.addEventListener('focus', recheck);
    return () => {
      window.removeEventListener('focus', recheck);
      claimOwner.current?.cancel();
    };
  }, []);

  async function submit() {
    if (!intent || intent.state === 'submitting' || claimOwner.current || result?.kind !== 'ready'
      || !snapshot.session || source.getSnapshot() !== snapshot) return;
    if (intent.state === 'confirm' && !result.page.items.some(item => item.requestId === intent.requestId)) {
      setIntent(null);
      refresh();
      return;
    }

    const owner = createRequestOwner();
    claimOwner.current = owner;
    setIntent({ ...intent, state: 'submitting' });
    setNotice(null);
    const claim = await snapshot.session.claimDataRequest(assignment, intent.requestId, intent.key, owner.signal)
      .catch(() => ({ kind: 'unknown' } as const));
    if (!owner.active || source.getSnapshot() !== snapshot) return;
    claimOwner.current = null;

    if (claim.kind === 'unauthenticated' || claim.kind === 'forbidden') {
      loseAccess(claim.kind);
    } else if (claim.kind === 'unknown') {
      setIntent({ ...intent, state: 'unknown' });
      refresh();
    } else {
      setIntent(null);
      if (claim.kind === 'claimed') setReceipt(claim.receipt);
      else if (claim.kind === 'conflict') setNotice('这条申请的接手状态已变化，正在重新读取。');
      else setNotice('暂时无法接手这条申请，请重新读取后再试。');
      refresh();
    }
  }

  return <section aria-labelledby="data-requests-heading">
    <h2 id="data-requests-heading">此案待核对的资料申请</h2>
    <p>个案编号：{assignment.caseId}</p>
    {notice && <p role="status">{notice}</p>}
    {result === null && <p role="status">正在核对当前分派并读取申请…</p>}
    {result?.kind === 'error' && <p role="alert">暂时无法核实此案的申请。请重新读取。</p>}
    {result?.kind === 'ready' && <>
      {receipt && <p role="status">已接手范围核对，申请仍待核对。
        申请编号：{receipt.requestId}。接手时间（UTC）：<time dateTime={receipt.claimedAt}>{receipt.claimedAt}</time></p>}
      {result.page.items.length === 0
        ? <p role="status">{read.cursor ? '这一页没有待接手的申请。' : '此案当前没有待接手的申请。'}</p>
        : <ul>{result.page.items.map(item => <li key={item.requestId}>
          <strong>删除本人一条回答的申请</strong>
          <p>提交时间（UTC）：<time dateTime={item.submittedAt}>{item.submittedAt}</time></p>
          <p>申请编号：{item.requestId}</p>
          <button type="button" disabled={intent !== null}
            onClick={() => setIntent({ requestId: item.requestId, submittedAt: item.submittedAt,
              key: crypto.randomUUID(), state: 'confirm' })}>接手核对</button>
        </li>)}</ul>}
      {result.page.nextCursor !== null && <button type="button" disabled={intent !== null}
        onClick={() => refresh(result.page.nextCursor!)}>下一页</button>}
    </>}
    {intent && <div>
      {intent.state === 'confirm' && result?.kind === 'ready' && <p>确认接手这条申请的范围核对？
        申请编号：{intent.requestId}。提交时间（UTC）：<time dateTime={intent.submittedAt}>{intent.submittedAt}</time>。
        此操作只接手核对。</p>}
      {intent.state === 'submitting' && <p role="status">正在提交接手…</p>}
      {intent.state === 'unknown' && <p role="status">尚未核实是否接手成功。可以重试同一次接手。</p>}
      <button type="button" disabled={intent.state === 'submitting' || result?.kind !== 'ready'}
        onClick={() => void submit()}>{intent.state === 'unknown' ? '重试同一次接手' : '确认接手核对'}</button>
      {intent.state === 'confirm' && <button type="button" onClick={() => setIntent(null)}>取消</button>}
    </div>}
    <button type="button" disabled={result === null || intent?.state === 'submitting'}
      onClick={() => refresh()}>重新读取此案</button>{' '}
    <button type="button" onClick={returnToAssignments}>返回我的分派</button>
  </section>;
}

function SessionAssignments({ snapshot, source }: {
  snapshot: SessionSnapshot;
  source: StaffSessionStore;
}) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<StaffAssignmentsResult | null>(null);

  const [caseId, setCaseId] = useState<string | null>(null);
  const [dataRightsAssignment, setDataRightsAssignment] = useState<StaffAssignment | null>(null);
  const [accessLost, setAccessLost] = useState<'referrals' | 'data-requests' | null>(null);

  useEffect(() => readCurrentAssignments(source, snapshot, setResult), [attempt, snapshot, source]);

  function refresh() {
    setCaseId(null);
    setDataRightsAssignment(null);
    setResult(null);
    setAttempt(current => current + 1);
  }

  function loseAccess(kind: 'unauthenticated' | 'forbidden', view: 'referrals' | 'data-requests') {
    setCaseId(null);
    setDataRightsAssignment(null);
    if (kind === 'unauthenticated') setResult({ kind });
    else {
      setAccessLost(view);
      refresh();
    }
  }

  return <>
    {accessLost && <p role="alert">{accessLost === 'referrals' ? '此案的转介当前无法查看。'
      : '此案的资料申请当前无法查看。'}正在更新你的分派。</p>}
    {dataRightsAssignment ? <CaseDataRequests key={dataRightsAssignment.id} assignment={dataRightsAssignment}
      snapshot={snapshot} source={source} returnToAssignments={refresh}
      loseAccess={kind => loseAccess(kind, 'data-requests')} /> : caseId ? <CaseReferrals key={caseId} caseId={caseId} snapshot={snapshot} source={source}
      returnToAssignments={refresh} loseAccess={kind => loseAccess(kind, 'referrals')} /> : <>
      {result === null && <p role="status">正在读取当前分派…</p>}
      {result?.kind === 'unauthenticated' && <p role="alert">当前会话已失效或未获认证。请从获准的入口重新进入。</p>}
      {result?.kind === 'forbidden' && <p role="alert">当前会话无权读取分派。请检查账户是否有权进入运营端。</p>}
      {result?.kind === 'error' && <p role="alert">暂时无法读取当前分派。请重试。</p>}
      {result?.kind === 'ready' && (result.assignments.length === 0
        ? <p role="status">你当前没有有效分派。</p>
        : <AssignmentList assignments={result.assignments} openReferrals={id => {
          setAccessLost(null);
          setCaseId(id);
        }} openDataRequests={assignment => {
          setAccessLost(null);
          setDataRightsAssignment(assignment);
        }} />)}
      <button type="button" onClick={() => { setAccessLost(null); refresh(); }}
        disabled={result === null || result.kind === 'unauthenticated'}>重新读取</button>{' '}
    </>}
    <button type="button" onClick={() => source.replace(null)}>退出运营页</button>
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
    <header><OperationsNavigation /></header>
    <main id={assignmentAnchor}>
      <h1>{assignmentHeading}</h1>
      {snapshot.session === null
        ? <p role="status">尚未进入运营端。请从获准的工作账户入口打开运营页。</p>
        : <SessionAssignments key={snapshot.revision} snapshot={snapshot} source={source} />}
    </main>
  </Refine>;
}

/** Called by the operations entry or the approved Account session host. */
export function mountOperations(container: HTMLElement, source: StaffSessionStore) {
  const root = createRoot(container);
  root.render(<Operations source={source} />);
  return () => root.unmount();
}
