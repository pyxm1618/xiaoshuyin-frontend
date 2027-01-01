# Plan · FE-002 普通登录与当前家庭

## Upstream Traceability

承接已冻结本组 [Spec](spec.md)。沿用 FE-001 Transport、现有小程序入口及已发布的五条调用。旧 FR-01～04 和 T007 的当前片段与历史批准界限见 [Analyze](analyze.md)。

## Constitution Check

会话、权限与开放事实由既有有权来源提供。使用明确的普通/专项来源标签、受信宿主、端点 HTTPS 来源和当前会话世代核对。一切私密状态和 code/token 仅限实际用途与内存。

## Scope Contract

按 `41faf11c8917ecde1ed547df78ab8953a3a5fb5d:<path>` 提取本轮入口逻辑。复用 `2a006f9` 的 `session.ts` 和 `fc07e21` 的 App 交接，并采用 `1937596`／`41bf35e` 的普通与专项类型校验。原 `journey.ts` 中的公开服务读取和会话校验按需提取，后续业务页的调用及组件依其原归属。页内仅呈现获准来源和本人家庭状态。

根 `app.ts` 安装受信进程内交接，根 `app.json` 登记现有 `family-entry` 首页，保留 FE-001 bootstrap 和四个探针原路由。两份根路径采用与 FE-001 联合的精确登记，由共享接线负责人复核顺序。配置文件只提供 HTTPS 同源定位。可发布的宿主发行由目标 App 负责人接管。恢复和退出准确绑定发起时的主体与来源，持久化凭据不在本轮范围。

产品来源锁定 `53d76f2a3cb0bc5acb9a6b737d19325f45de0af7`，技术父锁定 `362a42de4eda2fc16d920c867b27ad75c0332f04`。三个 `child-profile` 变更与缺失的两个组件根测试逐路径取稳定源。技术父中已有建家组件及其挂载、普通宿主，以及 `fixtures.mjs` 的对应原件直接复用。共享组件公开的 `verifiedNotice` 来自 FE-015 的既有归属。

T003 和 T004 承载建家和首次资料操作。T005 由共享接线负责人登记普通 App 启动的原生命周期根测试、复用测试夹具和这一页的原样式。T005 沿 `2d8214af37a7d768242e38b64eacf4657863e73e` 的确认建家后同会话重读接线和同名生命周期测试，可在已登记的 `index.ts` 与 `index.wxml` 接合。现有四个 `family-entry` 路径、根 App 与 FE-001 联名规则沿用。读取进展、当前问题由 FE-003 交接，FE-004 负责 W1/W2/W3。

T005 的共享宿主向 FE-009 取同版 Plan 和已获权任务，向 FE-014 取本人自行回访，向 FE-003/004 取 Scene、节点及当前问题理解，向 FE-012 取同案现有约定版本。这些是已发布的传递 GET。子件写入和决定各自循既有任务组。

