# FE-015 本人资料与获准的监护同意撤回

**Slice**: FE-015
**Kind**: BUSINESS
**Business Semantics**: CHANGED

完整 U18 权利需求和原隔离证据保留在 `a387035`。保留已交付的本人资料和监护同意。沿用本人删除申请及重登查回执，T111 已交付本人办理进度；本次仅规划 T112 冷重登取回原回访导出。

## Scope

- 普通成人管理者能从本人当前监护关系和正式告知辨认同一位已建档孩子及其当版 REVOKED 记录时，可主动重新同意（Mode B）。查看最新告知后主动勾选并确认，使用 `existingSubjectPersonId` 申请并授权。两步保留各自原键，仅用同一孩子、已撤回前任和新版本的本人同意链重读确认结果。

- 从「我的 → 本人及家庭资料」读取获准的本人资料、证据来源与当前家庭。不因完整资料办理尚未上线而拦住读取。本人和当前家庭重新核对后，已有管理资格的普通成人可显式更正本人称呼，使用本人的 Person 路径、原写入键和 SELF_STATEMENT 来源。写前检查已核来源是否变化，读回核本人、版本关系及实际称呼。
- 从「我的 → 监护同意」读现行获准告知、同意范围和本人的管理投影。对于普通非只读会话，当前本人、家庭、当前有效授权记录、用途、绑定对象、版本和撤回声明都可独立复核，而且家长能辨认确切对象时，允许查看声明后明确撤回。多对象无法辨认、专项只读、未取得当前投影或声明时停在获准读取，忽略旧回包。
- 撤回只经 `revokeConsent` 对服务端精确同意 ID 发出。只在重新读取获得同一受众、绑定对象、supersedesId 和下一版本的 REVOKED 后确认结果。拒绝、提交未知、旧记录和退出分别表达。

- 在普通成人家长可辨认的一条当前案记录的成功回执上，从次级入口明确申请删除。范围限 A2001 本人首答、本人首述、本人刚记录的首版目标现况。A2001 取同案成功 201 且实际持久的 `message_id`。AI 运行失败时仍以持久事实为准。首述和目标现况取同案 201 的原消息 ID。首述还可用同一有效会话、同一实际提交的原键从既有回执读取确认。换案、失去当前权限、离页、换号、退出或缺少准确回执时清理相应候选。仅在当前页面内保留准确的案与消息引用，另一步明确确认才发送申请。真实受理后显示「已收到，待核对范围」。首述、起评、目标保存和确认继续沿各自原入口。
- 同一普通成人从「我的 → 资料权利」主动查本人申请。无当前家庭或当前家庭读取明确被拒时，已核实成人从普通登录页的仅本人入口读取。沿同一 Account／Person 的按需索引辨认提交时间和类别，选择后再读准确回执。当前身份、受众或授权失效时清屏并忽略晚到响应。普通身份读取、原称呼和监护同意继续沿各自已交付路径。

- 已绑定的普通成年家长重登后，从「我的 → 过往问题」进入仍获准的原案详情，再主动打开本人 A2001 首答选择。仅显示获准首答的类型与真实 UTC 整秒时间。同秒不可辨条目无选择标识。分页、空态、来源不可核与无权分别表达。本人明确辨认后另行确认申请，提交前重读同案同页选项，沿原 089 单条删除申请提交，受理仍为 PENDING。历史读取与选项读取均零业务写。

### T110 本人已确认回访安排导出

普通已绑定成人从当前案本人回访安排主动选择导出。展示本次要取出的状态、准确时间与时区，说明文件仅含这三项、取件期限以服务回执为准，取消零提交。本人再次确认才创建申请。文件就绪后显示到期时间，单独点击下载。已取消的安排按原状态导出，不恢复预约。

- T111 申请人从本人回执选中一条申请，查看办理状态、范围核实时间、在线处理期限与仍待处理的类别。可在重登后从本人索引重新进入。接手、范围核实、实际清除及最终处理结果分别表达。

