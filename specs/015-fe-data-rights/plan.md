# Plan · 本人资料与获准的监护同意撤回

## Upstream Traceability

见 [Spec](spec.md) 及既有正式源。

## Constitution Check

复用 FE-001 Transport。当前受众、角色和每次业务职责以正式服务为准。路径仅登记本组实际组件和验证。

## Scope Contract

Mode B 与撤回共用已经登记的 guardian-consent 组件、已校验告知和正式根测试，不增加路径。写的最小范围由 `2a779b7` 的 `consent.ts`、`index.ts`、`index.wxml`、`tests/guardian-consent/consent.test.mjs` 给出。当前本人必须是管理者且能辨认同一孩子。首次建档不在该四文件的任务。

复用 `5af1d83` 的 parent-data-rights、guardian-consent 两个组件和纯 reader。保留 `020a7ca` 的记录范围、版本显示及 `4ec5a02` 的多成员辨认限制。把普通撤回接到作为真实受众依据的当前同意管理响应，保留由服务端裁定操作权限。普通宿主只交已有可信会话和家庭，现有按钮保持显式阅读和确认。历史返路仍由 FE-014 持有。

共用 App、父级 ordinary 宿主和进展路由由现有接线人维护。共享 command-key 继续消费 FE-007，使用已准入的根测试断言。历史测试 fixture 如只存在于稳定整合，复用其适用的合成输入后放入本组测试。

T104／T106／T107 沿现有 A2001、首述和首版目标三个成功回执接共同的单条申请确认。一个共享命令处理同一活跃普通家长的来源、独立幂等键和实际接件。保留回执的次级入口，主流程的同意、起评、目标 SAVE／CONFIRM 保持原顺序。申请只提交 Case ID 和原消息 ID。请求未知仍以同一键和范围重试。退出、失权、换案、离页或目标草案结束清掉不再可用的上下文。401/403 的来源清理覆盖原显示和在途结果。

T105 在原「资料权利」挂本人索引和详情。在普通登录已核实成人且无当前家庭或家庭读取确实被拒时，沿既有家庭入口只开放回执。这两个分支只开启本人回执，个案与家庭访问仍沿正式授权。登录、家庭与失权回返只接下面四个已核共享文件。先有当前身份和主动手势再读索引，明选后核精确 ID、原时间和当前状态。退出、换号、失权或旧回包按既有取消边界清屏。

原 parent-data-rights 组件与 T101–103 有实际共用文件，T105 保持同一准入组。三种申请来源共享单条命令，用一个独立准入组和三个有各自回归的任务。具体应用路径由 FE-015 承接，FE-002／004／006 及同一路径的原共有人复核。原家庭宿主、首述、A2001 和目标所有权保留。FE-001 另行同步合同及传输。

T109 沿原历史详情使用 #438 只读选择本人 A2001 首答，并复用 089 原单条申请命令。显式加载和分页只取本案项目及合法游标，选择前不写，确认前重新核同案同页。401 沿 #95 同一家庭宿主清理会话。403 等拒绝撤下来源，临时故障可主动重读，未知写入保留原键。历史列表、退出及迟到响应沿原 owner 边界。

FE-015 负责本人资料选择与申请。仅为此入口在 FE-014 原历史详情及测试中登记三条共享路径，新增精确来源模块。FE-014 保留历史、结案与权限语义，交共有人复核。本增量沿用 #95 的宿主回调，无家庭入口文件差额。除此处三条历史应用路径及本组定向测试外，其余历史路径不属本组。

