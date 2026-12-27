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
[ADMISSION] {"tasks":["T001","T002","T005","T107"],"paths":["apps/miniprogram/app.ts","apps/miniprogram/app.json","apps/miniprogram/configured-api.ts","apps/miniprogram/family-entry-host.ts","apps/miniprogram/pages/family-entry/index.json","apps/miniprogram/pages/family-entry/index.ts","apps/miniprogram/pages/family-entry/index.wxml","apps/miniprogram/pages/family-entry/session.ts","tests/fe-002/ordinary-entry.test.mjs","apps/miniprogram/pages/family-entry/index.wxss","tests/family-entry/lifecycle.test.mjs","tests/family-entry/fixtures.mjs","apps/miniprogram/pages/bootstrap/index.ts","apps/miniprogram/pages/bootstrap/index.wxml"],"operations":["GET /api/v1/service-entry","POST /api/v1/auth/wechat","GET /api/v1/me","GET /api/v1/families/current","POST /api/v1/auth/logout","GET /api/v1/compliance/profile","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/return-summary","GET /api/v1/cases/{id}/referrals","GET /api/v1/plans/{id}","GET /api/v1/cases/{id}/tasks","GET /api/v1/cases/{id}/followups","GET /api/v1/cases/{id}/scene","GET /api/v1/cases/{id}/scene/nodes/{nodeCode}","GET /api/v1/cases/{id}/problem-formulations/current","GET /api/v1/cases/{id}/digital-use/contract/current/versions"],"gaps":[]}
[ADMISSION] {"tasks":["T003"],"paths":["apps/miniprogram/pages/family-establishment/index.json","apps/miniprogram/pages/family-establishment/index.ts","apps/miniprogram/pages/family-establishment/index.wxml","tests/family-establishment/component.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","POST /api/v1/families"],"gaps":[]}
[ADMISSION] {"tasks":["T004"],"paths":["apps/miniprogram/pages/child-profile/commands.ts","apps/miniprogram/pages/child-profile/index.json","apps/miniprogram/pages/child-profile/index.ts","apps/miniprogram/pages/child-profile/index.wxml","apps/miniprogram/pages/child-profile/index.wxss","apps/miniprogram/pages/child-profile/observe-name.ts","tests/child-profile/component.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/compliance/notices","GET /api/v1/consents","POST /api/v1/compliance/guardian-consents/requests","POST /api/v1/compliance/guardian-consents","POST /api/v1/families/{id}/members","PATCH /api/v1/families/{id}/members/{personId}"],"gaps":[]}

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
