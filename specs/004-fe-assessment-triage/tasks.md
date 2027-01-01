# Tasks · FE-004 同案首述与收据

- [x] T001 按本人普通会话核对成人、当前家庭管理、唯一 OPEN/INTAKE 主案、同版详情与默认回访，展示确切的首述入口；验无主案、受限、旧版、明确阻断和 Safety 下零写入 [REQ:U05] [VERIFY:test:tests/fe-004/case-statement.test.mjs]
- [x] T002 在真实原生控件以本人输入、准确定位、独立幂等键和 CASE_SCOPED 提交，校验一次 201、已记录 409、冲突与拒绝。禁止无手势和错误受众写入 [REQ:V1-C02] [VERIFY:test:tests/fe-004/case-statement.test.mjs]
- [x] T003 对当次范围内的未明结果以原键查验同案收据。验 200 收据、空收据、读取失败、换户/换家/切案及取消后的旧响应与零额外写入 [REQ:V1-C20] [VERIFY:test:tests/fe-004/case-statement.test.mjs]
- [x] T004 沿当前问题空态的实际普通入口明确 W1 建案，核同源 201 与当前主案读回、已有案与未知零写 [REQ:U05] [VERIFY:test:tests/first-problem/component.test.mjs]
- [x] T005 复用 W2 组件和既有十四项断言，按合法 W1 回执或当前案本人原话保存、用原键核收据，保留断点内的真实不确定结果 [REQ:V1-C02] [VERIFY:test:tests/initial-statement/statement.test.mjs]
- [x] T006 复用原 W3 正常页，按 #414 的本版首述可选孩子和 #407 的旧首述两次读明确启动，验证四类当前首述来源、同键、版本及停止条件 [REQ:U05] [VERIFY:test:tests/family-entry/current-assessment-choices.test.mjs]
- [x] T007 在正常当前案入口以实际已发布 Scene/Node 接 A1001 与验证到的 A2001–A2010，保全真实首答/选项与恢复的现有定向断言 [REQ:U05] [VERIFY:test:tests/family-entry/assessment-recovery.test.mjs]
- [x] T008 从正常评估入口按同案当前可披露理解直接打开既有面板，核对准确案版和理解版、无正文、切案失权与零业务写 [REQ:U06] [VERIFY:test:tests/family-entry/assessment-understanding.test.mjs]

## 工作包二 · FE-004 有界实施任务（均未完成）

- [x] T009 FR-01：在现有原生评估组件消费 01002 精确有效发布题面、明确合法 1–2 不同项及正式答案合同，核当前案/目标/Scene/Node/发布版本、真实回执与独立读回，覆盖 A 并选、超限拒绝、F 优先、未知/陈旧/撤回/失权及零自动写 [REQ:V1-D02] [VERIFY:test:tests/family-entry/assessment.test.mjs]
- [x] T010 FR-02：仅在服务真实当前可达时消费 01003 精确有效发布题面、单选和正式答案合同，显式提交并核实际综合分流，覆盖 01002 优先、双 F 历史、无可用题面、冲突及错版零假成功 [REQ:V1-D02] [VERIFY:test:tests/family-entry/assessment.test.mjs]
- [x] T011 FR-03：在已登记 reader/command/原生控件依真实 recovery reason、目标、权限、发布及版本开放 01002/01003 合法补答/更正，保留原 A1001 和证据历史，验证未获准/变化/迟到/重登/原键和独立读回 [REQ:V1-D02] [VERIFY:test:tests/family-entry/assessment-recovery.test.mjs]
- [ ] T012 FR-04（条件）：保留 01004 原精确披露和明确选择；只在 01000 正式专业包、当前适用批准/Consent、题面/答卷/结果合同到位后接真实测评，验证拒绝无答卷、未发布真实 unavailable、类别非完成，正式合同到位后核实际路径及需要的定向验证范围 [REQ:V1-D02] [VERIFY:test:tests/family-entry/supplemental-assessment.test.mjs]
- [x] T013 U05 A1001 补答：按双读可达、同一恢复依据和版本显式全量提交，验证暂停码不能授权、缺项不符零写、冲突重读、明确读回及重登撤入口，联跑 assessment-answer.test.mjs 保留 01004 断言 [REQ:V1-D02] [VERIFY:test:tests/family-entry/assessment-recovery.test.mjs]
- [x] T014 本人单独查看 A2001 本次首答的模型用途，拒绝或授予、同题重登读回、凭原决定明确撤回，核未选仍可合法保存与旧分支隔离 [REQ:V1-C21] [VERIFY:test:tests/a2001-first-answer/answer.test.mjs]
- [x] T015 正常版本暂停原题、重登同题和答后回执的本人模型用途入口、显示和请求，保留原业务与隔离精读撤回验证 [REQ:V1-C21] [VERIFY:test:tests/a2001-first-answer/answer.test.mjs]
- [x] T016 从孩子建档成功面板只读返回同一开放待起评问题，复核本人、家庭和案版后显示最初记录与选人入口，核补称呼、主动明选再确认、换案失权与未决保护 [REQ:U05] [VERIFY:test:tests/family-entry/current-assessment-choices.test.mjs]
- [x] T017 在 A2001 由本人明确选择继续解决手机使用问题，独立确认后按节点回执与重读核实。正常题面复用本人原话入口，保护快捷填入前的草稿，首答已存时可主动核对当前评估，保全删除申请未决状态，联验 tests/a2001-first-answer/answer.test.mjs [REQ:U05] [VERIFY:test:tests/family-entry/assessment-answer.test.mjs]
- [x] T018 家长明确选择了解建议后，在现有同案同目标同版可达且活动 A1000 读取仅展示本次已获准完整正文，核来源、不可用、撤权切案及原 RETURN_MAIN 明选确认读回，联验 assessment-answer.test.mjs 保留返回 [REQ:U05] [VERIFY:test:tests/family-entry/assessment-recovery.test.mjs]
- [x] T019 从评估直达当前理解离开、确认或暂缓后及 A2010 总结后回到同案最新进展，按需在重登沿原进展只读查看唯一关联 A2007 时间线的已生成方案总结，核异常清理与既有分支不变 [REQ:U05] [VERIFY:test:tests/family-entry/assessment-answer.test.mjs]
- [x] T020 家长在 A2002 明确选择了解其他内容并提交，核写回执与重读同案同目标同场景包同已完成修订、USER_WANTS_OTHER_CONTENT 及无活动后续或恢复要求后用既有按钮回首页；换会话仅凭当次授权同案同版 Scene 只读提示选择已记录，核缺证据与直接相邻分支不变 [REQ:U05] [VERIFY:test:tests/family-entry/assessment-answer.test.mjs]
- [x] T021 普通评估：按本人选择提交一次、无选择器读回同案，只有同目标与同修订获准的回复才显示下一步，严格沿用原生成默认取值。 [REQ:U05] [VERIFY:test:tests/family-entry/assessment-answer.test.mjs]
- [x] T022 U05 一般建议独立 RETURN_MAIN 后本人从当前开放主案主动核准真实 A2001_AFTER_ADVICE AVAILABLE、再明确选择确认；严格 CONTINUE_AFTER_ADVICE 同两修订、真实回执及独立 GET 核唯一 A2003、原同访次修订+1，未知只真同逻辑键、invalid不授重放、冷登/撤权/旧401隔离并继承旧路径 [REQ:U05] [VERIFY:test:tests/family-entry/assessment-answer.test.mjs]

