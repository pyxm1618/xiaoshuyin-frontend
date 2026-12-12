# Plan · FE-007 照护者干预与行动计划

## Upstream Traceability

用已有 [Spec](spec.md) 连接冻结 Step 1–3 和当前正式操作。审核五件承接历史 `0814d517eeb621ca548e1310f5db7bd155b6ab10`。本地父是已经审核的 FE-003 `8bd9ece4b68edcdda42ee38b6990ae6200857316` 与它实际包含的后端 #411 合同。

## Constitution Check

复用原生小程序组件、FE-001 请求层和受信普通宿主。凭据、家庭、Case 定位只在受控内存交接。每次动作以服务端正当授权、最新版本与适用节点为准。四次独立受权读取是逐次核对。退出、撤权、切案或取消后，已发出、已结算但尚未采用的旧结果均舍弃。

## Scope Contract

保留已签 `plan.*` 的 FE-007/009 共用登记，当前原生组合由一个实现者收口。`planning.ts` 后继草稿可读 FE-013 已核回顾条件。`plan.*` 挂载 FE-009 Task/Checkin、FE-013 确切版回顾和 FE-014 回访子件，其真实传递合同随本组记录，各子件命令仍归所属 Slice。

先移植现有计划面板和读写，复用原各块启停、读回与二次确认。原窄线的 `current-scope.ts` 回归继续使用四项普通受权 GET 和绑定类型。稳定组合调用同一共享 `family-entry/journey.ts` 权限读，保留共用入口归属及既有 wx 幂等键。家长进展接线由公共入口线统一收口，FE-009 持有执行子件。接入普通进展时补测账号、家庭、Case、会话退出或重建导致功能挂起和过期响应舍弃。

沿用稳定树 `planning.ts`、`draft-receipt.ts`、`plan.*`、`command-key.ts` 和各子件原接线。原冻结 `tests/fe-007/caregiver-plan.test.mjs` 与现行 `tests/action-feedback/plan.test.mjs` 则按各自真实测试继续执行。共享合成数据由公共入口线一次登记。

### T005

T005 复用原计划按钮，确证 OPEN／EXECUTION 且无已知准确定位时，才读 GET tasks?view=CURRENT_CAREGIVER_PLAN。核同次 ETag、准确 Plan ID，再从原 Plan GET 和当前案核同人、同案、同版及 ACTIVE／CURRENT。失配或故障不回退到目标。FE-007 同次交付共享 plan.ts、plan.wxml，接 FE-013/014 的准确预约定位至原计划，由原共有人复核共同接缝。FE-009 保持原精确任务读取。

[ALLOW] apps/miniprogram/pages/action-feedback/current-scope.ts
[ALLOW] apps/miniprogram/pages/action-feedback/command-key.ts
[ALLOW] apps/miniprogram/pages/action-feedback/draft-receipt.ts
[ALLOW] apps/miniprogram/pages/action-feedback/planning.ts
[ALLOW] apps/miniprogram/pages/action-feedback/plan.json
[ALLOW] apps/miniprogram/pages/action-feedback/plan.ts
[ALLOW] apps/miniprogram/pages/action-feedback/plan.wxml
[ALLOW] apps/miniprogram/pages/action-feedback/plan.wxss
[ALLOW] tests/fe-007/caregiver-plan.test.mjs
[ALLOW] tests/action-feedback/plan.test.mjs
[ALLOW] apps/miniprogram/pages/action-feedback/current-plan-return.ts
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.json
[FORBID] apps/miniprogram/transport/
[FORBID] apps/miniprogram/pages/family-entry/
[FORBID] packages/generated/
[FORBID] .github/
[ADMISSION] {"tasks":["T001","T002","T003","T004","T005"],"paths":["apps/miniprogram/pages/action-feedback/current-scope.ts","apps/miniprogram/pages/action-feedback/command-key.ts","apps/miniprogram/pages/action-feedback/draft-receipt.ts","apps/miniprogram/pages/action-feedback/planning.ts","apps/miniprogram/pages/action-feedback/plan.json","apps/miniprogram/pages/action-feedback/plan.ts","apps/miniprogram/pages/action-feedback/plan.wxml","apps/miniprogram/pages/action-feedback/plan.wxss","tests/fe-007/caregiver-plan.test.mjs","tests/action-feedback/plan.test.mjs","apps/miniprogram/pages/action-feedback/current-plan-return.ts"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/goals/current","GET /api/v1/cases/{id}/interventions","POST /api/v1/cases/{id}/interventions/{code}/select","POST /api/v1/cases/{id}/plans/propose","GET /api/v1/plans/{id}","POST /api/v1/plans/{id}/feasibility","POST /api/v1/plans/{id}/confirm","GET /api/v1/cases/{id}/return-summary","GET /api/v1/cases/{id}/reviews","POST /api/v1/cases/{id}/reviews","GET /api/v1/cases/{id}/followups","GET /api/v1/cases/{id}/tasks","POST /api/v1/cases/{id}/checkins"],"gaps":[]}

## Verification Plan

先用现有 Vitest 原生断言跑定向测试，覆盖注册组件、点击后实发请求、必要版本和回执重读，实际写入和不确定/无权停点都需证明。测试夹具使用合成身份。集成在普通宿主内打开当前案进展并在合成环境完成对应动作，同步验证安全/撤权后清理。最终按实际实施父运行锁定工具链的 `verify-all` 和认证远端治理。

## STOP Conditions

FE-013 从真实本人计划、同案版本及当前服务事实判定整案回顾，复用 `dc336c9` 已接通的普通入口。核原生明确手势所发的 OPEN/COMPLETE 及独立读回，沿 `8f81a05` 的原版和后继回程。

按仓库规则将本地冻结交独立 Plan AI 2 和 Audit 1。正式 Owner 开发授权、代码交付和最终合并沿现有流程，按当前头留取相应证据。
