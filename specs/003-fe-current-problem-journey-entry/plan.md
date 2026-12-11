# Plan · FE-003 当前主案与只读交接

## Upstream Traceability

沿用 [Spec](spec.md)、原 #33 裁决、已发布回访和 FE-004 已有 W2 组件。真实父为 `277b56f`，由 FE-002 已审规划 `28001e1` 和现成 #410 合同同步 `20f99b9` 在本地合成。

## Constitution Check

使用 FE-001 Transport、FE-002 受信 App 宿主和 FE-004 原生声明组件。服务端分别拥有身份、家庭、Case 事实、写入与收据。Transport、当前会话及定位均留在当前组件的进程内绑定。页面数据只含可见投影。交接无需 URL 或持久化。

## Scope Contract

取 `41faf11` 的 `family-entry/journey.ts` 当前案、详情和默认回访读段及 `entry-screen.ts` 映射和取消行为。只提取 U04 当前案进展所需分支到独占 `current-problem` 组件。由 FE-002 的两个既有页面文件注册和挂载，路径为联合所有权。组件消费已由 FE-002 发布的 `readFamilyEntry/watchFamilyEntry` 和 HTTPS 配置，并自行核本人、已知家庭、账号成年态和当前案。基础结果确认前不挂可操作首述。有效家庭但无案时展示真实停点，原 W1 另由 FE-004 负责。

以 `f12fc7a` 的原生 FE-004 `configure(transport, context, locator)` 和 `clear()` 为既有接缝。组件拥有自己的进展/首述区，用户明确打开时再次核本人来源、家庭管理者、最新同案版和当前动作或默认未知条件。收起时清理子组件并重读同案。FE-003 本身只发五个 GET，读取源变换或取消时清除投影。首述、键、场景启动与结果句柄由各自 owner 管理。最终接线用各自已纠正、独立复审的实际 FE-002/004 基线，见 [Analyze](analyze.md)。

采用 `362a42de4eda2fc16d920c867b27ad75c0332f04` 中与 `53d76f2a3cb0bc5acb9a6b737d19325f45de0af7` 同源的 `entry-screen.ts` 与 `journey.ts`。登记、提取原只读路由与状态，沿用已登记的 FE-003 `current-problem`、与 FE-002 共享的挂载和原定向根脚本。

原独立组件仍适用五个 GET。普通入口的增量读取使用服务入口、合规资料及 FE-004 恢复所调用的 Scene、Node 与当前问题理解。新增根测试沿现有 `tests/family-entry/journey.test.mjs`，它用的原 `fixtures.mjs` 在 FE-002 T005 登记。

[ALLOW] apps/miniprogram/pages/family-entry/entry-screen.ts
[ALLOW] apps/miniprogram/pages/family-entry/journey.ts
[ALLOW] tests/family-entry/journey.test.mjs
[ALLOW] apps/miniprogram/pages/family-entry/index.json
[ALLOW] apps/miniprogram/pages/family-entry/index.wxml
[ALLOW] apps/miniprogram/pages/current-problem/index.json
[ALLOW] apps/miniprogram/pages/current-problem/index.ts
[ALLOW] apps/miniprogram/pages/current-problem/index.wxml
[ALLOW] apps/miniprogram/pages/current-problem/reader.ts
[ALLOW] tests/fe-003/current-case-journey.test.mjs
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.json
[FORBID] apps/miniprogram/configured-api.ts
[FORBID] apps/miniprogram/family-entry-host.ts
[FORBID] apps/miniprogram/pages/family-entry/index.ts
[FORBID] apps/miniprogram/pages/family-entry/session.ts
[FORBID] apps/miniprogram/pages/initial-statement/
[FORBID] apps/miniprogram/transport/
[FORBID] packages/generated/
[FORBID] .github/
[ADMISSION] {"tasks":["T001","T002"],"paths":["apps/miniprogram/pages/family-entry/index.json","apps/miniprogram/pages/family-entry/index.wxml","apps/miniprogram/pages/current-problem/index.json","apps/miniprogram/pages/current-problem/index.ts","apps/miniprogram/pages/current-problem/index.wxml","apps/miniprogram/pages/current-problem/reader.ts","tests/fe-003/current-case-journey.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/return-summary"],"gaps":[]}
[ADMISSION] {"tasks":["T003"],"paths":["apps/miniprogram/pages/family-entry/entry-screen.ts","apps/miniprogram/pages/family-entry/journey.ts","tests/family-entry/journey.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/return-summary","GET /api/v1/service-entry","GET /api/v1/compliance/profile","GET /api/v1/cases/{id}/scene","GET /api/v1/cases/{id}/scene/nodes/{nodeCode}","GET /api/v1/cases/{id}/problem-formulations/current"],"gaps":[]}

## Verification Plan

复用锁定 Node/Bun。定向根用例覆盖准确五 GET、七字段、未获权/旧版/安全阻断、真实普通入口的显示和明确交接、专项只读、退出与换案撤下旧数据。使用原生组件和标准 Transport 合成用例。联接验收使用实际注册 FE-002 页面与 FE-004 子组件，观察正常登录 → 进展 → 本人主动选择 → 同案首述 → 返回原案。验证源码归属、命令阶段和用户手势，FE-003 层零写。以实际实施父运行现有 `verify-all` 及认证远端治理。

运行新增登记的原定向 Vitest，并在已签且组合的正常 App 执行现有 verify-all，由实施候选绑定为实跑证据。保持原任务、已有脚本与断言。

## STOP Conditions

冻结范围、独立 Audit 1、权限登记和 Owner 开发许可按现有流程。FE-003 读层可独立准备，正式联接使用相邻修复和审计后的准确候选。未取得真实目标会话、微信设备或适用设计时，分别保留对应验收。
