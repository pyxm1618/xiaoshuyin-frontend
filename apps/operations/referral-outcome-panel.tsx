import { useEffect, useSyncExternalStore } from 'react';
import { outcomeLabel, type OutcomeChoice, type ReferralOutcomeWork } from './referral-outcome';
function Occurrences({choice}:{choice:OutcomeChoice}) {
  if (choice.status==='CONNECTED') return <time dateTime={choice.times[0]!.occurredAt}>{choice.times[0]!.displayTime}</time>;
  return <div><p>完整失败记录（共 {choice.times.length} 次，按原记录顺序）</p>
    <ol>{choice.times.map((t,i)=><li key={i}><time dateTime={t.occurredAt}>{t.displayTime}</time></li>)}</ol></div>;
}
export function ReferralOutcomePanel({ work, close, loseAccess }: {
  work: ReferralOutcomeWork; close: () => void; loseAccess: (kind:'unauthenticated'|'forbidden')=>void;
}) {
  const s = useSyncExternalStore(work.subscribe,work.snapshot,work.snapshot);
  useEffect(() => {
    void work.load();
    const revalidate=()=>{void work.revalidate();};
    const visibility=()=>{if(document.visibilityState!=='hidden') revalidate();};
    window.addEventListener('focus',revalidate);
    document.addEventListener('visibilitychange',visibility);
    return () => {
      window.removeEventListener('focus',revalidate);
      document.removeEventListener('visibilitychange',visibility);
      work.dispose();
    };
  },[work]);
  useEffect(()=>{
    if (s.kind==='forbidden' || s.kind==='unauthenticated') loseAccess(s.kind);
  },[s.kind]);
  function leave() { close(); }
  return <section aria-label="转介结果登记">
    <h2>登记已发生的转介结果</h2>
    <p>这里只记录已经发生的事实，不会拨打电话、发消息或安排服务。</p>
    <button type="button" onClick={leave}>返回</button>
    {(s.kind==='idle'||s.kind==='loading') && <p role="status">核实当前分派与可登记结果…</p>}
    {s.kind==='ready' && <>
      {s.blocked.length>0 && <ul aria-label="无法区分的结果">{s.blocked.map((c,i)=><li key={i}>
        <strong>{c.service}</strong><p>{outcomeLabel(c.status)}</p><p>{c.detail}</p>
        {c.status==='UNREACHABLE' && <p>完整失败记录（共 {c.displayTimes.length} 次，按原记录顺序）</p>}
        <ol>{c.displayTimes.map((time,j)=><li key={j}>{time}</li>)}</ol>
        <p role="status">{c.count} 条记录的服务、结果、说明和显示时间相同，无法区分，暂不能登记。</p>
      </li>)}</ul>}
      {s.choices.length===0 && s.blocked.length===0 && <p role="status">当前没有可登记的转介结果。</p>}
      {s.choices.length>0 && <ul aria-label="可登记的结果">{s.choices.map((c,i)=><li key={i}>
        <strong>{c.service}</strong><p>{outcomeLabel(c.status)}</p><p>{c.detail}</p>
        <Occurrences choice={c}/>
        <button type="button" onClick={()=>work.choose(c)}>核对并登记</button>
      </li>)}</ul>}
    </>}
    {s.kind==='confirm' && <div>
      <h3>确认登记：{outcomeLabel(s.choice.status)}</h3>
      <p>{s.choice.service}</p><p>{s.choice.detail}</p>
      <Occurrences choice={s.choice}/>
      <button type="button" onClick={()=>void work.submit()}>确认登记</button>
      <button type="button" onClick={work.cancel}>取消</button>
    </div>}
    {s.kind==='checking-unknown' && <p role="status">登记结果尚未确认，正在重新核实原分派及依据（不会自动提交）。</p>}
    {s.kind==='sending' && <p role="status">正在核实并提交，请勿重复操作。</p>}
    {(s.kind==='unknown'||s.kind==='retry-unavailable') && <div role="alert">
      <p>登记结果尚未确认。{s.kind==='retry-unavailable'?(s.reason==='ambiguous'?'出现可见信息相同、无法区分的记录，不会发送登记。':'暂时无法重新核实原有证据，不会发送登记。'):''}</p>
      <p>再次提交不是查询。如果上一次未送达，本次可能首次实际登记。只有原授权和证据仍有效才会提交同一次登记。</p>
      <button type="button" onClick={()=>void work.submit()}>重新核实并提交同一次登记</button>
    </div>}
    {s.kind==='recorded' && <div role="status">
      <p>已登记：{outcomeLabel(s.status)}</p><time dateTime={s.at}>{new Date(s.at).toLocaleString('zh-CN')}</time>
      <p>{s.refreshed?'待处理列表已刷新。':'登记已确认，暂未成功刷新待处理列表。'}</p>
      <button type="button" onClick={()=>void work.load()}>查看当前待登记结果</button>
    </div>}
    {(s.kind==='forbidden'||s.kind==='unauthenticated')&&<p role="alert">当前会话或原分派已不可用，请返回。</p>}
    {(s.kind==='unavailable'||s.kind==='error'||s.kind==='ineligible'||s.kind==='conflict'||s.kind==='ambiguous')&&<div role="alert">
      <p>{s.kind==='conflict'?'这条记录已变化，请重新核实。':s.kind==='ineligible'?'缺少适用的当前结果依据，不能登记。':s.kind==='ambiguous'?'出现可见信息相同、无法区分的记录，不能登记。':s.kind==='unavailable'?'目前无法核实所需的结果来源，只能查看原转介状态。':'暂时无法核实可登记结果。'}</p>
      <button type="button" onClick={()=>void work.load()}>重新读取</button>
    </div>}
  </section>;
}
