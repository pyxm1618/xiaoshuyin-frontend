# FE-018 既有成果登记计划

## Upstream Traceability

按 [冻结规格](spec.md) FR-01 至 FR-05 和 FE-VISUAL 第 1–5 节执行。#111 合入后的 b16b433 为规划基线。原 #109 的 d80f58b..2c879e7 仅供读取。执行闭环按 Phase 4，沿用规格中身份、场景及运营约束。核对规格列出的 82 项操作及传递组件，沿用全库 freshness，不申请局部豁免。

## Constitution Check

界面能影响用户何时看见任务、返回何处、提交哪些字段，按 BUSINESS / CHANGED 评审。权限、生命周期、受众和业务事实由原流程与真实回执决定。接手不等于处置，不以图片补造状态。只用隔离合成输入回归，私有原件保留在交接包。工程核查与体验判断分别留证。

## Scope Contract

在规划合入且 Owner 授权已生效的目标基线上，用单一 FE-018 implementation 绑定原 149 项应用文件、3 份测试和 2 项新证据。应用及测试须与源提交逐字节一致，不重绘、不精修、不扩展业务。联合归属保留，遇并行变更先与原负责人协调。以下只授权精确文件，完成框及治理绑定按仓库规则另记。

[FORBID] apps/miniprogram/transport/
[FORBID] packages/generated/
[FORBID] scripts/
[FORBID] Docs/
[ALLOW] apps/miniprogram/art/brand.png
[ALLOW] apps/miniprogram/art/clock.png
[ALLOW] apps/miniprogram/art/device.png
[ALLOW] apps/miniprogram/art/exit.png
[ALLOW] apps/miniprogram/art/goal-1.png
[ALLOW] apps/miniprogram/art/goal-2.png
[ALLOW] apps/miniprogram/art/goal-3.png
[ALLOW] apps/miniprogram/art/goal-4.png
[ALLOW] apps/miniprogram/art/goal-5.png
[ALLOW] apps/miniprogram/art/goal-6.png
[ALLOW] apps/miniprogram/art/goal-7.png
[ALLOW] apps/miniprogram/art/goal-8.png
[ALLOW] apps/miniprogram/art/hero-01.png
[ALLOW] apps/miniprogram/art/hero-02.png
[ALLOW] apps/miniprogram/art/home-on.png
[ALLOW] apps/miniprogram/art/home.png
[ALLOW] apps/miniprogram/art/icon-01.png
[ALLOW] apps/miniprogram/art/icon-02.png
[ALLOW] apps/miniprogram/art/icon-03.png
[ALLOW] apps/miniprogram/art/icon-04.png
[ALLOW] apps/miniprogram/art/icon-05.png
[ALLOW] apps/miniprogram/art/icon-06.png
[ALLOW] apps/miniprogram/art/icon-07.png
[ALLOW] apps/miniprogram/art/icon-08.png
[ALLOW] apps/miniprogram/art/icon-09.png
[ALLOW] apps/miniprogram/art/icon-10.png
[ALLOW] apps/miniprogram/art/icon-11.png
[ALLOW] apps/miniprogram/art/icon-12.png
[ALLOW] apps/miniprogram/art/icon-13.png
[ALLOW] apps/miniprogram/art/icon-14.png
[ALLOW] apps/miniprogram/art/icon-16.png
[ALLOW] apps/miniprogram/art/icon-18.png
[ALLOW] apps/miniprogram/art/icon-19.png
[ALLOW] apps/miniprogram/art/info.png
[ALLOW] apps/miniprogram/art/leaves.png
[ALLOW] apps/miniprogram/art/meadow.png
[ALLOW] apps/miniprogram/art/mine-on.png
[ALLOW] apps/miniprogram/art/mine.png
[ALLOW] apps/miniprogram/art/moon.png
[ALLOW] apps/miniprogram/art/nest.png
[ALLOW] apps/miniprogram/art/pair-02.png
[ALLOW] apps/miniprogram/art/pair-06.png
[ALLOW] apps/miniprogram/art/pair-08.png
[ALLOW] apps/miniprogram/art/pair-11.png
[ALLOW] apps/miniprogram/art/parent-06.png
[ALLOW] apps/miniprogram/art/progress-on.png
[ALLOW] apps/miniprogram/art/progress.png
[ALLOW] apps/miniprogram/art/scene-05.png
[ALLOW] apps/miniprogram/art/scene-06.png
[ALLOW] apps/miniprogram/art/shield.png
[ALLOW] apps/miniprogram/art/sprout-06.png
[ALLOW] apps/miniprogram/art/sprout-08.png
[ALLOW] apps/miniprogram/art/sprout-12.png
[ALLOW] apps/miniprogram/art/sprout-17.png
[ALLOW] apps/miniprogram/art/wave.png
[ALLOW] apps/miniprogram/art/wechat.png
[ALLOW] apps/miniprogram/art/welcome.png
[ALLOW] apps/miniprogram/art/write.png
[ALLOW] apps/miniprogram/pages/a2001-first-answer/index.wxml
[ALLOW] apps/miniprogram/pages/a2001-first-answer/index.wxss
[ALLOW] apps/miniprogram/pages/action-feedback/execution-labels.ts
[ALLOW] apps/miniprogram/pages/action-feedback/execution.ts
[ALLOW] apps/miniprogram/pages/action-feedback/execution.wxml
[ALLOW] apps/miniprogram/pages/action-feedback/execution.wxss
[ALLOW] apps/miniprogram/pages/action-feedback/index.ts
[ALLOW] apps/miniprogram/pages/action-feedback/index.wxml
[ALLOW] apps/miniprogram/pages/action-feedback/index.wxss
[ALLOW] apps/miniprogram/pages/action-feedback/plan-review-panel.wxml
[ALLOW] apps/miniprogram/pages/action-feedback/plan-review-panel.wxss
[ALLOW] apps/miniprogram/pages/action-feedback/plan-voluntary.wxml
[ALLOW] apps/miniprogram/pages/action-feedback/plan-voluntary.wxss
[ALLOW] apps/miniprogram/pages/action-feedback/plan.wxml
[ALLOW] apps/miniprogram/pages/action-feedback/plan.wxss
[ALLOW] apps/miniprogram/pages/action-feedback/preparation.ts
[ALLOW] apps/miniprogram/pages/action-feedback/preparation.wxml
[ALLOW] apps/miniprogram/pages/action-feedback/preparation.wxss
[ALLOW] apps/miniprogram/pages/action-feedback/review-wait-form.wxml
[ALLOW] apps/miniprogram/pages/action-feedback/review-wait-form.wxss
[ALLOW] apps/miniprogram/pages/action-feedback/selection.ts
[ALLOW] apps/miniprogram/pages/action-feedback/selection.wxml
[ALLOW] apps/miniprogram/pages/action-feedback/selection.wxss
[ALLOW] apps/miniprogram/pages/action-feedback/target-actions.ts
[ALLOW] apps/miniprogram/pages/action-feedback/target-actions.wxml
[ALLOW] apps/miniprogram/pages/action-feedback/target-actions.wxss
[ALLOW] apps/miniprogram/pages/assessment-recovery/panel.wxml
[ALLOW] apps/miniprogram/pages/assessment-recovery/recovery.wxss
[ALLOW] apps/miniprogram/pages/assessment-response/index.wxml
[ALLOW] apps/miniprogram/pages/assessment-response/index.wxss
[ALLOW] apps/miniprogram/pages/binding-confirmation/index.wxml
[ALLOW] apps/miniprogram/pages/binding-confirmation/index.wxss
[ALLOW] apps/miniprogram/pages/case-closure/index.wxml
[ALLOW] apps/miniprogram/pages/case-closure/index.wxss
[ALLOW] apps/miniprogram/pages/case-history/index.ts
[ALLOW] apps/miniprogram/pages/case-history/index.wxml
[ALLOW] apps/miniprogram/pages/case-history/index.wxss
[ALLOW] apps/miniprogram/pages/child-profile/index.ts
[ALLOW] apps/miniprogram/pages/child-profile/index.wxml
[ALLOW] apps/miniprogram/pages/child-profile/index.wxss
[ALLOW] apps/miniprogram/pages/family-entry/index.json
[ALLOW] apps/miniprogram/pages/family-entry/index.ts
[ALLOW] apps/miniprogram/pages/family-entry/index.wxml
[ALLOW] apps/miniprogram/pages/family-entry/index.wxss
[ALLOW] apps/miniprogram/pages/family-establishment/index.wxml
[ALLOW] apps/miniprogram/pages/family-establishment/index.wxss
[ALLOW] apps/miniprogram/pages/family-referrals/index.wxml
[ALLOW] apps/miniprogram/pages/family-referrals/index.wxss
[ALLOW] apps/miniprogram/pages/family-review/index.ts
[ALLOW] apps/miniprogram/pages/family-review/index.wxml
[ALLOW] apps/miniprogram/pages/family-review/index.wxss
[ALLOW] apps/miniprogram/pages/first-problem/index.wxml
[ALLOW] apps/miniprogram/pages/first-problem/index.wxss
[ALLOW] apps/miniprogram/pages/guardian-consent/index.ts
[ALLOW] apps/miniprogram/pages/guardian-consent/index.wxml
[ALLOW] apps/miniprogram/pages/guardian-consent/index.wxss
[ALLOW] apps/miniprogram/pages/initial-assessment-start/index.wxml
[ALLOW] apps/miniprogram/pages/initial-assessment-start/index.wxss
[ALLOW] apps/miniprogram/pages/initial-statement/index.wxml
[ALLOW] apps/miniprogram/pages/initial-statement/index.wxss
[ALLOW] apps/miniprogram/pages/parent-data-rights/index.ts
[ALLOW] apps/miniprogram/pages/parent-data-rights/index.wxml
[ALLOW] apps/miniprogram/pages/parent-data-rights/index.wxss
[ALLOW] apps/miniprogram/pages/parent-data-rights/receipts.wxml
[ALLOW] apps/miniprogram/pages/parent-data-rights/receipts.wxss
[ALLOW] apps/miniprogram/pages/parent-invite/index.wxml
[ALLOW] apps/miniprogram/pages/parent-invite/index.wxss
[ALLOW] apps/miniprogram/pages/participation-invite/index.json
[ALLOW] apps/miniprogram/pages/participation-invite/index.wxml
[ALLOW] apps/miniprogram/pages/participation-invite/index.wxss
[ALLOW] apps/miniprogram/pages/participation/active-reentry.wxml
[ALLOW] apps/miniprogram/pages/participation/active-reentry.wxss
[ALLOW] apps/miniprogram/pages/participation/index.wxml
[ALLOW] apps/miniprogram/pages/participation/index.wxss
[ALLOW] apps/miniprogram/pages/phone-contract-preparation/index.ts
[ALLOW] apps/miniprogram/pages/phone-contract-preparation/index.wxml
[ALLOW] apps/miniprogram/pages/phone-contract-preparation/index.wxss
[ALLOW] apps/miniprogram/pages/phone-contract/index.wxml
[ALLOW] apps/miniprogram/pages/phone-contract/index.wxss
[ALLOW] apps/miniprogram/pages/plan-followups/index.ts
[ALLOW] apps/miniprogram/pages/plan-followups/index.wxml
[ALLOW] apps/miniprogram/pages/plan-followups/index.wxss
[ALLOW] apps/miniprogram/pages/prior-assessment-start/index.wxml
[ALLOW] apps/miniprogram/pages/prior-assessment-start/index.wxss
[ALLOW] apps/miniprogram/pages/understanding-goal/formulation-panel.wxml
[ALLOW] apps/miniprogram/pages/understanding-goal/formulation-panel.wxss
[ALLOW] apps/miniprogram/pages/understanding-goal/index.wxml
[ALLOW] apps/miniprogram/pages/understanding-goal/index.wxss
[ALLOW] apps/miniprogram/ui/theme.wxss
[ALLOW] apps/operations/operations.css
[ALLOW] apps/operations/operations.tsx
[ALLOW] tests/action-feedback/selection.test.mjs
[ALLOW] tests/family-entry/lifecycle.test.mjs
[ALLOW] tests/plan-followups/reader.test.mjs
[ALLOW] tests/evidence/fe018/inventory.txt
[ALLOW] tests/evidence/fe018/registration.json

