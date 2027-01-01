# Plan · FE-007 照护者干预与行动计划

## Upstream Traceability

用已有 [Spec](spec.md) 连接冻结 Step 1–3 和当前正式操作。审核五件承接历史 `0814d517eeb621ca548e1310f5db7bd155b6ab10`。本地父是已经审核的 FE-003 `8bd9ece4b68edcdda42ee38b6990ae6200857316` 与它实际包含的后端 #411 合同。

## Constitution Check

复用原生小程序组件、FE-001 请求层和受信普通宿主。凭据、家庭、Case 定位只在受控内存交接。每次动作以服务端正当授权、最新版本与适用节点为准。四次独立受权读取是逐次核对。退出、撤权、切案或取消后，已发出、已结算但尚未采用的旧结果均舍弃。

## Scope Contract

保留已签 `plan.*` 的 FE-007/009 共用登记，当前原生组合由一个实现者收口。`planning.ts` 后继草稿可读 FE-013 已核回顾条件。`plan.*` 挂载 FE-009 Task/Checkin、FE-013 确切版回顾和 FE-014 回访子件，其真实传递合同随本组记录，各子件命令仍归所属 Slice。

先移植现有计划面板和读写，复用原各块启停、读回与二次确认。原窄线的 `current-scope.ts` 回归继续使用四项普通受权 GET 和绑定类型。稳定组合调用同一共享 `family-entry/journey.ts` 权限读，保留共用入口归属及既有 wx 幂等键。家长进展接线由公共入口线统一收口，FE-009 持有执行子件。接入普通进展时补测账号、家庭、Case、会话退出或重建导致功能挂起和过期响应舍弃。

沿用稳定树 `planning.ts`、`draft-receipt.ts`、`plan.*`、`command-key.ts` 和各子件原接线。原冻结 `tests/fe-007/caregiver-plan.test.mjs` 与现行 `tests/action-feedback/plan.test.mjs` 则按各自真实测试继续执行。共享合成数据由公共入口线一次登记。

### T005

T005 复用原计划按钮，确证 OPEN／EXECUTION 且无已知准确定位时，才读 GET tasks?view=CURRENT_CAREGIVER_PLAN。核同次 ETag、准确 Plan ID，再从原 Plan GET 和当前案核同人、同案、同版及 ACTIVE／CURRENT。失配或故障不回退到目标。FE-007 同次交付共享 plan.ts、plan.wxml，接 FE-013/014 的准确预约定位至原计划，由原共有人复核共同接缝。FE-009 保持原精确任务读取。

