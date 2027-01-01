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
[ADMISSION] {"tasks":["T101","T102","T103","T104","T105","T107","T109"],"paths":["apps/miniprogram/pages/understanding-goal/formulation.ts","apps/miniprogram/pages/understanding-goal/formulation-panel.json","apps/miniprogram/pages/understanding-goal/formulation-panel.ts","apps/miniprogram/pages/understanding-goal/formulation-panel.wxml","tests/fe-005/current-understanding.test.mjs","tests/understanding-goal/formulation.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}/problem-formulations/current","POST /api/v1/cases/{id}/problem-formulations/{version}/corrections","POST /api/v1/cases/{id}/problem-formulations/{version}/confirm","POST /api/v1/cases/{id}/problem-formulations/{version}/dispute","GET /api/v1/cases/{id}/goals/current","GET /api/v1/cases/{id}/scene","POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses","POST /api/v1/cases/{id}/messages"],"gaps":[]}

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

## M1 · T107：重新核对已受影响的当前理解

受保护的前端 #225 `fe508a2d2dd4121259e94534d3af3440d6c4e68f` 已独立同步后端 #529 `f0e4c771dbd9624b0e57ed3f3a4de2961771ad3e`；本规格基于 Plan AI 1 真实冻结 `cf3887d274d7a3d75e21a64c71ce0cdf5f4bb3bf`。 本规划与有效登记必须先经独审、正式检查、Owner 明确合入 integration/dot-v1 后才开发。FE001/T025 独写 transport，按真实请求查询核对不同响应形状；不可裸发请求或用通用成功分支补缺。依赖可在已准入的共同候选测试，不得放宽权限或借旧实现、CI 代签。

本轮实作最大路径集（仅必要子集，不新增 [ALLOW]、所有权或删原组）：
- `apps/miniprogram/pages/understanding-goal/formulation-panel.ts`
- `apps/miniprogram/pages/understanding-goal/formulation-panel.wxml`
- `apps/miniprogram/pages/understanding-goal/formulation.ts`
- `tests/understanding-goal/formulation.test.mjs`