[ALLOW] apps/miniprogram/pages/bootstrap/index.ts
[ALLOW] apps/miniprogram/pages/bootstrap/index.wxml
[ALLOW] apps/miniprogram/pages/family-establishment/index.json
[ALLOW] apps/miniprogram/pages/family-establishment/index.ts
[ALLOW] apps/miniprogram/pages/family-establishment/index.wxml
[ALLOW] tests/family-establishment/component.test.mjs
[ALLOW] apps/miniprogram/pages/child-profile/commands.ts
[ALLOW] apps/miniprogram/pages/child-profile/index.json
[ALLOW] apps/miniprogram/pages/child-profile/index.ts
[ALLOW] apps/miniprogram/pages/child-profile/index.wxml
[ALLOW] apps/miniprogram/pages/child-profile/index.wxss
[ALLOW] apps/miniprogram/pages/child-profile/observe-name.ts
[ALLOW] tests/child-profile/component.test.mjs
[ALLOW] apps/miniprogram/pages/family-entry/index.wxss
[ALLOW] tests/family-entry/lifecycle.test.mjs
[ALLOW] tests/family-entry/fixtures.mjs
[ALLOW] apps/miniprogram/app.ts
[ALLOW] apps/miniprogram/app.json
[ALLOW] apps/miniprogram/configured-api.ts
[ALLOW] apps/miniprogram/family-entry-host.ts
[ALLOW] apps/miniprogram/pages/family-entry/index.json
[ALLOW] apps/miniprogram/pages/family-entry/index.ts
[ALLOW] apps/miniprogram/pages/family-entry/index.wxml
[ALLOW] apps/miniprogram/pages/family-entry/session.ts
[ALLOW] tests/fe-002/ordinary-entry.test.mjs
[FORBID] apps/miniprogram/probes/
[FORBID] apps/miniprogram/pages/participation/
[FORBID] apps/miniprogram/pages/participation-invite/
[FORBID] apps/miniprogram/pages/initial-statement/
[FORBID] apps/miniprogram/transport/
[FORBID] packages/generated/
[FORBID] .github/
[ADMISSION] {"tasks":["T001","T002","T005","T004","T006","T107","T108"],"paths":["apps/miniprogram/app.ts","apps/miniprogram/app.json","apps/miniprogram/configured-api.ts","apps/miniprogram/family-entry-host.ts","apps/miniprogram/pages/family-entry/index.json","apps/miniprogram/pages/family-entry/index.ts","apps/miniprogram/pages/family-entry/index.wxml","apps/miniprogram/pages/family-entry/session.ts","tests/fe-002/ordinary-entry.test.mjs","apps/miniprogram/pages/family-entry/index.wxss","tests/family-entry/lifecycle.test.mjs","tests/family-entry/fixtures.mjs","apps/miniprogram/pages/bootstrap/index.ts","apps/miniprogram/pages/bootstrap/index.wxml","apps/miniprogram/pages/child-profile/commands.ts","apps/miniprogram/pages/child-profile/index.json","apps/miniprogram/pages/child-profile/index.ts","apps/miniprogram/pages/child-profile/index.wxml","apps/miniprogram/pages/child-profile/index.wxss","apps/miniprogram/pages/child-profile/observe-name.ts","tests/child-profile/component.test.mjs"],"operations":["GET /api/v1/service-entry","POST /api/v1/auth/wechat","GET /api/v1/me","GET /api/v1/families/current","POST /api/v1/auth/logout","GET /api/v1/compliance/profile","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/return-summary","GET /api/v1/cases/{id}/referrals","GET /api/v1/plans/{id}","GET /api/v1/cases/{id}/tasks","GET /api/v1/cases/{id}/followups","GET /api/v1/cases/{id}/scene","GET /api/v1/cases/{id}/scene/nodes/{nodeCode}","GET /api/v1/cases/{id}/problem-formulations/current","GET /api/v1/cases/{id}/digital-use/contract/current/versions","GET /api/v1/compliance/notices","GET /api/v1/consents","POST /api/v1/compliance/guardian-consents/requests","POST /api/v1/compliance/guardian-consents","POST /api/v1/families/{id}/members","PATCH /api/v1/families/{id}/members/{personId}","GET /api/v1/families/{id}/own-observed-member-names"],"gaps":[]}
[ADMISSION] {"tasks":["T003"],"paths":["apps/miniprogram/pages/family-establishment/index.json","apps/miniprogram/pages/family-establishment/index.ts","apps/miniprogram/pages/family-establishment/index.wxml","tests/family-establishment/component.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","POST /api/v1/families"],"gaps":[]}

## Verification Plan

在锁定 Node/Bun 上运行类型检查、`tests/fe-002/ordinary-entry.test.mjs`；实施后从实际受审父运行 `verify-all` 和远端治理。根入口用既有全仓合同 freshness。正反验证应覆盖真实注册页面、公开限制、受信宿主拒绝、一次换票、家态 200/404/409、迟到、过期和退出。回放只用合成身份，目标微信与视觉分开记录。

运行新增登记的原定向 Vitest，并在已签且组合的正常 App 执行现有 verify-all，由实施候选绑定为实跑证据。保持原任务、已有脚本与断言。

## STOP Conditions

