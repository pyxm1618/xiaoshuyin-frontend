# Analyze · FE-006 已有目标复审输入

## 历史 BLOCKED 的现行适用性

| 原发现 | 当前证据及边界 |
| --- | --- |
| 正式视觉未闭合 | 本轮做已有目标独立面板和业务定向验证。正式家庭入口、Step 4、目标微信仍各自验收。 |
| 缺当前 Goal、复核和逐动作依据 | 现行正式 `getCurrentGoal` 已返回精确 Goal、当前/绑定理解、生命周期、复核、独立 SAVE/CONFIRM 决定。原闭合是有限的当前读取。完整历史、原命令归因和首次基线仍按原义务。 |
| 全链、批准材料及现场未证明 | 仅已有获准正文和来源、本人责任的已保存目标。A2003–A2010 专业节点、首次基线与真实试点范围另按现行资料和批准核验。 |

历史范围依据原 `de558a77da43d35ef1a704e4ecf38df3874d1c15` 的 Audit 1，blob `51b83ecd3aa8eac09384aa1e340eaa140d228a27`。旧 BLOCKED、十一项任务及未验证证据保留，当前阶段待独立 Audit 1。

## 实际证据

- 以更新后的发布合同父 `5e365745d67bb8ebc4ec5cfec70fda16ab7baee8` 重放。后端 #411 的复发操作增量与本组五项依赖无交集。实际 `goals.ts` 在当前同案证据及受众边界内投影 ABSENT、MASKED 或 PRESENT 和两个独立动作决定。SAVE 保持 GOALS，CONFIRM 是准确版进入 PLANNING 的既有服务端命令。 [正式实现](https://github.com/pyxm1618/xiaoshuyin/blob/5eb7c00eacd5a48bea148bab38d31c4025956317/apps/server/api/src/services/goals.ts)
- 锁定 Node 26.13.0、Bun 1.4.4 的归档 `b09d84deaaf4e6358b1e237c0002e39a725c85c9` typecheck 通过。原 `tests/understanding-goal` 3 文件 36/36，通过的目标和草稿套件共 13 项。这是已有代码和合成测试的来源。
- 原窄线的正式写入限已有准确版本。本轮纳入原生纯本地草案，正式写仍按现行投影守门。新目标、原评估内容、正式接线和生产验收均有独立前置。

## 稳定整合差额

现有 `tests/understanding-goal/{draft,goal}.test.mjs` 合计实跑 14 项。独立旧 `f53e06e` 保留强读回与本次写归因，需与普通原生控件核对。首次正式基线仍等待已批准材料及服务端正式可提交依据。

规划父 `362a42de4eda2fc16d920c867b27ad75c0332f04`，实现证据源 `53d76f2a3cb0bc5acb9a6b737d19325f45de0af7`。源测试结果只用于已覆盖行为。各原任务及独立审查保留在 `f53e06e`，新提交按共同技术父上的真实差异登记。

## 2026-12-12 第一次服务器保存的有限增量

- 前端 Main `57446008089462d37746b95e794f12e628e22501` 的既有新目标草案无真实基线。现行 `getCurrentGoal.save.basis` 只有 Case 版和理解 ID/版。旧 `evidenceRefs` 说明理解的材料来源，缺少供当前目标辨认和选择基线的依据。历史分支未发现实际已交付的本人基线保存。
- 正式后端 `0936da22` 的消息 raw 分支可由当前授权本人把这次明确输入保存在所选案，返回消息 ID、Case ID 和时间。Goal 服务以真实证据解析验证同案与当时可用性，以确切理解验证依赖覆盖，并在首次使用 201 发行 v1。V1 产品 §2.6 要求当前基线和本人行动。用本人明确采用的当前消息补足该范围。 [消息落库和幂等](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/apps/server/api/src/routes/messages.ts#L476-L528) · [依据与引用约束](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/packages/domain/src/goal-runtime.ts#L164-L219) · [对外理解披露](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/apps/server/api/src/services/problem-formulations.ts#L598-L618)
- 实现范围为已有 `understanding-goal` 的 `goal.ts`、`index.ts`、`index.wxml`，以及该组件的 `first-goal.ts` 和一套定向测试。已有 `goal.test.mjs` 的组件清理断言覆盖新增数据。既有修订、确认、理解展示和 A2010 证据按其旧范围使用。前端合成候选及目标实际环境验收分别取证。

## T107 同页返回的案版

在前端 `840de959` 用 Node 驱动原生 Page 和组件，按 WXML 事件顺序使用 T106 合成家庭及 FE-007 未发布目录响应。首次 SAVE 使用 v2，独立 CONFIRM 使用 v3，确认读回 v4。「返回全部进展」仅切换章节，原计划组件仍绑定 v2，查看及重新查看均停在 `current-plan-unknown`，目录请求为零。再经底部返回首页并打开当前问题，目录读取一次，得到 `NO_RELEASED_INTERVENTION`。原重进路径有效。此次复现不代表微信真机、实际干预发布或真实环境通过。

修复点是确认后普通进展的定位交接。沿用服务端确认结果与现成主案、详情和摘要复核，不能放宽 FE-007 的案版检查。原组增列一个精确共享路径和四项已发布读取，原 T106 回归文件扩测，无新增接口、持久化、计划写入或视觉改动。

## T108 重复进入目标区

静态核对前端 `da5a5236`。理解确认读回后，`formulation-panel.ts` 的 openGoal 可再次发出 opengoal。组合页 `index.wxml` 第 2 行直接绑定 loadGoalOnly，绕开页尾重新读取对未知结果的限制。`index.ts` 第 106–120 行取消原读取、清除草案、基线及两种待核对请求，导致家长点查看时失去本页内容和原键恢复路径。

普通组合入口在确认理解前也会读目标。仅凭已有目标视图跳过首次交接会沿用旧状态。按同次交接区分重入，保持 U07、信息架构 §8.3、交互 §22.2 的 SAVE 和 CONFIRM 边界。原 T106、T107 和共享资料权利行为保留。无新增路径或合同。组件行为及请求次数待实施验收。

## T109 · 区分查看已存计划与主动拟定（相邻宿主夹具）

规划基线 FE `4a355834a2335637bca51510948da641ed29914f`，已受理 FE007 的 `spec.md:91–93` / `plan.md:56–60` 区分两种手势。FE 固定合同源 6aee1a93；后端 `apps/server/api/src/routes/caregiver-action-plan.ts:172–180` 和同名 service 的现行草稿读取控制定位响应。原测试未提供新 GET，且仍把查看当作主动拟定。#192 的 74f4dbc6 正式 run 52089381842：Bootstrap 失败，其余五项通过，不能重试当作通过。

原联合作者在准确产品 `74f4dbc60f60b62f889c700a096ca6e2ac25322d` 的两套真实旧测试复现 36/39，诊断 `01150695aa16104c11f4dbbd1eaf29817c07972b` 仅改两夹具而无产品差，39/39，并经原受治理应用入口 70 文件 1528/1528。补丁 SHA-256 `cd853e60d2351a470ca6f54c7841d897d023f5a4e15fa476ea935cdd1b5a60ff`。这里只继承诊断证据；本次实际增量只复用其中 `tests/fe-006/first-goal.test.mjs`；不属于此处测试范围的成果不作新增业务、真机或正式 CI 验收。共享 FE015 的资料权利、已确认现况删除等原用例及断言不改。006 是此次测试增量的唯一写入者；015 参与最终适用性审核，不新增或挪动任何 ownership。待独立 Audit 1 后才可实施，最终产品需真实基线、独立 Audit 2 和正式 CI。
