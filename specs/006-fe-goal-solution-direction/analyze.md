# Analyze — FE-006 规划与 Audit 1 候选自审

**结论** BLOCKED。当前交付为规划候选和联调准备；以下记录由 Plan AI 2 完成。本轮按 Owner 决定聚焦需求、合同核对及可点击原型，暂缓 FE-006 自有路径登记和共享验证接入治理 PR。现有条件开发授权待正式门禁满足。

## 审核范围及实际观察

- 初审基线为前端 `58673994553734e291df5c054510aa30ce2fd6c4`。本轮 `git ls-remote origin refs/heads/main` 确认最新前端 main 为 `001db562402766d64e50f3e0dd97d8d3ac706c2c`，即 #41 合入。已读四份上游 Authority 的适用条目、冻结 Step 1–3、前端工程三规范、宪法、仓库 Spec Kit 模板、治理及验证入口。
- 初审于 2026-11-30 实际运行 `node scripts/upstream.mjs authority --remote` 和 `node scripts/upstream.mjs contract --remote`，两者退出 0。远端后端 main `384e7a44a18c18b7304f1bb92875608c33774220`，Authority 9 文件 `CURRENT`、合同 2 文件 `CURRENT`，分别来自 `1c5b64012c0b9c5b173d67eabc3acfaae9450f6c` 与 `41865a496bd2d1106392ca33d13c51880b9ff191`。前次复核后端 main `65d935b6a7ee01406074ce95ae8357bbbda31542` 时，自 GitHub 获相同结果。本轮用 GitHub 认证再跑两项只读检查，后端 main `20ab14680a3bda2d55a3a6324629448ac4a44f0a` 的 9 份 Authority、2 份生成合同保持同 pin 和 `CURRENT`，两项退出 0。此结果仅覆盖快照版本与完整性。
- 本地生成 JSON/TS 给出 `mutateGoal` 单一写入口与 SAVE/CONFIRM 严格 intent、`If-Match`、`Idempotency-Key`、201 SAVE/UNCONFIRMED 与 200 CONFIRM/CONFIRMED。没有 Goal 现行/历史读取及其完整 viewer 权限、当前有效性与复验证据。已登记 Case/理解读取是局部投影，Scene response 使用宽对象且公开 node 读缺可依赖内容/合法输入版本。同案有效 A2010 节点状态可作进度观察，包绑定、资格和各自主线仍由服务端核验。详见 [合同核查](contract.md)。
- 初审观察 #30、#33、#34、#35 均为 Draft/OPEN。FE-004 #34 初审 head 为 `19b4e37b8466559ad012b8c5fe446eac6a1438a6`。FE-005 #35 同案回执初审引用 `4ae6394f41f7ed8129a61f688502490b54dbc514`，后检查 `6221149489e49d1da5123d9b0027a14f3acd0c61`。本轮 #35 仍 Draft/OPEN，最新 `e387412c4349286397a0b561f03bbfade305cfb0` 明确回确认已接收 FE-006 Draft #40。同案授权重读、A2010 前获准 SAVE、完成后重读其余门槛及精确确认边界维持。隔离联调与真机结果仍待回传。 [FE-005 最新候选交接](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/e387412c4349286397a0b561f03bbfade305cfb0/specs/005-fe-current-understanding/handoff.md#L16-L20)
- 本轮复核 FE-005 #35 的合成原型 `c5035648f4d5be6482b092e9e460fda69ad91d9e`。该样例中孩子允许分享睡眠观察，家长确认当前问题理解；孩子对后续具体 Goal 尚未表态。D03 要求独立呈现三项事实，核对拒绝、受众切换和撤回后的显示边界，仅在确有授权、同案用途及本人行动依据时写入对应内容。合成样例仅用于体验核对，真实读取、部署和设备未验证。 [FE-005 合成样例](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/c5035648f4d5be6482b092e9e460fda69ad91d9e/specs/005-fe-current-understanding/interaction-candidate.html#L120-L121)
- #31/#32 合入后，共享验证入口接纳 FE-001/002/003。本轮 #41 合入，唯一变更为 `scripts/verify-all.mjs` 新增 FE-004 测试识别。前端该基线小程序正常配置仍只含 Bootstrap/探针，FE-002/003 正常入口、FE-004 合法前序和 FE-005 业务交接未取得实际交付证据。 [前端 #41](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/41)
- 后端 #221 已合入 `4962587eb481331d4efd5acac81eea7a01928656`。复核其 049 迁移和变更路径，数据层将 Goal 独立复核状态与原确认历史、生命周期约束解耦，并有隔离的后端集成测试覆盖。当前生成合同仍缺当前 Goal、有效性和动作资格读取；实际 FE-006 部署及设备 D07a 仍待取得批准与证据。 [后端 #221](https://github.com/pyxm1618/xiaoshuyin/pull/221)
- 对当前候选本地执行 Spec Kit prerequisites 和 `node scripts/governance.mjs`，分别定位本 Slice 并报告候选静态 Spec Governance 通过（含现有 FE-001 共 2 个登记 Slice）。这个工作区检查不包含正式提交、远端 CI 或批准审查门。
- 本轮工作区可调用 Spec Kit 1.2.1，微信 DevTools CLI 文件存在。默认 PATH 上实读 Node 26.7.0、Bun 1.4.2，有别于仓库锁定版本。计划、静态和设备证据与真实应用验证分别记账，当前无 FE-006 实现测试、部署、视觉、真机或 CI 结果。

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
| A1-01 / BLOCKER | **体验与 Spec 尚未正式冻结。** 本轮单页摘要和合成交互是候选。Step 1–3 已冻结，但 Step 3 closeout 不授权 Step 4。 | Owner/上游批准本 Slice 对应的 Step 4 精确版本并独立同步；Plan AI 1 依据权威版本冻结 Spec，然后复审五工件。 |
| A1-02 / BLOCKER | **Goal 正式读、复核和动作依据未闭合。** 生成写合同可识别 SAVE/CONFIRM 及 exact version；写回执只证明当前写意图的返回内容。回访、下游接手、跨设备复核、证据更正和提交结算需各自获准的可读事实。A2010 与主线资格存在独立依赖。#179 是 Scene/总结候选，复核 `bd4e9c48424ca5bea98ff4401c75f0ab345411fe` 时仍 OPEN，7 条 GitHub 检查成功，该候选未成为正式读取合同，开发准入仍关闭。#184 是成员依据候选，#221 已合入独立复核数据层，当前/历史 Goal、有效性及资格的公开读取仍缺。#164 的内容机制未覆盖 A2003–A2010。候选能力与合入变更均须另核对 FE-006 实际部署的适用情况。D07a 对照 #221 的同案证据更正样例，D07b 对照 FE-005 实质更正后由 Common Core owner 执行的正式回退。D08c 需要独立读取当前确认与原命令回执，另一设备完成不提供原请求归因。 | Owner 协调上游正式合同，最小范围见 [上游请求](upstream-request.md)。签核需核对 viewer 现行/历史、复核、受众/动作资格和恢复。可识别的写能力可在规划留注；现行 `[CONTRACT] GAP:` 按治理阻断整 Slice 实现。 |
| A1-03 / BLOCKER | **现行链路、批准内容与隔离运行未证明。** FE-002–005 仍未证实正常家长链路。A2003–A2010 的已授权分支和适用的 APPROVED/PUBLISHED 专业内容需实际落地；已授权的隔离环境尚未取得可复验的 FE-006 业务部署和实测证据。 | 对实际合入版本确认跨 Slice 调用、受众范围、专业/合规材料和正常入口，核对该隔离环境的正式部署与三种超时观测。无法读取时向家长显示 UNKNOWN 或已知阻断。 |
| A1-04 / BLOCKER | **所有权和应用 suite 缺准入。** 最新前端 main 注册中无 FE-006，`app.json` 属 FE-001。`verify-all` 已接受 FE-001–004，FE-006 仍待接入。根编译已覆盖原生应用 TS。 | 按 Owner 决定本轮暂缓两项治理 PR。正式开发时，前端总规划统一分配页面、路由、测试入口写入人，落实路径准入与验证接入并遵守实际冻结范围。详见 [交接协调](handoff.md)。 |
| A1-05 / BLOCKER | **正式 Audit 1 尚不能批准，设备工作尚未开始。** 没有冻结五工件和有效依赖，当前摘要只用于候选绑定。没有真机结果，也没有可供审计的设备执行环境证明。 | 审核精确冻结五工件、相关 Authority/Contract freshness、正式依赖和验证方案，运行官方工作流至审核门并复签；实机证据完成于已授权的实现后，由 Audit 2 检查，不以未来真机通过作为 pre-implementation 的假证明。 |

一致性复核聚焦五类最易出现误判的情形：旧受众回包（T001/T006）、A2010 完成但仍无权限（T005）、孩子已分享观察但未对目标表态，以及受众/授权变化（T003/T004）、两类更正及历史/当前投影（T006/T008）、三种超时中当前 Goal 与原请求归因的独立性及精确重放（T007）。Plan 与验收条件均保留服务端 Authority，避免把工程探针、生成类型、合成原型或历史回执作为已交付业务。任何尚未核实的动作、版本和可见性继续标记 UNKNOWN。未关闭上述阻断前，Audit 1 不可 PASS。