## Non-goals

新成员身份及首次 Mode A 监护授予保留 FE-002。Mode B 只对已存在的同一位孩子和可辨认的原撤回记录。资料查阅套餐、争议链、除 T110 及 T112 原单读回外的导出、删除范围核验、执行与清除证明继续按原 U18 规格。Staff 办理、代理申请、整案或整户删除和跨会话披露旧消息正文仍在本组之外。重登后的删除来源选择仍仅限本组已发布的本人 A2001 首答选项。单条删除申请受理状态只到 PENDING。

## Upstream Traceability

[AUTH:V1-PRODUCT] U02
[AUTH:V1-PRODUCT] U03
[AUTH:V1-PRODUCT] U18
[AUTH:V1-PRODUCT] V1-C20
[AUTH:V1-PRODUCT] V1-C21
[AUTH:V1-PRODUCT] V1-C27
[AUTH:V1-PRODUCT] V1-C28
[AUTH:V1-PRODUCT] V1-C29
[AUTH:V1-PRODUCT] V1-C31
[AUTH:V1-PRODUCT] V1-C33
[AUTH:V1-TECHNICAL] Phase 5：长期资料、安全运营与权利
[AUTH:FE-EXPERIENCE] 16. Rights Neutrality Guard
[AUTH:FE-IA] 12. Me / Ownership / Rights / Settings

## Business Semantics Assessment

Mode B 只复核同一既存孩子的已撤回同意链，再形成新一版。本人的最新告知、用途、可辨对象及明确接受各有来源。成功响应和读取投影仍未知时保留未知。

让当前有权本人看和更正自己的称呼，能基于服务端当前的监护关系、适用声明和可辨记录明确撤回准确同意。本人自述资料和原 Consent 记录各从当前服务核实，保留来源及真实状态。

新增操作只记录当前成年本人针对一条有准确归属的原始消息提出的申请。服务器核验当前家庭、Case 读取权限、消息记录与会话 Account／Person 的匹配。受理时以实际 PENDING 记录为准，后续进度以 T111 本人详情为准。本人回执的读取独立于家庭和 Case 的操作权限，数据主体仍由当次普通会话和服务裁定。原消息、首述、起评、目标及同意历史各保留实际记录。

重登增量仅用 #438 的 SELECTABLE 来源定位同案本人首答。现案可见不等于消息披露或申请资格。原案、评估及消息事实继续由原合同管理。明确申请的资格及幂等语义沿原 089，读取和受理均不执行删除。

T110 沿 U18 和 Phase 5 新增申请与取件动作。仅限当前本人已确认回访，不改变复盘资格、删除申请、监护授权或其他成员可见范围。

## Backend and Contract Dependencies

原称呼和监护同意的技术父 `362a42de4eda2fc16d920c867b27ad75c0332f04` 已同步后端 `af60173aefcf3540dc4f3cf3181c141ac80b74c9`。历史版本保留原证据。 [当期正式生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/packages/generated/openapi.json)

原称呼和监护同意的前端同步父 `01989610893a953884bb112c9c6f8300b4a92119` 对应后端主线 `af60173aefcf3540dc4f3cf3181c141ac80b74c9`。OpenAPI JSON 与生成声明 blob 分别为 `799f8bf9a63a3556fc2cc3bcf08d76845afb344b`、`f35813e7a50fc61d78254dec87754a625f2f36c1`。 [生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/packages/generated/openapi.json)

[CONTRACT] GET /api/v1/me
[CONTRACT] GET /api/v1/families/current
[CONTRACT] GET /api/v1/service-entry
[CONTRACT] PATCH /api/v1/families/{id}/members/{personId}
[CONTRACT] GET /api/v1/compliance/notices
[CONTRACT] GET /api/v1/consents
[CONTRACT] POST /api/v1/consents/{id}/revoke
[CONTRACT] POST /api/v1/compliance/guardian-consents/requests
[CONTRACT] POST /api/v1/compliance/guardian-consents

