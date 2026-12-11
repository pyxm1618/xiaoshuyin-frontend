import { Refine, useMenu } from '@refinedev/core';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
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

function AssignmentList({ assignments, openReferrals }: {
  assignments: StaffAssignment[];
  openReferrals(caseId: string): void;
}) {
  const cases = referralCaseIds(assignments);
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

function SessionAssignments({ snapshot, source }: {
  snapshot: SessionSnapshot;
  source: StaffSessionStore;
}) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<StaffAssignmentsResult | null>(null);

  const [caseId, setCaseId] = useState<string | null>(null);
  const [accessLost, setAccessLost] = useState(false);

  useEffect(() => readCurrentAssignments(source, snapshot, setResult), [attempt, snapshot, source]);

  function refresh() {
    setCaseId(null);
    setResult(null);
    setAttempt(current => current + 1);
  }

  function loseAccess(kind: 'unauthenticated' | 'forbidden') {
    setCaseId(null);
    if (kind === 'unauthenticated') setResult({ kind });
    else {
      setAccessLost(true);
      refresh();
    }
  }

  return <>
    {accessLost && <p role="alert">此案的转介当前无法查看。正在更新你的分派。</p>}
    {caseId ? <CaseReferrals key={caseId} caseId={caseId} snapshot={snapshot} source={source}
      returnToAssignments={refresh} loseAccess={loseAccess} /> : <>
      {result === null && <p role="status">正在读取当前分派…</p>}
      {result?.kind === 'unauthenticated' && <p role="alert">当前会话已失效或未获认证。请从获准的入口重新进入。</p>}
      {result?.kind === 'forbidden' && <p role="alert">当前会话无权读取分派。请检查账户是否有权进入运营端。</p>}
      {result?.kind === 'error' && <p role="alert">暂时无法读取当前分派。请重试。</p>}
      {result?.kind === 'ready' && (result.assignments.length === 0
        ? <p role="status">你当前没有有效分派。</p>
        : <AssignmentList assignments={result.assignments} openReferrals={id => {
          setAccessLost(false);
          setCaseId(id);
        }} />)}
      <button type="button" onClick={() => { setAccessLost(false); refresh(); }}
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
