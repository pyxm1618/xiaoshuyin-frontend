# Plan · FE-012 双方签署、约定回读与修订

## Upstream Traceability

从 [Spec](spec.md) 和原五件的已发布范围续接。采用正式生成合同和当前前端的已审普通入口。

## Constitution Check

复用 FE-001 Transport。授权、生命周期、内容可披露和允许动作以服务端为准。应用页只显示当前受众实际获准的必要数据，主体或授权变化时清理旧投影与晚到结果。

## Scope Contract

FE-003 普通进展保留父级入口，FE-010 邀请页及孩子组件壳保留受众和参与，FE-011 保留准备页与工具。FE-012 持有家长引导外的合约职责、首稿写逻辑、孩子约定逻辑和根测试。父级先重验活动定位，再沿原有 configure/clear 或原生命名事件接线。

复用现有 phone-contract 组件、first-draft.ts、phone-agreement.ts 和两项真实根测试。沿当前本人、同家与同案，首稿来源必须是 FE-011 自己的准备产物和模板。草稿保存与可编辑项、签署和正式生效分开解释。

并列 GET 取两个真实槽位和独立执行状态。家长明确签署时重读所选版和本人一方，孩子从 FE-010 独立本人参与和 #410 当次授权版获取同案确认上下文。全部写入重核版本、角色、风险与撤权，真实回执和最终再读支撑用户反馈。角色、条款、Case、版本变化使旧企图停在如实可见状态。

FAQ 按正式当前批准文本及同一生效版读取。监督帮助先读并列版和该目标的 A4006 合法可达状态，再交 FE-011；回返精确同版。执行资格 BLOCKED 时不呈现执行已可用，适用的只读内容以服务决定。暂不签通过真实 A4010 导航或同案的已获准联盟入口返回。A4012 的 REVISE / REVIEW 仅向服务允许的当前成人与准确版开放。

[ALLOW] apps/miniprogram/pages/phone-contract/editor.ts
[ALLOW] apps/miniprogram/pages/phone-contract/faq.ts
[ALLOW] apps/miniprogram/pages/phone-contract/index.json
[ALLOW] apps/miniprogram/pages/phone-contract/index.ts
[ALLOW] apps/miniprogram/pages/phone-contract/index.wxml
[ALLOW] apps/miniprogram/pages/phone-contract/index.wxss
[ALLOW] apps/miniprogram/pages/phone-contract/reader.ts
[ALLOW] apps/miniprogram/pages/phone-contract/terms.ts
[ALLOW] apps/miniprogram/pages/participation/phone-agreement.ts
[ALLOW] apps/miniprogram/pages/phone-contract-preparation/first-draft.ts
[ALLOW] tests/phone-contract/reader.test.mjs
[ALLOW] tests/participation/return.test.mjs
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.json
[FORBID] apps/miniprogram/family-entry-host.ts
[FORBID] apps/miniprogram/pages/family-entry/
[FORBID] apps/miniprogram/pages/current-problem/
[FORBID] apps/miniprogram/pages/action-feedback/
[FORBID] apps/miniprogram/transport/
[FORBID] packages/generated/
[FORBID] .github/
[ADMISSION] {"tasks":["T101","T102","T103"],"paths":["apps/miniprogram/pages/phone-contract/editor.ts","apps/miniprogram/pages/phone-contract/faq.ts","apps/miniprogram/pages/phone-contract/index.json","apps/miniprogram/pages/phone-contract/index.ts","apps/miniprogram/pages/phone-contract/index.wxml","apps/miniprogram/pages/phone-contract/index.wxss","apps/miniprogram/pages/phone-contract/reader.ts","apps/miniprogram/pages/phone-contract/terms.ts","apps/miniprogram/pages/participation/phone-agreement.ts","apps/miniprogram/pages/phone-contract-preparation/first-draft.ts","tests/phone-contract/reader.test.mjs","tests/participation/return.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/participations/{id}","GET /api/v1/cases/{id}/scene","GET /api/v1/cases/{id}/scene/nodes/{nodeCode}","POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses","GET /api/v1/cases/{id}/digital-use/contract/template","GET /api/v1/cases/{id}/digital-use/contract/current/versions","POST /api/v1/cases/{id}/digital-use/contract/drafts","PATCH /api/v1/cases/{id}/digital-use/contract/drafts/{version}","POST /api/v1/cases/{id}/digital-use/contract/{version}/confirm","GET /api/v1/cases/{id}/digital-use/contract/faq","POST /api/v1/cases/{id}/digital-use/contract/{version}/review","POST /api/v1/cases/{id}/digital-use/contract/{version}/revise"],"gaps":[]}

## Verification Plan

同一授权合成家庭两个独立角色运行真实原生组件及严格请求断言。两种签名先后交叉验证 v1 和 v2 的分别可见、旧键回复，当前服务决定切版，撤权后收起内容与操作。发布前另验真实 HTTPS、目标微信及已批准视觉。 根测试复用 `735b78e` 的真实断言。测试只使用既有允许的共用输入，原组合 fixture 若依赖未入基线的路由，取其最小合成输入并接到当前受审 Transport，保留原验证的所有关键断言。使用锁定 Node/Bun 运行定向测试、`verify-all` 和正式远端治理。

## STOP Conditions

正式开发和发布沿用独立 Audit 1、有效 Ownership、Owner 和各自的真实验收。共享入口由其现有负责人接线与验证。适用的资格、批准内容或服务投影无法确认时，停在该用户动作的现行合法状态。