## Verification Plan

1. 工程。对比实际 base 和原起点在所有授权源路径的对象、模式与归属。逐件复算目标 SHA-256。按锁定环境运行 bun run verify-all 和正式 CI，确认三份套件及新增 3、6、1 例均实际执行。T001 至 T003 各绑定对应测试和关联实现。
2. 业务与合同。对照原调用链、服务端权限和错误处理，重点查回执变化、跨主体晚回包、保存中退出、草稿清空与时区。未开放能力沿原限制。实际端到端结果另记。
3. 体验。检查原差异是否保留可见性、来源返回、错误恢复、真实操作与只读核对边界。模拟回放只支持对应断言。真实中断恢复、运营焦点及完整体验评价待验。
4. 视觉。T004 以私有交接包与规格所列三份索引逐件核对，inventory.txt 登记路径与摘要、完整定稿编号及原映射、截图场景和宽度、历史记录及来源摘要，脱敏且不附私图。映射缺失和待核原样保留。402 参考宽度、窄屏重排及运营浏览器逐状态对照另验。
5. 真机。微信安全区、胶囊与交互需另留设备、系统、微信、基础库、构建、环境和实操记录，当前 DEFERRED。历史截图不证明当前设备通过。

T004 的任务文件覆盖全部 154 项。registration.json 使用 manual，绑定实际 base、152 项 candidateFiles、FE-VISUAL 原文选择器与文件摘要、时间、环境、核对步骤及实际结果、inventory.txt 路径和摘要、缺陷与未验项，reference 指向可复核来源。只有逐件核对成立才可给登记任务 PASS。实施另绑定准确任务摘要和变更清单，最终 Exact Head 交独立 Audit 2。

## STOP Conditions

授权缺失、基线冲突、对象或索引不符、引用断裂、权限或真实语义冲突、合同漂移、测试失败或缺少必要证据时停止受影响交付并记录。不得覆盖并行修改、降低断言、擅改原件或追认旧门禁。无关业务进度不阻断本次登记。视觉、设备和发布仍需各自证据与决定。
