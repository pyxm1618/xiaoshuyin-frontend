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
