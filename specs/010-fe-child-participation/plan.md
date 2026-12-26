# Plan · FE-010 家长邀请与孩子自主参与

## Upstream Traceability

从 [Spec](spec.md) 和原五件的已发布范围续接。采用正式生成合同和当前前端的已审普通入口。

## Constitution Check

复用 FE-001 Transport。授权、生命周期、内容可披露和允许动作以服务端为准。应用页只显示当前受众实际获准的必要数据，主体或授权变化时清理旧投影与晚到结果。

## Scope Contract

消费 FE-002 普通宿主与 FE-003 已验的当前案定位，复用现有孩子建档完成回执。FE-002 负责 App 的邀请页注册、实际微信分享入口和原家长宿主，FE-003 负责进展父级只读定位。本文五件和所有权只登记各自组件和根测试。现场面板与孩子壳子由本线一次挂接。孩子约定的条款与签名逻辑由 FE-012 的 phone-agreement 提供，本线只复用其既有视图和手势接缝。

以明确同案、本人会话和真实的已选 Person 传入 configure/clear。复用已过测试的 parent-invite、binding-confirmation、participation-invite、participation 与二维码现场材料模块。保留能投递的既有中性分享图和不含私人正文的分享卡，邀请令牌仅用于原入口。

现普通发行宿主没有 bindingConfirmation 生产者。接回真实普通入口时，以成人本人、当前同家、经可信流程明确识别的目标及 listPendingBindings 的当前结论控制现场面板。pending 仅说明获准有可处理项，正确操作必须使用孩子现场提供并经服务验证的 challenge 选择确切 attempt。显示前和提交前重验相同作用域，确认需要本人核对材料、对象和辨认，拒绝走真实拒绝请求。失效或失败收起，不用名单位置补选，不自动补发。

孩子沿真实链接进入本人的受限会话，重新读取同案参与并核对身份后开放本人决定。私答先说明用途、可见范围和可跳过，再由本人提交；跟踪同一意图，不把其他角色的读回或回执写成已经看过私答。退出、撤权、换案、暂离及原结果迟到均收起受众数据。

T105 复用 FE-002 已获准的普通微信登录、有效期和退出账号操作。比较登录回执和 `/me` 的同一有效 Account/Person，且服务端 Profile 为 `MINOR_14_17`、`minorMode=true` 时进入本人受限入口。在任何家庭读取前分流，孩子会话留在当前页内存。四个共享首页文件只负责该分流、装载和清理，由 FE-002 一并复核。T105 复用参与的本人核对和幂等退出。T106 在同一入口接续本人私答，约定按 FE-012 T105 独立接入。

读取当前获准发现结果。唯一标识仍与当前本人 ACTIVE 记录相符才显示退出；空项可显示当前没有可处理记录，多项无法辨认时提示使用确切原邀请入口核对，保留原记录。页面不显示 UUID、次序、Case 信息或其他家庭事实。退出须本人明确确认；提交前复核准确参与和当前授权，保持现有退出端点的幂等条件，未知允许核对而不自动补写。换账号、过期、退出账号和页面离开清理在途结果；回前台重读当前本人数据。

T106 在现有 `active-reentry` 页复用 T104 私答的告知、填写、长度校验、回执验证、重试与清理。仅在普通会话的唯一 ACTIVE 本人详情核实后投影私答入口。打开及各次提交前重读本人唯一参与和本人详情，核对同一 Account/Person、14–17 岁且 minorMode、同一参与 ID、同一 Case 与 ACTIVE。请求只给现有私答 POST 传本人的当前正文与幂等键，服务端仍独立核实用途和处理资格。成功依据匹配身份、案、参与和本次内容的 201 私答回执。未知允许同内容同键显式重试，失权、状态冲突与正式拒绝按实际状态处理。略过、收起、失权、离开和主体切换清除私答输入、待提交意图和迟到投影。离开不触发新写，也不推断已发请求的结果。正文不进入跨会话存储或历史读回。

现有 `recordPrivateReply` 会把 401 与 403/404/409/422 一同投成不可提交。重登私答 POST 的 401 须沿现有会话失效回调退出旧会话，其他业务错误分别沿当前不可提交路径。原 `closePrivateReply` 只做 refresh，ACTIVE 时可能保留 `pendingReply`；重登关闭、略过或放弃未知重试须清除私密内容和键，显式重试只在同会话未离开的同一意图中存在。201 联合响应包含 Goal 责任回执，只接受准确私答回执。在途读写期间若主体或唯一选择变化，应取消该轮投影并丢弃旧回包。

