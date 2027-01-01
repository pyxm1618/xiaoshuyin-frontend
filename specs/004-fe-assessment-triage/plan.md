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
[ALLOW] apps/miniprogram/pages/a2001-first-answer/model-purpose.ts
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
[ALLOW] tests/family-entry/supplemental-assessment.test.mjs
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
[ADMISSION] {"tasks":["T004","T025"],"paths":["apps/miniprogram/pages/first-problem/index.json","apps/miniprogram/pages/first-problem/index.ts","apps/miniprogram/pages/first-problem/index.wxml","tests/first-problem/component.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/return-summary","POST /api/v1/cases"],"gaps":[]}
[ADMISSION] {"tasks":["T006","T008","T016","T007","T009","T010","T011","T013","T014","T015","T017","T018","T019","T020","T021","T022","T024","T027","T026"],"paths":["apps/miniprogram/pages/initial-assessment-start/index.json","apps/miniprogram/pages/initial-assessment-start/index.ts","apps/miniprogram/pages/initial-assessment-start/index.wxml","apps/miniprogram/pages/prior-assessment-start/index.json","apps/miniprogram/pages/prior-assessment-start/index.ts","apps/miniprogram/pages/prior-assessment-start/index.wxml","apps/miniprogram/pages/prior-assessment-start/screen.ts","tests/family-entry/current-assessment-choices.test.mjs","tests/family-entry/prior-assessment-start.test.mjs","apps/miniprogram/pages/family-entry/entry-screen.ts","apps/miniprogram/pages/family-entry/index.ts","apps/miniprogram/pages/family-entry/index.wxml","apps/miniprogram/pages/family-entry/journey.ts","apps/miniprogram/pages/understanding-goal/index.ts","apps/miniprogram/pages/understanding-goal/formulation-panel.ts","apps/miniprogram/pages/understanding-goal/formulation.ts","tests/family-entry/assessment-understanding.test.mjs","tests/family-entry/assessment-answer.test.mjs","apps/miniprogram/pages/a2001-first-answer/answer.ts","apps/miniprogram/pages/a2001-first-answer/index.json","apps/miniprogram/pages/a2001-first-answer/index.ts","apps/miniprogram/pages/a2001-first-answer/index.wxml","apps/miniprogram/pages/assessment-recovery/panel.wxml","apps/miniprogram/pages/assessment-recovery/reader.ts","apps/miniprogram/pages/assessment-response/command.ts","apps/miniprogram/pages/assessment-response/index.json","apps/miniprogram/pages/assessment-response/index.ts","apps/miniprogram/pages/assessment-response/index.wxml","apps/miniprogram/pages/assessment-response/prompt.ts","tests/family-entry/assessment.test.mjs","tests/family-entry/assessment-recovery.test.mjs","tests/family-entry/assessment-fixtures.mjs","tests/family-entry/build-replay.mjs","tests/family-entry/replay.mjs","tests/a2001-first-answer/answer.test.mjs","apps/miniprogram/pages/a2001-first-answer/model-purpose.ts"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/return-summary","POST /api/v1/cases/{id}/assessments","GET /api/v1/cases/{id}/scene","GET /api/v1/cases/{id}/scene/nodes/{nodeCode}","PATCH /api/v1/families/{id}/members/{personId}","GET /api/v1/service-entry","GET /api/v1/cases/{id}/problem-formulations/current","GET /api/v1/cases/{id}/goals/current","GET /api/v1/cases/{id}/messages/initial-statement-receipt","POST /api/v1/cases/{id}/messages","POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses","GET /api/v1/consents","POST /api/v1/consents/{id}/revoke","POST /api/v1/consents","POST /api/v1/data-requests"],"gaps":[]}
[ADMISSION] {"tasks":["T012"],"paths":["tests/family-entry/supplemental-assessment.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/return-summary","GET /api/v1/cases/{id}/scene","GET /api/v1/cases/{id}/scene/nodes/{nodeCode}","GET /api/v1/cases/{id}/problem-formulations/current","POST /api/v1/cases/{id}/messages","POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses","GET /api/v1/service-entry"],"gaps":["wp2-supplemental-release"]}

## Verification Plan

用锁定 Node/Bun、FE-001 Transport 和合成平台验证真实组件、全部登记读取、准确的一次 POST、同键 GET 和零额外写入。把原首述测试及本轮针对矩阵落到 `tests/fe-004/case-statement.test.mjs`。执行类型检查、定向 Vitest 及实际准入父的 `verify-all` 和远端治理。独立复核正式接线和目标设备依各实际候选。

运行新增登记的原定向 Vitest，并在已签且组合的正常 App 执行现有 verify-all，由实施候选绑定为实跑证据。保持原任务、已有脚本与断言。

T008 按本轮确切候选走正常评估入口，覆盖同案已呈现理解的直达、原有评估内容、空或遮蔽、旧版、失权、安全、切案、取消及晚到。用真实装载的既有面板复演点击校验通过后、首读前理解被换版，核旧标题、新正文与操作保护。入口与读取全程无业务写。现有 FE-005 须标识片段仍由该面板保护。

## STOP Conditions

正式实现须有实际独立 Audit 1、路径登记及 Owner 开发范围。已知无主案经普通入口明确选择 W1，未知或失权留在对应实际状态。前端可用获准合成会话和已经存在的主案独立复验本组。真实部署与应用接线各按适用权限。

## 工作包二 · Plan AI 2 有界续期（2026-12-12）

### 基线、范围、来源与准入裁定

以下为 #89 冻结记录，本次准入以文末续期为准。

唯一规划 PR #89；Plan AI 1 spec 冻结 707c6c42f77faa611b37771b8e6470509bd41325 / blob 877917acf99880e743ff529952657008749aa815。原文逐字保留。本轮以已核前端 Main 6df799c1129e9c04e0ce2fa48987e5fbe2fa4e26、tree ff0902a09adb4e72a6e5d600a75c79a400517cf0 为目标，继承 #90；后端 Main ed7ab380d0c7c250c74fe91fa1daca3f93aceee8。九份 Authority blob 与两份完整生成合同 blob 在两棵 Main 树逐一相同。JSON 733ccaf25e73898a81c605211c9d21daa406f53e，TS 57b30d4c171f94f50b21ddc26be92199ba636c6e。旧冻结关于全量合同漂移的记录是原时点事实；本次基线继承正式 #90，同步已生效，不更改 authority/contract manifest 或 Transport。正式远端 freshness 仍由当前候选 CI 核证；#442 合入或任何后续漂移时按规则重新核对和独立同步。

本轮计划变更只允许既有 FE-004 的精确题面读写/恢复增量与条件测评，既有任务 T001–T008 行、原 [ALLOW]/[FORBID] 和登记 Ownership 不变。FR-05/06/07 是原业务归属的核验/衔接义务，并非授予 FE-004 下游实现权。先复用并在真实旅程发现断点；只为复现的缺陷在原 Owner 下申请有限变更、精确路径及相应审计，不预创建 Slice、PR、产品代码或任务成果。FE-013 T107 的 #91 与后续实施独立；不修改其规划、回顾投影、共享回顾路径及其所有权。

### 实施设计（依正式合同开放，不提前消费 Draft）

1. T009（FR-01）：在现有 assessment-response 的 prompt.ts、index.ts/index.wxml、command.ts 内接正式 01002 MULTI；沿 assessment-recovery/reader.ts 当前 Scene/Node 投影与 family-entry 已有 configure/continue 入口。显示服务返回、确切有效发布的原题/六项标签、合法选择数；显式选择 1–2 个不同 A–F，A 非互斥；超限提示重选，禁止截断、默认选、从标签猜 wire value。输入只在当前受权 Prompt 内保存；退出/换案/版本失效即清。只有明确提交使用发布的具名答案合同；不得把 A2001/A2002 的 choice 包络直接复用为两题 wire shape。
2. T010（FR-02）：01003 复用当前原生单选/确认交互，但用该节点自身正式版本和答案 schema。后端提供当前可达、实际分流和答复资格；不得以前端时长、选择或自定义判定取代。普通继续、01005/01006、双 F、缺项/冲突/未知全由真实服务回执与读回决定。
3. T011（FR-03）：在 reader 已有 recovery snapshot/明确打开和 A1001 独立更正边界上扩展正式 01002/01003 更正（仅后端开放的 target/reason/status/reachability/revision）。核同 Account/Person/Family/Case/target、目标选择 revision、Case/Scene package/Node revision、内容发布/适用版本、当前保护状态；提交前重读仍可写及当前题面，使用正式合同要求的绑定，不发自造字段。保留历史和未知，按已发布规则处理新写、原键已结算重投、失败和不确定结果。确切回执加独立 Scene/Node/适用 Evidence 投影读回才显示已记录；迟到、撤权、过期、错案、拒绝、不匹配保持未知/停止并重新核对，不产生第二笔自动 POST。服务端校验仍为权威。前端不新增分流、Evidence 或临床规则。
4. T012（FR-04）：当前 01004 的披露哈希和本人明确同意/拒绝原路径保持，01000 UNAVAILABLE 真实停止。只有现有正式专业包、准确版本、批准/用途、当前 Consent、适用类别题面和答卷/结果合同齐备后，才按对应正式 schema 接测评；不先实现评分、阈值、诊断或将类别提交当成测评完成。01000 实际实现路径待正式合同形成后核查；如需超出本组已允许文件，仅原受控规划有限续期后才可改。
5. FR-05 的新评估结果进入已存在的确定性后端 Evidence→Problem Formulation 路径。T009–011 的验收须核答题读回实际路由；真实新生成理解由跨 Slice X01/X03 核验。复用 T008 的评估直达和 FE-005 原面板；只有同案当前 PRESENTED/CURRENT 且可披露正文才打开，首次挂载精确案/理解版；保留已有 A2003–A2010 可达、本人确认、时间线/总结门禁。不得把 phase、A2010 总结、合成已生成对象或自动生成按钮当作第一份理解。若发现接线缺陷，先定位 T008 或 FE-005 原 Owner、复现和范围，再取得有限续期，不重做实现。
6. FR-06/07 依下述验收契约；全部历史有效代码、测试、Audit 1/2 和回放均继承其真实范围。无缺陷则只补真实连续验收，不为验收重复实现。

### 任务组和共享路径的真实技术约束

原五组保持直接路径互斥；G1 T001/002/003/005、G2 T004、G3 T006、G5 T008 原历史准入不变。G4 = T007（已完成历史）+ T009–T012（未完成），覆盖原 assessment-response（prompt/command/index 及 WXML）、assessment-recovery（reader/panel）、原 A2001 子件及既有定向测试/fixture/replay 支持文件。两项 local Gap 均映射 G4；全部新任务暂 BLOCKED，不改 T007 已完成记录，不停止原在役能力。原 A1001、01004、A2001–A2010 回归保留。

实查 prompt.ts 的 projectAssessmentPrompt 共用投影（当前 01002/01003/01000 均无正式答题），command.ts 的 answerAssessment 共用提交，index.ts/index.wxml 共用控件，reader.ts 的 readAssessmentScene 共用普通/恢复读取及 unavailable 分支。其上游 family-entry/journey.ts、entry-screen.ts、index.ts/index.wxml 是原共享宿主（G5 等历史组）；新的数据形状沿既有 configure/continue 交接，不授权改变宿主、公共 Transport 或下游面板。若证明需要修改 G5、G3 或其他组路径，必须在实际实施前重做有限组影响、共有 Owner 核对与合并/准入，不用跨组路径逃逸。实际原有共享调用包括当前 me/family/case、Scene/Node、原消息/理解读取以及失权后公开 service-entry；G4 补列已声明的 service-entry。Goal GET 仍为 G5/FE-006 已审导航边界，不新增调用。

01000 是产品/终验独立条件，不是普通主线必须完成的测评。然而现有共享代码未证明可物理分离；按 specs/README.md 局部合同阻断规则，本次不能伪造 G4 中 T009–011 的独立实施准入，也不能把 01000 的阻断扩大到 G1/G2/G3/G5 历史成果、下游现有能力和验收准备。#442 正式合同到位后，先做一次限于实际路径与共同/传递依赖的差额组审查：若能证明普通题面新增变更不触及条件测评的未发布行为（保持 01000 unavailable、独立的真实 Owner/路径/验证边界，机器分组互斥且无漏项），沿现有治理做最小组续期；若不能证明，维持受影响组的技术阻断，向总负责人报告具体共享路径和最小合法分离方案。不得因 01000 未发布就把普通主线产品终验判失败；也不得在机器组 Gap 仍存在时开工或改治理门禁。当前所有新增 FE-004 开发任务均无授权启动。

### FR-05～07 原归属与连续验收契约

| 验收工作项 | 原实现与受控入口 | 真实证据/责任 |
| --- | --- | --- |
| X01 · FR-05 | FE-004 T007/T008 + FE-005 T101–104；GET current formulation、本人确认等依 FE-005；后端确定性 owner | 在新真实评估完成后查同 Case 的真实首次理解 ID/版本/可读状态，确认回执与独立读回。仅复现实证断点转原 Owner。 |
| X02 · FR-06 | FE-002 T001–005、FE-003 T001–003、FE-006 T101–106、FE-007 T001–005、FE-013 T101–106、FE-014 T001–107；#85 原重登路径 | 复用正常微信入口、最小建家建档及同意、真实 Case、首次本人现况→SAVE→独立 CONFIRM、发布且适用干预→草稿→可行性→确认→ACTIVE、同案任务及反馈、重登。 |
| X02 反馈归属核实 | FE-007 spec 已明确交接给 FE-009；FE-009 原 T003/T004、task-feedback.ts、tests/fe-009/caregiver-execution.test.mjs | FE-009 是材料化 Task/本人 Checkin 的既有实际责任方；冻结 FR-06 的列举未单列 FE-009，不因此移动所有权、增加本包业务或修改冻结 spec。只请总负责人确认原归属交接。无真实缺陷时不启动 FE-009 新开发。 |
| X03 · FR-07 | 原 FE-018 A–J 业务验收（实际目录、证据原件待原执行者交接） | 由前端总负责人协调原验收执行者；按以下真实连续回放取证。未核实 FE-018 的实际治理准入，不新增 FE-018/019 目录或假登记。 |
| X04 · FR-04 | 01004/01000 原 FE-004 独立条件回放 | AC-04 单列；当前只能据原证据核 unavailable/拒绝零答卷，不得标测评 PASS。 |

回放顺序以服务端实际可达为准，不预设非法跃迁：从普通新成人正常登录开始，确认没有历史业务对象；明确创建家庭/孩子及必要 Consent，W1 建案读回、W2 首述回执、W3 选人起评；以本人选择完成适用的 A1001/01002/01003，保留实际路由、缺项或优先分流；普通路径进入真实第一份问题理解与当下允许的 A2003–A2010 准备，按原门禁完成确认及首次 Goal 两阶段；真实目录有适用项时主动选择、草稿、可行性和确认，读实际 ACTIVE Plan、材料化 Task，明确提交一笔本人反馈并核同版回执和独立 GET。退出、结束会话，正常再次登录，同一 Account/Person/Family/child/Case/Goal/Plan/Task/Checkin 重新定位，核历史数量/版本、零重复写。无需进入复盘、两条 stream、孩子参与或持久拒签。本包不把 FE-013 T107 当作主线前置。

记录环境、精确前后端 commit/tree/生成合同、正式发布引用/用途/有效性（及实际干预目录）、合法合成账号的脱敏关联、时间、每次用户操作、HTTP 状态/业务回执、独立读回的关联和版本、失败/未验证项、原证据身份和录屏/日志（脱敏）。正例不得预种 Case/评估/理解/Goal/Plan/Task/反馈等中间业务；合法发布配置不等于预种家庭业务。真实隔离服务/真机与组件 fixture 分列。新 evidence 未获原验收路径/ownership 之前不预写 JSON PASS，不用 mock/历史片段拼接普通完整 PASS。正式 Step 4 如适用仍按冻结视觉权威，不在本包做视觉改造。

### 外部依赖和实际解除条件

- D6/017：后端 #442 已正式独立规划冻结；[Audit 1](https://github.com/pyxm1618/xiaoshuyin/pull/442#issuecomment-7648794043)，[共享答案合同及工作单](https://github.com/pyxm1618/xiaoshuyin/pull/442#issuecomment-7648909495)，[D6](https://github.com/pyxm1618/xiaoshuyin/pull/268#issuecomment-7648787866)，[017](https://github.com/pyxm1618/xiaoshuyin/pull/354#issuecomment-7648804069)。该候选已报告 44/44 定向验证及两个共享具名答案 schema；尚未合并，实际批准/发布环境、精确题面及版本承接/撤下保证未完成。收两个实际发布引用、适用用途及当前审批/撤回可执行证据；#442 合并后的真实 Main、正式 CI、当前生成 JSON/TS、实际 GET/POST 与恢复/陈旧版本/撤回等证据，按独立同步和影响核查进入前端，不能消费 Draft。无专业题面创作任务。
- 01000：沿 #268 原 intake 及现有 D6/017/Slice12 合同，当前独立 EXTERNAL DEPENDENCY PENDING；只在实际分支验收。无批准包不放开。
- 普通主线其余外部条件：真实合法微信登录、隔离服务、现行可用且适用的干预/任务/反馈数据与发布、原 FE-018 实际验收路径/证据；由原责任方提供。未确认时保持外部依赖/验收 PENDING。
- 原本地执行者交接：只需 frozen spec 列出的四份原件适用段、各自准确文件标识/版本/回放来源（视觉还原前功能清单 U01–U09/A–J、前端推进方案普通链、线框原型需求审核有关裁定、前端预视觉准入执行交接原审核与回放索引），另从索引交 FE-018 原目录和 A–J 验收文件、原候选/环境/真实操作证据、是否有单一空白家庭真实回放及停点。不复制全量工程，不猜测文件，不要求重复原专业原稿。
- Planning Freeze 的范围为本轮五件规划工件及有限 Audit 1；正式 CI/Spec Kit prerequisites、总负责人确认、规划合并及按组另行 Owner 开发授权仍为独立准入门。任何未解除 Gap、无正式路径、合同漂移、缺失真实证据或跨 Owner 变更均 STOP 在最小受影响范围。

### #100 后有限续期 · FE-004

前端基线 60706d46e2c52b22b945eff7917a082016cbaa49。G1/G2/G3/G5 不动。原 G4 的 18 条路径拆为 G4 的 17 条和 G6 的 1 条，两组均保留原 11 项直接和传递操作。T007 及既有证据不动。G4 仅新增 T009–T011，限定普通两题，既有 A2001、宿主、公共请求层及跨 Slice 行为不改。G6 的 T012 只保留 assessment-answer.test.mjs 既有 01004 证据，不授予实现路径，补充测评缺口未解。将来合同到位须重新核定实现路径、共同依赖和独审。

- 仅在当前目标与服务节点准确匹配 01002/01003 时进入专用投影、表单、恢复及提交分支。GET content 必须可用、来源 PROFESSIONAL_PUBLISHED、原题与选项准确且 intakePublicationRef 有效。POST 绑定同案 targetPersonId、expectedCaseVersion、expectedNodeRevision 和原 expectedIntakePublicationRef。按生成类型 Assessment01002Answer.selections 与 Assessment01003Answer.selection 区分已知答复。不能从通用 response 对象推导权限。409 清除陈旧选择、重新读取并要求本人明确决定，503 保持不可用，不自动重写。更正须有当前明确授权。
- reader.ts 保留 01000 不可用停点，prompt.ts 保留 projectSupplementalDisclosure，command.ts 保留 01004 披露哈希、拒绝及回执；控件不得复用两题草稿到其他节点。不得改动这些既有分支或扩大共同兜底。普通组在 assessment.test.mjs 和 assessment-recovery.test.mjs 验证节点切换、01000 零写及原披露边界，另原样运行 assessment-answer.test.mjs。共享夹具不得改变原断言输入。若需修改条件行为、冻结测试或跨组文件，停在受影响点重新核准。

### #102 后有限续期 · T013（本节取代此前路径分组差异）

G4 收回混合测试 assessment-answer.test.mjs，原 18 条路径归同组。T013 仅准改 assessment-recovery/reader.ts、assessment-response/prompt.ts、command.ts 的 A1001 恢复及直接回执判断，以及 assessment-answer.test.mjs、assessment-recovery.test.mjs 的相关用例。01004 披露、拒绝和 Consent 输入及断言原样只读。G6 T012 唯一路径为未来专项测试 supplemental-assessment.test.mjs，未创建，落地前须核所有权和共同路径并重新准入。保留原缺口、两组各 11 项操作及 01000 不可用。历史任务不重开。

1. 仅消费服务端 INSUFFICIENT 的明确恢复。当前本人、家庭、Case、目标及选择修订有效，Scene 和节点详情一致指向可达的 COMPLETED A1001、准确冻结题面及相同版本。核对 recovery 的 correctionTargetNodeCode、DIRECT_IMPACT_MISSING_FAMILY 和非空 missingRequirements，逐项匹配 A1001、正式影响字段与类别、UNKNOWN 和同原因。禁止以 INTEGRATED_TRIAGE_INSUFFICIENT、本地答案、仅一侧可达或任意非空数组授权。
2. 明确打开和提交前复核读取资格、应答权限及上述快照。仅经本人明确操作沿原 responses 提交全量 A1001、当前目标、Case/节点/场景包版本，新动作新键；不确定结果沿原键核实，不自动重发。变更、失权、迟到响应、409 均停止旧动作并按权限重读。独立核回执、修订与 Scene/详情，仍缺项按实际恢复停留，解除后撤旧入口，重登不回填旧草稿。不改变首答和普通两题分支。
3. 前端有限实现须本规划独审、CI、Owner 合并和 Main 后验收。服务端投影缺失时零写，正向联验另须 Slice 12 正式合入并通过后验收、合同复核和有效隔离资格。Audit 2 核五路径差额和冻结分支。实库睡眠 UNKNOWN 补为否的既有案例核修订递增、恢复解除、01003 完成及 A2001 可用，仅作该案例预期。

## T014 G4 本人模型用途选择

- 限 apps/miniprogram/pages/a2001-first-answer/ 的 answer.ts、index.ts、index.wxml、新增 model-purpose.ts 及 tests/a2001-first-answer/answer.test.mjs。前三件仅接本人题位与答后回执、独立操作和清理，新增文件负责许可请求及展示状态。沿现有主题和组件，保留用户输入、首答挑战、消息请求与原键、选项和 FE-015 删除申请，不改其他入口。许可不随答题发送，不以点击保存或普通同意代表许可。
- 当前读取只用 GET /api/v1/consents 的 purpose=A2001_MODEL_PROCESSING、caseId。核本人 accountId、personId、familyId、当前案版与已获准的 A2001 上下文；nodeId、visitId、questionVersion、scenePackageVersion 取服务返回的同一 scope，不拆解 challenge 或用修订序号替代。换题、换案、换人、隐藏或权限失效清除旧选择、未决意图和私有内容，拒收迟到响应，不持久化。普通读取失败与未决定分开，拒绝访问和会话失效沿原处理。
- 展示真实 noticeText、purposeText、OWN_SINGLE_FIRST_ANSWER 范围、processor、destination、validFrom、validUntil、withdrawalPath、withdrawalEffect 及告知与政策版本。只有 canChoose 且当前告知完整才提供平等的明确拒绝或授予。无告知不编造版本、文案、期限或依据。分别显示 record 的决定事实、revoked 与 effective，禁止仅按历史 GRANTED 认定有效。
- 本人明确选择时复核当前范围、所见告知及决定链头。POST /api/v1/consents 只带本次 scope、noticeVersion、noticeHash、policyVersion、decision（DECLINED 或 GRANTED）及 expectedDecisionId、expectedVersion，首次两者明确 null，后续取当次 record。201 核本人本案题位、版本、告知和选择后重读。不能根据回执推断当前有效。提交期间防串单，许可结果不得覆盖后来保存的回答。
- 凭当次已核实的原授予 decisionId，在同用途同案 GET 追加 decisionId 精确核原记录，不要求旧案版等于今天案版。答后保持该入口。canRevoke 与 canChoose、effective 分开，不能以已答或告知失效禁止仍获准的撤回。本人明确撤回才 POST /api/v1/consents/{id}/revoke，路径为原授予 ID，正文仅 purpose、caseId、expectedVersion。核 200 REVOKED 与原范围，仍以原授予 ID 精读 revoked=true、effective=false、canRevoke=false。不假定撤回回执 ID 与授予 ID 的关系。
- 两类写各用独立 Idempotency-Key。未知先重读，只允许本人对不变请求主动原键重试，不自动另键发送。409 重新核对，题位、告知或链头变更须重新选择。精确读失败不推定撤回成功，禁止以最近案、旧缓存、消息 ID 或普通监护同意代替决定。

### T014 配合 FE-014 T109 的本人决定发现

仅在原 model-purpose.ts 内复用本人用途读取、精读与撤回。发现请求沿 GET /api/v1/consents，严格传 purpose=A2001_MODEL_PROCESSING、caseId、view=OWN_A2001_DECISIONS，不传 decisionId。精读仅用同用途、同案与本人明选的 decisionId，不带 view。无参监护读取、当前题位查询和发现分开。用本人、家庭和所选原案核对，不能用当前主案或当前可答资格代替原案权限。逐项核对规则与回读见 FE-014 T109。历史入口不提供新授予或拒绝。

在既有 tests/a2001-first-answer/answer.test.mjs 内用 createTransport 承接三个操作的六个请求情景，核查询分支、选择和撤回的请求与回执，保留原监护用途的隔离验证。无需修改 FE-001 传输层或测试。

## T015 正常挂载与隔离验证

仅限 apps/miniprogram/pages/a2001-first-answer/ 的 index.ts、index.wxml 和 tests/a2001-first-answer/answer.test.mjs。正常挂载 createFirstAnswerScreen 时省略第六项 showPurpose，移除本人用途面板和操作绑定。保留 answer.ts 与 model-purpose.ts，隔离测试显式传入原展示回调。沿原断言验证，不引入通用开关、生产模拟数据、额外请求或新合同。正常页面即使收到具备许可能力的测试服务响应也不能开放该用途。

未选、拒绝、告知不可用均不额外阻断原获准保存。原输入、首答挑战、请求体、原键与删除申请不变。隔离验证原拒绝与授予、精读、本人撤回和迟到清理。恢复须先核验已批准的 D5 增补正式合入并同步，核准 D4 服务端年龄资料来源、适用依据、服务及实际启用，再经影响审查重新准入。

## T016 建档后返回原问题

仅改 apps/miniprogram/pages/family-entry/index.ts、同目录 index.wxml 及 tests/family-entry/current-assessment-choices.test.mjs。原 G3 持有选人测试，G5 持有宿主。治理要求路径互斥且同任务证据落在同一组，因此合并这两组保留原操作，并计入首述组件打开时按原键核收据的既有 GET。其余组、归属及 Gap 不动。合组不授权 T016 改别的文件。

1. 沿 childProfileCreated 真实成功回执及同一前台建档面板，只在既有目标来源范围内提供入口。核当前成人、当前家庭管理资格、唯一 OPEN/INTAKE 主案及原问题定位。按钮不依赖姓名已填。离开、改建另一人、身份变化或旧请求迟到不得重新开放。写入中、待核实、未保存输入不得因捷径被丢弃。
2. 点击重核当前身份和管理资格（readAuthorisedCurrent 的 requireManager），再沿原 screen.open 与 readAuthorisedReturn 对齐同案同版详情和回访投影。仅在该次详情仍可核对起评时打开进展的 story，实际显示已配置的选人控件。跨异步切换核当前会话与本次动作归属。结果变化、失权、暂停或不确定时不带入旧资料，保留原安全和重新核对路径。避免无关面板自动加载，尤其是同案已有方案回执时。
3. 点击返回只读。复用 T006，由家长主动查可选对象，按同次响应取案版、首述引用和本人明确选择的对象。刚建档回执只供原补称呼路径使用，补后重读。保留 #407、首述收据、邀请和现场确认原流程。无新路由、持久化、专用协议、视觉改版或模型用途开放。

## T017 · 从本人意愿到当前评估

在原 assessment-response/prompt.ts 区分明确意愿与下发选项，核当前节点、活动修订、题面来源与意愿许可。独立操作只出现一次，不改服务端题面，不把虚构选项写入 question.options。沿原控件明选、再确认。command.ts 以同案、同目标、案版、节点修订、Scene 包版本及独立幂等键提交节点 response.choice，复核节点回执与重新读取的 Scene。保留原有失效、冲突、未核实和主动继续路径，后续只按当下可披露事实呈现。

原话保护限本次组件内，输入变动或题位改变后旧替换确认无效。只在本人已存回执上显式触发原宿主读取（详情用 readAssessment，评估内用 continueAssessment），沿既有当前案、Scene、Node 读取。保持删除可选及原确认、取消、受理、原键核对，确认中、在途、结果未知时拦住新跳转及迟到事件。隐藏、卸载、换人或失权仍清空。不得增加本地持久化、模型用途读写、生成任务、流式请求或外发。

T017 仅准在 apps/miniprogram/pages/ 下的 assessment-response/{prompt.ts,command.ts,index.ts,index.wxml}、a2001-first-answer/{answer.ts,index.ts,index.wxml}、family-entry/{index.ts,index.wxml} 按需修改，宿主限必要接线。测试限 tasks.md 指定两件。原宿主组与 G4 的路径须在同一任务核验，合并这两组，保留既有操作并纳入既有删除申请 POST 的传递依赖。FE-015 的删除实现不动。其余准入、所有权、T012 条件阻断不动。沿 Verification Plan 执行两项定向测试、共享入口及恢复回归、类型检查和 verify-all，独立 Audit 2 对照实际候选。合成页面、微信实测和真实部署分别登记。

在互斥的详情与评估视图复用原话组件。评估视图只沿已核准的 A2001 上下文重新核本人、当前案与题位，避免依赖详情专有的 locator，禁止把挑战放入页面公开数据。若只有原话资格而无意愿选项，仍须保留合法原话入口。必要时仅在已准入的 assessment-recovery/reader.ts、family-entry/entry-screen.ts 传递本题最小定位，禁止改恢复规则。原话与独立意愿不得并发写或用一方操作静默舍弃另一方未决提交。

## T018 · U05 家长查看已获准的手机使用建议

沿用冻结 T018 原文。单一未完成任务；自动验收 [REQ:U05] [VERIFY:test:tests/family-entry/assessment-recovery.test.mjs]，实施限现有 `apps/miniprogram/pages/assessment-recovery/reader.ts`、`tests/family-entry/assessment-recovery.test.mjs`，并定向联跑现有 `tests/family-entry/assessment-answer.test.mjs` 保留返回。T018 加入原含 T017 的 [ADMISSION] 组，沿用该组既有 paths/operations 与原所有权；不新增路径、操作、合同或 Gap，其他任务、组、历史与 G6 T012 阻断不动。

现状差异：前端基准 c7aa81c4，正式合同 db4c6570 已含 contentVersion、availability、authorityKind、provenance、body、question、missing（packages/generated/openapi.d.ts:17939–17953）。reader.ts:65–70 的 `approvedNodeBody` 仅接受 PRODUCT_FROZEN，会漏 A1000 获准的 PROFESSIONAL_PUBLISHED 正文；:158、:178 展示 body 或缺项提示。仅对同案、同目标、同版、可达且活动的 A1000 读取增加冻结来源校验：AVAILABLE、PROFESSIONAL_PUBLISHED、非空正文、question 为 null、missing 为空、内容版本非空且与 provenance 一致，来源为 Docs/V1产品需求.md v3.9、Git Blob 41a04a12db3d3a6ce59141e136de968f8a4944ee 与「使用手机的建议」，含历史参考限定原样展示。其余节点规则不变。不可用或来源不符不展示正文或旧内容，沿用缺项提示与当前合法返回；撤权、身份或个案变化沿现有保护。保留原 RETURN_MAIN 明选、确认及读回，不由已完成节点推断可再次答题；不内嵌专业原文、推算年龄或时长、增设模型处理或替家长选择。

页面展示沿已有 entry.body / stopMessage（family-entry/index.wxml:351–352）及原退出逻辑。设计依据为 V1 产品 957–999、1889–1935、V1-D43、技术 §7.5、§12.2A。后端 #486 1216a2a7 仅为隔离候选，不视为正式服务或开放依据；未获准发布前仅做隔离合成验证。正式专业发布、真实服务及真机验收各自另核，合成测试不能替代。

## T019 · U05 从当前理解和方案总结回到进展及重登查看

沿用冻结 T019 原文。单一未完成任务；自动验收 [REQ:U05] [VERIFY:test:tests/family-entry/assessment-answer.test.mjs]，实施限现有 `apps/miniprogram/pages/assessment-response/{prompt.ts,index.ts,index.wxml,command.ts}`、`apps/miniprogram/pages/family-entry/{journey.ts,entry-screen.ts,index.ts,index.wxml}` 及 `tests/family-entry/{assessment-answer,assessment-understanding}.test.mjs` 的必要子集。T019 加入原含 T018 的 [ADMISSION] 组，沿用该组既有 paths/operations 与原所有权；不新增路径、操作、合同或 Gap，其他任务、组、历史与 G6 T012 阻断不动。

现状差异：后端主线 3ac995ef 既有 GET /scene，生成合同 db4c6570 未变。现有 `entry-screen.ts:203–215` 在 GOALS 仍读取当前节点，`command.ts:151–171` 以可达 currentNode 定 hasNext，`index.ts:184–186` 除返回首页外一律 continueassessment，`family-entry/index.ts:1286–1288` 与 `entry-screen.ts:257–260` 的头部返回仅走 back；旧测有 currentNode=null。`prompt.ts:335–355` 与原 command 只在提交时投影总结，进展未按需读回。由评估直达的 `focusUnderstanding` 在确认或暂缓后返回亦仅到首页，家长走 A2003 需从头找案。只将上述既有返回目的地接回同案最新进展；即使 currentNode 为 A3000 且 A3000、A4001 同时活动，也不当作下一道评估、不代选、不确认目标、不启动计划或提醒，不改表单、写入、重试、暂缓及其他评估/返回首页行为。

进展按需读回沿用原文档投影和既有理解/目标/双线入口：仅在有本次授权、同案同版 Scene 及当前已确认有效理解时，从已完成 A2010 的输入/输出引用唯一关联 A2007 时间线与 A2010 总结，核来源与依据后复用原文档展示，不猜测最新一份，不本地重建、跨会话缓存、重复生成或写入；读取失败、失权、切案、引用不符或过期时不沿用旧展示且不拦截其他合法入口。复用请求取消与原宿主，不增第二页面、不主动拉所有案、不默认推进。合成验证优先用现有原生宿主，核最新同案进展、换会话只读重看、异常清理与既有非总结分支不变；保留返回与保护语义。设计依据为 V1 产品原 A 2010、V1-D07/D08/D30/D31、V1 技术 §12.3B.6 及 A2007/A2010 产物约束；正式服务与真机验收另核。

## T020 · U05 了解其他内容后返回首页

沿用冻结 T020 原文。单一未完成任务；自动验收 [REQ:U05] [VERIFY:test:tests/family-entry/assessment-answer.test.mjs]，实施仅限现有 `apps/miniprogram/pages/assessment-response/command.ts`、`apps/miniprogram/pages/assessment-recovery/reader.ts`、`tests/family-entry/assessment-answer.test.mjs`；任务登记仅允许完成后勾选本规格 `tasks.md` 的 T020。T020 只追加到含 T019 的 [ADMISSION] 组，既有 paths/operations/Gap 与所有权不变；四组、既有任务状态、T012 停点及全部门槛保留。冻结规划、五件准确摘要的 Audit 1 续期、正式检查及 Owner 开发授权仍须按原规则成立，不以旧审计准入本增量。

现状静态核对：`prompt.ts:26–58` 已对 A2002 使用获准 `question.options`；`command.ts:93–115` 已沿原节点写入并核写读身份与完成修订，但 `:158–169` 的 homeReason 漏掉 A2002，原生组件 `index.ts:184–187` 因而走 continueassessment；`reader.ts:103–138` 在无恢复要求时拒绝已完成 currentNode。仅在本人明选 OTHER_CONTENT 后，两侧均核同案、同目标、同场景包、同一已完成 A2002 修订，且 `branchReasonCodes` 与 `routeReasonCode` 均明确 USER_WANTS_OTHER_CONTENT、无活动后续或恢复要求时，才返回原 recorded/returnsHome 结果，复用 assessmenthome 和原按钮。不能核实沿原失败或核对路径，不声称返回成功、不追加 POST。重登仅以本次授权的同案同版 Scene 核上述完成事实，在原 stopMessage 中提示已记录、可回首页，不生成题目、不重开节点、不复用旧回执。失权、缺证据、其他活动或恢复要求保留原核对与补充路径。

依据为 `Docs/V1产品需求.md:1004–1022` 的 A2002 三种选择及 V1 技术 §12.3A；后端主线 44a45259 的交接核对报告三种选择已有测试、OTHER_CONTENT 回执的 routeReasonCode 为 USER_WANTS_OTHER_CONTENT，重读形状按后端实现核对，未计逐字段真实验证。已锁定发布合同 db4c6570 不变。合成验证复用 mountFamilyEntryHost，覆盖明确选择再提交的一笔原节点应答、回执与独立重读、assessmenthome 真正回首页及换会话只读提示；补缺失/不符原因、错案/目标/包/修订、活动后续、恢复、失权和迟到等本增量负例。愿意进一步评估和坚持继续当前问题仍按获准下一步进入 01004 或 A2003；原断言及 A1000 RETURN_MAIN、01004 拒绝、A2010 返回保持。沿原 Verification Plan 验证实际候选，不重复审计旧范围。不得接 A2001 OTHER_CONTENT、提前接 A1000 重新选择，或改变其他内容、AI、专业规则、初始分流、路径、操作与所有权；真实服务、真机及生产验收另核。

## T021 · 默认 Scene 契约兼容

仅限 apps/miniprogram/pages/assessment-recovery/reader.ts、apps/miniprogram/pages/assessment-response/prompt.ts 与 tests/family-entry/assessment-answer.test.mjs；所有权、路由与操作不变。对真实生成的默认 200 类型通过 Extract 选出原 DIGITAL_USE 且有 nodes 的分支；不声明平行 DTO、不推测显式视图、不变业务运行时。旧、新上游锁都用真实类型编译并用既有真实调用路径验证；原有全部断言保留。新合同同步、共享解码与受众分流不属于本规格。

## T022 · U05 建议返回后的明确新选择

沿用已有限静态确认的 T022 用户范围。待独立 Audit 1 对实物五件及当前父签发，原签名不改、不复用为本增量签；正式流程排运营①②之后。单一未完成任务 [REQ:U05] [VERIFY:test:tests/family-entry/assessment-answer.test.mjs]。产品差额严格仅既有 FE-004 路径 `apps/miniprogram/pages/family-entry/{entry-screen.ts,index.ts,index.wxml}`、`apps/miniprogram/pages/assessment-recovery/reader.ts`、`apps/miniprogram/pages/assessment-response/command.ts`、`tests/family-entry/assessment-answer.test.mjs`；宿主共享归属保持，原 owner 单写，仅接此新互斥面板、现有返回/失效钩。原含 T017–T021 的 ADMISSION 组仅加 T022，无新增路径、操作、Gap 或 owner。真实业务完成后才勾任务及原规则所需证据登记；不修改 FE-001、生成件、权限、临床逻辑或旧普通入口。

现真实 FE fc9209c36b9fd4950407587ce72d6d39c719e438；已正式接纳 BE a4a0b8400a163063e24a10793edc3f75b5785425。现合约合法 sourceCommit 636bcb9b77d3ca456306216786f37c0911845359；当前 BE 双生成逐 Git blob 08ad0114a046f8027a331233f18d79fd3bc71f39 / e5d584508b0638af7b14187ab806cf02d0272b9b 与该 pin 完全相同，不新增 S。按原产品 957–999、技术 1951–1957，BE 012/a2001-after-advice spec/plan 已现存正式合同。当前题面仅查默认 Scene，A1000 RETURN_MAIN 之后无活动节点，既有普通 choice 禁止已完成 A2001 重提。

读：在本人当前 OPEN PRIMARY ASSESSMENT 已取原案详情后，只展示中性核对入口；明开先核同 account/person/family、成人有效会话、唯一当前主案、同 Case 及版，默认 Scene 与专用 GET /api/v1/cases/{id}/scene?view=A2001_AFTER_ADVICE 同案同目标同 v1、两精确完成修订。现 typed transport 与 private,no-store 严格 decoder 已存在，禁止使用默认/历史/旧回执推出资格。只有 AVAILABLE+唯一合法 CONTINUE_DIGITAL_USE 才允许明确选择，状态/资料禁露于 WXML 缓存；UNAVAILABLE 单字段及真实故障仅中性不可用。独立再次确认现势资格，键用原 createKey，一次固定严格 POST /api/v1/cases/{id}/scene/nodes/A2001/responses，targetPersonId、expectedCaseVersion、expectedNodeRevision、expectedScenePackageVersion:'v1'、response:{action:'CONTINUE_AFTER_ADVICE',choice:'CONTINUE_DIGITAL_USE',expectedAdviceRevision}，无其它可选字段。禁止重复原 RETURN_MAIN/首答或推阅读事实。

回执与独立当前默认 Scene：同案/目标/目标选择版、v1，CaseVersion 真实大于旧而非猜 +1；A2001 同原访次修订 +1、原 A1000 unchanged revision、routeReasonCode=USER_CONTINUES_DIGITAL_USE，A2003 AVAILABLE 且唯一 active 节点与 currentNode 全关键事实相等，nodes 中恰一 A2003 也等值；最后当次当前 OPEN PROBLEM_FORMULATION 与实际 PRESENTED 相互绑定。不凭专用 UNAVAILABLE 或旧回执报成功/自动进下一流程。会话内仅原明确意图产生一次逻辑 Key。派发前失败不授重放；直接 POST invalid（原 transport 同时可来自 guard 或 decoded response，不能分辨）只保未核实并返回权威进展、不保重放资格；真实进入派发路径的 network/timeout 或收到 HTTP 5xx 的不确定效果才内存保原键、主体及严格载荷供本人明确再次核回，先查当前合法案/目标，绝不换键或要求已推进的案再次 AVAILABLE。失权/切案清候选，真实当前 401 回收当前会话；其它授权拒绝或故障不冒登出，旧 401/迟到不影响新会话。原 journey 行为不改。

验证：沿现有 mountFamilyEntryHost+createTransport 合成回放红绿、原六路径外零差，原工具实际 guard timeoutMs:0 与解码 invalid 无同键重放，验证合法 shape 却回执/读回 route/active 或 A2003 nodes 冲突不报成功；真实当前/迟到401、非401、旧版/撤权/主体/目标切换、双明选且仅一次显式确认、真实 unknown 同键。再做普通 PG/TCP+原生宿主合成账号隔离真实两条路径（正文可用且未存首答、正文不可用且首答已存），原 RETURN_MAIN 后注销并以独立新进程冷登发现原案，先 GET 零写，然后本人明选和确认，核真实严格请求、原 A1001/首答及原综合 Evidence/A1000 原记录、本访次 ID 不变且修订+1、唯一 A2003/PRESENTED 与一次物理选择。失权/同户换人、偏移修订、并发双窗口及真丢回应同键复试依原已承达合同验；不造专业发布条件、生产身份或真微信，原 BE tests/integration/digital-use-canonical-no-model.test.ts:1189–1324,1684–1735,1738,2249–2357 可复用既有真实合法夹具。不重复原 T017/T018 已验路径，但实际定向回归及 TS/原治理、合同完整性须过；后续独立 A2，真实正式 CI 与合入另按唯一窗。仅私有五件冻结，无产品实现或验收声明。


### T024/T025：M1 已有体验的有限修复（复审收敛）
正式 FE 父 afb877f2e6d19102aefdaf62c381c4d44779941f / tree 29a3660266665a948adcfbaa9c812d8cc57348ca，正式 BE integration 1cbd92bca6a657c62c54e7cc9ac2cb386d3fca50 / tree 1c9bbc023d2d142f7735725e29306aa5741500a6。FE 当前 pin fb6f8b08b6a924d1ee0dcb32dacca0d26676d9f5 的 JSON b72ccf5c20fb0194fe6ef9bcf3c0135fc8af602e 和 types e3d5d2e2bd4ea13fdb6bff9640b14e907f59f841 与现行 BE 两生成件 Git blob 完全一致。适用现有 U05、V1-D02、Phase 2、原 W1 和已冻结的 M1 Spec 投影（准确 Spec Blob c4079f50cd07a6160ed437acca4c68a5416f015f）；无需消费 #526 未合合同。保持 pin、生成件、Authority、owner、共享传输、服务端及其他 Slice。T024 只新增到原含 T022 的 ADMISSION 任务列表，T025 只新增到原 T004 的任务列表；两组 paths/operations/gaps 完全不变。

实际实施只允许下列五个既有产品/测试文件最小差量：
- T024：apps/miniprogram/pages/assessment-response/prompt.ts 仅 projectExit 的问题文本：01005「先关注孩子的情绪。你可以结束这次评估，返回首页。」；01006「这次先关注如何缓和亲子冲突。你可以结束这次评估，返回首页。」；A1000 空问题、原 RETURN_MAIN 和两支唯一 EXIT 不变。apps/miniprogram/pages/family-entry/index.wxml 仅删除原「当前开放」资格标签整行，不以任何肯定资格或开放状态替代；保留原标题及除被删标签本身外的所有 wx:if、canStartProblem 入口组件及其它内容。tests/family-entry/assessment-answer.test.mjs 保全旧断言并补有限定向红绿。
- T025：apps/miniprogram/pages/first-problem/index.wxml 仅按钮字样「开始记录这个问题」；原 ready/submitting、loading/disabled、显式点击及复核不动。tests/first-problem/component.test.mjs 保留原 startProblem 手势/回读/重试断言并新增该按钮准确状态与新文案断言。禁止新增生产或测试路径、变更组件/页面状态逻辑、业务谓词或共享传输。 本次五路径明确绑定既有 FE-004；assessment-response/prompt.ts 及两测试为 FE-004 单独归属，其余两 WXML 为既有共享路径但本组唯一写入人只能为 FE-004 实施线。协调者须先确认两共享 WXML 无并发写入，保全他线改动；发现竞争停在冲突边界，不新设归属或合并他线。

测试先行：原 RR9 五路径证据仅继承不受两项审核反例影响的语义；不得直接套用旧父资格标签和 01006 原文。先在正式父追加实际断言并记录有效 red；再按以上三处投影/模板修订，跑 Node 26.13.0 / Bun 1.4.4 下的两份现有 Vitest 文件和 TypeScript、适用正式治理。
1. T024 在 assessment-answer.test.mjs 保留原路由浅层与真实交接回放；增加实际 family-entry Page + FirstProblem Component + 原 Transport 的受控应答对照（同一入口两次当前案读取）：首读 no-current、父 canStartProblem=true；子复读已有案与子复读失败两案分别验证原 existing/unknown、原已有案入口或重新核对提示、无 ready 开始按钮、两读且零业务 POST；另验证权限不足的既有 denied/零写行为。模板断言查原肯定资格标签整行消失且无新肯定承诺；原 canStartProblem 对原组件的挂载条件、标题和只读/拒绝边界保持。不能把 false canStartProblem 的伪造父状态当成上述实际反例。
2. 01005/01006 对应原合法活动、node/source/content/revision 及同案授权条件，正向准确但不同问题文本；无许可、错案、过期、非活动、错源或默认无题源仍不得新授动作。保持原选项、唯一 EXIT 显式提交及原 POST 合同、原回读、真实 route reason（PRIORITY_EMOTION_EXIT/PRIORITY_CONFLICT_EXIT）和完成明选返回；A1000 原空标题及 RETURN_MAIN 不变。01006 原稿建议转向缓和冲突方法并返回主页，本页没有合法学习内容，只能给转向说明及原退出；不得暗示此页先学课、已有相应资料发布/入口、诊断、自动转介或强制退出。
3. T025 在 component.test.mjs 核原按钮 ready 才能实际开始、submitting 禁用提交、既有案/unknown/denied 均不允许开始，以及原回执/读回/重试；UI 正向文案与准确 wx:if、disabled、bindtap 保持。两测试文件原有断言与注册顺序不得删弱。

后续有限联调继承正式集成两类真实退出与默认无题源停步三案，按原方法重新验证所见中文、真实请求/原 Case phase/revision/断言回读、用户明确结束及返回和默认零 POST；不重复扩大历史范围，不假称真实微信、生产或完整 M1.2；W1 有限对照不冒称冷登全链。需扩展字段、权威、未合合同、路径、准入或新业务条件时停止相关任务。规划工件经独立 A1 准入且 Owner 现有开发授权覆盖、正式受保护规划父生效后方可实施；新业务候选须独立 A2、准确 CI、Owner 合入及合后核验。


## T027 · M1 旧合同兼容：区分原一般建议后的继续资格

仅把 AfterAdviceOffer 从原 getDigitalUseScene 的生成 200 联合中以原 AVAILABLE + 三个必要字段结构窄化；在原读函数解引用前据原旧字段识别，保同案、目标、Case/包与两节点修订、activeNodes/权限与唯一 CONTINUE_DIGITAL_USE。不得改 command.ts、transport、目标规则或新增请求；无 any、强转或猜测资格。旧消费者用窄化后的原导出，原 POST 路由、参数、键、反馈不变。

实施唯一路径：`apps/miniprogram/pages/assessment-recovery/reader.ts`、`tests/family-entry/assessment-answer.test.mjs`；旧 ADMISSION 路径集合、operations 和 gaps 不变，不因此授予其他路径或操作。沿 afterAdviceReplay/openAfterAdviceHost 真实宿主与原 transport：合法旧 offer 先看、明选、另行确认，原精确 payload/key、丢回复重试断言保留；仅有 AVAILABLE 或分别缺原必要字段，都不可选、零新 POST。不构造未来 selector 或模拟其权限。读失败或失权仍中性停步。

验收环境为原锁定依赖 Node 26.13.0 / Bun 1.4.4、合成数据与真实小程序宿主/transport；按原路径先核旧行为，针对新增条件作红绿或保留旧行为证据（不伪造旧失败），运行全仓 typecheck 与目标 Vitest 文件。私有前向试编仅诊断，独立于正式旧 pin 的测试。上游引用、基线、权属、生成差异或需扩大路径时停；不改权限、同步或治理，不在本项实现时改规划。无需另行视觉改版；真机、生产和新接口端到端不在本项验收。

## M1 · T026：更正已回答的 01003

受保护的前端 #225 `fe508a2d2dd4121259e94534d3af3440d6c4e68f` 已独立同步后端 #529 `f0e4c771dbd9624b0e57ed3f3a4de2961771ad3e`；本规格基于 Plan AI 1 真实冻结 `cf3887d274d7a3d75e21a64c71ce0cdf5f4bb3bf`。 本规划与有效登记必须先经独审、正式检查、Owner 明确合入 integration/dot-v1 后才开发。FE001/T025 独写 transport，按真实请求查询核对不同响应形状；不可裸发请求或用通用成功分支补缺。依赖可在已准入的共同候选测试，不得放宽权限或借旧实现、CI 代签。

本轮实作最大路径集（仅必要子集，不新增 [ALLOW]、所有权或删原组）：
- `apps/miniprogram/pages/assessment-recovery/panel.wxml`
- `apps/miniprogram/pages/assessment-recovery/reader.ts`
- `apps/miniprogram/pages/assessment-response/command.ts`
- `apps/miniprogram/pages/assessment-response/index.ts`
- `apps/miniprogram/pages/assessment-response/index.wxml`
- `apps/miniprogram/pages/assessment-response/prompt.ts`
- `apps/miniprogram/pages/family-entry/entry-screen.ts`
- `apps/miniprogram/pages/family-entry/index.ts`
- `apps/miniprogram/pages/family-entry/index.wxml`
- `apps/miniprogram/pages/family-entry/journey.ts`
- `tests/family-entry/assessment-answer.test.mjs`
- `tests/family-entry/assessment-recovery.test.mjs`
- `tests/family-entry/assessment-understanding.test.mjs`

1. 从实际家庭原案页面显式选择更正原家庭关系题。确认当前成人、家庭、唯一开放主案、目标、场景包/选择修订/节点版，再核普通 scene、该题 node detail 和实际可用题面/来源引用。独立于原缺项/活动题路径：只能对应曾答的 01003，不构造 recovery、虚拟 activeNode 或从节点历史猜选项。无现权或无有效题源，只显示实际可用的退路。
2. 原 prompt 和提交前二次读取要核同一显式意图；本人选择、再确认才发原 ANSWER，带真实 expectedCaseVersion / expectedNodeRevision / expectedScenePackageVersion / expectedIntakePublicationRef / targetPersonId 和独立键。UNKNOWN 和 DECLINED 不混同。普通 scene 成功与同案回读分开；已写后若题退休，如实区分成功与未核实、不得自动补答。查看、离开、重登及查看新理解不发原答。
3. 原已确认但当前 NEEDS_REVIEW 的理解不能推进旧 A2010；保证旧页受到原门限制后，及同案冷重登时，均可见明确的“核对现在的情况”合法入口，只传可核 locator，不夹原话、不打开新案、不自动触发 FE005 写。真正重核不要求先重做已合法记录的原答。直接 B 的普通路不增加写。保 #222 两段家长可读的不同严重出口与唯一 EXIT、01002 同义双选/真分歧/双 F 和无独立正向证据时的优先级，原 #224 T027 区分普通和 after-advice，不能退回按 AVAILABLE 猜。
4. 先以原可见控件固化已答01003无可达更正或旧页无返回的证据；验证实际全页→生产请求而非直接调用 handler。相关三个既有定向测试分别保护答题、恢复和理解交接；组内跨端联测另证，T012 所需的01000正式专业包不在本次。

**整案与证据列。** 四个隔离家庭分别直接 B、已确认 A→B、A→不知道→B、A→暂不回答→B。组内同家庭同人同案；未知≠拒答，保留 01002 与原更正历史；每组都经真实 A2003、实际适用的意愿与后续节点、A2007、A2010，再独立 SAVE 与本人明确 ConfirmGoal、同版 CONFIRMED/PLANNING，退出旧会话失效再登录核同案同版。合成身份/题源逐项标注，另验默认拒绝、真实风险或无需干预的出口，不造状态、不夹新案。留 WXML 可见手势、真实业务 HTTP、普通角色隔离 PG 及当前版/事件对应的脱敏证据；不是脚本直呼、真机/上架或真实家庭。 每一步对照本人可见控件/中文、身份代称·案·F·Goal版本、HTTP分支与幂等标签、独立PG回读与写次数、下一入口。合成环境不留真凭据或私文日志。

**停止条件。** 原权或准确版本/正式来源不足按服务停步；共享能力未就绪交唯一写人，不改治理、生成合同、他组产品或临床规则。
