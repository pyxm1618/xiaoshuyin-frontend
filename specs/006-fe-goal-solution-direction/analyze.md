# Analyze — FE-006 规划与 Audit 1 候选自审

**结论** BLOCKED。当前交付为规划候选和联调准备；以下记录由 Plan AI 2 完成。2026-12-01 用户暂缓正式 UI，本轮优先核对获准测试入口下的真实 SAVE、回访及精确 CONFIRM。应用实现继续受正式准入约束，已获准的独立后端取证可继续。

## 审核范围及实际观察

- 初审基线为前端 `58673994553734e291df5c054510aa30ce2fd6c4`。历史复核前端 main `001db562402766d64e50f3e0dd97d8d3ac706c2c` 已合入 #41。2026-12-01 通过 `git ls-remote origin refs/heads/main` 核验当前前端 main 为 `61818365ea3dd3a59913f2c783f1be33714cdc8f`，本次工作区已经纳入。已读四份上游 Authority 的适用条目、冻结 Step 1–3、前端工程三规范、宪法、仓库 Spec Kit 模板、治理及验证入口。
- 初审于 2026-11-30 实际运行 `node scripts/upstream.mjs authority --remote` 和 `node scripts/upstream.mjs contract --remote`，两者退出 0。远端后端 main `384e7a44a18c18b7304f1bb92875608c33774220`，Authority 9 文件 `CURRENT`、合同 2 文件 `CURRENT`，分别来自 `1c5b64012c0b9c5b173d67eabc3acfaae9450f6c` 与 `41865a496bd2d1106392ca33d13c51880b9ff191`。前次复核后端 main `65d935b6a7ee01406074ce95ae8357bbbda31542` 时，自 GitHub 获相同结果。前次复核后端 main `20ab14680a3bda2d55a3a6324629448ac4a44f0a` 时结果相同。前次在 FE-006 Draft #40 `6bdd0c66b1246da97c10d39306b0bcda3f078e97` 上重新通过 GitHub 验证，后端 main `ff98983e711cf317c486c10cc388880e38e03984` 的 9 份 Authority、2 份生成合同与原 pin 一致且为 `CURRENT`，两项均退出 0。此结果是当时的快照核验。
- 后端 `4515f30b61310784d9397a30adc04f50a7a51b38` 相对同步 pin 的预览只新增 `GET /api/v1/cases/{id}/interventions`，移除 0，56 个既有路径含 U07 六个操作保持不变。上轮只读查询 main 已推进至 `d0468eb90aa5d0f1fca16859db3481dc69dc1f90`，区间仅改后端所有权登记，生成件仍同前一快照。与前端 pin 相比，JSON 和声明的 blob 分别改为 `f9e3fce7d50a2f82ae734cccedcbccbba061fbce` 和 `08d057cb5a74afd19e0e978ac9c0529f7e8d80ae`。对当时 main 实测 Authority 9 文件 `CURRENT`、退出 0；`contract --remote` 与 `governance --remote` 均退出 1 并明确 `STALE contract`。当时门禁无法从声明的操作和传递依赖证明生成类型变更无关，要求影响评估和独立受控同步。 [后端快照差异](https://github.com/pyxm1618/xiaoshuyin/compare/4515f30b61310784d9397a30adc04f50a7a51b38...d0468eb90aa5d0f1fca16859db3481dc69dc1f90)
- FE-005 交接指出独立同步另有 #257 源合同阻断。本轮对照前端基线 `001db562402766d64e50f3e0dd97d8d3ac706c2c` 的批准生成器，实测 #257 快照 `4515f30b61310784d9397a30adc04f50a7a51b38` 的 `GET /api/v1/cases/{id}/interventions` 200 响应在 `UNAVAILABLE` 和 `NONE_ELIGIBLE` 分支使用 `options.items: false`，生成器报 `unsupported response schema`。源 schema 使用 `z.tuple([])`。仅在内存以等价 `{type: "array", maxItems: 0}` 替换两处分支后成功渲染索引，属于诊断。当时独立同步受阻，待后端按 options 仅为空数组的语义正式修正并重新生成。 [批准生成器](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/001db562402766d64e50f3e0dd97d8d3ac706c2c/tests/fe-001/generate-transport-contract.mjs) · [#257 源 schema](https://github.com/pyxm1618/xiaoshuyin/blob/4515f30b61310784d9397a30adc04f50a7a51b38/packages/contracts/src/caregiver-action-plan-schemas.ts#L30-L47)
- 2026-12-01 复核后端 #257 只读干预目录与 #262 正式空数组修正均已合入，前端 #42 已同步并刷新索引。后端 #159 参与者回复和 #164 节点内容与同案目标目录已合入，前端 #44 同步 Authority、生成件及索引。前端 #45 随后只交付 FE-001 T023 真机切网证据。以新的 pin `8f65ac7bc2b05d90bc6682af7353fae70d3cba95` 对后端 main `34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f` 重跑两项远端核验，9 份 Authority、2 份生成合同均 `CURRENT` 且退出 0。上轮 #257 的 `STALE` 与生成失败归入历史。 [#42](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/42) · [#44](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/44) · [#45](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/45) · [#262](https://github.com/pyxm1618/xiaoshuyin/pull/262) · [#159](https://github.com/pyxm1618/xiaoshuyin/pull/159) · [#164](https://github.com/pyxm1618/xiaoshuyin/pull/164)
- 本地生成 JSON/TS 给出 `mutateGoal` 单一写入口与 SAVE/CONFIRM 严格 intent、`If-Match`、`Idempotency-Key`、201 SAVE/UNCONFIRMED 与 200 CONFIRM/CONFIRMED。没有 Goal 现行/历史读取及其完整 viewer 权限、当前有效性与复验证据。已登记 Case/理解读取是局部投影，Scene response 使用宽对象且公开 node 读缺可依赖内容/合法输入版本。同案有效 A2010 节点状态可作进度观察，包绑定、资格和各自主线仍由服务端核验。详见 [合同核查](contract.md)。
- 初审观察 #30、#33、#34、#35 均为 Draft/OPEN。FE-004 #34 初审 head 为 `19b4e37b8466559ad012b8c5fe446eac6a1438a6`。FE-005 #35 同案回执初审引用 `4ae6394f41f7ed8129a61f688502490b54dbc514`，后检查 `6221149489e49d1da5123d9b0027a14f3acd0c61`。后续 FE-005 #35 `e387412c4349286397a0b561f03bbfade305cfb0` 回确认接收 FE-006 Draft #40。本轮 #35 于 `da2a2afa7cbcee17aecea5b79a6306b6b03c4865` 仍为 Draft/OPEN。同案授权重读、A2010 前获准 SAVE、完成后重读其余门槛及精确确认边界维持。隔离联调与真机结果仍待回传。 [FE-005 最新候选交接](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/da2a2afa7cbcee17aecea5b79a6306b6b03c4865/specs/005-fe-current-understanding/handoff.md#L16-L20)
- 已复核 FE-005 #35 的合成原型 `c5035648f4d5be6482b092e9e460fda69ad91d9e`。该样例中孩子允许分享睡眠观察，家长确认当前问题理解；孩子对后续具体 Goal 尚未表态。D03 要求独立呈现三项事实，核对拒绝、受众切换和撤回后的显示边界，仅在确有授权、同案用途及本人行动依据时写入对应内容。合成样例仅用于体验核对，真实读取、部署和设备未验证。 [FE-005 合成样例](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/c5035648f4d5be6482b092e9e460fda69ad91d9e/specs/005-fe-current-understanding/interaction-candidate.html#L120-L121)
- 后端 #179 候选 `57bbd8c3bc26fd0d30ab6c25036c15a38c06762a` 已合入后端 main `ff98983e711cf317c486c10cc388880e38e03984`，GitHub 提交第二父为该候选，正式合并回执记载独立 Audit 2 通过。合并源码可核 A2007 时间线的语义校验、A2010 对同案实际 A2007 产物的绑定及总结持久化。#179 变更未增加公开生成路径或修改两份生成件。 [合并回执](https://github.com/pyxm1618/xiaoshuyin/pull/179#issuecomment-7276402751) · [A2007/A2010 合入源码](https://github.com/pyxm1618/xiaoshuyin/blob/ff98983e711cf317c486c10cc388880e38e03984/apps/server/api/src/services/digital-use-node-semantics.ts#L802-L881)
- FE-005 回传的授权边界与 #179 合入源码一致：当前理解读取、含理解正文的新写成功回执和历史幂等回执均按各次请求的受众、来源和当前 Consent 重投影。`current: null` 保持中性；相应写回执可说明原命令结果，前端另读当前正式状态，不能把空值解释为未呈现、撤权或写入失败中的任一原因。FE-006 只接收同案获准引用和当前会话，复验前清理不可见或失效正文及操作，无部署实测证明。 [投影及回执源码](https://github.com/pyxm1618/xiaoshuyin/blob/ff98983e711cf317c486c10cc388880e38e03984/apps/server/api/src/services/problem-formulations.ts#L399-L411) · [重新投影写回执](https://github.com/pyxm1618/xiaoshuyin/blob/ff98983e711cf317c486c10cc388880e38e03984/apps/server/api/src/services/problem-formulations.ts#L468-L508) · [同案读取](https://github.com/pyxm1618/xiaoshuyin/blob/ff98983e711cf317c486c10cc388880e38e03984/apps/server/api/src/services/problem-formulations.ts#L647-L664)
- #31/#32 合入后，共享验证入口接纳 FE-001/002/003。本轮 #41 合入，唯一变更为 `scripts/verify-all.mjs` 新增 FE-004 测试识别。前端该基线小程序正常配置仍只含 Bootstrap/探针，FE-002/003 正常入口、FE-004 合法前序和 FE-005 业务交接未取得实际交付证据。 [前端 #41](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/41)
- 后端 #184 精确候选 `4e79a88676a88d9af2e0792e4345e959d77eae4d` 已合入 `679fc5e9215ac07fbee71dc317dc800a2905720e`。Owner 回执记载六项检查和独立技术复核通过，仅增量应用 044，049、账本和业务记录保留，重放新增 0。044 在指定成员责任时要求与本次 Goal 写入者相同的认证身份，以及同案、获准且匹配该行动的本人消息。当前和历史 Goal 读取、跨成员用途和设备联调仍待交付。 [Owner 合入回执](https://github.com/pyxm1618/xiaoshuyin/pull/184#issuecomment-7277337557) · [044 合入源码](https://github.com/pyxm1618/xiaoshuyin/blob/679fc5e9215ac07fbee71dc317dc800a2905720e/db/migrations/044_goal_responsibility_evidence.sql#L1-L80)
- 后端 #221 已合入 `4962587eb481331d4efd5acac81eea7a01928656`。复核其 049 迁移和变更路径，数据层将 Goal 独立复核状态与原确认历史、生命周期约束解耦，并有隔离的后端集成测试覆盖。当前生成合同仍缺当前 Goal、有效性和动作资格读取；实际 FE-006 部署及设备 D07a 仍待取得批准与证据。 [后端 #221](https://github.com/pyxm1618/xiaoshuyin/pull/221)
- 对当前候选本地执行 Spec Kit prerequisites 和 `node scripts/governance.mjs`，分别定位本 Slice 并报告候选静态 Spec Governance 通过（含现有 FE-001 共 2 个登记 Slice）。这个工作区检查不包含正式提交、远端 CI 或批准审查门。
- 本轮工作区可调用 Spec Kit 1.2.1，微信 DevTools CLI 文件存在。默认 PATH 上实读 Node 26.7.0、Bun 1.4.2，有别于仓库锁定版本。计划、静态和设备证据与真实应用验证分别记账，当前无 FE-006 实现测试、部署、视觉、真机或 CI 结果。

## 可复用的后端 Integration 证据

GitHub Integration run `46559684334` / job `142343969531` 与 JSON artifact `15444789192` 均绑定后端 main `34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f`。实际读取 artifact 中的 `vitest-results.json`，共 3789 passed、19 pending、0 failed。以下用例为合成身份通过 `app.inject` 调用真实后端路由并核对隔离 CI 数据库的结果，供独立后端取证复用。 [Integration job](https://github.com/pyxm1618/xiaoshuyin/actions/runs/46559684334/job/142343969531) · [JSON artifact](https://github.com/pyxm1618/xiaoshuyin/actions/runs/46559684334/artifacts/15444789192)

| 范围 | 已核到的后端断言 | 前端仍待验证 |
| --- | --- | --- |
| SAVE 与同案读取 | 201 保存精确 Goal ID/version，状态 UNCONFIRMED，保留当前理解的 PACKAGE 依赖，Case 保持 GOALS。实际授权 GET Case 回读只证明个案阶段等合同事实。 [SAVE 和 GET Case](https://github.com/pyxm1618/xiaoshuyin/blob/34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f/tests/integration/digital-use-canonical-no-model.test.ts#L1166-L1236) | 受众限定的当前/历史 Goal 回访读、正文与版本、复核、原命令归因。 |
| A2010 gate 与精确 CONFIRM | A2010 未完成仍可按许可 SAVE。CONFIRM 409 后 GET Case 仍为 GOALS。无有效时间的旧完成记录仍阻断确认。合法版以同案精确 Goal ID/version 确认，唯一原子推进至 PLANNING。错误 Goal 版本、旧 Case、过期理解、主案/授权变化和 Safety/Consent/Compliance 拒绝均有通过的具名用例。 [精确确认](https://github.com/pyxm1618/xiaoshuyin/blob/34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f/tests/integration/digital-use-canonical-no-model.test.ts#L1253-L1308) · [A2010 未完成](https://github.com/pyxm1618/xiaoshuyin/blob/34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f/tests/integration/digital-use-canonical-no-model.test.ts#L1702-L1753) | 获准入口、同案现场权限与每项动作资格，真实回访和三类超时。 |
| #221 的 049 独立复核 | 同一位家长在 A3000 更正实际依赖证据后保留历史确认人、时间、版本与 Goal lifecycle。数据库独立标记 NEEDS_REVIEW、有对应审计，样例 Case 仍为 PLANNING。 [更正后历史与复核](https://github.com/pyxm1618/xiaoshuyin/blob/34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f/tests/integration/digital-use-canonical-no-model.test.ts#L2441-L2486) | 正式 viewer 投影和真实设备回访仍待取证。 |

获准测试入口及部署的单独授权、隔离部署 SHA、同案受众与合成资料仍待确认。上述结果只覆盖后端 CI，FE-006 对应的 13 个业务及真机场景仍待实测。

## 覆盖矩阵

| 需求 / 验收 | 自动化任务（待实现） | 实测协议中的行（待实测） |
| --- | --- | --- |
| FR-001 / AC-01 | T001、T006 | D01、D06 |
| FR-002 / AC-02 | T002、T005 | D02、D05 |
| FR-003 / AC-03 | T003、T004 | D03，三项事实独立，授权变化清理，家长仅写本人行动 |
| FR-004 / AC-04 | T004、T008 | D04 |
| FR-005 / AC-05 | T005 | D05 |
| FR-006 / AC-06 | T006、T008 | D06、D07a、D07b |
| FR-007 / AC-07 | T007 | D08a、D08b、D08c |
| FR-008 / AC-08 | T008 | D04、D07a、D07b、D09 |
| FR-009 / AC-09 | T009、T010、T011（实际体验、视觉和真机，不记为自动化） | D10，D01–D09 各自有目标设备和体验观察 |

覆盖核对含 9 项 FR、9 项 AC、11 个任务与 13 个验收行。D07 按更正来源分两行，D08 分三行，区分请求是否持久化及是否可归因。任务台账：已完成 0，阻断待实施 11，拒绝/删除 0，未知任务 ID 0，共 11 项。设备行是计划，观察结果尚未获得。对 M3 分开记录 FE-006 当前边界体验与 FE-007 参与后才能完成的联合体验。

## 发现与准入判定

| ID / 严重性 | 发现与证据 | 责任及恢复条件 |
| --- | --- | --- |
| A1-01 / BLOCKER | **正式 UI 和 Spec 尚未准入。** 用户本轮暂缓正式 UI，现有单页摘要及交互仍属合成候选。 | 以后进入正式 UI 时重新核对 Step 4、范围冻结与路径准入。已获准的独立后端取证可按实际证据推进。 |
| A1-02 / BLOCKER | **Goal 正式读、复核和动作依据未闭合。** 生成写合同可识别 SAVE/CONFIRM 及 exact version；写回执只证明当前写意图的返回内容。回访、下游接手、跨设备复核、证据更正和提交结算需各自获准的可读事实。A2010 与主线资格存在独立依赖。#179 已交付 Scene 准备和总结的服务端基础及 FE-005 投影保护。历史 A2010 已完成记录须经服务端复核现行包、有效的同案 A2007 时间安排及绑定总结后方可用作当前依据，旧依据失效时按服务端许可恢复。公开 Scene 产物仍缺明确的受众范围和类型化字段，当前/历史 Goal、有效性、逐动作资格、正式来源及各入口资格也仍缺。#184 已合入 044。其成员责任依据限于本次已认证 Goal 写入者本人符合条件的同案行动消息。跨成员用途及当前/历史 Goal 读取仍待交付。#159 参与回复合同与 #164 节点内容机制已正式合入并由 #44 同步。跨成员引用是否获准使用仍按用途和受众独立复验，A2003–A2010 的适用专业材料和节点事实另核。#221 已合入独立复核数据层，当前 exact Integration 有具名用例。见 [上游请求 G4](upstream-request.md)。候选能力与合入变更均须另核对 FE-006 实际部署的适用情况。D07a 对照 #221 的同案证据更正样例，D07b 对照 FE-005 实质更正后由 Common Core owner 执行的正式回退。D08c 需要独立读取当前确认与原命令回执，另一设备完成不提供原请求归因。 | Owner 协调上游正式合同，最小范围见 [上游请求](upstream-request.md)。签核需核对 viewer 现行/历史、复核、受众/动作资格和恢复。可识别的写能力可在规划留注；现行 `[CONTRACT] GAP:` 按治理阻断整 Slice 实现。原 `STALE` 已由 #42/#44 受控同步，当前 pin 与远端一致。正式 Goal GET、有效性、逐动作资格及该入口所需授权仍缺。 |
| A1-03 / BLOCKER | **现行链路、批准内容与隔离运行未证明。** FE-002–005 仍未证实正常家长链路。须在含 #179 的获准隔离部署复验 A2003 首次采集与回访、A2004–A2010 获准分支和材料及 FE-005 同案投影。新增待实测分支为 D02 的旧 A2010 进度按许可修正 A2007 后重新生成总结，以及 D05 的旧完成记录缺当前有效依据时拒绝 CONFIRM 和旧下游入口。两分支纳入现有 13 个场景。适用内容须有 APPROVED/PUBLISHED 版本及实际受众与行为证据。当前 FE-006 的获准 U07 测试入口、隔离部署及实测仍待证。已读后端 CI 证据，可作为测试入口一旦获准后的预期基准。 | 对实际合入版本确认跨 Slice 调用、受众范围、专业/合规材料和正常入口，核对该隔离环境的真实部署 SHA、实际生成合同、Owner 批准及三种超时观测。无法读取时向家长显示 UNKNOWN 或已知阻断。 |
| A1-04 / BLOCKER | **所有权和应用 suite 缺准入。** 最新前端 main 注册中无 FE-006，`app.json` 属 FE-001。`verify-all` 已接受 FE-001–004，FE-006 仍待接入。根编译已覆盖原生应用 TS。 | 按 Owner 决定本轮暂缓两项治理 PR。正式开发时，前端总规划统一分配页面、路由、测试入口写入人，落实路径准入与验证接入并遵守实际冻结范围。详见 [交接协调](handoff.md)。 |
| A1-05 / BLOCKER | **正式 Audit 1 尚不能批准，设备工作尚未开始。** 没有冻结五工件和有效依赖，当前摘要只用于候选绑定。没有真机结果，也没有可供审计的设备执行环境证明。 | 审核精确冻结五工件、相关 Authority/Contract freshness、正式依赖和验证方案，运行官方工作流至审核门并复签；实机证据完成于已授权的实现后，由 Audit 2 检查，不以未来真机通过作为 pre-implementation 的假证明。 |

一致性复核聚焦五类最易出现误判的情形：旧受众回包（T001/T006）、A2010 完成但仍无权限（T005）、孩子已分享观察但未对目标表态，以及受众/授权变化（T003/T004）、两类更正及历史/当前投影（T006/T008）、三种超时中当前 Goal 与原请求归因的独立性及精确重放（T007）。Plan 与验收条件均保留服务端 Authority，避免把工程探针、生成类型、合成原型或历史回执作为已交付业务。任何尚未核实的动作、版本和可见性继续标记 UNKNOWN。未关闭上述阻断前，Audit 1 不可 PASS。
