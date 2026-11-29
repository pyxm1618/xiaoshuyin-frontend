# Checklist — FE-005 需求质量

**状态**：候选，待 Owner 和最终冻结规划的审查人核定。每项核对要求的完整性、来源和可判定性。当前保留未勾状态。

## 可进入与可读取

- [ ] CHK001 是否规定 U05 同案正式 PRESENT、当前受众许可和既有 session 的交接合同，以及 A2003、答完、Phase 变化与过期/空响应均不触发入口？（Scope FR-001、AC-09、handoff）
- [ ] CHK002 是否为 U06 说明 current 与 caseVersion，以及独立生命周期、reviewState、服务端逐命令校验和拒绝的权威出处？若批准体验要求预先显示动作可用性，是否定义正式的资格投影？（Backend and Contract Dependencies、FR-001/006）
- [ ] CHK003 是否为 Loading、Empty、Waiting、Failure、No Permission、Stale Conflict、Blocked、Unknown、Safety 和合法离开/重读赋予可区分的权威判据，避免用空揭露被过滤的内容？（FR-007/008、AC-05/07/08）
- [ ] CHK004 是否明确 §2.5 的关键已知信息、来源、主要问题、关键因素、未知、冲突、Scene 适用理由、替代解释、重判和退出条件以及信息不足时暂时无法判断？（FR-001–003、AC-01）
- [ ] CHK005 是否规定本人、转述、共同确认、系统候选和私密受限等来源／边界的呈现依据，以及更换受众、撤回授权、晚到读取、写回应、幂等回放和自由文本可能泄露时的处置？（FR-002/007/008、AC-07）

## 动作及恢复

- [ ] CHK006 是否为 §2.5 / U06 的纠正、补充、异议、暂不确认、正式确认定义可观察结果及实际 operation、适用主体和精确版本？是否明确更正原文、重判与历史阅读中仍缺的承接和 Owner 的范围选择？（FR-004–007、AC-02–06、Contract Gaps）
- [ ] CHK007 是否规定同 actor/session、同 Case、相同 path version、expected caseVersion、原幂等键和原 payload 的绑定条件，明确版本冲突、并发、迟到结果与真实 200/201 + null 的语义？（FR-006/007、AC-04/05）
- [ ] CHK008 是否规定写请求确实提交、未提交、同账号另一设备写入和结果不可归因各自的可恢复事实，以及未完成权威重读时不得另发新命令？（FR-007、AC-04/05）
- [ ] CHK009 是否明确纠正版本不可覆盖，reviewState 不改写历来确认；影响只来自真正的服务端依赖；受影响对象既有建议停止作为执行依据，非依赖对象无变化？（FR-004/008、AC-07、§29.6）
- [ ] CHK010 是否规定 FE-006 接收侧重读、GOALS 后 A2003–A2010 仍可能继续、A2010 是 ConfirmGoal 前置，及 A3000／A4001 各自资格？是否明确哪段 U06 可以独立验证、哪段等待接收侧？（FR-006/008、handoff）

## 准入及验收

- [ ] CHK011 是否分别绑定现有生成合同、#179 合入后的真实 source/部署、Phase 2 确定性 PRESENT、Phase 3 生成／流／恢复，并列出每个当前缺口的重启条件？（Backend and Contract Dependencies、Plan）
- [ ] CHK012 是否明确 M2 整组体验的可观察复述、M7 连续性、五维与独立否决权，并按冻结 Step 4 阐明 Signature Experience、适用 Growth World 删除测试、Reality First、低刺激和合法退出的证据目标？（Acceptance Evidence、Plan）
- [ ] CHK013 是否将合成 HTML、Vitest、隔离合同验证和真实微信设备/视觉证据的各自用途写清，并定义实际设备、环境、设计摘要、候选绑定及独立 Audit 2 判断？（Acceptance Evidence、Plan）
- [ ] CHK014 是否准确限制 Ownership 和共享写入、对齐 FE-001/002/003/004 真实依赖，定义 verify-all 接入的责任人和实际顺序？是否隔离 FE-006 接收、上游确认与可并行工程协调？（Plan、handoff）
