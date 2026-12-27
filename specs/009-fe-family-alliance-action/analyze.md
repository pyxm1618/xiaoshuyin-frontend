# Analyze · FE-009 家庭联盟目标、行动与反馈

## 当前证据

- 前端公共 main `94d10eaadeb5971fb192f16a64641dd8c70666c1`。本地计划以正常宿主、已审核的 FE-003 `8bd9ece4b68edcdda42ee38b6990ae6200857316` 作真实父，直接使用它已包含的后端 #411 OpenAPI JSON 与 TypeScript 原始生成件。后端 main 后续 `af01e1d` 的 #412 只改后端所有权/计划，范围内的生成文件未变。#413 核对为开放 Draft `bbf58a3`。
- 独立重跑整合 `d08da4c44632421ed11db295093bd09921d463bd`，`bun x vitest run tests/action-feedback tests/plan-followups` 为 5 文件、48 用例通过。范围包括同版反馈回读、计划回顾、六题自评、沟通准备、所选目标定义和进展。该结果属于整合代码与合成数据，冻结候选的各任务仍未完成。敬请查证已有真实实现与提取路径，禁止把历史结果盖到后续头。
- 历史五件来自 `1daa2e10b4afbed451ee7cfcdeb355fa294195e2`。总产品、V1 要求、相应技术和冻结体验的职责沿用。已把过期的“合同仍缺”“#50 待合”或“只读首包”更新为当前实际范围。没有发现获准把当时的历史运行、专业材料或审批转用于当前正式交付的记录。

## 当前范围与交接

取整合 `action-feedback/index.{json,ts,wxml,wxss}`、`selection.*`、`reader.ts`、`target-selection.ts`、`target-actions.*`、`target-step.ts`、`alliance-report.ts`、`execution.*`、`task-feedback.ts`。取 `family-entry/index.{ts,json,wxml}` 配置、撤件和准确版引导的少量相关接线，迁到当前正常进展。以 `tests/action-feedback/reader.test.mjs`、`selection.test.mjs` 所选进展片段及 `plan.test.mjs` 的实际 Task/Checkin 片段为定向测试来源。测试已提交失配的内容、同版正确回执和原生组件挂载。整合里外层专业复盘目标回程使用同私有位置，验收 FE-013 接入时再开该路径。

准备和目标目录能各自依服务端可达结果工作。FE-007 计划和 FE-008 准备代码先以各自已审实施父合成后，才提交单一进展接线，FE-009 可先做独立子件和定向测试。支持真实帮助需要该内容自己的发布；无需它来开发定义、可行性、进展和 Checkin。

27 条准确实现/测试路径已登记，4 项未完成任务归一个完整交付。共享改动按 Plan 中单一写入顺序接入。Plan AI 1 冻结来源和本地候选，独立 Audit 1 待审。

## 稳定整合差额

稳定 `reader.test.mjs`、`selection.test.mjs` 实跑 5 加 8 项。旧三个冻结验证路径保持为 `bc83281` 的证据，不改名或覆盖。

规划父 `362a42de4eda2fc16d920c867b27ad75c0332f04`，实现证据源 `53d76f2a3cb0bc5acb9a6b737d19325f45de0af7`。源测试结果只用于已覆盖行为。各原任务及独立审查保留在 `bc83281`，新提交按共同技术父上的真实差异登记。

## 2026-12-12 A3112 连续日志的增量

- 当前前端只将草稿生成 `entries` 单元素。后端按整份 `progress` 保存并发行目标版本行，原前端用旧行 ID 核对保存结果。连续日志需要保存经当前准确读取的已有条目和本人本次一条，再用回执实际行 ID 校对。
- 后端 `0936da22` 的普通 Scene 读写进入 CASE 行为授权，核家庭创建 Person 与当前本人相等。前端以该作用域下对应当前 A3112 的投影为准，保留后端认可的同一目标进展；缺少当前选择或修订时停步。已有条目无公开逐条作者投影，本任务保持原本人日志用途。 [Scene 授权分派](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/packages/authorization/src/authorize.ts#L332-L342) · [整组进展写入](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/apps/server/api/src/services/family-alliance-semantics.ts#L390-L429) · [目标版本行](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/packages/domain/src/family-alliance-repository.ts#L384-L436)
- 相关产品与变更路径已有冻结范围和所有权，增加一个任务。既有 T001–T006 的完成证据保留。

## T008 · 默认 Scene 契约兼容

上游 fcc8f8e5 将 GET scene 的成功响应扩为联合；旧 db4c6570 单分支不变。若直接把成功联合当成默认 Scene，普通路径会失去原生成字段的静态保证。仅 apps/miniprogram/pages/action-feedback/reader.ts 需直接窄化；受其影响的间接入口不改。验证 tests/action-feedback/reader.test.mjs。持续保留旧授权及所有未获准的停点。

## T009 · 区分查看已存计划与主动拟定（相邻宿主夹具）

规划基线 FE `4a355834a2335637bca51510948da641ed29914f`，已受理 FE007 的 `spec.md:91–93` / `plan.md:56–60` 区分两种手势。FE 固定合同源 6aee1a93；后端 `apps/server/api/src/routes/caregiver-action-plan.ts:172–180` 和同名 service 的现行草稿读取控制定位响应。原测试未提供新 GET，且仍把查看当作主动拟定。#192 的 74f4dbc6 正式 run 52089381842：Bootstrap 失败，其余五项通过，不能重试当作通过。

原联合作者在准确产品 `74f4dbc60f60b62f889c700a096ca6e2ac25322d` 的两套真实旧测试复现 36/39，诊断 `01150695aa16104c11f4dbbd1eaf29817c07972b` 仅改两夹具而无产品差，39/39，并经原受治理应用入口 70 文件 1528/1528。补丁 SHA-256 `cd853e60d2351a470ca6f54c7841d897d023f5a4e15fa476ea935cdd1b5a60ff`。这里只继承诊断证据；本次实际增量只复用其中 `tests/fe-009/progress-entry.test.mjs`；不属于此处测试范围的成果不作新增业务、真机或正式 CI 验收。009 已独占该 fixture；不修改联盟处理、目标选择、执行反馈或安全及会话逻辑。待独立 Audit 1 后才可实施，最终产品需真实基线、独立 Audit 2 和正式 CI。
