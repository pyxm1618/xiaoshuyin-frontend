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

T105 复用 FE-002 已获准的普通微信登录、有效期和退出账号操作。比较登录回执和 `/me` 的同一有效 Account/Person，且服务端 Profile 为 `MINOR_14_17`、`minorMode=true` 时进入本人受限入口。在任何家庭读取前分流，孩子会话留在当前页内存。四个共享首页文件只负责该分流、装载和清理，由 FE-002 一并复核。此入口复用参与的本人核对和幂等退出，仅暴露退出动作，不接原邀请令牌、私答和约定。

读取当前获准发现结果。唯一标识仍与当前本人 ACTIVE 记录相符才显示退出；空项可显示当前没有可处理记录，多项无法辨认时提示使用确切原邀请入口核对，保留原记录。页面不显示 UUID、次序、Case 信息或其他家庭事实。退出须本人明确确认；提交前复核准确参与和当前授权，保持现有退出端点的幂等条件，未知允许核对而不自动补写。换账号、过期、退出账号和页面离开清理在途结果；回前台重读当前本人数据。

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
[ADMISSION] {"tasks":["T101","T102","T103","T104","T105"],"paths":["apps/miniprogram/pages/parent-invite/index.json","apps/miniprogram/pages/parent-invite/index.ts","apps/miniprogram/pages/parent-invite/index.wxml","apps/miniprogram/pages/parent-invite/share-card.ts","apps/miniprogram/pages/parent-invite/share-card.png","apps/miniprogram/pages/binding-confirmation/commands.ts","apps/miniprogram/pages/binding-confirmation/index.json","apps/miniprogram/pages/binding-confirmation/index.ts","apps/miniprogram/pages/binding-confirmation/index.wxml","apps/miniprogram/pages/participation-invite/index.json","apps/miniprogram/pages/participation-invite/index.ts","apps/miniprogram/pages/participation-invite/index.wxml","apps/miniprogram/pages/participation/binding.ts","apps/miniprogram/pages/participation/index.json","apps/miniprogram/pages/participation/index.ts","apps/miniprogram/pages/participation/index.wxml","apps/miniprogram/pages/participation/index.wxss","apps/miniprogram/pages/participation/pairing-qr.ts","apps/miniprogram/pages/participation/private-reply.ts","apps/miniprogram/pages/participation/screen.ts","apps/miniprogram/pages/participation/active-reentry.json","apps/miniprogram/pages/participation/active-reentry.ts","apps/miniprogram/pages/participation/active-reentry.wxml","apps/miniprogram/pages/identity-pairing/material.ts","apps/miniprogram/pages/family-entry/index.json","apps/miniprogram/pages/family-entry/index.ts","apps/miniprogram/pages/family-entry/index.wxml","apps/miniprogram/pages/family-entry/session.ts","tests/binding-confirmation/component.test.mjs","tests/family-entry/child-active-reentry.test.mjs","tests/parent-invite/component.test.mjs","tests/participation/binding.test.mjs","tests/participation/invite-page.test.mjs","tests/participation/participation.test.mjs","tests/participation/private-reply.test.mjs","package.json","bun.lock"],"operations":["GET /api/v1/me","GET /api/v1/service-entry","POST /api/v1/auth/wechat","POST /api/v1/auth/logout","GET /api/v1/families/current","GET /api/v1/cases","POST /api/v1/families/{id}/members","POST /api/v1/cases/{id}/participation-invites","GET /api/v1/participation-invites/{token}","POST /api/v1/participation-invites/{token}/accept","GET /api/v1/participations/self/active","GET /api/v1/participations/{id}","POST /api/v1/participations/{id}/decline","POST /api/v1/participations/{id}/withdraw","POST /api/v1/participations/{id}/responses","POST /api/v1/identity-bindings/bootstrap","POST /api/v1/identity-bindings/candidate-decision","GET /api/v1/identity-bindings/status","POST /api/v1/identity-bindings/session","GET /api/v1/identity-bindings/pending","POST /api/v1/identity-bindings/pairing-decision","GET /api/v1/cases/{id}/digital-use/contract/current/versions","POST /api/v1/cases/{id}/digital-use/contract/{version}/confirm"],"gaps":[]}

## Verification Plan

沿真实普通登录至进展、建档来源、发送、孩子打开链接和两部设备同一现场核对。在开发阶段先沿根测试的原生事件与合成服务响应验证，再以获准的实际环境和两部微信设备验同样路径。按身份、对象、Case、期限和作用域的负例验证旧投影清理。 根测试复用 `735b78e` 的真实断言。测试只使用既有允许的共用输入，原组合 fixture 若依赖未入基线的路由，取其最小合成输入并接到当前受审 Transport，保留原验证的所有关键断言。使用锁定 Node/Bun 运行定向测试、`verify-all` 和正式远端治理。

T105 用原生普通登录入口复演重登、本人明确退出和准确回执，另覆盖空项、多项、取消、重复确认、服务拒绝、过期和换号时的晚到回包。核对孩子会话零成人家庭/Case 请求、选择受阻时零退出业务写、原邀请/家长入口不回归。微信开发者工具的合成服务复演和获准非生产环境的微信验收分别记录。

## STOP Conditions

正式开发和发布沿用独立 Audit 1、有效 Ownership、Owner 和各自的真实验收。共享入口由其现有负责人接线与验证。适用的资格、批准内容或服务投影无法确认时，停在该用户动作的现行合法状态。