1. 保普通current authorized exact F，默认首次/直B原路径；实际同案GOALS+CONFIRMED/NEEDS_REVIEW时旧理解是过去确认，不能再confirm或推进A2010；不放宽原readPresentedUnderstanding/mayReview。家长本人明确点“核对现在的情况”，真实已认证当前成人/Family/原开放主案、case/target/version、F ID/版及Scene package/node revision，独立GET view=PROBLEM_FORMULATION_RECHECK，T025精确区分after-advice/default。页面上下文不能从布尔读权/已来200赋资格；真实UNAVAILABLE仅中性提示/合法退路，不遮正常首次current，也不当已确认。网络/timeout/5xx如实未知手动重读；401/其它错误分别，清旧原语及owner。
2. AVAILABLE精确 currentBasis仅现在自动线索，不伪历史原话/临床审核；AUTOMATIC_ONLY items必须空，PRESERVABLE_APPEND真RETAINED_APPEND只展示SELF/text/originalRecordedAt，SEPARATE_REVIEW_REQUIRED合法SEPARATE_REVIEW分开，看清当前新自动与时刻/原补充，不按文字等价/数组位置合并。REMOVED/UNAVAILABLE只kind中性，无正文/旧时/ID，不冒猜撤回。只在同案同版/真实调用资格时对应唯一按钮：前两合法类RECHECK_CURRENT_BASIS，后一 REVIEW_SEPARATELY；取消/关闭/暂缓不写。后端保留原记录引用；前端只消费现权投影，不能将其拼入新Evidence/临床正文/缓存或自动已采用；重复回显不代本人更正。有权已记录原话不重录。
3. 明确本人点击重核，只向本案01003 responses POST严格请求：外层 targetPersonId、expectedCaseVersion、expectedNodeRevision、expectedScenePackageVersion；response 内 action=RECHECK_PROBLEM_FORMULATION、expectedFormulationId、expectedFormulationVersion、manualReviewAction，独立key，禁止旧专业ref/旧answer/任意phase/来源正文。提交前新read同主体/Case/真实旧版及view模式；变更先还本人再确认，不悄换最新。双击/过期/旧窗口、未知只原key同载荷且实际合同及本人动作允许，绝不换键自动重放。真实200普通Scene不是确认，重新做同案current F＋专用view/当前场景；新PRESENTED_RECHECK无action/currentBasis不能再发recheck，只允许合法精确新F(PRESENTED/CURRENT+OPEN/PROBLEM_FORMULATION)明确普通确认/更正/异议/暂缓；GOALS+CONFIRMED/CURRENT仅真实读回已确认，不冒称本次。
4. 真实原公开corrections在实际合法F同版可比的内容上，唯一实际本人手势/原If-Match、key；原独立correction inputs、保未变真实引用与来源。旧RR9可审段是本人新补充真实POST原合法messages→实际201/身份/案版→另一次明确采用合法source，不走FE006 currentGoalObservation，不用临时文字/类型充正文或生成引用，不能重复发送已真实可读原话。确认必须原formulations/version/confirm另手势和独立幂等，回执与真实同版确认+当前GOALS证明；异议原dispute真DISPUTED，暂缓/离开无写不结束，确认不自动处理旧附注。重核后真实新版本的当前理解与原个人来源归属/时刻分开；普通合法目标GET交006，A2010继续仍004/BE合法门，不以目标按钮/GOALS作为成功。
5. 实际旧原语通过原合法投影与ordinary current分区，组件所有owner/会话/切案/撤权/离页/hide/detach/重登使旧DOM/内存无泄露, 不持久私密content。006宿主现index.wxml最外view.kind!==hidden包formulation-panel；若目标读失败或未就绪遮理解/旧章节残留，006独写index.ts/wxml绑定真实mode与clear/read，不由005/004抢写。family-entry真实可点由004 owner+006配合，普通原呈现入口不能扩旧CONFIRMED为PRESENTED；新owner handoff只版本/locator、不传私文。
6. 测试真实原纯追加、重叠/替换/删除、C02幸存项与来源不同/同名歧义、当前原source撤回遮蔽且可合法继续、A所有必要/共同权撤销前后真停；Owner 12:53:52 仅允许旧01003结构化来源缺少独立撤销入口这一个观察保留 NOT VERIFIED；不新增 Data Rights；其它真实可达旧源变化仍验、不拿A代B。非混用旧ordinary after-advice、真实新呈现与本人的精确确认、再次更正/异议/暂缓及冷登。四类主案通过实际WXML→生产transport→普通PG全路径，含A2010后真实FE006 SAVE和ConfirmGoal，独立严重风险/缺证出口。后端分项证据不能代替FE、无真机/真实家庭/生产PASS。


**整案与证据列。** 四个隔离家庭分别直接 B、已确认 A→B、A→不知道→B、A→暂不回答→B。组内同家庭同人同案；未知≠拒答，保留 01002 与原更正历史；每组都经真实 A2003、实际适用的意愿与后续节点、A2007、A2010，再独立 SAVE 与本人明确 ConfirmGoal、同版 CONFIRMED/PLANNING，退出旧会话失效再登录核同案同版。合成身份/题源逐项标注，另验默认拒绝、真实风险或无需干预的出口，不造状态、不夹新案。留 WXML 可见手势、真实业务 HTTP、普通角色隔离 PG 及当前版/事件对应的脱敏证据；不是脚本直呼、真机/上架或真实家庭。 每一步对照本人可见控件/中文、身份代称·案·F·Goal版本、HTTP分支与幂等标签、独立PG回读与写次数、下一入口。合成环境不留真凭据或私文日志。

**停止条件。** 原权或准确版本/正式来源不足按服务停步；共享能力未就绪交唯一写人，不改治理、生成合同、他组产品或临床规则。


## M1 / T109 · 旧夹具准确目标响应头

本项由本 Slice 单写，实施净差仅 必核 tests/fe-005/current-understanding.test.mjs。仅在实际的当前目标 GET 成功 200 旧合成响应补一个 Cache-Control: no-store。按原请求方法、精确案路径、成功状态及原合法模拟分支定位；不得成为所有 mock、错误、其他方法、其他路径或显式错误头/缺头构造的默认值。保留原用例注册及顺序、完整 matcher/参数、调用计数/先后、业务数据及期望、失权/错版/冲突等负例；T025 缺头、错头、混合或重复头的拒绝仍按实际合同检查，不宽松解码。验原失败 1 条（1 次相符读取）、这几份完整原测试及受影响组合全量门禁；不代真正后端或家庭联调。没有新增 operation、路由、权限、产品源码或 A1 实现许可之外的路径。