正式开发依独立 Audit 1、有效路径登记及实际授权。正式目标使用前须有获准宿主、HTTPS、微信会话和适用准入。原公众开放和资料用途不从本组技术证据推导。

## T107 · 独立最薄宿主配套计划

真实前端正式基线 4a355834a2335637bca51510948da641ed29914f/tree81e41e9090b9565644e0ff9f3c37f18ed18ecc96；现真实发布生成源 BE 6aee1a938cde794a29f2da99aae928113524e94b JSON blob78b5f5be5ef312dec93df3204b69a33edc53fe9c、d.ts d87a93adb4c29132c57689ae9cf4a6ce17dee788。没有新增/修改共享合同。FE016原五件初始候选6f3b1aabe137488d90d322958c67ad98690d2304/tree4b4b4875ca8d3f4eb53cfc5d4a063d10c70c2383/sole4a355，已真实物化的 libfile_3324e55b22348191beb928a03c1075fe SHA2793292cf50d2fd1d5bd27f3169d8894f66dd2de3138e79105db76896caf60fd，内含确切初始计划与真旧gap。该原 FE016 方案明确禁止写本宿主，实际独立A1/最终计划由原owner单独负责，本席只在当前自己真正独立A1之后施工，不先声称该初始未签计划已接受。

此次实施净路径只允许以下两条已在 original ALLOW、ADMISSION 及实际 implementation ownership 登记为 FE002（现均另共有 FE018 等、不得拓展其余业务）。T107 的 task evidence files 仅实际两条；除 tasks.md 仅 T107完成标记、原 .specify/change-binding.json 和 .specify/task-evidence.json 中对应必要记录外，不允许改其他路径。原组 T001/T002/T005 的 tasks/path/operations 全存，仅增本次新T107，无新增 owner/路径群/合同/权限；原T003/T004/旧签任务语义不变。只有这两路径及宿主失效回调接线被本轮批准，不能借较宽既有组写其它宿主、模板/样式或业务。
- apps/miniprogram/pages/family-entry/index.ts：原 FamilyReviewComponent interface（原 :98 附近）增加独立可选 bindSessionExpiry(expire:()=>void)；现 render callback 的既有 configure 同位（原 :783）捕获该次 runtimeEntry，实际持有当前组件并仍用原三参数 configure(transport,context,locator)，紧随按当前唯一上下文绑定。通知回调只在本次 render sequence 与现 viewSequence 仍一致（原 render 每次 ++this.viewSequence；换Case/导航/退出/隐藏均收回原回调）时调用已有 expireClosureSession(context, capturedRuntimeEntry)，由其既有精确 context、runtime handoff 和真实宿主 currentFamilyEntryHost().readFamilyEntry() 比较保护当前 session。不得跨过原 Guard 提前清别人的会话、不新增请求/登录许可、路由或持久缓存。Safety 与 focus 分支原顺序保持，现 absent/不支持 optional callback 的旧组件契约可照常 configure，不引第4参数。FE016组件负责只有仍活跃的自身 Binding/owner 与当前真实401才调用，并在回调前清旧/停止复用。原非401不由宿主猜状态。如果上下游实证另有最小必需接线，从真实缺口另经批准，不能用猜测改更大范围。
- tests/family-entry/lifecycle.test.mjs：新增现有真实 Page、entry-screen 与普通真实宿主 handoff 的定向集成回调测试；用受控合成 child callback seam 检查精确原三参、普通同次失效立即退出并将原批准登录交回，迟到旧 Case/render/旧账户 callback 不影响新 session，同一 context/Case 以当前 render hook 使用，restricted/缺 reentryApproval 不产生许可；不改原断言及宿主其它测试。完整组合真实组件的401/非401/前后端验证由原 FE016实际代码/同案桥断言，本席不把 mock seam 的测试数或其旧gap当成新产品真实运行。

