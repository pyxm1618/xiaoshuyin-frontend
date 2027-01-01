# FE-007 照护者干预与行动计划

**Slice**: FE-007
**Kind**: BUSINESS
**Business Semantics**: CHANGED
**Phase**: 4
**Status**: Plan AI 1 本地冻结，待独立 Audit 1
**沿用原工件**: `0814d517eeb621ca548e1310f5db7bd155b6ab10`

## Scope

- Case G 的首次草稿被服务记录为需要调整时，可更轻地修改本人安排，并明确提交绑定前任 ID、版次、内容哈希的后继草稿。原批准目录、精准 Goal 和保护依赖保持。原版历史与各幂等意图可追溯。后继仍待重新可行性核对和独立确认。已暂停版本仅可在获准读回和既有回顾调整后继中使用。

- 同一普通成人家长在「当前问题 → 进展」主动打开照护计划。读本案当前已确认、无需复核的准确 Goal 和相应目录。保留真实理由、获准保护条件、「无适用」与「暂无发布」等可区分结果。读不到依据时给到可重读的停点。
- 家长在已发布适用选项中明确选择，再提交含自身执行安排的草稿。选择与提议各保留自己的幂等键。按返回的准确 PlanVersion ID、版次、内容哈希读回，回执只存在当前可信绑定内。
- 对同一准确版本记录可行性，另一次明确确认才可激活。服务端读回决定实际状态。报告「需要调整」后可编辑本地替代想法，保留原版和原回执。若已有可披露前任引用，只按精确 ID 读该历史版。
- 已确认的确切计划交给 FE-009 的材料化 Task 和本人反馈子件。已生效或已暂停的本人计划可以作为 FE-013 回顾 OPEN/READ 的来源，沿用同一计划面板与回程。FE-007 自身的实现可以先交计划读写与版本交接。

## Non-goals

