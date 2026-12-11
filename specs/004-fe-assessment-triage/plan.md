# Plan · FE-004 同案首述与收据

## Upstream Traceability

沿用 [Spec](spec.md) 的 W2 子段、原 FE-003／004 分工和发布合同。最小前置是已获准当前账号、家庭及真实主案读回。

## Constitution Check

每条读仍核服务器当次授权。列表、详情及摘要各自确认，保留当时绑定及取消。使用发布的严格消息请求和返回形状。前端读写原始本人输入、最小收据与实际结果，保留版本、受众、真实失败和服务端裁定。

## Scope Contract

从 `41faf11` 的 `initial-statement` 原生组件和 `4e46e69` 的普通入口提取所需部分。把 `family-entry/journey.ts` 的当前成人、当前获准家庭、唯一主案、详情和默认回访核对提取为本组 `current-case.ts` 所需的独立读取。五条读取含 `getCase` 和默认 `getCaseReturnSummary`。接受 FE-003 当前进展给出的最小定位并按本轮会话独立重验。复用当前 `CASE_SCOPED` 分支和明确停止条件。局部复演由现有小程序容器挂载该真实组件。

独占组件接明确提交和同键收据。复用 `c6822cbe1620f897de6571538dc3a2e67a22d1ee` 的收据记录与校验逻辑，当前候选使用内存原键与绑定上下文。退出、换人或换家时清除；计划的定向场景在这次会话检查原键。先前整合的跨重开记录继续按原适用范围。只读收据缺失不升级为可重写。确认录入与记录回执均保留服务端实际事实。正式家长进展接线依 FE-003 和公共入口的现有归属。

续接 `362a42de4eda2fc16d920c867b27ad75c0332f04` 中未改变的正式首述适配和共享宿主。按 `53d76f2a3cb0bc5acb9a6b737d19325f45de0af7` 各原路径提取已实现的 W1、两条 W3 和 A1001／A2001–A2010 可达流程，保持已有节点事实校验与组件。在 `tests/fe-004/case-statement.test.mjs` 采用既有受测桥接 `925e7ba`，让原组件用例通过实际 `journey.readAuthorisedReturn`。保留既有十四项断言及 `current-case.ts` 正式来源。

FE-002 的首次建档、本家建立与同一已建青少年补名提供普通入口衔接。FE-003 提供当前进展读。FE-014 向 W3 交已切为主案的复发新案。共享 App 与家庭路由由其既有负责人组合。`build-replay.mjs` 和 `replay.mjs` 仅为原离线人工复演支持，登记原路径。自动验收仍用现有根 Vitest 文件和实际 fixture。

T008 在原评估结果用当前会话、同一案及精确版本读取发布的当前理解，仅以适用的 `OPEN/PROBLEM_FORMULATION` 和可披露 `PRESENTED/CURRENT` 提供入口，保留原节点内容及回返。家长主动点击后重读同案当前版本、当前理解与原进展详情，核对该条理解的 ID 和版本后装载已有理解面板。正文、来源标记、暂不确认和该版后续动作沿 FE-005/006 各自准入。只传确切定位。入口、本轮读取与回返均无写入。

本项改动共享 `family-entry` 的四个精确文件，原 FE-002/003/014 共有人沿职责复核。另有 FE-010 共用首页两个文件时，由公共入口接线人合成两处获审差异。

评估直达的首次读取把同一 Case ID、案版、理解 ID/版本交给原理解面板。面板按现行披露与状态规则核同一精确版本通过后才显示正文与相应入口。若此读与前一步不符，旧版提示与新版正文不会同时保留，由用户重读确定当下版本。只装载当前理解的直达分支，原普通进展、后续更正和确认沿既有面板处理。此有限首读取点只登记 `understanding-goal/{index.ts,formulation-panel.ts,formulation.ts}` 三个现有文件，保留 FE-005/006 共有人。