实际 T107 联合门：独立A1核本五件、真实被授权host/旧owner与原契约。两位执行者独占不同路径；FE016计划生效且其三业务源码经过独立编审后才以真实私有父正常组合两套产品。针对原缺口真实普通 PG18.6/NOBYPASSRLS/TCP 同案：家长正常冷登录→原主案真实可见转介；服务端实际 logout204 后在客户端表面到期前刷新（原401来自真实服务器），组件清旧并触发本宿主回调，真实当前普通 host token 被撤回、显示原获准重登录手势；用户明确再次登录并通过当前合法本人案读取同一授权转介，不注入旧ID/令牌或隐私；零转介写。测试应包含同案重登与原迟到/非401/Safety负例、正式 old token 不能再用于组件。保留原 FE016 实施与有限 audited 旧1/1（旧缺口，非新通过）；不重复已证旧PG。若实际一条单元测试仅 seam，不冒当前完整UI PASS。最终两owner按真实新父和正式已接受合同分别遵守 scope、独审与组合业务 multi-slice 绑定（若一次产品PR，FE002只本T107、FE016只其T103，两份 proof files 严格不重叠），正式独A2/真实六CI/唯一窗口后再合后CI，未生效不给正式验收。

与 U03 已独审私有 c2d7c4a5e8e551f6a8abb9f8615a79a24a444d25/treea43121e989b04fa35d8f6fdea4b2d886673bd486 有两个已注册文件重合但功能不同：U03只在 family-entry 的“我的”child-profile configure hunk接会话过期，及原 lifecycle 尾部独立测试；U19 在原详情/Safety 的 family-referrals configure 独立 hunk，无逻辑交叉。分开私有开发，不将旧 U03 candidate 伪作现正式基线。以后共同父真实重绑时保持两个实际 hunk 与两个独立测试逐字，若附加测试同尾部的文本冲突只调整附录顺序而不重写任何现有断言/原授权；原U03 T006 不改、不重开，此T107 避免复用旧T007真机标签亦避免同号。共享 P 五件各自新实际父由独立签者按已冻结范围合法合并/rebind，既有任务均保留、不能双写。此配套不触及敏感发行、实际设备、账号、真微信、AppID、旧被拒活动、生产或 Main。

## T006 限定技术规划与依赖

唯一业务责任 FE-002；最低现有改动范围仅如下六条（均已在本 slice 的现存 ALLOW 和归属中，不新增 registry 或整个目录归属）：

- apps/miniprogram/pages/child-profile/observe-name.ts：保留旧暖态 recordObservedChildName 的原200、原源及幂等；新增独立严格 GET/条件PATCH 适配函数及最小类型；只用最终真实发布的生成类型与 FE-001 transport，不复制 schema、不使用 any/绕类型/直接 wx.request。
- apps/miniprogram/pages/child-profile/index.ts、index.wxml：显式独立恢复入口、状态/载入世代、可辨条目/明确分页、选择/输入与一次提交、当前401、同键未知与回读状态。新状态不写旧 attempts、不产生原建档 receipt/childprofilecreated，不接邀请/身份绑定，不把读回旧person当刚建档。离开、清屏、换人、更换当前绑定、运行态请求取消时回收页面投影、待提交与可见授权；仅内存，无新持久化。不要传入跨家庭、其他资料、不显示原ID。列表以服务端合法分页原排序点为准，逐页主动；不得从未获准/不可核实的尾页推断全部为空或完整，当重复/下一页未知/游标异常及无法辨认时不允许写。完整可辨的可见项目仍须条件写校验，不能推断家庭完整性。显示回执成功且再读确实核实新记录时，仅呈现新核实称呼及其原录入时间（可见时间以实际新记录 recordedAt 为准）；新valueId仅内存用于下次强条件写、绝不呈现UUID，若后续不可辨则不允许修改；读回失败显示操作已受理但当前内容无法确认，清旧不乐观补值。输入裁剪/长度与原 observedChildName 规则一致，不重写用户原命令或盲目采用异类回包。
- apps/miniprogram/pages/family-entry/index.ts：仅原「我的」子组件 configure 同位接入现有可选 OwnSectionComponent.bindSessionExpiry，捕捉本次 context 与 runtimeEntry，回调复用 expireClosureSession (原 L532–541)，真实宿主两个身份及 readFamilyEntry 等价核验保持。当前 b204 L723 child-profile 仅 configure，缺本事件，故不能以面板显示 unavailable 代替原会话失效。只用该最小合法共享接线，不写其它业务、共享模板或 App 根路径。
- tests/child-profile/component.test.mjs、tests/family-entry/lifecycle.test.mjs：原归属、原 WXML+现宿主实例，新增明确正反 UI 请求、分页/同键/失败和真实清会话断言；既有各任务/退出原断言不改变。不新增全套代码或根测试包，不改生成/共享/校验门禁。若实际独审发现必要的新路径，必须另报，不擅加。