[ALLOW] apps/miniprogram/pages/parent-data-rights/index.json
[ALLOW] apps/miniprogram/pages/parent-data-rights/index.ts
[ALLOW] apps/miniprogram/pages/parent-data-rights/index.wxml
[ALLOW] apps/miniprogram/pages/parent-data-rights/index.wxss
[ALLOW] apps/miniprogram/pages/parent-data-rights/reader.ts
[ALLOW] apps/miniprogram/pages/guardian-consent/index.json
[ALLOW] apps/miniprogram/pages/guardian-consent/index.ts
[ALLOW] apps/miniprogram/pages/guardian-consent/index.wxml
[ALLOW] apps/miniprogram/pages/guardian-consent/index.wxss
[ALLOW] apps/miniprogram/pages/guardian-consent/notice-hash.ts
[ALLOW] apps/miniprogram/pages/guardian-consent/consent.ts
[ALLOW] tests/parent-data-rights/panel.test.mjs
[ALLOW] tests/guardian-consent/consent.test.mjs
[ALLOW] apps/miniprogram/pages/family-entry/index.json
[ALLOW] apps/miniprogram/pages/family-entry/index.ts
[ALLOW] apps/miniprogram/pages/family-entry/index.wxml
[ALLOW] apps/miniprogram/pages/family-entry/session.ts
[ALLOW] apps/miniprogram/pages/parent-data-rights/receipt-reader.ts
[ALLOW] apps/miniprogram/pages/parent-data-rights/receipts.json
[ALLOW] apps/miniprogram/pages/parent-data-rights/receipts.ts
[ALLOW] apps/miniprogram/pages/parent-data-rights/receipts.wxml
[ALLOW] tests/parent-data-rights/receipts.test.mjs
[ALLOW] apps/miniprogram/pages/a2001-first-answer/answer.ts
[ALLOW] apps/miniprogram/pages/a2001-first-answer/index.ts
[ALLOW] apps/miniprogram/pages/a2001-first-answer/index.wxml
[ALLOW] apps/miniprogram/pages/initial-statement/index.ts
[ALLOW] apps/miniprogram/pages/initial-statement/index.wxml
[ALLOW] apps/miniprogram/pages/initial-statement/screen.ts
[ALLOW] apps/miniprogram/pages/parent-data-rights/own-message-deletion.ts
[ALLOW] apps/miniprogram/pages/understanding-goal/index.ts
[ALLOW] apps/miniprogram/pages/understanding-goal/index.wxml
[ALLOW] tests/a2001-first-answer/answer.test.mjs
[ALLOW] tests/initial-statement/statement.test.mjs
[ALLOW] tests/fe-006/first-goal.test.mjs
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.json
[FORBID] apps/miniprogram/family-entry-host.ts
[FORBID] apps/miniprogram/pages/family-entry/entry-screen.ts
[FORBID] apps/miniprogram/pages/family-entry/journey.ts
[FORBID] apps/miniprogram/pages/current-problem/
[FORBID] apps/miniprogram/pages/action-feedback/
[FORBID] apps/miniprogram/transport/lifecycle.ts
[FORBID] apps/miniprogram/transport/contract-statuses.ts
[FORBID] packages/generated/
[FORBID] .github/
[FORBID] apps/miniprogram/pages/child-profile/
[ALLOW] apps/miniprogram/pages/case-history/a2001-sources.ts
[ALLOW] apps/miniprogram/pages/case-history/index.ts
[ALLOW] apps/miniprogram/pages/case-history/index.wxml
[ALLOW] tests/case-history/history.test.mjs

