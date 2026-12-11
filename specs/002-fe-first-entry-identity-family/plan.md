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
[ADMISSION] {"tasks":["T001","T002","T005"],"paths":["apps/miniprogram/app.ts","apps/miniprogram/app.json","apps/miniprogram/configured-api.ts","apps/miniprogram/family-entry-host.ts","apps/miniprogram/pages/family-entry/index.json","apps/miniprogram/pages/family-entry/index.ts","apps/miniprogram/pages/family-entry/index.wxml","apps/miniprogram/pages/family-entry/session.ts","tests/fe-002/ordinary-entry.test.mjs","apps/miniprogram/pages/family-entry/index.wxss","tests/family-entry/lifecycle.test.mjs","tests/family-entry/fixtures.mjs","apps/miniprogram/pages/bootstrap/index.ts","apps/miniprogram/pages/bootstrap/index.wxml"],"operations":["GET /api/v1/service-entry","POST /api/v1/auth/wechat","GET /api/v1/me","GET /api/v1/families/current","POST /api/v1/auth/logout","GET /api/v1/compliance/profile","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/return-summary","GET /api/v1/cases/{id}/referrals","GET /api/v1/plans/{id}","GET /api/v1/cases/{id}/tasks","GET /api/v1/cases/{id}/followups","GET /api/v1/cases/{id}/scene","GET /api/v1/cases/{id}/scene/nodes/{nodeCode}","GET /api/v1/cases/{id}/problem-formulations/current","GET /api/v1/cases/{id}/digital-use/contract/current/versions"],"gaps":[]}
[ADMISSION] {"tasks":["T003"],"paths":["apps/miniprogram/pages/family-establishment/index.json","apps/miniprogram/pages/family-establishment/index.ts","apps/miniprogram/pages/family-establishment/index.wxml","tests/family-establishment/component.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","POST /api/v1/families"],"gaps":[]}
[ADMISSION] {"tasks":["T004"],"paths":["apps/miniprogram/pages/child-profile/commands.ts","apps/miniprogram/pages/child-profile/index.json","apps/miniprogram/pages/child-profile/index.ts","apps/miniprogram/pages/child-profile/index.wxml","apps/miniprogram/pages/child-profile/index.wxss","apps/miniprogram/pages/child-profile/observe-name.ts","tests/child-profile/component.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/compliance/notices","GET /api/v1/consents","POST /api/v1/compliance/guardian-consents/requests","POST /api/v1/compliance/guardian-consents","POST /api/v1/families/{id}/members","PATCH /api/v1/families/{id}/members/{personId}"],"gaps":[]}

## Verification Plan

在锁定 Node/Bun 上运行类型检查、`tests/fe-002/ordinary-entry.test.mjs`；实施后从实际受审父运行 `verify-all` 和远端治理。根入口用既有全仓合同 freshness。正反验证应覆盖真实注册页面、公开限制、受信宿主拒绝、一次换票、家态 200/404/409、迟到、过期和退出。回放只用合成身份，目标微信与视觉分开记录。

运行新增登记的原定向 Vitest，并在已签且组合的正常 App 执行现有 verify-all，由实施候选绑定为实跑证据。保持原任务、已有脚本与断言。

## STOP Conditions

正式开发依独立 Audit 1、有效路径登记及实际授权。正式目标使用前须有获准宿主、HTTPS、微信会话和适用准入。原公众开放和资料用途不从本组技术证据推导。
