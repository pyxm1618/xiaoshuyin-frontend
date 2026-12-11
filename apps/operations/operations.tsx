import { Refine, useMenu } from '@refinedev/core';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { readCurrentAssignments } from './staff-session';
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

function AssignmentList({ assignments }: { assignments: StaffAssignment[] }) {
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
      </li>)}
  </ul>;
}

function SessionAssignments({ snapshot, source }: {
  snapshot: SessionSnapshot;
  source: StaffSessionStore;
}) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<StaffAssignmentsResult | null>(null);

  useEffect(() => readCurrentAssignments(source, snapshot, setResult), [attempt, snapshot, source]);

  function refresh() {
    setResult(null);
    setAttempt((current) => current + 1);
  }

  return <>
    {result === null && <p role="status">正在读取当前分派…</p>}
    {result?.kind === 'unauthenticated' && <p role="alert">当前会话已失效或未获认证。请从获准的入口重新进入。</p>}
    {result?.kind === 'forbidden' && <p role="alert">当前会话无权读取分派。请检查账户是否有权进入运营端。</p>}
    {result?.kind === 'error' && <p role="alert">暂时无法读取当前分派。请重试。</p>}
    {result?.kind === 'ready' && (result.assignments.length === 0
      ? <p role="status">你当前没有有效分派。</p>
      : <AssignmentList assignments={result.assignments} />)}
    <button type="button" onClick={refresh} disabled={result === null || result.kind === 'unauthenticated'}>
      重新读取
    </button>{' '}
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