G4 保留历史 T007，T009–T011 仅在本次规划合并且 Main 验收通过后按 Owner 授权实施。G6 T012 受 supplemental 缺口阻断，原披露测试只读回归。正式专业发布与真实用户验收另核。

## 跨 Slice 验收与协调工作项（非新增 FE-004 机器实施任务）

| 工作项 | FR/AC | 前置及结果 |
| --- | --- | --- |
| X01 第一份理解/现有面板接线 | FR-05 / AC-05 | 原 FE-004 T007/008 与 FE-005 T101–104；核心发布和真实新生成后实跑现有接线。已知断点才回原 Owner 有限整改。 |
| X02 普通下游与重登 | FR-06 / AC-01/06 | 继承 FE-002/003/005/006/007/013/014 及已存在 FE-009 反馈职责；确认正常入口和真实适用干预，按原实现完成首次目标、方案、任务、一次反馈与重登。同案、准确版、回执读回与零重建。 |
| X03 空白家庭真实连续回放 | FR-07 / AC-01/02/03/05/06/07 | 核实原 FE-018 实际目录、治理及 A–J 原件，原负责人按实际合法路径登记真实验收；普通主线所需外部依赖解除后从零正常入口跑通。保留旧证据，缺项据实补，不预种业务对象。 |
| X04 01000 条件验收 | FR-04 / AC-04 | T012 适用合同/专业包及 Consent 到位后实际分支验收；当前只有不可用停点，EXTERNAL DEPENDENCY PENDING，不纳入普通主线必经。 |

X01–X04 仅是冻结 FR-05～07 和条件分支的交付责任及验收跟踪，不创建 Slice、不授予任何其他实现路径，不将跨 Slice/manual 验收强行塞进 FE-004 test task 或虚构 FE-018 evidence 路径。由原责任方按真实缺陷或验收工件决定有限后续交付。参见 plan.md 的验收契约、依赖及 STOP。全部 X 项当前均未签连续真实验收 PASS。


- [x] T024 删除当前普通首页父卡片肯定资格/开放标签，保留原标题、组件挂载条件；实际父首读无案、子复读已有案/失败时不误导且无开始按钮、零写；按合法真实活动 01005/01006 各给转向说明（01006 不暗示可先在此页学习），保留原 EXIT、真实回执/显式返回及 A1000 RETURN_MAIN/默认无题源停步；不新增动作、自动退出或代确认 （并映射 Spec 的 V1-D02） [REQ:U05] [VERIFY:test:tests/family-entry/assessment-answer.test.mjs]

- [x] T025 仅原明确记录按钮以「开始记录这个问题」呈现，真实 ready 可操作、submitting 原禁用、existing/unknown/denied 不开始，保留原权限、点击、同案读回和禁止重复；不暗示首次使用或整个服务开放 [REQ:U05] [VERIFY:test:tests/first-problem/component.test.mjs]


## T027 · M1 旧合同兼容：区分原一般建议后的继续资格

- [x] T027 真宿主旧 after-advice 正反例、结构窄化与零新增命令；不采用未准 view，保留旧有显示、确认和幂等。 [REQ:U05] [VERIFY:test:tests/family-entry/assessment-answer.test.mjs]

## M1 · T026：更正已回答的 01003

- [x] T026 原同案有权家长真实可见并明确更正已有01003回答，保持原当前题源/Case与node版本、真实写/回读，随后沿合法当前阶段找到独立核对入口；旧理解/旧总结受原门，普通missing/正常答/严重出口、换页/失权/重登保持，真实合法返回可达 [REQ:U05] [VERIFY:test:tests/family-entry/assessment-answer.test.mjs]
