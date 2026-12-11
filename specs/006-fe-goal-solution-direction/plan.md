# Plan · FE-006 已有目标

## Upstream Traceability

承接 [Spec](spec.md) 中的 U07、Phase 4 与当前 Goal 源。当前 Case 和理解的来源仍由各真实服务决定，FE-005 可传一个用来重读的同案定位。

## Constitution Check

沿用 FE-001 强类型请求层，不引入派生资格、第二套 DTO、影子目标状态或持久化家庭资料。当前服务器资料不支持的显示或写入保持未通过。

## Scope Contract

FE-006 持有现行 `understanding-goal/index.{json,ts,wxml,wxss}` 的组合接线。FE-005 保有 `formulation-panel` 和理解命令。本组合只装载和清理该面板、接收已核事件并重读 Goal。保留 `f53e06e` 的请求归因、读取失败与已存基线保护，复用稳定树原控件和既有测试。

复用 `b09d84deaaf4e6358b1e237c0002e39a725c85c9` 的 `goal.ts` 和原组件中仅处理目标的控件、渲染与请求失效逻辑。原定向面板保留冻结验证和独立 Goal 行为。现有组合接线复用上一段的理解面板。复用 `family-entry/journey.ts` 中只读本人、当前家庭管理及唯一主案的局部检查，保有各自的当前受众核验。当前进展的接线由原负责人承接。

修订前比对同一 Case 版本、当前理解 ID/version、精确 Goal ID/version、原目标和观察内容、获准基线与依赖，以及 SAVE 提供的实际 basis。沿用原本人责任，仅调整可编辑的三个字段。收到 201 停在待确认并复核。只使用已保存的 Goal ID/version 和 CONFIRM 确认依据，收到冲突、权限或未知时按已取得的事实显示，不循环写入。换会话、失权或取消时清理展示和未提交草稿。

T106 沿用现有普通同案目标面板。确定本人可写、当前 `OPEN/GOALS`、理解为同版 `CONFIRMED/CURRENT`、Goal `ABSENT` 且 `save.ALLOWED` 与所读案和理解吻合。只有家长明确选择记录这次现况后，按精确 Case 发无 mode 的 `{content}`。用户可辨认实际提交原话及对应 201，明确采用这条 `DIALOGUE_MESSAGE` 作为唯一 `baselineRefs` 来源。现况可能已作为原案记录保存，首次目标继续由单独动作提交。

首次 SAVE 前重查当前本人、案版、所选消息收据、独立 Goal 投影及准确理解的获准完整依赖，传当前理解所要求的 `EVIDENCE`、`CONSENT`、`PACKAGE`，并将同次本人明确采用的消息证据列为目标依赖。来源不可见或有不能传递的依赖时停步。本人行动填既有 `parentActions`。无获准成员责任时使用空 `participantResponsibilities`。表单沿目标现有变化、观察、观察窗口、保护、本人行动与复盘。另有本人明确确认保存、独立幂等键及准确 `If-Match` 后才发 SAVE。校验 201 和服务端独立回读精确 Goal v1、理解版本、目标正文和实际来源。待确认沿原 CONFIRM。

原消息端点不提供案版本前置。客户端收到本人手势后、发送前重核当前案，发送固定所选案。若消息已入原案后发现案、理解或目标发生竞争变化，仅按当下可证明的结果展示并阻断首版 SAVE。两次写的未知状态分别以原键、同请求及当前获准范围核对；同文旧记录、竞态结果或缺回执不得归为本次成功。当前会话内存保留必要在途输入和凭据，切案、失权、过期或离开清理。

[ALLOW] apps/miniprogram/pages/understanding-goal/goal.ts
[ALLOW] apps/miniprogram/pages/understanding-goal/first-goal.ts
[ALLOW] apps/miniprogram/pages/understanding-goal/goal-panel.json
[ALLOW] apps/miniprogram/pages/understanding-goal/goal-panel.ts
[ALLOW] apps/miniprogram/pages/understanding-goal/goal-panel.wxml
[ALLOW] tests/fe-006/existing-goal.test.mjs
[ALLOW] tests/fe-006/first-goal.test.mjs
[ALLOW] apps/miniprogram/pages/understanding-goal/index.json
[ALLOW] apps/miniprogram/pages/understanding-goal/index.ts
[ALLOW] apps/miniprogram/pages/understanding-goal/index.wxml
[ALLOW] apps/miniprogram/pages/understanding-goal/index.wxss
[ALLOW] tests/understanding-goal/draft.test.mjs
[ALLOW] tests/understanding-goal/goal.test.mjs
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.json
[FORBID] apps/miniprogram/pages/family-entry/
[FORBID] apps/miniprogram/pages/understanding-goal/formulation.ts
[FORBID] apps/miniprogram/transport/
[FORBID] packages/generated/
[FORBID] .github/
[ADMISSION] {"tasks":["T101","T102","T103","T104","T105","T106"],"paths":["apps/miniprogram/pages/understanding-goal/goal.ts","apps/miniprogram/pages/understanding-goal/first-goal.ts","apps/miniprogram/pages/understanding-goal/goal-panel.json","apps/miniprogram/pages/understanding-goal/goal-panel.ts","apps/miniprogram/pages/understanding-goal/goal-panel.wxml","tests/fe-006/existing-goal.test.mjs","tests/fe-006/first-goal.test.mjs","apps/miniprogram/pages/understanding-goal/index.json","apps/miniprogram/pages/understanding-goal/index.ts","apps/miniprogram/pages/understanding-goal/index.wxml","apps/miniprogram/pages/understanding-goal/index.wxss","tests/understanding-goal/draft.test.mjs","tests/understanding-goal/goal.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}/goals/current","POST /api/v1/cases/{id}/goals","POST /api/v1/cases/{id}/messages","GET /api/v1/cases/{id}/problem-formulations/current","POST /api/v1/cases/{id}/problem-formulations/{version}/corrections","POST /api/v1/cases/{id}/problem-formulations/{version}/dispute","POST /api/v1/cases/{id}/problem-formulations/{version}/confirm"],"gaps":[]}

## Verification Plan

沿用既有 FE-001 和根 Vitest 入口，使用锁定 Node/Bun。按实际候选执行定向测试、typecheck、verify-all 和精确父的远端治理。覆盖受限身份、ABSENT/MASKED、过期、精确版、正文与引用、现行两种 readiness、修改后未确认、确认回读、超时归因及迟到清理。核对成功分支及应为零写的失败分支。面板可在合成授权会话下隔离测试。

T106 在正常目标组件验证先建本人基线并明确选用，再以独立键保存 v1 及真实回读，测试此时原确认仍取独立服务条件。覆盖只写本地、先取消、消息未知、SAVE 未知、并发已有目标、错理解、跨案回执、遮蔽、依赖不完整及晚到结果清除。保留已有目标读修订确认的原测试，并在原 `tests/understanding-goal/goal.test.mjs` 清理断言中核基线原话和操作状态一并撤下。

## STOP Conditions

实际准入需独立 Audit 1、Owner 开发范围及生效的路径登记。缺少可辨的本人基线、当前获准正文或获准动作时按实际边界停在现态。后续专业采集和外部目标环境继续待各自依据与验收。