本 T006 实施与验收限量：原 admission group 合并只为满足共同路径非重叠校验，不扩大本轮权限。开发者和独立审计二必须实际逐条对比本轮真实父：产品和测试净改只能在上述六个精确文件内，T006 的 .specify/task-evidence.json 中 proof.files 也只能列这些实际改动文件；除 tasks.md 仅 T006 完成标记、.specify/change-binding.json、.specify/task-evidence.json 两份具体必要交付登记外不得顺带改其他文件。新增业务请求仅上述 GET 与原 PATCH 的强CAS分支（原宿主批准的登录/退出与原暖态既有请求保持，不新增其它业务操作）；验证可见文本中无任何原始 personId/valueId UUID。任何额外路径或操作必须重新获授权及独立规划审，不借合并组走宽准入。

真实冻结来源：BE 001 R2 (libfile_1cfe70b081b08191861b932ac0902ca2; SHA256 4df849e84c8ee5b390e5fbdbeb4bd0716c6655b130a5f96b87f1716a77212520)，独立A1 PASS (libfile_c24479e1cb948191a6ebfda936b68c69; f3cba4334a111c97bc2a07d9a84022d5c6245413d61a41878226301fcb7c3def)。现私有计划基线 FE b204d99fb995a3e6355662968408631e3238aa43 / tree9112138f78e1daa2159bce67117a486ee4436230，旧正式生成来源 BE efa8b919bace1b7b29ad84076d561218b0b19ed8 仍不包含此能力。增加显式 local GAP 并仅为路径不重叠、共同宿主接线的既有规则合并 002 的 T001/T002/T005 与 T004 两个 admission group，成员/原旧操作集合完整不删，旧任务勾选/原请求功能保持，T003 独立。只有实际新合同已发布并由 FE-001 合法严格同步、当前真实父确认后，才将该 GAP 替换为真实 [CONTRACT] GET /api/v1/families/{id}/own-observed-member-names 及同组真实新操作；移除此唯一阻断，并重新绑定五份工件给独立原签者，不冒旧pin已新鲜。原 PATCH 已登记，其真实新条件分支依据最终准确生成/校验；不能借原声明直接跳过新验证。

共享 FE001 唯一 writer 负责实际按新生成的 no-store（GET 与窄204）、条件 tag/严格原单值、空body及200/204条件区分：显式冷请求拒200，暖态拒204，畸形 If-Match 不落裸写。FE002 无权改 shared/contract/status/生成器/CI。私有实施也必须实际 BE 源+A2 与对应经独审的共享候选（不能自造 GET/204 或假回执）及本FE002 fresh A1 后才开始；如果只在私有真实共享组合实施，单独在其真实新父等价解除GAP并获独立签者真实核准，不能冒充正式。正式提交前 BE 实际 post6 与共享正式同步及 post6、本 FE 真新父等价规划签和使用者代码新独审、正式 exact CI 必须全部成立。