`listConsents` 的 consentAdministrationRecovery 仅供本人成员监护同意管理，筛选当前绑定、本人监护关系、合法受众及准确记录版本。GET 成功后仍须经撤回端点独立核 `GUARDIAN_CONSENT_REVOKE` 和当前记录链。既有普通宿主无 `guardianConsentRevoke` 生效来源，复用现有非只读本人、可辨确切目标及正式读写，避免补造宿主能力。 [正式管理读取](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/apps/server/api/src/routes/consents.ts#L63-L132) · [正式撤回检查](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/apps/server/api/src/routes/consents.ts#L176-L260)

服务在申请、授权各自事务中重验本人家庭及孩子当前资格，按真实 existing subject 生成已绑定的同一记录链后继。 [申请](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/apps/server/api/src/routes/compliance.ts#L151-L193) · [授权](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/apps/server/api/src/routes/compliance.ts#L264-L331)

后端 #432 已合入实际 Main `91202bc0bd8fff45e9068d6598c7df53d3f4254b`。生成 JSON blob 为 `86e028810319e0635b991f2dd7b2e93e39929e2c`，TS 声明 blob 为 `7cc715f02824121405d1347e4f01b32e80346091`。FE-001 先独立同步经核对的正式来源、索引与按需身份响应，业务实现从该同步已生效的基线承接。 [#432 正式生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/91202bc0bd8fff45e9068d6598c7df53d3f4254b/packages/generated/openapi.json) · [038 规格](https://github.com/pyxm1618/xiaoshuyin/blob/91202bc0bd8fff45e9068d6598c7df53d3f4254b/specs/038-data-rights-request-intake/spec.md)

[CONTRACT] POST /api/v1/auth/wechat
[CONTRACT] POST /api/v1/auth/logout
[CONTRACT] GET /api/v1/cases
[CONTRACT] GET /api/v1/cases/{id}
[CONTRACT] GET /api/v1/cases/{id}/return-summary
[CONTRACT] GET /api/v1/cases/{id}/scene/nodes/{nodeCode}
[CONTRACT] POST /api/v1/cases/{id}/messages
[CONTRACT] GET /api/v1/cases/{id}/messages/initial-statement-receipt
[CONTRACT] GET /api/v1/cases/{id}/problem-formulations/current
[CONTRACT] GET /api/v1/cases/{id}/goals/current
[CONTRACT] POST /api/v1/cases/{id}/goals
[CONTRACT] POST /api/v1/data-requests
[CONTRACT] GET /api/v1/compliance/profile
[CONTRACT] GET /api/v1/data-requests/{id}

沿原单条 DELETE／OWN_DIALOGUE_MESSAGE 请求。受理的 200/201 给原提交时间和 statusAtSubmission=PENDING。用 GET /me?view=DATA_REQUEST_RECEIPTS 按需查本人索引，原默认 /me 仍是普通身份。用户选择后以精确 ID 和原提交时间核 GET /data-requests/{id}，才显示真实 PENDING。索引只传可辨回执的最小字段和不透明游标。

后端 #440 已发布。申请人仅在原本人索引中明确选择回执后，用同一 GET 的 `view=SCOPE_REVIEW_CLAIM` 读取 `DataRequestDetailsWithClaim`。回执仍为 PENDING；`scopeReviewClaim` 为 null 时表示尚无接手登记，有值时仅展示已接手范围核对和服务记录时间。原普通详情形状保持。本人身份、更换会话、单条回执精确 ID 及提交时间都沿原处理。 [正式生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/3b4564373447c38409d2451cf836546695d4d99c/packages/generated/openapi.d.ts)

后端 #438 已合入 Main 7a0967f6960cd01b6522358e5c9c19f9fdabf41a。冻结 Spec blob bcbb6af8e40c2cae13167df1cef42d77708e115f。生成 JSON blob 20b17e81dbb121e9591206061a72055f4d2de110，TS blob 969d12e7805f610b46b0cc18fad87e66d4c1b90b。显式 GET /me?view=DATA_REQUEST_A2001_SOURCE_CHOICES 带准确 caseId 和可选 UTC 整秒游标，响应限 items/hasUnavailableSource/nextCursor，仅 SELECTABLE 带 messageId。原普通身份及本人回执分支保持。历史宿主保留 #95 只读结案事实。 [#438 冻结规格](https://github.com/pyxm1618/xiaoshuyin/blob/7a0967f6960cd01b6522358e5c9c19f9fdabf41a/specs/038-data-rights-request-intake/self-a2001-source-choice/spec.md) · [正式生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/7a0967f6960cd01b6522358e5c9c19f9fdabf41a/packages/generated/openapi.json)

[CONTRACT] GET /api/v1/cases/{id}/closure

T110 采用 #105 已同步的后端 #449 正式合同，原 POST /api/v1/data-requests 限 EXPORT 和 OWN_CONFIRMED_RETURN。未配置服务有效期时保持不可用。
[CONTRACT] GET /api/v1/plans/{id}
[CONTRACT] GET /api/v1/cases/{id}/followups
[CONTRACT] GET /api/v1/data-requests/{id}/download

[CONTRACT] GET /api/v1/cases/{id}/reviews

T111 使用正式后端 `1c0c1573551ccb2b2bf59d42adb0a09df375d417`。

沿本人索引和 SCOPE_REVIEW_CLAIM 详情读取。核对本人、申请编号、类型、范围、原提交时间及接手投影。只按 progress 的 verifiedAt、onlineDueAt 和 pendingCategories 展示服务结果。期限以原始精度核对，不在客户端推算。

## Acceptance Scenarios

| 场景 | 可观察结果 |
| --- | --- |
| 本人称呼 | 查看本人的当前可见来源。提交前重验上下文、已核本人资料和家属管理权限；明确更正，经服务回执与后续 GET 核准才能展示已更正。 |
| 普通监护人撤回 | 实际登录交接进入 My，服务确认为当前本人的可辨对象，读取该条声明及用途，明确确认才提交。取消或专项只读零写，多条难以区分时零写。 |
| 权限与回执 | 同意链变化、已撤回记录、错家庭、失败与网络未知按真实结果显示。退出、换人或晚到不会展示旧记录或重复发送。 |
| 同一孩子重新同意 | 只对本人可辨的当前已撤回链确认。同一孩子的新告知和记录精确匹配才可申请及授权。暂未取得读回只保留未知，刷新零写。 |
| 刚提交的一条本人消息 | 三条入口各从自己的同案原消息回执取得准确 ID。取消或无可核记录时零写。晚到响应不更新失效视图，未知状态用原键核对同一范围。原业务动作仍可按原资格继续。 |
| 普通成人重登只查本人 | 有家庭、无当前家庭、家庭读取明确被拒三路可主动打开。只用新会话和当次选出的 ID 核对相应回执。真空、失权、换号或状态未知分别表达。 |
| 本人查看是否接手 | 选择原本人回执后，只展示该回执已登记的接手时间或尚无登记，申请仍待处理。退出或失权清除详情。 |
| 权限撤下 | 已打开的申请确认、原来源界面或回执读取在服务确认本人身份或授权失效时清除对应数据，并拒收晚到信息。申请受理后仍采纳原消息、目标与同意的原服务结果。 |
| 重登后辨认本人首答 | 先明确打开历史范围选择，保留真实时间、不可辨和不可用。只允许本人明选可辨的一条。提交前核同案同页来源。失权、换案或迟到时不采用。未知结果只按原键核对，不扩大申请范围。 |

T110 只接受本人、家庭和当前案一致且有权的 SCHEDULED 或 CANCELLED。UNAVAILABLE、专项只读、缺失版本及来源不一致均不得申请。确认前重读，变化时废弃旧确认并展示新安排。提交结果未知只允许本人对原载荷按原键明确重试。不得延长到期时间。失权、换人、换案和离页清除受控状态，晚到响应无效。

下载须与原确认三字段精确一致。到期、权限丢失或来源不可核时停止取件，不自动生成替代文件。申请就绪、文件交付、用户取消、保存失败分别表达，不把取件失败解释为删除。

T111 验收。PENDING 保留待接手和已接手差别。IN_PROGRESS、PARTIAL、FAILED 分别说明办理中、部分处理及失败。期限已过或索引消失均不表示删除完成。切换、失权、错配和迟到响应不保留旧进度。

## Acceptance Evidence

复用原生源码与测试来源 `53d76f2a3cb0bc5acb9a6b737d19325f45de0af7`。按原路径重跑，并核对合法普通入口与有意动作、版本变化、拒绝及撤场。待独立 Audit 1 与候选交付核验。

原生和应用证据按各自真实候选与开发环境使用。现冻结提交不包含业务实现。详见 [Analyze](analyze.md)。

新增两个任务组的候选自动和开发者工具证据在 [Analyze](analyze.md) 留档。真实后端 HTTP/隔离数据库、目标部署的家庭入口及设备证据按实际环境分别记录。确切提交的正式验收仍需补齐。

T110 的交互和协议按定向自动测试、隔离实库、微信文件交付分别留证。测试期限、合成身份和设备模拟均不得替代目标部署及真机。

## T112 · 冷登录取回本人原回访文件（U18 / V1-C31；仅本节扩展 T110）
从「我的 → 资料权利 → 已申请的回访导出」可在全新普通成人会话、没有上一轮任何缓存/定位符时，辨认**自己原有**的申请，按需查看是否还能领取，再取回当时的文件。这不是再次申请或生成新文件。原T110的当场申请、T105/T111删除回执、监护和更名均不变。只读专项、未成年、代理人及员工不在此范围；无可信原主体或不在当前可解析家庭的旧单不能披露。此增量不是全部资料权利、真实微信或上线验收。

- 先按现有普通成人真实会话核对默认 `GET /api/v1/me` 的 ACTIVE Account、同一 Person、ADULT、非 minorMode；不从导出列表猜身份。服务端单独裁定归属。列表固定 `view=DATA_REQUEST_RECEIPTS&scopeKind=OWN_CONFIRMED_RETURN`，后续页仅原不透明 cursor；响应顶层只有 dataRequestReceipts，items（最多50）、nextCursor。按返回顺序，以精确原 id/type=EXPORT/scopeKind/submittedAt（UTC六位小数）绑定每行，不用时间取代ID；有效200空页才显示「当前没有可显示的回访导出」。无可解析家庭是该投影的空页，不等于「从未申请过」，不因此关闭原独立的 DELETE 入口。
- 点击选中的本人回执才读 `GET /api/v1/data-requests/{id}?scopeKind=OWN_CONFIRMED_RETURN`。核对索引和详情四项精确相同。READY才显示原expiresAt以及「下载原文件」；UNAVAILABLE仅表示本次不可领取，无原因、链接或期限；未知/失败不当作业务不可取。所有读和重试都不得创建申请、写家庭/Case/同意或延长TTL。
- 明确下载才调用未带额外 query 的原 `GET /api/v1/data-requests/{id}/download`。GET 本身再次鉴权；原始附件而非当前回访、界面文本或重新序列化的 JSON。无需原会话、原键、旧caseID或现行计划。无原主体证据的历史记录不可见，不追补猜测。未提供“任选家庭/代他人查询”。

- 确凿本人身份、历史列表、详情或原附件请求401时，沿现有同一失效退出入口，撤该旧会话、清狭义资料权利读取状态，回到现有登录入口，不能关闭再打开继续使用旧token；切换后的新会话不能被旧回包撤下。403/404/409/503等不冒充401，不自动重建申请或放宽授权。仅本节交互与会话可靠性，不改变其他资料权利或心理咨询流程。
