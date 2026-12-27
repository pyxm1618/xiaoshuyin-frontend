# Plan · FE-009 家庭联盟目标、行动与反馈

## Upstream Traceability

用已有 [Spec](spec.md) 连接冻结 Step 1–3 和当前正式操作。审核五件承接历史 `1daa2e10b4afbed451ee7cfcdeb355fa294195e2`。本地父是已经审核的 FE-003 `8bd9ece4b68edcdda42ee38b6990ae6200857316` 与它实际包含的后端 #411 合同。

## Constitution Check

复用原生小程序组件、FE-001 请求层和受信普通宿主。凭据、家庭、Case 定位只在受控内存交接。每次动作以服务端正当授权、最新版本与适用节点为准。四次独立受权读取是逐次核对。退出、撤权、切案或取消后，已发出、已结算但尚未采用的旧结果均舍弃。

## Scope Contract

现行 `reader.test.mjs` 与 `selection.test.mjs` 在原目录直接归 FE-009。它们从公共测试支持取得 fixtures；FE002–004 只登记一次支持与入口回放。FE-007 的 `plan.test.mjs` 有跨包反馈回归，仍由 FE-007 持有。公共 `plan.*` 只继承原共用登记；跟随 FE007 计划及其已独立审阅的 FE013/014 挂载依赖。

沿真实 FE-003 `current-problem` 注册三处共有接线，仅由 FE-009 单一执行人写。普通宿主通过现有 FE-002 handoff 读到本人当前情况，并进入 FE-003 进展且完成安全核对后，再在受控组件实例内配置计划及联盟父件。共享三处 `plan.*` 只连接 FE-009 的方案执行子件。复用原父区的 `configure/clear` 和 RequestOwner。回到主页面、退出、Safety 或换家时取消及撤件，受限会话无普通动作。保持同案凭据、版本、用户反馈都在内存中的适用绑定内。FE-003 继续持有初始首述的明确交接，FE-004 继续持有首述写入。

取整合 `action-feedback/index.{json,ts,wxml,wxss}`、`selection.*`、`reader.ts`、`target-selection.ts`、`target-actions.*`、`target-step.ts`、`alliance-report.ts`、`execution.*`、`task-feedback.ts`。取 `family-entry/index.{ts,json,wxml}` 配置、撤件和准确版引导的少量相关接线，迁到当前正常进展。以 `tests/action-feedback/reader.test.mjs`、`selection.test.mjs` 所选进展片段及 `plan.test.mjs` 的实际 Task/Checkin 片段为定向测试来源。测试已提交失配的内容、同版正确回执和原生组件挂载。外层 FE-013 复盘回程复用同一当前目标定位，按 FE-013 的已获准历史和各自目标读取验证。

T007 复用现有一条草稿字段和节点写入。明确保存前重核本人、同案、目标人、A3002 选择修订、A3112 节点与目标修订。已有日志取这次受权的准确 A3112 完整读回，原顺序与内容保留，追加本次一条。版本变化须先重读，由本人再次决定；同一时间或相同文字仍可属于另一次本人确认的观察。合并后的完整请求与原键绑定，结果未知时同键同体重试。200 与回读对齐当前 Case、目标人和目标代码、选择修订、节点及目标新修订、回执所给目标版本行与完整日志。实际冲突、权限变化或提交时日志已满 64 条均停止写入。

这一次实现差异只动已登记 `target-step.ts`、`target-actions.ts` 与原 `tests/fe-009/alliance-targets.test.mjs`。其他已交付目标、原选择流程和共享进展不受该任务授权。