复用签约接线现成的唯一参与复核回调与请求所有者，令回调语义适用本人参与选择。私答使用独立展示状态，保留「略过」及收起动作。普通入口已有 `active-reentry.wxml` 对 `index.wxml` 的模板导入，可将 T104 私答区提为共用模板，保留原邀请文案、绑定事件和显示条件；在重登壳不同时开放退出、签约或外部刷新。私答结束后重新核对当前参与，现有签约读写和待确认重试继续共用互斥边界。

T106 的实现差异限定 `participation/{active-reentry.ts,active-reentry.wxml,index.wxml,screen.ts,private-reply.ts}` 与 `tests/family-entry/child-active-reentry.test.mjs`、`tests/participation/private-reply.test.mjs`。FE-012 已在 #79 获得共用参与壳所有权，待其签约实现进入实际 Main 后重绑、复核接缝和测试，沿用该签约实现。原邀请壳只复用原私答区模板；签约逻辑、首页、路由、Transport、生成合同和 Authority 不在差异中。

[ALLOW] package.json
[ALLOW] bun.lock
[ALLOW] apps/miniprogram/pages/parent-invite/index.json
[ALLOW] apps/miniprogram/pages/parent-invite/index.ts
[ALLOW] apps/miniprogram/pages/parent-invite/index.wxml
[ALLOW] apps/miniprogram/pages/parent-invite/share-card.ts
[ALLOW] apps/miniprogram/pages/parent-invite/share-card.png
[ALLOW] apps/miniprogram/pages/binding-confirmation/commands.ts
[ALLOW] apps/miniprogram/pages/binding-confirmation/index.json
[ALLOW] apps/miniprogram/pages/binding-confirmation/index.ts
[ALLOW] apps/miniprogram/pages/binding-confirmation/index.wxml
[ALLOW] apps/miniprogram/pages/participation-invite/index.json
[ALLOW] apps/miniprogram/pages/participation-invite/index.ts
[ALLOW] apps/miniprogram/pages/participation-invite/index.wxml
[ALLOW] apps/miniprogram/pages/participation/binding.ts
[ALLOW] apps/miniprogram/pages/participation/index.json
[ALLOW] apps/miniprogram/pages/participation/index.ts
[ALLOW] apps/miniprogram/pages/participation/index.wxml
[ALLOW] apps/miniprogram/pages/participation/index.wxss
[ALLOW] apps/miniprogram/pages/participation/pairing-qr.ts
[ALLOW] apps/miniprogram/pages/participation/private-reply.ts
[ALLOW] apps/miniprogram/pages/participation/screen.ts
[ALLOW] apps/miniprogram/pages/participation/active-reentry.json
[ALLOW] apps/miniprogram/pages/participation/active-reentry.ts
[ALLOW] apps/miniprogram/pages/participation/active-reentry.wxml
[ALLOW] apps/miniprogram/pages/identity-pairing/material.ts
[ALLOW] apps/miniprogram/pages/family-entry/index.json
[ALLOW] apps/miniprogram/pages/family-entry/index.ts
[ALLOW] apps/miniprogram/pages/family-entry/index.wxml
[ALLOW] apps/miniprogram/pages/family-entry/session.ts
[ALLOW] tests/binding-confirmation/component.test.mjs
[ALLOW] tests/family-entry/child-active-reentry.test.mjs
[ALLOW] tests/parent-invite/component.test.mjs
[ALLOW] tests/participation/binding.test.mjs
[ALLOW] tests/participation/invite-page.test.mjs
[ALLOW] tests/participation/participation.test.mjs
[ALLOW] tests/participation/private-reply.test.mjs
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.json
[FORBID] apps/miniprogram/family-entry-host.ts
[FORBID] apps/miniprogram/pages/family-entry/entry-screen.ts
[FORBID] apps/miniprogram/pages/family-entry/journey.ts
[FORBID] apps/miniprogram/pages/current-problem/
[FORBID] apps/miniprogram/pages/action-feedback/
[FORBID] apps/miniprogram/transport/
[FORBID] packages/generated/
[FORBID] .github/
[ADMISSION] {"tasks":["T101","T102","T103","T104","T105","T106","T107"],"paths":["apps/miniprogram/pages/parent-invite/index.json","apps/miniprogram/pages/parent-invite/index.ts","apps/miniprogram/pages/parent-invite/index.wxml","apps/miniprogram/pages/parent-invite/share-card.ts","apps/miniprogram/pages/parent-invite/share-card.png","apps/miniprogram/pages/binding-confirmation/commands.ts","apps/miniprogram/pages/binding-confirmation/index.json","apps/miniprogram/pages/binding-confirmation/index.ts","apps/miniprogram/pages/binding-confirmation/index.wxml","apps/miniprogram/pages/participation-invite/index.json","apps/miniprogram/pages/participation-invite/index.ts","apps/miniprogram/pages/participation-invite/index.wxml","apps/miniprogram/pages/participation/binding.ts","apps/miniprogram/pages/participation/index.json","apps/miniprogram/pages/participation/index.ts","apps/miniprogram/pages/participation/index.wxml","apps/miniprogram/pages/participation/index.wxss","apps/miniprogram/pages/participation/pairing-qr.ts","apps/miniprogram/pages/participation/private-reply.ts","apps/miniprogram/pages/participation/screen.ts","apps/miniprogram/pages/participation/active-reentry.json","apps/miniprogram/pages/participation/active-reentry.ts","apps/miniprogram/pages/participation/active-reentry.wxml","apps/miniprogram/pages/identity-pairing/material.ts","apps/miniprogram/pages/family-entry/index.json","apps/miniprogram/pages/family-entry/index.ts","apps/miniprogram/pages/family-entry/index.wxml","apps/miniprogram/pages/family-entry/session.ts","tests/binding-confirmation/component.test.mjs","tests/family-entry/child-active-reentry.test.mjs","tests/parent-invite/component.test.mjs","tests/participation/binding.test.mjs","tests/participation/invite-page.test.mjs","tests/participation/participation.test.mjs","tests/participation/private-reply.test.mjs","package.json","bun.lock"],"operations":["GET /api/v1/me","GET /api/v1/service-entry","POST /api/v1/auth/wechat","POST /api/v1/auth/logout","GET /api/v1/families/current","GET /api/v1/cases","POST /api/v1/families/{id}/members","POST /api/v1/cases/{id}/participation-invites","GET /api/v1/participation-invites/{token}","POST /api/v1/participation-invites/{token}/accept","GET /api/v1/participations/self/active","GET /api/v1/participations/{id}","POST /api/v1/participations/{id}/decline","POST /api/v1/participations/{id}/withdraw","POST /api/v1/participations/{id}/responses","POST /api/v1/identity-bindings/bootstrap","POST /api/v1/identity-bindings/candidate-decision","GET /api/v1/identity-bindings/status","POST /api/v1/identity-bindings/session","GET /api/v1/identity-bindings/pending","POST /api/v1/identity-bindings/pairing-decision","GET /api/v1/cases/{id}/digital-use/contract/current/versions","POST /api/v1/cases/{id}/digital-use/contract/{version}/confirm"],"gaps":[]}

