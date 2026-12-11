# Plan · 本人资料与获准的监护同意撤回

## Upstream Traceability

见 [Spec](spec.md) 及既有正式源。

## Constitution Check

复用 FE-001 Transport。当前受众、角色和每次业务职责以正式服务为准。路径仅登记本组实际组件和验证。

## Scope Contract

Mode B 与撤回共用已经登记的 guardian-consent 组件、已校验告知和正式根测试，不增加路径。写的最小范围由 `2a779b7` 的 `consent.ts`、`index.ts`、`index.wxml`、`tests/guardian-consent/consent.test.mjs` 给出。当前本人必须是管理者且能辨认同一孩子。首次建档不在该四文件的任务。

复用 `5af1d83` 的 parent-data-rights、guardian-consent 两个组件和纯 reader。保留 `020a7ca` 的记录范围、版本显示及 `4ec5a02` 的多成员辨认限制。把普通撤回接到作为真实受众依据的当前同意管理响应，保留由服务端裁定操作权限。普通宿主只交已有可信会话和家庭，现有按钮保持显式阅读和确认。历史返路仍由 FE-014 持有。

共用 App、父级 ordinary 宿主和进展路由由现有接线人维护。共享 command-key 继续消费 FE-007，使用已准入的根测试断言。历史测试 fixture 如只存在于稳定整合，复用其适用的合成输入后放入本组测试。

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
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.json
[FORBID] apps/miniprogram/family-entry-host.ts
[FORBID] apps/miniprogram/pages/family-entry/
[FORBID] apps/miniprogram/pages/current-problem/
[FORBID] apps/miniprogram/pages/action-feedback/
[FORBID] apps/miniprogram/transport/
[FORBID] packages/generated/
[FORBID] .github/
[FORBID] apps/miniprogram/pages/child-profile/
[FORBID] apps/miniprogram/pages/case-history/

[ADMISSION] {"tasks":["T101","T102","T103"],"paths":["apps/miniprogram/pages/parent-data-rights/index.json","apps/miniprogram/pages/parent-data-rights/index.ts","apps/miniprogram/pages/parent-data-rights/index.wxml","apps/miniprogram/pages/parent-data-rights/index.wxss","apps/miniprogram/pages/parent-data-rights/reader.ts","apps/miniprogram/pages/guardian-consent/index.json","apps/miniprogram/pages/guardian-consent/index.ts","apps/miniprogram/pages/guardian-consent/index.wxml","apps/miniprogram/pages/guardian-consent/index.wxss","apps/miniprogram/pages/guardian-consent/notice-hash.ts","apps/miniprogram/pages/guardian-consent/consent.ts","tests/parent-data-rights/panel.test.mjs","tests/guardian-consent/consent.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/service-entry","PATCH /api/v1/families/{id}/members/{personId}","GET /api/v1/compliance/notices","GET /api/v1/consents","POST /api/v1/consents/{id}/revoke","POST /api/v1/compliance/guardian-consents/requests","POST /api/v1/compliance/guardian-consents"],"gaps":[]}

## Verification Plan

沿获准普通宿主实走本人资料、本人称呼发起和同版回读；监护明确撤回验证至少单一可辨、专项只读、多成员不辨、首读到确认之间记录变化、服务拒绝和读回失败。用同一套实际组件及项目当前已发布合同。

使用锁定 Node/Bun 运行本组定向、verify-all 和认证远端治理。独立 Audit 2 与目标渠道验收绑定最终实施候选。

## STOP Conditions

实际受众、具体业务权限或精确数据不足时只停对应动作，保留其他可用读取。正式实现按冻结复核、已有 Owner 开发授权和生效 Ownership。获准部署、微信与视觉按各自验收。