[ALLOW] apps/miniprogram/pages/initial-statement/fresh-statement.ts
[ALLOW] apps/miniprogram/pages/initial-statement/index.wxss
[ALLOW] tests/initial-statement/statement.test.mjs
[ALLOW] apps/miniprogram/pages/first-problem/index.json
[ALLOW] apps/miniprogram/pages/first-problem/index.ts
[ALLOW] apps/miniprogram/pages/first-problem/index.wxml
[ALLOW] tests/first-problem/component.test.mjs
[ALLOW] apps/miniprogram/pages/initial-assessment-start/index.json
[ALLOW] apps/miniprogram/pages/initial-assessment-start/index.ts
[ALLOW] apps/miniprogram/pages/initial-assessment-start/index.wxml
[ALLOW] apps/miniprogram/pages/prior-assessment-start/index.json
[ALLOW] apps/miniprogram/pages/prior-assessment-start/index.ts
[ALLOW] apps/miniprogram/pages/prior-assessment-start/index.wxml
[ALLOW] apps/miniprogram/pages/prior-assessment-start/screen.ts
[ALLOW] tests/family-entry/current-assessment-choices.test.mjs
[ALLOW] tests/family-entry/prior-assessment-start.test.mjs
[ALLOW] apps/miniprogram/pages/a2001-first-answer/answer.ts
[ALLOW] apps/miniprogram/pages/a2001-first-answer/index.json
[ALLOW] apps/miniprogram/pages/a2001-first-answer/index.ts
[ALLOW] apps/miniprogram/pages/a2001-first-answer/index.wxml
[ALLOW] apps/miniprogram/pages/assessment-recovery/panel.wxml
[ALLOW] apps/miniprogram/pages/assessment-recovery/reader.ts
[ALLOW] apps/miniprogram/pages/assessment-response/command.ts
[ALLOW] apps/miniprogram/pages/assessment-response/index.json
[ALLOW] apps/miniprogram/pages/assessment-response/index.ts
[ALLOW] apps/miniprogram/pages/assessment-response/index.wxml
[ALLOW] apps/miniprogram/pages/assessment-response/prompt.ts
[ALLOW] tests/family-entry/assessment.test.mjs
[ALLOW] tests/family-entry/assessment-answer.test.mjs
[ALLOW] tests/family-entry/assessment-recovery.test.mjs
[ALLOW] tests/family-entry/assessment-fixtures.mjs
[ALLOW] tests/family-entry/build-replay.mjs
[ALLOW] tests/family-entry/replay.mjs
[ALLOW] tests/a2001-first-answer/answer.test.mjs
[ALLOW] apps/miniprogram/pages/initial-statement/current-case.ts
[ALLOW] apps/miniprogram/pages/initial-statement/index.json
[ALLOW] apps/miniprogram/pages/initial-statement/index.ts
[ALLOW] apps/miniprogram/pages/initial-statement/index.wxml
[ALLOW] apps/miniprogram/pages/initial-statement/receipt-memory.ts
[ALLOW] apps/miniprogram/pages/initial-statement/screen.ts
[ALLOW] apps/miniprogram/pages/family-entry/entry-screen.ts
[ALLOW] apps/miniprogram/pages/family-entry/index.ts
[ALLOW] apps/miniprogram/pages/family-entry/index.wxml
[ALLOW] apps/miniprogram/pages/family-entry/journey.ts
[ALLOW] apps/miniprogram/pages/understanding-goal/index.ts
[ALLOW] apps/miniprogram/pages/understanding-goal/formulation-panel.ts
[ALLOW] apps/miniprogram/pages/understanding-goal/formulation.ts
[ALLOW] tests/family-entry/assessment-understanding.test.mjs
[ALLOW] tests/fe-004/case-statement.test.mjs
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.json
[FORBID] apps/miniprogram/pages/family-entry/index.json
[FORBID] apps/miniprogram/pages/family-entry/session.ts
[FORBID] apps/miniprogram/transport/
[FORBID] packages/generated/
[FORBID] .github/
[ADMISSION] {"tasks":["T001","T002","T003","T005"],"paths":["apps/miniprogram/pages/initial-statement/current-case.ts","apps/miniprogram/pages/initial-statement/index.json","apps/miniprogram/pages/initial-statement/index.ts","apps/miniprogram/pages/initial-statement/index.wxml","apps/miniprogram/pages/initial-statement/receipt-memory.ts","apps/miniprogram/pages/initial-statement/screen.ts","tests/fe-004/case-statement.test.mjs","apps/miniprogram/pages/initial-statement/fresh-statement.ts","apps/miniprogram/pages/initial-statement/index.wxss","tests/initial-statement/statement.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/return-summary","POST /api/v1/cases/{id}/messages","GET /api/v1/cases/{id}/messages/initial-statement-receipt"],"gaps":[]}
[ADMISSION] {"tasks":["T004"],"paths":["apps/miniprogram/pages/first-problem/index.json","apps/miniprogram/pages/first-problem/index.ts","apps/miniprogram/pages/first-problem/index.wxml","tests/first-problem/component.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/return-summary","POST /api/v1/cases"],"gaps":[]}
[ADMISSION] {"tasks":["T006"],"paths":["apps/miniprogram/pages/initial-assessment-start/index.json","apps/miniprogram/pages/initial-assessment-start/index.ts","apps/miniprogram/pages/initial-assessment-start/index.wxml","apps/miniprogram/pages/prior-assessment-start/index.json","apps/miniprogram/pages/prior-assessment-start/index.ts","apps/miniprogram/pages/prior-assessment-start/index.wxml","apps/miniprogram/pages/prior-assessment-start/screen.ts","tests/family-entry/current-assessment-choices.test.mjs","tests/family-entry/prior-assessment-start.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/return-summary","POST /api/v1/cases/{id}/assessments","GET /api/v1/cases/{id}/scene","GET /api/v1/cases/{id}/scene/nodes/{nodeCode}","PATCH /api/v1/families/{id}/members/{personId}"],"gaps":[]}
[ADMISSION] {"tasks":["T007"],"paths":["apps/miniprogram/pages/a2001-first-answer/answer.ts","apps/miniprogram/pages/a2001-first-answer/index.json","apps/miniprogram/pages/a2001-first-answer/index.ts","apps/miniprogram/pages/a2001-first-answer/index.wxml","apps/miniprogram/pages/assessment-recovery/panel.wxml","apps/miniprogram/pages/assessment-recovery/reader.ts","apps/miniprogram/pages/assessment-response/command.ts","apps/miniprogram/pages/assessment-response/index.json","apps/miniprogram/pages/assessment-response/index.ts","apps/miniprogram/pages/assessment-response/index.wxml","apps/miniprogram/pages/assessment-response/prompt.ts","tests/family-entry/assessment.test.mjs","tests/family-entry/assessment-answer.test.mjs","tests/family-entry/assessment-recovery.test.mjs","tests/family-entry/assessment-fixtures.mjs","tests/family-entry/build-replay.mjs","tests/family-entry/replay.mjs","tests/a2001-first-answer/answer.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/return-summary","GET /api/v1/cases/{id}/scene","GET /api/v1/cases/{id}/scene/nodes/{nodeCode}","GET /api/v1/cases/{id}/problem-formulations/current","POST /api/v1/cases/{id}/messages","POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses"],"gaps":[]}
[ADMISSION] {"tasks":["T008"],"paths":["apps/miniprogram/pages/family-entry/entry-screen.ts","apps/miniprogram/pages/family-entry/index.ts","apps/miniprogram/pages/family-entry/index.wxml","apps/miniprogram/pages/family-entry/journey.ts","apps/miniprogram/pages/understanding-goal/index.ts","apps/miniprogram/pages/understanding-goal/formulation-panel.ts","apps/miniprogram/pages/understanding-goal/formulation.ts","tests/family-entry/assessment-understanding.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/service-entry","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/return-summary","GET /api/v1/cases/{id}/scene","GET /api/v1/cases/{id}/scene/nodes/{nodeCode}","GET /api/v1/cases/{id}/problem-formulations/current","GET /api/v1/cases/{id}/goals/current"],"gaps":[]}

## Verification Plan

用锁定 Node/Bun、FE-001 Transport 和合成平台验证真实组件、全部登记读取、准确的一次 POST、同键 GET 和零额外写入。把原首述测试及本轮针对矩阵落到 `tests/fe-004/case-statement.test.mjs`。执行类型检查、定向 Vitest 及实际准入父的 `verify-all` 和远端治理。独立复核正式接线和目标设备依各实际候选。

运行新增登记的原定向 Vitest，并在已签且组合的正常 App 执行现有 verify-all，由实施候选绑定为实跑证据。保持原任务、已有脚本与断言。

T008 按本轮确切候选走正常评估入口，覆盖同案已呈现理解的直达、原有评估内容、空或遮蔽、旧版、失权、安全、切案、取消及晚到。用真实装载的既有面板复演点击校验通过后、首读前理解被换版，核旧标题、新正文与操作保护。入口与读取全程无业务写。现有 FE-005 须标识片段仍由该面板保护。

## STOP Conditions

正式实现须有实际独立 Audit 1、路径登记及 Owner 开发范围。已知无主案经普通入口明确选择 W1，未知或失权留在对应实际状态。前端可用获准合成会话和已经存在的主案独立复验本组。真实部署与应用接线各按适用权限。