[ALLOW] apps/miniprogram/pages/parent-data-rights/return-history.ts
[ALLOW] tests/parent-data-rights/cold-return-history.test.mjs
[ALLOW] tests/parent-data-rights/return-session-expiry.test.mjs
[ADMISSION] {"tasks":["T101","T102","T103","T105","T108","T111","T112"],"paths":["apps/miniprogram/pages/parent-data-rights/index.json","apps/miniprogram/pages/parent-data-rights/index.ts","apps/miniprogram/pages/parent-data-rights/index.wxml","apps/miniprogram/pages/parent-data-rights/index.wxss","apps/miniprogram/pages/parent-data-rights/reader.ts","apps/miniprogram/pages/guardian-consent/index.json","apps/miniprogram/pages/guardian-consent/index.ts","apps/miniprogram/pages/guardian-consent/index.wxml","apps/miniprogram/pages/guardian-consent/index.wxss","apps/miniprogram/pages/guardian-consent/notice-hash.ts","apps/miniprogram/pages/guardian-consent/consent.ts","tests/parent-data-rights/panel.test.mjs","tests/guardian-consent/consent.test.mjs","apps/miniprogram/pages/family-entry/index.json","apps/miniprogram/pages/family-entry/index.ts","apps/miniprogram/pages/family-entry/index.wxml","apps/miniprogram/pages/family-entry/session.ts","apps/miniprogram/pages/parent-data-rights/receipt-reader.ts","apps/miniprogram/pages/parent-data-rights/receipts.json","apps/miniprogram/pages/parent-data-rights/receipts.ts","apps/miniprogram/pages/parent-data-rights/receipts.wxml","tests/parent-data-rights/receipts.test.mjs","apps/miniprogram/pages/parent-data-rights/return-history.ts","tests/parent-data-rights/cold-return-history.test.mjs","tests/parent-data-rights/return-session-expiry.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/service-entry","PATCH /api/v1/families/{id}/members/{personId}","GET /api/v1/compliance/notices","GET /api/v1/consents","POST /api/v1/consents/{id}/revoke","POST /api/v1/compliance/guardian-consents/requests","POST /api/v1/compliance/guardian-consents","POST /api/v1/auth/wechat","POST /api/v1/auth/logout","GET /api/v1/compliance/profile","GET /api/v1/cases","GET /api/v1/data-requests/{id}","GET /api/v1/data-requests/{id}/download"],"gaps":[]}
[ADMISSION] {"tasks":["T104","T106","T107","T109"],"paths":["apps/miniprogram/pages/a2001-first-answer/answer.ts","apps/miniprogram/pages/a2001-first-answer/index.ts","apps/miniprogram/pages/a2001-first-answer/index.wxml","apps/miniprogram/pages/initial-statement/index.ts","apps/miniprogram/pages/initial-statement/index.wxml","apps/miniprogram/pages/initial-statement/screen.ts","apps/miniprogram/pages/parent-data-rights/own-message-deletion.ts","apps/miniprogram/pages/understanding-goal/index.ts","apps/miniprogram/pages/understanding-goal/index.wxml","tests/a2001-first-answer/answer.test.mjs","tests/initial-statement/statement.test.mjs","tests/fe-006/first-goal.test.mjs","apps/miniprogram/pages/case-history/a2001-sources.ts","apps/miniprogram/pages/case-history/index.ts","apps/miniprogram/pages/case-history/index.wxml","tests/case-history/history.test.mjs"],"operations":["POST /api/v1/auth/wechat","POST /api/v1/auth/logout","GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/service-entry","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/return-summary","GET /api/v1/cases/{id}/scene/nodes/{nodeCode}","POST /api/v1/cases/{id}/messages","GET /api/v1/cases/{id}/messages/initial-statement-receipt","GET /api/v1/cases/{id}/problem-formulations/current","GET /api/v1/cases/{id}/goals/current","POST /api/v1/cases/{id}/goals","POST /api/v1/data-requests","GET /api/v1/cases/{id}/closure"],"gaps":[]}

T108 从原本人回执列表明确选择一条，用原 Transport 向同一详情 GET 请求按需接手投影。按所选 ID、原提交时间和当前本人作用域采用返回。null 仅表明无接手登记。获准接手时间沿服务原字符串，不增 Staff 身份或删除结果。冻结四条原回执实现／验证路径，FE-001 独立提供正式生成与默认／按需分流。

### T110 回访安排导出

仅以下六条路径。FE-014 保留回访页归属，入口限 caseOnly 的本人当前安排，原精确计划和复盘入口保持。FE-001 保留传输目录及两条共同路径的所有权，仅准专用导出读取和附件响应核验。禁止其余传输改动。共同路径由原责任范围参与差额复核，按全量官方合同执行 freshness。

沿原登录、家庭、当前案复核链。专用读取从同一次 CURRENT_CONFIRMED_RETURN 取得唯一合法强 Case ETag 和未截断三字段。普通展示类型保持无版本。不能用复盘入口、当前案列表版本或格式化分钟代替。首次展开完整展示，确认前再核本人、同案、版本和原值。幂等键与不可变请求仅驻本页内存，防连点和并发，409 重新读取确认，明确不可用不伪造回执。

仅接收本人 EXPORT、OWN_CONFIRMED_RETURN、READY、有效 ID 与 expiresAt。主动鉴权取件，校验私有 no-store、Content-Disposition 的 confirmed-return.json、JSON 类型及内容。手机端真实写入当前会话受控的 UTF-8 三字段文件并允许本人读取，区分受控下载与另存。仅显示 JSON、仅 PC 另存或聊天转发均不算手机交付。到期再检查，401/403 清权，404 只说无法取件。受控临时文件用后清理，无持久凭据、公开链接、自动分享或跨会话正文。用户自行保存的副本不承诺可撤回。