验证：锁定 Node26.13/Bun1.4.4，原定向两套真实源单测、root tsc、git 实际 GOVERNANCE_BASE/contract及项目正式CI；后端原有真实证据继承。新独立同案真 ordinary PG18.6/nonBYPASSRLS/TCP 桥：服务端合成成人创建家庭、实际第一客户端现原合法14–17建档+暖态补本人称呼，logout204+旧token401，第二全新进程仅实际后端桥要求的 baseURL+synthetic login code（此处不预设其字段名），不输入旧personId/name/receipt/token/幂等键；新 child-profile 从真实普通入口真实GET获取原记录→用户选择/编辑→强tag/key真实PATCH204空body/no-store→真实再GET得到新valueId，与父fixture独立物理断言原旧值superseded、新本人单记录、一次审计；再一次冷登入找回新仍有效值。真实失权/外户/他人新源/条件变化由真实后端或隔离fixture建立后走同 consumer 观察不显示、不误写；服务器真实 trace 约束冷读0业务写、唯一明确写及重试同键、409无再次写；原后端竞态/异常旧证可继承，不重复全套PG。新UI不只测试裸HTTP，也要跑真实宿主/组件/模板绑定，不能称作真实微信/真机验收。私有旧断点 1/1 已完成并持久，不重跑。任何新权限、未证明读取、失效但旧值可见、错误响应分支、缺A1/生成/正式门禁或源归属冲突必须 STOP。不得新建或修改试点/设备/真实账号或发行；仅已授权普通合成，不触生产/Main。

2026-12-27 当前限定私有组合重绑：真实共享经独立A2 PASS 的 60c6bc4b4014a2bd8a5da452cafd2a19c9f8007a / tree0c8482ffe81fbb75c6189fe308dc93c4e8fcf511，源包 libfile_8c15fbae13508191ac7775baf670bff2 SHA a8075b5e020a1fa79ae028fde97700a01f1bcbe39484828f053dbdfac26cb52c；已实际恢复，精确私有 pin 7b54ca365e3ef6d11302cc885307aec26f566e3e 双生成 JSON aaaa7c0121b9af4ad0150ad2e9df4927f8659278、d.ts49fc3187e760f9b23b98de6c234bafa61ebc2282（不称正式生效）。新真实共享契约要求条件 PATCH 的第四个本地参数 {ownObservedMemberName:true}，不能放入第三参 options/HTTP、不能使用三参暖态/裸写或以断言绕类型。真实词义、显示、六路径和本次证据要求一字不改变。上述旧pin的GAP在此真实私有父仅因实际contract存在已替换为同一GET/ADMISSION项，正式发布仍待真实两端合后受理及再签；后端具体实际运行证据按最新同源精确HEAD核验后绑定，不把c870旧代码称为新同源。独立签者核此最薄等价变化后才实施。

2026-12-27 新的私有组合 (unsigned rebind for later actual-parent review): FE b7530c7b0c7db5fed356eafdba7b724c16b3af67/treec337c5a42b6990fb9e2964abcd7f0db6d2e18450 is accepted after #195 own 52099574814; the audited independent shared overlay b9bc7932757a18c91a42f819402872c08ba129dc/treea598328e4baeb7e07cb216574fbe794c00c8d842 sole b753 (libfile_b09170b539e8819191d4dd996b2c52aa, SHA051918ac085fd0d497f0bebfde1b861e4b0f773e56364195fff1741643d45ac3; independent A2 libfile_4d9f27eb087c8191bb0a5858e341d14e) is bound to private BE e3d63a2d4705271173364c8cff0670c473687638/tree0e6282c5bbce7fb83a56a5845c0a06316e730f04, generated JSON a877cbb7eb619558d59390808c0294623d3b6823 and d.ts91e1fc368bab713d9a861e49642aa9f4684626b9. Only the previous U03 exact six-product-path candidate is equivalently combined with accepted U19 T107; the T107 completion mark, every prior obligation and original audit record remain unchanged; original U03 T006 is not marked complete here. Shared local ownObservedMemberName:true discriminator, strict original CAS/no-store, authority and all six exact paths are unchanged. Host lifecycle tests preserve both prior appended blocks without editing either. No new authority, broader write or additional source; no private source is represented as official. This unsigned combination is evidence only. Real current accepted post-S parent and independently re-signed actual five-artifact planDigest are still required before official implementation acceptance, with changed-file and actual parent review, binding and formal CI.

## M1 / T108 · 本人冷登后认回自己创建且尚未填称呼的原资料