## Verification Plan

沿真实普通登录至进展、建档来源、发送、孩子打开链接和两部设备同一现场核对。在开发阶段先沿根测试的原生事件与合成服务响应验证，再以获准的实际环境和两部微信设备验同样路径。按身份、对象、Case、期限和作用域的负例验证旧投影清理。 根测试复用 `735b78e` 的真实断言。测试只使用既有允许的共用输入，原组合 fixture 若依赖未入基线的路由，取其最小合成输入并接到当前受审 Transport，保留原验证的所有关键断言。使用锁定 Node/Bun 运行定向测试、`verify-all` 和正式远端治理。

T105 用原生普通登录入口复演重登、本人明确退出和准确回执，另覆盖空项、多项、取消、重复确认、服务拒绝、过期和换号时的晚到回包。核对孩子会话零成人家庭/Case 请求、选择受阻时零退出业务写、原邀请/家长入口不回归。微信开发者工具的合成服务复演和获准非生产环境的微信验收分别记录。

T106 定向测试沿 `child-active-reentry.test.mjs` 的 `mount/signIn` 装载真实页面和组件，以严格合成响应补入 responses 路由和可控回包，按实际 WXML 事件覆盖告知、略过、提交、201 匹配、同键显式重试、选择漂移、失权、后台、换号及迟到回包。原邀请 T104、T105 退出和 FE-012 本人签约为相邻回归。以锁定 Node/Bun 运行 `bun x --no-install vitest run tests/family-entry/child-active-reentry.test.mjs tests/participation/private-reply.test.mjs tests/participation/invite-page.test.mjs`，再跑 `bun run typecheck` 与 `bun run verify-all`。真实微信另使用获准环境和 14–17 岁合成账号。视觉还原排除。

## STOP Conditions

正式开发和发布沿用独立 Audit 1、有效 Ownership、Owner 和各自的真实验收。共享入口由其现有负责人接线与验证。适用的资格、批准内容或服务投影无法确认时，停在该用户动作的现行合法状态。