[ALLOW] apps/miniprogram/pages/action-feedback/current-scope.ts
[ALLOW] apps/miniprogram/pages/action-feedback/command-key.ts
[ALLOW] apps/miniprogram/pages/action-feedback/draft-receipt.ts
[ALLOW] apps/miniprogram/pages/action-feedback/planning.ts
[ALLOW] apps/miniprogram/pages/action-feedback/plan.json
[ALLOW] apps/miniprogram/pages/action-feedback/plan.ts
[ALLOW] apps/miniprogram/pages/action-feedback/plan.wxml
[ALLOW] apps/miniprogram/pages/action-feedback/plan.wxss
[ALLOW] tests/fe-007/caregiver-plan.test.mjs
[ALLOW] tests/action-feedback/plan.test.mjs
[ALLOW] apps/miniprogram/pages/action-feedback/current-plan-return.ts
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.json
[FORBID] apps/miniprogram/transport/
[FORBID] apps/miniprogram/pages/family-entry/
[FORBID] packages/generated/
[FORBID] .github/
[ADMISSION] {"tasks":["T001","T002","T003","T004","T005","T006","T007","T008"],"paths":["apps/miniprogram/pages/action-feedback/current-scope.ts","apps/miniprogram/pages/action-feedback/command-key.ts","apps/miniprogram/pages/action-feedback/draft-receipt.ts","apps/miniprogram/pages/action-feedback/planning.ts","apps/miniprogram/pages/action-feedback/plan.json","apps/miniprogram/pages/action-feedback/plan.ts","apps/miniprogram/pages/action-feedback/plan.wxml","apps/miniprogram/pages/action-feedback/plan.wxss","tests/fe-007/caregiver-plan.test.mjs","tests/action-feedback/plan.test.mjs","apps/miniprogram/pages/action-feedback/current-plan-return.ts"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/goals/current","GET /api/v1/cases/{id}/interventions","POST /api/v1/cases/{id}/interventions/{code}/select","POST /api/v1/cases/{id}/plans/propose","GET /api/v1/plans/{id}","POST /api/v1/plans/{id}/feasibility","POST /api/v1/plans/{id}/confirm","GET /api/v1/cases/{id}/return-summary","GET /api/v1/cases/{id}/reviews","POST /api/v1/cases/{id}/reviews","GET /api/v1/cases/{id}/followups","GET /api/v1/cases/{id}/tasks","POST /api/v1/cases/{id}/checkins","GET /api/v1/cases/{id}/plans/current-draft","GET /api/v1/cases/{id}/plans/current-pending-confirmation"],"gaps":[]}

## Verification Plan

先用现有 Vitest 原生断言跑定向测试，覆盖注册组件、点击后实发请求、必要版本和回执重读，实际写入和不确定/无权停点都需证明。测试夹具使用合成身份。集成在普通宿主内打开当前案进展并在合成环境完成对应动作，同步验证安全/撤权后清理。最终按实际实施父运行锁定工具链的 `verify-all` 和认证远端治理。

## STOP Conditions

FE-013 从真实本人计划、同案版本及当前服务事实判定整案回顾，复用 `dc336c9` 已接通的普通入口。核原生明确手势所发的 OPEN/COMPLETE 及独立读回，沿 `8f81a05` 的原版和后继回程。

按仓库规则将本地冻结交独立 Plan AI 2 和 Audit 1。正式 Owner 开发授权、代码交付和最终合并沿现有流程，按当前头留取相应证据。

### T006 · 两读恢复与原拟定入口分离

限定已属007的 current-plan-return.ts（新增独立 DRAFT helper；ACTIVE原行为保留）、current-scope.ts（若真实401透传需要）、planning.ts、plan.ts、plan.wxml、原 tests/action-feedback/plan.test.mjs 和 tests/fe-007/caregiver-plan.test.mjs。plan.ts 共享007/009/013、plan.wxml 共享007/009/013/018，按原唯一写者及原归属，不扩。family-entry/index.ts 不属007且现有 [FORBID]，不改主宿主、owner、公共transport、生成件、全局认证、权限或原写命令；若必需宿主最薄回调，由原014/002 owner获准实施，不偷写。

1. 原普通成年本人、当前合法唯一家庭和 PRIMARY/OPEN/PLANNING。用户点查看；无旧回执以实际新 GET /api/v1/cases/{id}/plans/current-draft 恢复；已持当前DRAFT且暖态要显示原可行性同样核 locator 找到与准确原回执同一目标后严格 GET。不把不同目标/历史fallback冒原版。已有真实 ACTIVE/PAUSED/PENDING_CONFIRMATION/后继/旧回顾/合法历史原场景走原既有路径，不纳新DRAFT。新 locator bearer + path only，无查询/正文，200对应准确真实 Case-v ETag；严格 AVAILABLE 四字段或 UNAVAILABLE（只state）。无扫描、无ID枚举、无持久缓存、无旧key重放，不用ACTIVE/导出/复盘作为定位。类型和decoder私有阶段必须来自已物化的真实BE JSON/d.ts，正式施工发布等BE真post6及新共享S。
2. 第二读 GET /api/v1/plans/{id}?view=CURRENT_DRAFT 必须明确且单一精确值；严格旧DTO、实际no-store，无新ETag承诺。核真实 body.caseVersion 与第一读的ETag，caseId/id/version/contentHash/ownerPersonId、status DRAFT（允许NEEDS_REVIEW）、未确认，当下精确 owner.signal/receiptSlot/binding/current scope。并发同版新反馈显示严格GET真实返回的新事实，不以 tuple 相同反推未答。严格失败停；不退普通GET、不重新propose；只把成功合法当前值放原短生命周期 slot，不终止原历史路径。迟到/switch/权限撤销、不匹配清内容并拒采用。
3. feasibility 只在严格成功且原 response 同 version+contentHash 时承认。仅严格200无字段是真无validation；默认/history fallback缺字段不是未答。原 constraintNote 普通WXML文本、不做富文本；实际 reasonCodes 对应用户语言：CAREGIVER_ADJUSTMENT_REQUIRED=你此前报告需要调整，CAREGIVER_UNSURE=你此前报告还不确定，PROTECTIVE_CONDITION_FAILED=当时保护条件未满足，PROTECTIVE_CONDITION_UNVERIFIED=当时保护条件尚无法核实。无备注不补原词，无反馈不猜。原可行性/调整/确认服务判定保持；不以显示原备注表示已激活、诊断或认可可执行。
4. 只真实 HTTP 401 可退出精确当前会话。不能把 createCurrentScope 的泛 session-unavailable（含403/404）、409、503、网络、取消冒401。退出前核当前 owner.active、current slot/binding 与 captured ordinary FamilyEntryHost/context/交接对象均同；只调用已有 withdrawFamilyEntry（对象相等限制）让宿主 watcher 同步清理。仅原已授权 handoff 的真实 reentryApproval 存在且撤下后同一 host 无替代交接时，复用原 apiOrigin/approval 提供其原授权 sign-in；绝不创建新审批、真登录或强退新用户。watcher leaveFamilySession 的旧文字“当前会话已退出。”和供重新登录时清 notice，与 expireClosureSession 的失效notice不逐字等价；真实宿主测试须证明原内容完全清、可重登、不误表业务退出和晚401不退新会话。如果原归属内不能等价保证，停止请求原 owner 最窄 callback，不能绕[FORBID]。
5. 移除查看未找到后自动 readPlanning；合法200 UNAVAILABLE 显示原稿当前不可核、不等于ABSENT。原主动拟定通过独立可见的意图手势保持，即使真实没有原稿也可据原确认目标/目录/原服务资格完成首次合法拟定；不能在错误响应逻辑被自动触发或用未知证明无原稿。其它身份、非当前案/Safety/非PLANNING仍不出新写入口。用户主动拟定不等于已有草稿不存在，不自动或隐式写、保原显式选择/提交。读取失败可重新核或返回普通入口。
6. 继承旧 b204/efa8 真实旧暖冷1/1，不重跑。最终在新真实源码顺序组合：BE ordinary PG，合法原DRAFT/原note及原因；新子进程仅 loopback+synthetic wx-adapter loginCode，不注入旧id/receipt/token，原宿主点击当前问题、计划，严格两读取原四元/实际备注原因；父验证原物理同案、真实HTTP序列、无业务写，真实第二冷登陆拒失权且无旧文。暖态原回执对照、未答、有效反馈变化、故障/错源/401/迟401、明示首建及旧ACTIVE沿现有定向证据。真实设备非本轮。

### T007 · 本人待确认原方案独立找回

1. 原FE007单一实施者，限定实际既属 current-plan-return.ts、planning.ts、plan.ts、plan.wxml、tests/action-feedback/plan.test.mjs，若确需则同组 tests/fe-007/caregiver-plan.test.mjs；plan.ts/wxml原009/013/018共属独审接缝，不改宿主、其它owner、共享transport、生成、权限登记及无关业务。共享FE001独占真实新pin、typed强ETag和strict selector，私有同真实已审核BE源，正式待BE及共享受理后独立重签；本五件仍未签；经独审实际共享的同源合同已由真实 BE#510 与 FE#196 合后正式受理。仅此合同 GAP 收口，仍须独立新签和正式规划受理后进入联合产品。
2. 只在原ready且ordinary当前scope实核本人唯一Family/PRIMARY OPEN PLANNING后，明确显示「找回待确认的计划」独立手势，不由旧查看/拟定自动引出。新locator强同案Case ETag、严格AVAILABLE或UNAVAILABLE；再唯一CURRENT_PENDING_CONFIRMATION严格详情、同Case/id/CaseVersion/version/hash/owner、PENDING_CONFIRMATION/CURRENT、confirmation:null/followup:null、原真实同版CAN_EXECUTE/READY_TO_CONFIRM及反馈原内容。重复读核同回执、重新取得现势两读，UNAVAILABLE/错误清原文/按钮且不猜ABSENT、不转旧默认或DRAFT、不探另一状态。原DRAFT/ACTIVE/known history旧调用不改。
3. 复用原receiptSlot/current owner/cancellation；新恢复回执可在本组件使用进程内WeakSet<DraftReceipt>标识同一精确对象来源，不改共享receipt API、不持久、不跨人。重入或重读此回执必重核真实locator及严格详情匹配旧回执，禁止fallback默认详情；失权、错案、错源/版本/状态，忘记当前回执及内容；真实用户另行确认后且原命令独立读回实际同版ACTIVE/本人确认才清标识走原ACTIVE。原非本分支的回执/历史不变。新恢复页只显示原反馈与明确确认，不挂后继任务/回顾或补报/调整写，不冒已经启用。
4. 仅用户点击确认后，同属回执重新严格两步、真实 currentScope、owner/binding/slot再核，复用原startDecision/submitPlanDecision准确版次/内容hash/If-Match/同幂等键、原服务侧授权重验及成功回执读回；缺证/撤权/不确定旧正确停点，不能伪成功或另自动生成命令。新路径没有自动确认/选择/提出/补报，旧申报/确认/重放及所有既有状态不改。
5. 新读取和确认前核实路径仅真实HTTP401触发原精确expireDraftSession（捕获有效宿主/context/current owner/slot/binding，晚到旧401不退新会话；其他403/404/409/503不伪退）；原明确确认命令真实401可仅对本新恢复分支通过原callback到同门禁，不改原API和旧路径语义。若确需宿主/归属/权限改变STOP回原owner，不绕FORBID。
6. 真同案验收：使用原旧真断点fixture，隔离真普通PG/TCP，同一本人从冷登录仅baseUrl/loginCode、不喂旧ID，合法主案→明确新动作→原版本/反馈/确认按钮、真实零业务写且PENDING_CONFIRMATION原物理快照不变；另一次明确确认原本同版，旧真实POST回执→ACTIVE及原材料化状态/读回，拒绝状态不能推断。真实撤同意/保护源后新冷登拒绝不泄露；定向非本人/错主案/错版本/过期、ETag与四元/状态/CURRENT/feedback/confirmation/followup、scope竞争、401/迟到、故障。原T006/005既有真PG证据继承不重复；标准verify-all全应用/原FE006/009/013/015相邻/共属与fresh A2，正式前后6。无真实手机/WeChat/数据/Main/生产。


## M1 / T008 · 旧夹具准确目标响应头

本项由本 Slice 单写，实施净差仅 必核 tests/fe-007/caregiver-plan.test.mjs、必核 tests/action-feedback/plan.test.mjs。仅在实际的当前目标 GET 成功 200 旧合成响应补一个 Cache-Control: no-store。按原请求方法、精确案路径、成功状态及原合法模拟分支定位；不得成为所有 mock、错误、其他方法、其他路径或显式错误头/缺头构造的默认值。保留原用例注册及顺序、完整 matcher/参数、调用计数/先后、业务数据及期望、失权/错版/冲突等负例；T025 缺头、错头、混合或重复头的拒绝仍按实际合同检查，不宽松解码。验原失败 14 条（16 次相符读取）、这几份完整原测试及受影响组合全量门禁；不代真正后端或家庭联调。没有新增 operation、路由、权限、产品源码或 A1 实现许可之外的路径。