[ALLOW] apps/miniprogram/pages/plan-followups/index.ts
[ALLOW] apps/miniprogram/pages/plan-followups/index.wxml
[ALLOW] apps/miniprogram/pages/plan-followups/return-export.ts
[ALLOW] apps/miniprogram/transport/index.ts
[ALLOW] apps/miniprogram/transport/response-contract.ts
[ALLOW] tests/parent-data-rights/return-export.test.mjs

[ADMISSION] {"tasks":["T110"],"paths":["apps/miniprogram/pages/plan-followups/index.ts","apps/miniprogram/pages/plan-followups/index.wxml","apps/miniprogram/pages/plan-followups/return-export.ts","apps/miniprogram/transport/index.ts","apps/miniprogram/transport/response-contract.ts","tests/parent-data-rights/return-export.test.mjs"],"operations":["POST /api/v1/auth/wechat","POST /api/v1/auth/logout","GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/service-entry","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/return-summary","GET /api/v1/cases/{id}/reviews","POST /api/v1/data-requests","GET /api/v1/plans/{id}","GET /api/v1/cases/{id}/followups","GET /api/v1/data-requests/{id}/download"],"gaps":[]}

### T111 本人单条删除申请办理进度

前端 #115 `fbb351c7bacf9b5c5253430a99aced4e59d1c90a` 已绑定后端 [#459 正式合同](https://github.com/pyxm1618/xiaoshuyin/blob/1c0c1573551ccb2b2bf59d42adb0a09df375d417/packages/generated/openapi.json)。

T111 沿 U18、V1-C33 和 T105/T108 既有组，仅触及 `apps/miniprogram/pages/parent-data-rights/` 下的 `receipt-reader.ts`、`receipts.ts`、`receipts.wxml` 和 `tests/parent-data-rights/receipts.test.mjs`。保留 A 版列表、详情、退回及关闭。既有本人入口重登后主动读 `GET /api/v1/me?view=DATA_REQUEST_RECEIPTS`，逐次核对当前普通成人 Account 和 Person。点选后才取 `GET /api/v1/data-requests/{id}?view=SCOPE_REVIEW_CLAIM`。严格匹配索引的 id、type、scopeKind 和 submittedAt，禁止显示原回答、操作者或其他申请信息。

保留 `data` 的 PENDING 及可空接手时间。另从 FE-001 的 `progress` 接受 `DataRequestProgressWithClaim`，核对已接手时间，按服务原值分别呈现 IN_PROGRESS、PARTIAL、FAILED、verifiedAt、onlineDueAt 及 pendingCategories 的获准类别。使用可理解的类别名称，保留服务时间精度和时区。办理时限不代表完成，不从本机时钟、剩余类别数或接手时间推导清除状态。无权清屏，错配或缺失只报无法核实，返回或退出取消读取、忽略晚到，禁止本地持久化。

## Verification Plan

沿获准普通宿主实走本人资料、本人称呼发起和同版回读；监护明确撤回验证至少单一可辨、专项只读、多成员不辨、首读到确认之间记录变化、服务拒绝和读回失败。用同一套实际组件及项目当前已发布合同。

使用锁定 Node/Bun 运行本组定向、verify-all 和认证远端治理。独立 Audit 2 与目标渠道验收绑定最终实施候选。

本次使用四个任务的定向路径。合成 HTTPS 与微信开发者工具核同一成人退出再登录的三路。使用真实 HTTP 和隔离 PostgreSQL 核三种持久来源精确申请、受理幂等、零原资料写入及撤权。目标环境验收使用获准部署与账号，正式生成合同、真实设备和发布结论各有证据。

T109 复用原 tests/case-history/history.test.mjs，按实际接缝复验本人明选、同秒歧义、跨页准确重查、原键、401/403、失败及换案清理，兼核 #95 的只读结案详情、普通宿主及原三条申请来源。继承有限独审和微信合成证据，正式同步应以实际 Main 绑定。目标部署及真机另行验证。

T110 测试覆盖选择、取消、两种安排、版本精度、重复点击、未知恢复、到期、失权与附件交付。复核普通查看及复盘、删除回执不受影响，继承 #105 同范围实库证据。微信设备不支持文件交付时明确提示，不以 READY 代替下载。

