# FE-006 交接与路径协调

前端起始基线为 `58673994553734e291df5c054510aa30ce2fd6c4`，本轮核对主线 `001db562402766d64e50f3e0dd97d8d3ac706c2c` 已纳入 #41 的 FE-004 测试入口。后端开工基线为 `d9c8e083c0bd4443af1297a48911551756b359f6`。本轮复查 #221 已合入 `4962587eb481331d4efd5acac81eea7a01928656`，补上依赖更正后保留历史确认与标记独立复核状态的数据层约束。前端 #38 的生成件 pin `41865a496bd2d1106392ca33d13c51880b9ff191` 在 #179 合入时仍一致。后续 #257 改动生成件，远端校验已报 STALE，待独立同步。#184 本人行动校验已合入 `679fc5e9215ac07fbee71dc317dc800a2905720e`。正式授权的当前 Goal 与动作资格读取待交付。联调使用实际部署 SHA 和适用合同，回访以当时授权为准。 [前端同步 #38](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/38) · [后端 #221](https://github.com/pyxm1618/xiaoshuyin/pull/221)

## FE-005 → FE-006 接收回执

FE-006 负责人已在 FE-005 对话发出回执，确认接收 #35 的 `4ae6394f41f7ed8129a61f688502490b54dbc514` 交接条件。FE-005 在 `6221149489e49d1da5123d9b0027a14f3acd0c61` 记录接收，随后在 `e387412c4349286397a0b561f03bbfade305cfb0` 补入 #40 与同案联调顺序。实施前置依赖按各自规划、实际合入和联调结果核对。 [FE-005 接收记录](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/e387412c4349286397a0b561f03bbfade305cfb0/specs/005-fe-current-understanding/handoff.md#fe-005--fe-006-已对齐联调证据待回传)

- 从 FE-005 续接同案的获准引用和有效会话，或从「进展」回到同一 Case。每次进入、恢复、版本冲突或超时核实均重读服务端。核对 `caseId`、`caseVersion`、同案可见 Problem Formulation 的 ID/精确版本、`CONFIRMED/CURRENT`、已准许的 Scene 进度与动作，以及适用的受众、授权、同意、安全和合规投影。变化、取消授权、复核中和读不到的事实分别处理。私密原文或未经授权的来源不经路由传递。#179 合入后当前理解按本次权限重投影。收到 `current:null` 时保持中性，旧回执只供原命令核对。进入 U07 前仍重读本案当前版本及权限。[主线读取](https://github.com/pyxm1618/xiaoshuyin/blob/ff98983e711cf317c486c10cc388880e38e03984/apps/server/api/src/services/problem-formulations.ts#L647-L664)
- FE-006 承接 U07 与服务端准许的 A2003–A2010。SAVE 用当前 Problem Formulation 版本形成未确认目标。CONFIRM 针对已持久化的 Goal ID/version，且由服务端核准包括 A2010 在内的全部条件。两种写入和各自回访以正式合同为准。
- 联调在同一个获准合成 Case 通过家长正常入口完成。在 A2010 未完成时，走允许的节点并在符合 SAVE 条件时保存，回访见未确认，记录服务端拒绝确认且 Case 未推进。由正式节点完成 A2010 后再读一次，保持另一个不满足的门槛时仍不可确认。全部条件满足后，明确确认精确目标，再由另一设备回访，核对当前确认和资格。两种 A2010 状态都要有可追溯的脱敏请求、响应和设备证据。详见 [验收协议](acceptance.md)。

### FE-004 的分流结果与 A2003 采集