## T107 · 同会话旧邀请不可用后的退出与有限再生成

1. **唯一目标。** 沿当前真实建档回执、原创建回执、成人会话/家庭/案绑定取值，禁止复用名单顺序或另一个孩子。沿现有本人、成年、家庭管理与唯一非安全冻结当前主案守卫；在所有异步边界核对请求所有者及上下文。时间仅阻止投递，不授予任何新能力。
2. **先核对，再选择。** 分享旧卡遇本地截止只拦下旧卡、保留用来核实该回执的最小私有引用，不自动写。明确点核对才发公开令牌 GET。精确 404 + INVITATION_NOT_AVAILABLE 只表明「原邀请不可用」，不得推定原因；有效 PENDING 不作废；错误、超时、异常成功体、错 ID/日期不视为过期。原卡不能转交给新状态或别的目标。确认不可用时清除原 token，只保留本次原参与/目标关联。退出该分支不创建、不触发私有详情核验；沿原宿主 returnToProblem 重验原案与无悬空写入后返回，不跳改孩子资料或 Case；未确认写请求继续原阻断。
3. **只有主动核实可重邀资格时**，用同一成人 bearer 读取既有 GET /api/v1/participations/{id}。仅接受 200、严格资源形态、id/caseId/personId 与本次原始关联相等、state=EXPIRED 且 expiredAt 合法。此 GET 可能按已发表后端合同正常结算一次自然到期；不是新邀请、不是替孩子决定，也不宣称零 DB 写。PENDING/ACTIVE/DECLINED/WITHDRAWN、无权、无事实或字段矛盾不显示重新邀请，不透露原因。对仅想回原评估的家长不必调用此 GET。
4. **新的明确意图。** 独立的「重新生成邀请」手势先复核当前权限、原案及原行确属 EXPIRED。为该意图生成一个与旧创建不同的键；同一意图超时、网络中断或既有可重试 5xx 由家长明确重试同一键/目标，禁止自动重试、盲换键。双击只允许一笔在途。原生产创建接口在事务中决定现时能否再邀。409 PARTICIPATION_ALREADY_EXISTS 不等于生成或授权分享。只有 201 PENDING 且案/人/时间/非空合法新参与 ID 和新短令牌真实相符才进入原分享；不重用原参与/令牌。非确定结果沿原阻断逻辑处理。分享前再次沿原服务核 PENDING；中性卡绝不带旧邀请。
5. **窄文件边界。** 实施仅 `apps/miniprogram/pages/parent-invite/index.ts`、同目录 `index.wxml`、`tests/parent-invite/component.test.mjs`及现有 FE010 共管的 `apps/miniprogram/pages/family-entry/index.ts`（仅为该组件接入既有实际401会话失效回调；明确捕获原context/runtimeEntry，同步退出原会话，晚回不退新号，非401不登出）；WXML 保留 FE-018 既有视觉共管与规范，不改其他宿主或资源。现有 admission 七任务共享原合法基础清单；T107 不使用其它三十余路径的编辑权。原 FE-002/004 真宿主沿现行路径消费组件状态并重新核对 original；除上述单个401接缝外如实测须改宿主，停回规划，不扩大所有权。组件只在内存保留当前实际成功 201 回执的必要关联。判定原链接不可用后清掉旧 token；公开查询使用原规定的路径但不附成人 bearer，不把 token 放入 UI/log/新邀请/分析/持久存储。隐藏、换号、换案、撤权、过期会话、组件销毁终止旧请求；迟到回包不更新新上下文。
6. **先失败再通过。** 先在既有组件用例驱动真实 WXML 事件和原宿主 guard/returnToProblem，从原 201 走完失效→核对→不发并回到原评估；另走原 201→404→严格 EXPIRED→明确重发→新 201→只分享新卡。具体拒绝、竞态和重试义务见 Checklist。固定项目 Node/Bun 运行 `bun x --no-install vitest run tests/parent-invite/component.test.mjs tests/family-entry/current-assessment-choices.test.mjs tests/participation/invite-page.test.mjs`，另复用 BE e607 真实参与测试 fixture 在独立普通角色 PG/loopback HTTP 驱动当前小程序组件：真发旧卡→到期→核对→主动新发→新卡可用，现场独立验证完全不同的新参与 ID、旧行 EXPIRED 只结算一次；不以预传状态或后端自检算作前端联调。再按现行集成分支门禁运行 typecheck/规范治理及六项正式 CI；合成页面/真实 HTTP /真实微信证据分别标记。没有真机实测不能写真实送达。