本次只写 apps/miniprogram/pages/child-profile/index.ts、index.wxml、observe-name.ts 与 tests/child-profile/component.test.mjs；前两项与 FE018 共管，仅 FE002 单写原入口与控件并核既有展示/可访问性边界。本任务只在原 ordinary/T006 组加 ID；组路径、operations、gaps、其余 owner 与 T003 组一律不增。即使组包括更多路径，task evidence 只能覆盖上面本任务实际改动，任务标记与治理绑定遵循原制。取实际同步 f0e4c771 的生成 type；T025 的真实 transport 实现必须已准入并可用才做正式组合。若同候选组合，逐组独立绑定，按仓库对联合交付的实际准入，不借 FE002 改 Transport 或改家庭/会话宿主。原 FE002 T004 暖建、T006 已名、T107 及 T007/T008 历史范围不动。

1. **进入与辨认。** ordinary 已重登的当前家长主动打开“找回我创建但还没填称呼的资料”；另有原已名编辑与建档。原 familyId、当前本人及 request generation 受原宿主管理，只发 ?view=OWN_CREATED_UNNAMED；该家庭接口不加 case/actor。只收服务端当前允许的本人创建且无本人称呼、未绑定的 14–17 原记录；不借家人名、年龄或家中仅一人推资格。按本人继续操作及原创建回执 after 有界翻页，校核 1–20 行、每页/跨页次序及唯一 personId/creationRef、合法 nextAfter/终页和原世代。未完整不可写。页面以实际展示的创建时间及资料类别供辨认，不暴露内部 ID；所有完整候选中若选项不能由所示内容可靠区分（含跨页同一显示时间），不允冒选。不可用只说明当前没法核对；即使只有一行也不预选或默认为最新。
2. **条件写。** 本人明确选中、明确填写并确认才 PATCH 所选 personId，唯一强 If-Match: "created-<creationRef>"、独立键、原 ownObservedMemberName:true 本地选项、单项 DISPLAY_NAME/GUARDIAN_OBSERVATION。未选/取消/凭据失效零写。与原有名 "ppv-<valueId>"、暖无条件 200 不混；creationRef 不是 valueId，不伪造/补建记录，不新建人、授权、邀请或案。
3. **分开提交与核实。** 空 204/private,no-store 后，在仍有效的本人/家/请求上下文另发无 view 已名 GET；用该分支 personId 游标翻页，核所选同一 personId、本人来源、提交值、实际 valueId/recordedAt，再显示已核对；同名他人、历史名、本地输入、仅第一页都不算证据。若读失败/无精确匹配，保“已提交，暂未核对到结果”，允许本人再读而非再写；不要把 204 解释为含新称呼。
4. **竞争与退出。** 从 UI 真实触发防双击、双窗版本冲突、提交后未知、离页/换家/切人/撤权及晚回；当前 401 沿原生命周期，晚到旧 401 零影响；403/409/422/503 不伪为过期。409 清旧选择、由本人重读，不换键重写；仅原支持的未知情况及原有效上下文允许本人按原完整请求及同一键重试。离开/失权清表单与记录，不恢复旧私有态。
5. **验收层次。** 锁定 Node/TypeScript；Vitest 用现有 component.test.mjs 实际注册的原页面/组件及 WXML 控件：冷/暖、有名/未名、不可辨/后页/同名、竞态等逐条。联调另以合成同一家长/家/原案两份本人创建记录，从正常宿主进入，完整分页，选一份非默认记录，真实 PATCH/204 后另读同人同值，实际登出再登录回到同案，前后查另一原记录、资料数、案件数、既有同意均无额外改动。低龄/用途不符/非原创建人无越权；合法实名、孩子参与和开放状态仍是原界。前端组件、真实 TCP＋普通 PG 与微信真机/生产分开报告；不重签旧真机或要求真实家庭。无真实依赖只停未核动作，提供原安全返回；不扩大 UI/资料访问。

实施候选在锁定环境跑 bun run typecheck、现有 Vitest 定向 tests/child-profile/component.test.mjs，并在真实共同宿主复核 tests/family-entry/lifecycle.test.mjs 的相关回归；四案同案联调另存实际普通 PG 与界面操作证据。本规划不宣称这些实施测试已完成。
