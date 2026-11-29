# FE-005 跨 Slice 交接与联调候选

本文记录 U05 → U06 → U07 的接收条件、尚待回传的证据和共享文件协调。前端候选基线为 `74c62e217420464d76284f121744236a712fb18c`。合同由前端合并的 #28 同步自后端 `cb77a57b5cba035db5706621d10f1ab8da88d766`。后端行为参照调查时的正式 main `dd1e3b8203903f485f7c6362e59d9736026d1f91`。发起规划冻结或联调时重新核对来源、部署和生成件。[前端合同来源](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/.specify/contract-source.json#L1-L20) · [前端 #28](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/28)

## FE-004 → FE-005 已约定

- FE-004 只在同一 Case 的 Common Core 已正式呈现当前 Problem Formulation、当前受众获准进入时交接。交接只传同案标识和现有有效会话上下文。FE-005 进入及恢复时重新读取 `GET /api/v1/cases/{id}/problem-formulations/current`，核对返回的 `current.caseId`、问题理解 ID/版本、`caseVersion`、生命周期、复核状态和适用动作权限。Case、会话或授权已变，或返回空、过期、不可见、失败时，使用获准可见的等待、恢复或返回路径。[版本化读取合同](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/packages/generated/openapi.d.ts#L2378-L2410) · [FE-003 候选 FR-07](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/0acee359fbfb07b703da035060582838cf98ff7d/specs/003-fe-current-problem-journey-entry/spec.md#L108)
- 答完题、出现 A2003、Case phase 变化均不足以证明可读版本或可交接。信息不足、证据冲突、严重情绪或严重冲突优先分流，以及改道、补充测评同意与拒绝，按服务端返回和正式内容各自承接。已合法生成并持久化的服务端结果可读取；现有后端在符合条件的 Digital Use Evidence 充足时，可形成确定性候选并通过中央 owner 执行 PRESENT。需要完整 U06 草案生成、流或恢复时，仍须取得对应正式能力与合同。[技术设计评估与呈现](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/Docs/V1技术设计.md#L2186-L2195) · [后端 A2003 交接调用](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/apps/server/api/src/services/digital-use-node-response.ts#L590-L630) · [U05、U06 合同缺口](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/Docs/frontend/engineering/前后端合同与集成规范.md#L48-L53)
- FE-004 负责人已回执接受上述边界，本轮仅写 `specs/004-fe-assessment-triage/`。正式联调还需回传获准隔离环境及部署 SHA、适用已同步合同、合成 Case 的正向 PRESENT 与阻断分支证据。后端 #159 的信息不足恢复、#164 的节点内容仍需重查合并与同步。#164 候选对 A1001、01002、01003 仍明确标记专业正文与批准版本不可用。[后端 #159](https://github.com/pyxm1618/xiaoshuyin/pull/159) · [后端 #164](https://github.com/pyxm1618/xiaoshuyin/pull/164)

## FE-005 → FE-006 待接收方确认

- FE-005 可交接同一 Case 的已授权引用、真实当前 `caseVersion`、Problem Formulation ID 与精确版本，以及服务端返回的 `CONFIRMED`、`CURRENT` 事实。成功的 CONFIRM 由 Common Core 原子进入 GOALS，进入下一流程前重新读取当前 Case、当前版本和获准的 Scene 进度。历史回执、已更正或已被替换、`NEEDS_REVIEW`、已过期或读不到的版本均不可作为 Goal 执行依据。不传递私密原文或未经证实可共享的来源材料。[确认响应](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/packages/generated/openapi.d.ts#L9905-L9933) · [技术设计的确认事务](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/Docs/V1技术设计.md#L4028-L4042) · [后端 #179](https://github.com/pyxm1618/xiaoshuyin/pull/179)
- GOALS 阶段仍可有 A2003–A2010 未完成；承接服务端当前允许的节点及其进度。A2010 solution-stage prerequisites 完成是 ConfirmGoal 的服务端前置条件。A3000 与 A4001 的可用性由服务端分别按已确认当前版本与各自前置条件决定。FE-006 还需要实际 Goal 合同、授权/同意/Safety/Compliance、服务端认可的基线和保护条件以及适用成员行动依据。SAVE 绑定同一个精确问题理解版本并保存 UNCONFIRMED Goal；CONFIRM 另针对已持久化的精确 Goal ID/version，满足全部前置条件后由 Common Core 推进 PLANNING。当前生成合同列出 Goal 写入，完整当前 Goal 的读取与回访仍待正式投影。[并行场景及 A2010](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/Docs/V1技术设计.md#L2111-L2142) · [Goal SAVE/CONFIRM](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/Docs/V1技术设计.md#L3314-L3324) · [后端 #184](https://github.com/pyxm1618/xiaoshuyin/pull/184)
- 请 FE-006 负责人回传自己的工作区/PR、接收的当前版本和资格依据、负责的 Scene 节点/验收边界，以及一次 A2010 未完成和一次已完成的真实合同证据。接收方尚未确认。U06 的确认事实应可独立验收。

## 共享文件提议与交付顺序

| 范围 | 写入责任与顺序 |
| --- | --- |
| `apps/miniprogram/app.json` 及将来确需共享的导航入口 | `app.json` 目前登记给 FE-001。本轮只交候选文档。实现前分开登记正式 owner 与依赖顺序，由 Owner 指定当前导航文件的单一协调写入人。按已经准入的入口先落路由，再在其新 main 基线追加 U06 路由；FE-005 负责 U06 入口适配，FE-004 只负责自己出口，FE-006 只负责自身入口。共享导航如尚未形成，以实际差异再定文件范围。 |
| `packages/generated/openapi.json`、`packages/generated/openapi.d.ts`、`apps/miniprogram/transport/` | 合同由上游生成并由独立同步 PR 更新。FE-005 直接消费生成类型和既有 transport。前端 #29 正改已登记给 FE-001 的 transport 和相关证据，若影响本线待其决议后在新 main 重跑合同、普通 HTTP 与错误/取消检查。确实需要能力变化时由 FE-001/工程 owner 先做受审前置。 |
| `scripts/verify-all.mjs`、将来的 `tests/fe-005/`、`tests/evidence/fe-005/` | #31 的 FE-002 验证入口已随当前 main 合入，#32 当前占用同一文件处理 FE-003。先等 #32 的 Owner 处置，再由验证入口负责人基于最新 main 审核 FE-004/FE-005 的顺序或按同一受审工程 PR 增加精确测试入口。各 Slice 只独立写本线测试及证据；这些路径须先准入。 #26 同时在改治理/媒体证据检查，联调前从新基线核对实际证据规则。 |
| `.specify/implementation-ownership.json`、`.specify/change-binding.json`、`.specify/task-evidence.json` | Owner 先安排独立受审治理 PR 登记有限路径，正式实现 PR 只提交各自候选所需绑定。实现 PR 如重叠后两份文件，串行依最新 main 重建当次 binding/evidence，重跑受影响验证并更新当前 Head 的独立 Audit 2。 |

FE-005 已向 FE-001 发出 `app.json` 和 `transport/` 的顺序与归属协调，向 FE-003 发出 #32 优先和其处置后登记共享验证入口的协调。两线回执尚未纳入当前候选。

共享顺序以批准记录和实际已合入的 PR 为准。在代码实施前需确认局部 Step 4 冻结及同步、冻结规划（五份工件与 Audit 1）已合入、合同缺口消解、Ownership 与开发授权。发布前复核全部开放 PR 文件、远端 main、Authority 与合同 SHA、实际权限、差异和验证。独立 AI 对最新 Head 只读审计，Owner 作合并决定。[开发规范](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/Docs/frontend/engineering/V1前端开发与验收规范.md#L9-L38) · [现有 Ownership](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/.specify/implementation-ownership.json#L4-L40) · [验证入口基线](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/scripts/verify-all.mjs#L68-L87) · [前端 #26](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/26) · [前端 #29](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/29) · [前端 #31](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/31) · [前端 #32](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/32)

## 联调验收待执行

| 输入与操作 | 应能观察到的事实 |
| --- | --- |
| 同一合成 Case 分别进入「置空、不可见、未呈现、正式呈现」分支；从 FE-004 进入再退出重开。 | 正向分支重读同案 current 并呈现真实版本；空、未获准或失败分支只显示各自获准可见的事实。点击查看、暂不确认、退出、重进均没有 confirm 写请求。 |
| 设备 A 打开 v1，设备 B 完成更正生成 v2，A 点击确认；随后分别复现服务端收到与未收到写入的超时。 | v1 的旧请求发生合同冲突后核对最新 Case、受众与版本，用户对 v2 另作决定。超时结果由服务器核实，合法重放使用原幂等键及原语义请求。没有自动确认 v2 或重复推进。 |
| 用家长、孩子及缺少共享资格的身份读取同一合成 Case；更正正式理解并检查其真实依赖。 | 可见的来源、争议和未知完整呈现；私密材料及可反推的标识按服务端受众规则隔离。后续只显示服务端返回的受影响复核/阻断事实。 |
| 先正式确认 U06 并保留 A2010 未完成，再走通获准场景；之后更正当前版本或撤回适用授权。 | FE-006 能区分理解已确认、场景仍未完成、Goal 已保存或已确认。只有服务端允许的精确 Goal CONFIRM 推进。后续版本或权限变化使旧基线失效。 |

以上为验收候选。可依合成样本开展交互走查。业务集成、真实微信、视觉和设备结论需取得对应的正式设计、部署与候选证据。