- 本人暂停、恢复和准确方案返路沿 [#420](https://github.com/pyxm1618/xiaoshuyin/pull/420)、FE-013 T104 与 [前端 #74](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/74) 的既有范围。跨会话完整计划历史和拒绝持久化仍需对应正式合同。首次草稿后的后继提议使用已发布 `propose`；整案回顾给出的后继依据由 FE-013 提供。已知计划的真实 PAUSED 状态照读。
- U17 自行回访、提醒及送达由 FE-014 负责。准确版本的机械 CASE_OVERALL 回顾由 FE-013 负责。专业复盘结论、完成命令与下一动作由后端提供。视觉和产品开放分别依适用批准。

## Upstream Traceability

[AUTH:V1-PRODUCT] U08
[AUTH:V1-PRODUCT] U09
[AUTH:V1-PRODUCT] U15
[AUTH:V1-PRODUCT] V1-C37
[AUTH:V1-PRODUCT] Case G：Plan 现实上做不到
[AUTH:V1-TECHNICAL] Phase 4：执行闭环
[AUTH:V1-TECHNICAL] 7.3 Goal、Intervention、Plan 与执行
[AUTH:V1-TECHNICAL] 28.4 Plan / Execution / Review
[AUTH:FE-IA] 8.4 Plan

## Business Semantics Assessment

可行性只标记精确草稿能否执行，同一旧草稿的受阻事实和后继降负属于两个版本。后继要自己报告可行性并单独确认。已记录的本人现实制约原样保留，专业判断依实际回顾服务。

目录及选择理由有真实发布和当前 Goal 依据。选择、草稿、报告可行性、本人确认、生效、执行反馈与开立回顾是不同事实。计划配置中的任务描述不能作为已派发或已完成任务。禁止因确认、日历日期或自己的观察推定受邀者同意、完成状态、成效或专业结论。

## Backend and Contract Dependencies

当前公共技术父 `362a42de4eda2fc16d920c867b27ad75c0332f04` 已同步后端 `af60173aefcf3540dc4f3cf3181c141ac80b74c9`。历史版本保留原证据。 [当前正式生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/packages/generated/openapi.json)

[后端 #411 已发布生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/5eb7c00eacd5a48bea148bab38d31c4025956317/packages/generated/openapi.json) 的生成 JSON 与类型由独立受控同步导入。正常入口使用 FE-002 普通会话和 FE-003 当前案进展、已有 FE-001 Transport。

[CONTRACT] GET /api/v1/me
[CONTRACT] GET /api/v1/families/current
[CONTRACT] GET /api/v1/cases
[CONTRACT] GET /api/v1/cases/{id}
[CONTRACT] GET /api/v1/cases/{id}/goals/current
[CONTRACT] GET /api/v1/cases/{id}/interventions
[CONTRACT] POST /api/v1/cases/{id}/interventions/{code}/select
[CONTRACT] POST /api/v1/cases/{id}/plans/propose
[CONTRACT] GET /api/v1/plans/{id}
[CONTRACT] POST /api/v1/plans/{id}/feasibility
[CONTRACT] POST /api/v1/plans/{id}/confirm
[CONTRACT] GET /api/v1/cases/{id}/return-summary
[CONTRACT] GET /api/v1/cases/{id}/reviews
[CONTRACT] POST /api/v1/cases/{id}/reviews
[CONTRACT] GET /api/v1/cases/{id}/followups
[CONTRACT] GET /api/v1/cases/{id}/tasks
[CONTRACT] POST /api/v1/cases/{id}/checkins

顾问原稿作为适用已定原则的来源，专业发布资格、适用性、授权与回访责任来自后端。合法正例需要实际已发布选项和所需证据。目录空态、回执核验和非视觉技术实现可分别验证。[照护者回顾 OPEN / READ 正式合同](https://github.com/pyxm1618/xiaoshuyin/blob/5eb7c00eacd5a48bea148bab38d31c4025956317/specs/phase4-caregiver-action-plan/contracts/caregiver-review-open-read.md)已经发布；其 GET/POST 跟随 FE-013 原拥有的 CASE_OVERALL 线，属于真实前端接力。

## Acceptance Scenarios

| 场景 | 家长操作 | 可核验结果 |
| --- | --- | --- |
| A01–A05 | 目录可用、无发布、不适用、未知与撤权 | 只投影当前同案已确认 Goal 和获准选项。错误或旧版无法触发选择。 |
| A06–A09 | 先选择，再提议。按相同键处理不确定结果，再报告可行性和单独确认 | 准确读回草稿和实际激活。冲突保留原版。只有已知引用可读历史。 |
| A10 | 从本人准确版本打开任务或回顾，再回到该版本 | FE-009 核真实 Task/Checkin，FE-013 核回顾。收到成功回执仍需同版读回。 |
| A11 · Case G | 先记录现实制约，再由本人提交较轻安排 | 原版保留需要调整且未生效。后继提交沿正式依据，回读是新的待报告草稿。 |

## Acceptance Evidence

复用原生源码与测试来源 `53d76f2a3cb0bc5acb9a6b737d19325f45de0af7`。按原路径重跑，并核对合法普通入口与有意动作、版本变化、拒绝及撤场。待独立 Audit 1 与候选交付核验。

以本地审阅父 `8bd9ece4b68edcdda42ee38b6990ae6200857316` 的真实普通宿主，以及整合源码 `d08da4c44632421ed11db295093bd09921d463bd` 为技术续接。原十二月工件与隔离证据仍可由 `0814d517eeb621ca548e1310f5db7bd155b6ab10` 读取。当前候选在真实注册小程序组件上重跑冻结的定向测试和标准项目门。获准非生产部署与真机取证按实际许可和范围记录。

## #425

家长重登后从原问题主动查看照护计划。已有准确版次和 #74 的获准复盘定位优先。本人当前主案为 OPEN／EXECUTION，且没有旧回执或可用复盘定位时，按正式读取核实本人准确生效计划。可读取真实空任务或反馈；需复核记录沿原规则只读。无法核实与没有可查看计划分别显示。查看零业务写入，原任务、反馈和复盘的资格沿各自合同。 [正式规格](https://github.com/pyxm1618/xiaoshuyin/blob/f0b21072a33db21baa50d35cdd034a1c9d20dd04/specs/phase4-caregiver-action-plan/spec-initial-active-plan-return.md)

## T006 · 当前本人未确认的草稿与原可行性反馈

普通家长重新登录后，从当前问题点「查看照护计划」，恢复原本人 DRAFT 与合法同版原反馈，保持当前家庭唯一 PRIMARY/OPEN/PLANNING。仅本人当下可读的 DRAFT，NEEDS_REVIEW 不排除；不纳 PENDING_CONFIRMATION、ACTIVE、PAUSED、SUPERSEDED、旧案、他人或其他家庭。没有任何自动提出、重复报告、确认或专业决定，不新造业务权限。

真实 R2 合同两读：GET /api/v1/cases/{id}/plans/current-draft 仅 Bearer 和UUID path，无 query/body/HEAD。严格200 二态 AVAILABLE + caseId/id/version/contentHash，或仅 UNAVAILABLE；实际同案 Case-v ETag，no-store。不是 ABSENT。第二读 GET /api/v1/plans/{id}?view=CURRENT_DRAFT，仅单一明确 query，严格现势原 DTO；no-store，body.caseVersion 与 locator ETag 匹配，不能 fallback 默认历史。仅严格200且确实没有 feasibility 才能称未回答；合法同版、当前实际原反馈中的 constraintNote 与 reasonCodes 原样/通俗表达。旧无view详情、已知历史等其它用途保持；旧详情缺字段不能说本版未答。错位、失权、未知、错版本、失败不展示旧信息。保留原真实调整/确认资格和流程。

「查看照护计划」优先恢复，UNAVAILABLE 清楚显示“暂时无法核实已保存的照护计划”，绝不自动落重新选建议。另保留原合法普通 OPEN/PLANNING 的**主动拟定**明确手势，独立走原目标/目录/资格/现有命令，不由 UNAVAILABLE 或其它读取失败自动进入，不声称无草稿，不探POST，不放宽旧资历。确无原稿的首建仍能主动进行。

[CONTRACT] GET /api/v1/cases/{id}/plans/current-draft

原严格详情的 CURRENT_DRAFT 查询受同一已登记 GET /api/v1/plans/{id} 约束。此处从旧私有 GAP 收口到既已正式受理的后端 integration 6aee1a938cde794a29f2da99aae928113524e94b 和前端共享 #189 integration 961cab5bacd909b842686b942fe671918a35b68d 的真实同源 OpenAPI；本规划未获新独立 A1 前不是正式开发准入。

## T007 · 本人找回原待确认方案

U09：本人已报告可执行、同版真实反馈 READY_TO_CONFIRM 且尚未确认的 PENDING_CONFIRMATION/CURRENT，冷登录找回原待确认方案与获准原反馈，明确「待本人确认（尚未启用）」，不从反馈推断已启用。依据 V1 产品 §17/17.1、U09、技术 §28.11 及原 T003；原 T006 DRAFT（含 NEEDS_REVIEW）、ACTIVE、PAUSED、原历史、原专业和写权限不变。

「找回待确认的计划」为普通本人当前唯一 PRIMARY/OPEN/PLANNING 主案独立主动入口。既有查看DRAFT/ACTIVE及主动拟定不变；不能因旧DRAFT UNAVAILABLE、错误、超时自动查询另一类或初建/补报。真实新 GET /api/v1/cases/{id}/plans/current-pending-confirmation 仅 Case UUID/bearer、无 query/body/HEAD，200 严格AVAILABLE(state/caseId/id/version/contentHash)或只state UNAVAILABLE，强同Case ETag/no-store；再原 GET /api/v1/plans/{id}?view=CURRENT_PENDING_CONFIRMATION 唯一该值、no-store、原DTO body.caseVersion。真200必含同case/id/CaseVersion/version/contentHash/owner、PENDING_CONFIRMATION/CURRENT，confirmation:null/followup:null，同版真实CAN_EXECUTE/READY_TO_CONFIRM 原feedback。不得fallback旧默认详情/CURRENT_DRAFT或猜ABSENT；UNAVAILABLE只表暂不可核，错误、失权、错源时清原文和确认按钮。原同版可行性说明、checkedAt、reasonCodes有据才显示。仅用户另行明确点击原「确认并启用这版计划」、原写侧完整受权重验及真实回执才能启用；不添加新恢复后补报、写入或扩展专业权限，原已知回执流程不变。

[CONTRACT] GET /api/v1/cases/{id}/plans/current-pending-confirmation

上述新合同现已依真实正式 BE #510 integration b5a21d669208e7367303701595fbdfc0ad91a6cd 与 FE001 #196 integration 569f106cad942dff56df1bfc3092f86af42579dc 的同源 OpenAPI 受理（两者合后正式六项成功，生成原件与原独审私有9209d399完全一致）。本规划仍待实际父独立 A1 重签与正式规划受理，不得以新合同已同步冒产品批准。


## M1 / T008 · 原已冻结方案回归读取现行目标的真实 HTTP 回包夹具保全

《01-只执行M1.txt》关键验收第4项仅要求继承已冻结后续业务兼容回归，不扩建后续执行功能。真实受保护后端 BE#529 merge `f0e4c771dbd9624b0e57ed3f3a4de2961771ad3e`、前端正式合同同步及五组规划 merge `d90ea7ae83e4c98506eb2abb16164b9b01b9365e` 生效。FE001/T025 的真实本地候选 `9c41b049ab41b37f3ebe8795c1be320a71543b7d` 已按已冻结合同核 `GET /api/v1/cases/{id}/goals/current` 三类 200 唯一 `Cache-Control: no-store`，不修改生成合同和旧业务语义。其直接运行原 `verify-all` 中，tests/fe-007/caregiver-plan.test.mjs、tests/action-feedback/plan.test.mjs 有 14 条旧测试首阻；按原 Vitest 完整名称与稳定身份逐项只读诊断 16 次实际目标 GET 200 均完整生成 schema、案和请求分支匹配，但缺该唯一响应头。实际源为固定 BE 路由 `goals.ts` 的真实 200 缓存策略，不接受放宽 decoder 或扩展业务。

本项仅补原合成夹具中该准确目标 GET 200 的真实单一响应头；不能给全部请求/非200/错误/其他路由统一补头，不能覆盖显式无头/错头反例，不能改任何原断言、调用次数/顺序、用例身份或数据、业务源码、生成件、传输层、其他测试和历史勾选。实际需要时可追加小型只读夹具验证但不替换原断言。验证该责任线全部原文件、原失败身份、T025 独立缺头/错头反例及最终跨组全量实际验证。任何非该缺头原因的新失败单列证据，不自动扩范围；本项非产品能力，不把合成测试、技术兼容或原后续计划通过当成M1完整体验或M2启动。