[ALLOW] apps/miniprogram/pages/action-feedback/alliance-report.ts
[ALLOW] apps/miniprogram/pages/action-feedback/index.json
[ALLOW] apps/miniprogram/pages/action-feedback/index.ts
[ALLOW] apps/miniprogram/pages/action-feedback/index.wxml
[ALLOW] apps/miniprogram/pages/action-feedback/index.wxss
[ALLOW] apps/miniprogram/pages/action-feedback/reader.ts
[ALLOW] apps/miniprogram/pages/action-feedback/selection.json
[ALLOW] apps/miniprogram/pages/action-feedback/selection.ts
[ALLOW] apps/miniprogram/pages/action-feedback/selection.wxml
[ALLOW] apps/miniprogram/pages/action-feedback/target-actions.json
[ALLOW] apps/miniprogram/pages/action-feedback/target-actions.ts
[ALLOW] apps/miniprogram/pages/action-feedback/target-actions.wxml
[ALLOW] apps/miniprogram/pages/action-feedback/target-selection.ts
[ALLOW] apps/miniprogram/pages/action-feedback/target-step.ts
[ALLOW] apps/miniprogram/pages/action-feedback/execution.json
[ALLOW] apps/miniprogram/pages/action-feedback/execution.ts
[ALLOW] apps/miniprogram/pages/action-feedback/execution.wxml
[ALLOW] apps/miniprogram/pages/action-feedback/task-feedback.ts
[ALLOW] apps/miniprogram/pages/action-feedback/plan.json
[ALLOW] apps/miniprogram/pages/action-feedback/plan.ts
[ALLOW] apps/miniprogram/pages/action-feedback/plan.wxml
[ALLOW] apps/miniprogram/pages/current-problem/index.json
[ALLOW] apps/miniprogram/pages/current-problem/index.ts
[ALLOW] apps/miniprogram/pages/current-problem/index.wxml
[ALLOW] tests/fe-009/alliance-targets.test.mjs
[ALLOW] tests/fe-009/caregiver-execution.test.mjs
[ALLOW] tests/fe-009/progress-entry.test.mjs
[ALLOW] tests/action-feedback/reader.test.mjs
[ALLOW] tests/action-feedback/selection.test.mjs
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.json
[FORBID] apps/miniprogram/transport/
[FORBID] apps/miniprogram/pages/family-entry/
[FORBID] packages/generated/
[FORBID] .github/
[ADMISSION] {"tasks":["T001","T002","T003","T004","T005","T006","T007","T008","T009"],"paths":["apps/miniprogram/pages/action-feedback/alliance-report.ts","apps/miniprogram/pages/action-feedback/index.json","apps/miniprogram/pages/action-feedback/index.ts","apps/miniprogram/pages/action-feedback/index.wxml","apps/miniprogram/pages/action-feedback/index.wxss","apps/miniprogram/pages/action-feedback/reader.ts","apps/miniprogram/pages/action-feedback/selection.json","apps/miniprogram/pages/action-feedback/selection.ts","apps/miniprogram/pages/action-feedback/selection.wxml","apps/miniprogram/pages/action-feedback/target-actions.json","apps/miniprogram/pages/action-feedback/target-actions.ts","apps/miniprogram/pages/action-feedback/target-actions.wxml","apps/miniprogram/pages/action-feedback/target-selection.ts","apps/miniprogram/pages/action-feedback/target-step.ts","apps/miniprogram/pages/action-feedback/execution.json","apps/miniprogram/pages/action-feedback/execution.ts","apps/miniprogram/pages/action-feedback/execution.wxml","apps/miniprogram/pages/action-feedback/task-feedback.ts","apps/miniprogram/pages/action-feedback/plan.json","apps/miniprogram/pages/action-feedback/plan.ts","apps/miniprogram/pages/action-feedback/plan.wxml","apps/miniprogram/pages/current-problem/index.json","apps/miniprogram/pages/current-problem/index.ts","apps/miniprogram/pages/current-problem/index.wxml","tests/fe-009/alliance-targets.test.mjs","tests/fe-009/caregiver-execution.test.mjs","tests/fe-009/progress-entry.test.mjs","tests/action-feedback/reader.test.mjs","tests/action-feedback/selection.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/return-summary","GET /api/v1/cases/{id}/goals/current","GET /api/v1/cases/{id}/interventions","POST /api/v1/cases/{id}/interventions/{code}/select","POST /api/v1/cases/{id}/plans/propose","GET /api/v1/plans/{id}","POST /api/v1/plans/{id}/feasibility","POST /api/v1/plans/{id}/confirm","GET /api/v1/cases/{id}/scene","GET /api/v1/cases/{id}/scene/nodes/{nodeCode}","POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses","GET /api/v1/cases/{id}/tasks","POST /api/v1/cases/{id}/checkins","GET /api/v1/cases/{id}/reviews","POST /api/v1/cases/{id}/reviews","GET /api/v1/cases/{id}/followups","GET /api/v1/cases/{id}/plans/current-draft"],"gaps":[]}

## Verification Plan

先用现有 Vitest 原生断言跑定向测试，覆盖注册组件、点击后实发请求、必要版本和回执重读，实际写入和不确定/无权停点都需证明。测试夹具使用合成身份。集成在普通宿主内打开当前案进展并在合成环境完成对应动作，同步验证安全/撤权后清理。最终按实际实施父运行锁定工具链的 `verify-all` 和认证远端治理。

T007 验证同一 A3112 两次明确记录、第二次保存有新目标版本行、完整日志读回、丢失回执后同键同体、重读相似结果时归因仍为未知，以及选择/目标/会话变化与上限零额外写。其他目标原用例继续运行。

## STOP Conditions

准备和目标目录能各自依服务端可达结果工作。FE-007 计划和 FE-008 准备代码先以各自已审实施父合成后，才提交单一进展接线，FE-009 可先做独立子件和定向测试。支持真实帮助需要该内容自己的发布；无需它来开发定义、可行性、进展和 Checkin。

按仓库规则将本地冻结交独立 Plan AI 2 和 Audit 1。正式 Owner 开发授权、代码交付和最终合并沿现有流程，按当前头留取相应证据。

## T008 · 默认 Scene 契约兼容

仅限 apps/miniprogram/pages/action-feedback/reader.ts 与 tests/action-feedback/reader.test.mjs；所有权、路由与操作不变。对真实生成的默认 200 类型通过 Extract 选出原 DIGITAL_USE 且有 nodes 的分支；不声明平行 DTO、不推测显式视图、不变业务运行时。旧、新上游锁都用真实类型编译并用既有真实调用路径验证；原有全部断言保留。新合同同步、共享解码与受众分流不属于本规格。

## T009 · 区分查看已存计划与主动拟定（相邻宿主夹具）

本任务仅允许改 `tests/fe-009/progress-entry.test.mjs`，复用原组已有路径；因准入组路径不可重叠，原 ADMISSION 仅追加本任务与已正式同步的草稿定位 GET，不向本任务授予其他实现或写命令。009 已独占该 fixture；不修改联盟处理、目标选择、执行反馈或安全及会话逻辑。

夹具在实际当前 Case 的定位 GET 上回复 200，仅 `{state:"UNAVAILABLE"}`，`ETag: "case-v<当前Case版本>"` 与 `Cache-Control: no-store` 传到真实请求层。驱动既有 `loadPlan`，确认 locator 实际被调用、不可创建、无自动 goal/catalog/写请求；再 `returnToPlanEntry`，待 `mayOpenPlanning` 为真，明确 `beginPlanning`，继续原断言。保留旧准备、目标选择及普通进展的同案接线，全场请求均须 GET；安全暂停后各面板隐藏，退出后维持原不可用态。不能用 AVAILABLE、ABSENT、隐藏断言、调整产品/门禁来造通过；若诊断补丁与已审入口或原断言有差，停止并复核。规划与本任务勾选/实施必须分离。
