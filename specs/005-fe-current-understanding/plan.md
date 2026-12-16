# Plan · FE-005 同案当前理解

## Upstream Traceability

承接 [Spec](spec.md) 的 U06 与 V1-C38。读取使用同案正式披露结果，具体归因与生成标识使用准确版本的来源证据。原完整版本的延后事项见 [Analyze](analyze.md)。

## Constitution Check

所有权限、Case 阶段、字段语义、呈现及确认由上游确定。禁止把内容文字、资料类型、场景阶段或普通管理身份作为生成来源或成功证据。

## Scope Contract

保留原生 `formulation-panel` 和正式 T101–T103 断言。`31bd000` 的片段来源与中断回执处理须留在真实产品接线，同时核对 `53d76f2` 的同版异议和原生逐项更正。两来源的调用签名及断言不同，交付时在原文件内复核并融合。外层组合组件由 FE-006 单独接线，读取完成仅触发正式 Goal GET。

复用 `b09d84deaaf4e6358b1e237c0002e39a725c85c9` 的 `formulation.ts`、现有原生理解面板及三组局部断言。提取本人、管理家庭、唯一当前案的已验证读段，保留 FE-001 Transport 和生成类型。组件接收当前案定位，读取自己的当前授权投影。

当前本人、家庭和 Case 一致时，以 `getCurrentProblemFormulation` 的同案确切版本和可披露投影展示待核对正文，普通回访也适用。识别资料类型和不确定性时使用实际返回字段。若同次正式 Digital Use 收尾已可与当前 Case、Case 版和理解版准确对应，可用于归因。同次回执缺失时照常使用正式 GET；缺少可选来源说明时省略该说明。若某片段存在实际须标识的生成来源，按可用证明匹配标签；标签依据缺失时暂停该片段，按核心是否仍可通读决定确认。

本人回应限同案 OPEN、PROBLEM_FORMULATION 阶段和当前准确版本。异议和首次确认针对 PRESENTED、CURRENT，结构化更正在正式可更正状态中只编辑已展示一项。三种写入均要求本人明确动作、提交前重读同案同版、精确 If-Match 和幂等键，再由各端点重新核权限、状态及依赖。版本替换后，仅当服务端确认本人改动且可复核原有内容与改动的关系时，承接该新版供再核对。确认前说明提交后会重读进展。确认及 GOALS 经证实后交接目标读取，目标存在及呈现由 FE-006 的正式 GET 决定。会话、撤权、换案或取消后的旧结算一律丢弃。

[ALLOW] apps/miniprogram/pages/understanding-goal/formulation.ts
[ALLOW] apps/miniprogram/pages/understanding-goal/formulation-panel.json
[ALLOW] apps/miniprogram/pages/understanding-goal/formulation-panel.ts
[ALLOW] apps/miniprogram/pages/understanding-goal/formulation-panel.wxml
[ALLOW] tests/fe-005/current-understanding.test.mjs
[ALLOW] tests/understanding-goal/formulation.test.mjs
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.json
[FORBID] apps/miniprogram/pages/family-entry/
[FORBID] apps/miniprogram/pages/assessment-response/
[FORBID] apps/miniprogram/pages/understanding-goal/index.ts
[FORBID] apps/miniprogram/pages/understanding-goal/goal.ts
[FORBID] apps/miniprogram/transport/
[FORBID] packages/generated/
[FORBID] .github/
[ADMISSION] {"tasks":["T101","T102","T103","T104","T105"],"paths":["apps/miniprogram/pages/understanding-goal/formulation.ts","apps/miniprogram/pages/understanding-goal/formulation-panel.json","apps/miniprogram/pages/understanding-goal/formulation-panel.ts","apps/miniprogram/pages/understanding-goal/formulation-panel.wxml","tests/fe-005/current-understanding.test.mjs","tests/understanding-goal/formulation.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}/problem-formulations/current","POST /api/v1/cases/{id}/problem-formulations/{version}/corrections","POST /api/v1/cases/{id}/problem-formulations/{version}/confirm","POST /api/v1/cases/{id}/problem-formulations/{version}/dispute","GET /api/v1/cases/{id}/goals/current"],"gaps":[]}

## Verification Plan

锁定 Node/Bun，复用根 Vitest 与 FE-001 合成请求平台。验证无前台回执的获准回访正文仍可读与回应，真实来源标识适用到确切片段，核心不可通读时暂停确认。验证受众、空、授权撤回、旧版、换案、晚到和取消。真实版更正与确认按正例各一笔写，读取和暂不确认零写。用真实回读区分当前状态和本次结果，并验证 GOALS 后由 Goal GET 决定未有目标、不可显示或可显示已有目标。实现候选执行类型、应用定向及精确基线检查。

## STOP Conditions

正式开发需独立 Audit 1、Owner 开发范围及生效路径登记。无有效同案投影时停读；动作的精确版、核心阅读或权限条件不成立时停写。需要识别 AI 正文的片段按适用的可见来源和标识处理。新的专业发布、历史各版和实际目标环境各自留证。

## T105 实施边界

仅用上述允许路径中的 `formulation.ts`、`formulation-panel.ts`、`formulation-panel.wxml` 和 `tests/understanding-goal/formulation.test.mjs`。不改宿主、FE-006、共享 Transport 或合同。普通面板与携带呈现引用的面板复用同一读取逻辑，恢复手势不可调用外层 loadGoal。

1. 首次加载只对本轮 GET 实际返回的 network、timeout 或合同已解码的 5xx 提供“重新读取”。鉴权读取沿用 readAuthorisedCurrent，若需识别其内部请求的瞬时失败，仅在本次读取局部观察原 Transport 结果并原样传递，禁止把合并后的 unknown 当作失败依据。取消、无效响应、无权限、冲突及空投影不开放重试。写操作的预读、结果回读不接入。
2. 仅在面板当前绑定中保留初始定位及可选 presented 引用。重读开始即撤旧内容和交互，禁用并发点击。沿原 GET me、current family、cases 检查身份、授权及唯一当前案，要求原案版一致，再 GET 当前理解。响应案版、同案及已有呈现引用须完全匹配，呈现路径还要求 OPEN、PROBLEM_FORMULATION、PRESENTED、CURRENT。普通路径无呈现引用时遵守原披露与只读约束。成功复用原投影，禁止从旧快照补字段。
3. 失败后只凭本轮新证据决定能否再次手动读取。切案、换会话、隐藏、卸载或重新绑定须使旧请求失效，晚到响应不得恢复正文或操作。无精确匹配时停止，沿现有入口核对进展。

开发验收用原生面板及合成 Transport 记录每次请求、顺序和次数，运行根 Vitest 的 tests/understanding-goal/formulation.test.mjs 和 tests/fe-005/current-understanding.test.mjs，按工程规则执行类型检查、verify-all 与独立 Audit 2。不得据此声称已完成微信或真实服务验收。