T111 对同一合成申请验证待核对、接手、三种办理进度、准确时间和剩余类别。覆盖重登、相近提交错配、默认与接手投影错配、失败撤权及离页晚到；本人只读零写。与 T006 在隔离实库联验接手、核实、本人重登读回。未实际产生的状态仅保留定向用例证据，批准部署和微信真机分别验收。

## STOP Conditions

实际受众、具体业务权限或精确数据不足时只停对应动作，保留其他可用读取。正式实现按冻结复核、已有 Owner 开发授权和生效 Ownership。获准部署、微信与视觉按各自验收。

前端正式顺序为 FE-001 同源合同和传输同步，FE-015 按本批已有 Owner 授权核准冻结五件及有限所有权，独立 Audit 1 通过后再消费隔离候选的 24 项应用及测试差额。五件可以先审核准确范围。同源同步和机器门禁通过前，候选仍属预接。应用实现完成后依原规则核精确候选及独立 Audit 2。

T110 以 #105 Main 为基础。规划合入并通过后验收才实施。隔离测试期限不得用于正式服务，部署配置或设备缺失仅阻断对应验收。

T111 仅以申请人现有获准详情为准。未发布的最终删除证明、备份重放和工作人员写入均不进入本人页面。

### T112 实施台阶与边界
1. 当前已接受上游 BE integration `dbf9521d3c77b53421ef1c9cf74f50f5ef2ae553`，不是 BE main。先独立完成 FE-001 单写的目标分支判定、正式双生成与传输适配（见 analyze），再核实际新FE集成父，重绑有限规划、Owner授权与独立 Audit 1；父/源/有效合同漂移先比较净差。不借本功能修改任何根门禁、生成合同、既有T110命令或FE010。 原 U18 的 fcc8 源证据继承：旧92方法及传递类型闭包全未变，新增复发SOURCE GET不属于T112。
2. 沿现有 `createOwnReceiptReads(transport, subject)` 给受控组件增加**独立**回访历史读取适配；普通有家庭和既有仅本人入口沿原宿主，不新设身份或家庭权限。默认/me另查同一成人；历史列表不含身份；普通身份查询与列表/详情/领取生命周期共绑当前token/Account/Person和上下文世代。页/主体切换、撤权、退登及晚回包按原owner取消；先清旧文件、序号、游标与选中行。无当前家庭且前置合法时照实空/不存在；403不作空。分页严格按服务器不透明cursor，去重核id，拒绝循环/冲突；精度不截断。显示的时间若仍不能辨认同秒两项，用同一条真实回执的精确时间与可辨申请编号，不能因位置相邻选错记录。服务未披露Case、内容、文件地址，不拼这些字段。
3. 行→详情四字段逐项核对。有效READY显示服务器原到期；失效立即收掉取件入口。领取必须与当前选定ID、同一生命周期和实时授权绑定；下载404清理本地原件、按需重读原详情，绝不发创建请求。401清会话，403/404无权或不可发现时撤下对应内容，网络/5xx/非法返回显示「暂时无法查询」并允许显式重新读取，不伪称到期/从未有过。成功严格验证UTF-8 application/json、private/no-store、固定 disposition 与三字段 ConfirmedReturn，并将**原回复字节**写入临时文件，回读逐字节相等后才可提示取得；失权/到期/隐藏/退出/离页/换号即清文件/内存、取消在途，无法清理不再交付。复用旧清理和适用的设备能力判定，但不能调用T110重建、重读当前案或格式化附件的路径。临时文件路径、游标、原ID、身份和附件正文不入日志/分享/长期缓存。
4. FE015 本次精确8路径：原 receipt-reader.ts、receipts.ts、receipts.wxml；新增 return-history.ts、cold-return-history.test.mjs、return-session-expiry.test.mjs；另已登记共有人权限的 parent-data-rights/index.ts 与 family-entry/index.ts，仅补原本人入口到既有 expireClosureSession 的401失效回传及原会话清除门禁。先核同 context、runtime entry、宿主持有该入口，才可清旧登录；账号切换后旧回包不能撤新登录。保留以上共享路径全部既有owner，保留 FE018 模板归属；不改其任务、通用宿主或其它路径。其它原任务、路由、咨询流程及运营均不动。只登记尚无owner的3个新增精确路径，不扩大通配。FE001原字节传输另按 transport-maintenance 独立前置，T112不改transport。原准入组存在路径交叠，仅往第一组追加T112及新测试路径，原操作及其余原组不变。
