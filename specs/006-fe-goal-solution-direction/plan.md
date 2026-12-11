# Plan · FE-006 已有目标

## Upstream Traceability

承接 [Spec](spec.md) 中的 U07、Phase 4 与当前 Goal 源。当前 Case 和理解的来源仍由各真实服务决定，FE-005 可传一个用来重读的同案定位。

## Constitution Check

沿用 FE-001 强类型请求层，不引入派生资格、第二套 DTO、影子目标状态或持久化家庭资料。当前服务器资料不支持的显示或写入保持未通过。

## Scope Contract

FE-006 持有现行 `understanding-goal/index.{json,ts,wxml,wxss}` 的组合接线。FE-005 保有 `formulation-panel` 和理解命令。本组合只装载和清理该面板、接收已核事件并重读 Goal。保留 `f53e06e` 的请求归因、读取失败与已存基线保护，复用稳定树原控件和既有测试。

复用 `b09d84deaaf4e6358b1e237c0002e39a725c85c9` 的 `goal.ts` 和原组件中仅处理目标的控件、渲染与请求失效逻辑。原定向面板保留冻结验证和独立 Goal 行为。现有组合接线复用上一段的理解面板。复用 `family-entry/journey.ts` 中只读本人、当前家庭管理及唯一主案的局部检查，保有各自的当前受众核验。当前进展的接线由原负责人承接。

修订前比对同一 Case 版本、当前理解 ID/version、精确 Goal ID/version、原目标和观察内容、获准基线与依赖，以及 SAVE 提供的实际 basis。沿用原本人责任，仅调整可编辑的三个字段。收到 201 停在待确认并复核。只使用已保存的 Goal ID/version 和 CONFIRM 确认依据，收到冲突、权限或未知时按已取得的事实显示，不循环写入。换会话、失权或取消时清理展示和未提交草稿。

[ALLOW] apps/miniprogram/pages/understanding-goal/goal.ts
[ALLOW] apps/miniprogram/pages/understanding-goal/goal-panel.json
[ALLOW] apps/miniprogram/pages/understanding-goal/goal-panel.ts
[ALLOW] apps/miniprogram/pages/understanding-goal/goal-panel.wxml
[ALLOW] tests/fe-006/existing-goal.test.mjs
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
[ADMISSION] {"tasks":["T101","T102","T103","T104","T105"],"paths":["apps/miniprogram/pages/understanding-goal/goal.ts","apps/miniprogram/pages/understanding-goal/goal-panel.json","apps/miniprogram/pages/understanding-goal/goal-panel.ts","apps/miniprogram/pages/understanding-goal/goal-panel.wxml","tests/fe-006/existing-goal.test.mjs","apps/miniprogram/pages/understanding-goal/index.json","apps/miniprogram/pages/understanding-goal/index.ts","apps/miniprogram/pages/understanding-goal/index.wxml","apps/miniprogram/pages/understanding-goal/index.wxss","tests/understanding-goal/draft.test.mjs","tests/understanding-goal/goal.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}/goals/current","POST /api/v1/cases/{id}/goals","GET /api/v1/cases/{id}/problem-formulations/current","POST /api/v1/cases/{id}/problem-formulations/{version}/corrections","POST /api/v1/cases/{id}/problem-formulations/{version}/dispute","POST /api/v1/cases/{id}/problem-formulations/{version}/confirm"],"gaps":[]}

## Verification Plan

沿用既有 FE-001 和根 Vitest 入口，使用锁定 Node/Bun。按实际候选执行定向测试、typecheck、verify-all 和精确父的远端治理。覆盖受限身份、ABSENT/MASKED、过期、精确版、正文与引用、现行两种 readiness、修改后未确认、确认回读、超时归因及迟到清理。核对成功分支及应为零写的失败分支。面板可在合成授权会话下隔离测试。

## STOP Conditions

实际准入需独立 Audit 1、Owner 开发范围及生效的路径登记。没有真实的已保存目标、当前获准正文或获准动作时按实际边界停在现态。首次基线、后续专业采集和外部目标环境继续待各自依据与验收。