- FE-004 的初始 A2003 outcome 来自综合评估的服务端结果。A2001/A2002 后由家长选择继续是另一条合法来源。U07 单独读取 A2003 的实际节点状态与下一步许可。U06 正式确认后，FE-006 按当前服务端许可接续 A2003 的五项采集及后续方案准备。首次开放采集时验证 A200401 及实际下一节点。此前已合法完成的同案回访沿当前获准去向继续，避免再次提问或写入。正文和动作权限各取其获准事实。[V1 分流边界](../../Docs/V1技术设计.md#L1949-L1955) · [GOALS 下的后续节点](../../Docs/V1技术设计.md#L2117-L2122)
- FE-004 的 #34 已列出分流结果和后续采集的责任问题。请在正式范围评审时核对 U06 前若已有合法采集，由哪个入口承接，并在同案联调中分别交回初始分流、采集完成与当前下一步的服务端证据。交接使用获准引用，正文由当前受众按需重读。[FE-004 本轮上游请求](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/66b6f71b81ccd169ef97698db285e8da1a38ed7d/specs/004-fe-assessment-triage/upstream-request.md) · [D02 验收](acceptance.md#业务与真实设备验收矩阵)

## FE-006 → FE-007 出口约定

- FE-007 从服务端重读同案当前已确认 Goal 及精确版本、当前问题理解版本与其余获准依赖，才能消费正式确认。若仅有已保存版本、旧确认回执、待复核或未知，保留当前事实并走服务端允许的恢复。当前正式读合同缺口由 [上游请求](upstream-request.md) 跟踪。
- A3000 与 A4001 各自依据独立的服务端资格导航。它们的入口 can-enter 与 U07 的正式确认是不同事实。FE-006 交接获准入口引用。FE-007 承接干预、行动计划和后续业务；跨线不传私密材料，也不以路径参数或某条主线进展代替授权。 [V1 技术设计 §12.3B.6](../../Docs/V1技术设计.md#123b6-single-case-phase-authority--parallel-lanes)

FE-003 已回执：当前问题的入口可以在服务端明确准许这位家长继续 U07 时连到同一主案。只读到主案存在时，保留当前问题，下一步待核实。此约定仍依正式入口、动作投影与联调。 [FE-003 候选](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/33)

## 本轮可点击原型

Owner 指定先走查家长从看懂当前理解到设定目标的流程。用同一个合成家庭，呈现上游已确认且获准可见的当前理解，继续到目标摘要，再分别走查看安排和总结、编辑、核对确认、中途返回、离开和回访。FE-005 的真实确认由 FE-005 承接。浏览器走查记录本轮演示结果，隔离后端与微信真机按验收计划另行取证。 [设计候选](design-candidate.md) · [走查](prototype-review.md)

## 共享文件

Owner 本轮暂缓本线自有路径登记和测试入口接入两项治理 PR。正式开发时由前端总规划统一分配页面、路由与测试入口的写入人。

| 路径 | 当轮状态和后续顺序 |
| --- | --- |
| `apps/miniprogram/app.json` | `58673994` 的实现归属为 FE-001。FE-001 负责人已回执，T023 证据不占用此路径和 transport。正式开发时由前端总规划按 Owner 授权分配写入人及精确归属，按实际依赖先登记获准上游入口，再登记 U06 与 U07。FE-005 负责出口，FE-006 负责接收和 U07 页面。正式写入前重新核对在途改动。 |
| `packages/generated/openapi.{json,d.ts}`、`apps/miniprogram/transport/` | 总规划已将 #257 的共享合同同步登记给 FE-001 作为唯一前端写入人。正式源修复合入后，FE-001 准备独立同步 PR 并回传其精确提交。FE-006 只读消费生成类型和 FE-001 的薄 transport。本地视图限定本线路径，根 TypeScript 已覆盖 `apps/miniprogram/**/*.ts`。如实际需要新增共享编译覆盖，由 Owner 交治理写入人。[总规划登记](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/40#issuecomment-7280168205) |
| `scripts/verify-all.mjs` | FE-004 的 [#41](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/41) 已合入，主线识别 FE-001 至 FE-004。正式开发时由前端总规划按最新 main 和准入批次安排后续接入，保持每个适用 `*.test.mjs` 实际执行的覆盖要求。 |
| `apps/miniprogram/pages/goals/`、`tests/fe-006/`、`tests/evidence/fe-006/` | 候选路径。Plan AI 2 依据最终冻结范围列明精确允许路径。Ownership 按正式开发分派另行受审登记。实现由已准入的 Developer AI 写入。 |
| `.specify/implementation-ownership.json`、`.specify/change-binding.json`、`.specify/task-evidence.json` | 在独立受审治理变更先登记实现归属。后两份随实现按实际基线精确绑定。重叠的实现序列从最新 main 重建本次证据，重跑适用测试并复审当前提交。 |

当前阶段为规划候选和合成原型。正式 Step 4、已同步读写合同、开发准入、正常入口联调和适用真机均以实际证据推进。 [路径归属](../../.specify/implementation-ownership.json) · [前端开发与验收规范](../../Docs/frontend/engineering/V1前端开发与验收规范.md)
