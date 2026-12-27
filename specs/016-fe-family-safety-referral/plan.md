# Plan · 家庭同案转介读取与本人选择

## Upstream Traceability

见 [Spec](spec.md) 及既有正式源。

## Constitution Check

复用 FE-001 Transport。当前受众、角色和每次业务职责以正式服务为准。路径仅登记本组实际组件和验证。

## Scope Contract

复用稳定 `5af1d83` 的 family-referrals 和原 `420a8f6` 正式生成合同时的复演。当前面板以现行资源称呼和联系信息同时限制接受及拒绝。按 FR-003 和 AS-05 复用该条正式版本、披露事实及现有手势，接受重验现行资源。拒绝也可用获权的记录时间、状态识别失效资源对应的确切条目。遮蔽失效联系方式，歧义时停写。父级仍由 FE-003 交接获准进展或 Safety 的最小同案定位。

共用 App、父级 ordinary 宿主和进展路由由现有接线人维护。共享 command-key 继续消费 FE-007，使用已准入的根测试断言。历史测试 fixture 如只存在于稳定整合，复用其适用的合成输入后放入本组测试。

[ALLOW] apps/miniprogram/pages/family-referrals/index.json
[ALLOW] apps/miniprogram/pages/family-referrals/index.ts
[ALLOW] apps/miniprogram/pages/family-referrals/index.wxml
[ALLOW] apps/miniprogram/pages/family-referrals/index.wxss
[ALLOW] apps/miniprogram/pages/family-referrals/referrals.ts
[ALLOW] tests/family-referrals/component.test.mjs
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.json
[FORBID] apps/miniprogram/family-entry-host.ts
[FORBID] apps/miniprogram/pages/family-entry/
[FORBID] apps/miniprogram/pages/current-problem/
[FORBID] apps/miniprogram/pages/action-feedback/
[FORBID] apps/miniprogram/transport/
[FORBID] packages/generated/
[FORBID] .github/
[FORBID] apps/miniprogram/pages/case-closure/
[FORBID] apps/operations/

[ADMISSION] {"tasks":["T101","T102","T103"],"paths":["apps/miniprogram/pages/family-referrals/index.json","apps/miniprogram/pages/family-referrals/index.ts","apps/miniprogram/pages/family-referrals/index.wxml","apps/miniprogram/pages/family-referrals/index.wxss","apps/miniprogram/pages/family-referrals/referrals.ts","tests/family-referrals/component.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/return-summary","GET /api/v1/cases/{id}/referrals","POST /api/v1/cases/{id}/referrals/{referralId}/accept","POST /api/v1/cases/{id}/referrals/{referralId}/decline"],"gaps":[]}

## Verification Plan

复用组件的接受、拒绝、状态投影、Safety、迟到、歧义、403/409、错误回执和原键用例。新增失效资源接受零写及有权可辨用户拒绝一次、回读已拒绝的定向验证。拿到获准环境后真机验同案与现实支持，按真实服务证据显示联系和连接。

使用锁定 Node/Bun 运行本组定向、verify-all 和认证远端治理。独立 Audit 2 与目标渠道验收绑定最终实施候选。

## STOP Conditions

实际受众、具体业务权限或精确数据不足时只停对应动作，保留其他可用读取。正式实现按冻结复核、已有 Owner 开发授权和生效 Ownership。获准部署、微信与视觉按各自验收。

## T103 狭范围补充
保留原三个参数 configure；增加独立会话失效绑定，精确捕获同次组件 owner、Binding、context 与宿主 handoff。只有真实 HTTP 401 能报告：默认 summary、list、决定前重读、显式决定请求及决定后的重读覆盖同规则。取消或及迟到的旧 owner 结果不得注销任何当前会话。当前失效后清数据及意图并终止，不再出发业务请求。失败或当前无绑定时仅组件安全清屏并停止，不能替上层自行提供登录资格。保持原所有非401投影及授权反馈，尤其只读、Safety 与资源失效。
原宿主 family-entry/index.ts 已属于 FE002 等而不属于 FE016，且本组此前明令禁止编辑。FE002 原责任方另行按原治理绑定（普通已准入入口复用 expireClosureSession；保原 restricted/无 reentryApproval 的不可主动登录），用其原测试验证 Case/会话双时效。**本组不申请 host 所有权**；双方准确计划与合法净差组合后才可宣告用户全链。
T103 在上述保留的唯一准入任务组内自身实施范围仅为 `apps/miniprogram/pages/family-referrals/referrals.ts`、`apps/miniprogram/pages/family-referrals/index.ts`、`tests/family-referrals/component.test.mjs` 三件原已归属文件（不动同组其他文件）；任务证据与实际 binding 同样仅限三件。仅使用现有 GET /api/v1/cases/{id}/return-summary、GET /api/v1/cases/{id}/referrals、POST /api/v1/cases/{id}/referrals/{referralId}/accept、POST /api/v1/cases/{id}/referrals/{referralId}/decline 四条原操作。本组不登记任何 FE002 宿主或新增权限。
已完成旧组件真 PG/TCP 取原授权转介；真服务端 logout204 失效后两次 refresh 都是 401，组件隐藏资料，但原宿主仍保留旧上下文、未给登录手势。实施后沿同一普通合成桥，第一次 401 后不得再次对旧身份出业务请求；本人点原登录、重新定位真实同案取原记录；不传原案/记录ID、不重试转介决定。仅 synthetic WeChat adapter、现有 TEST 支持资源；不操作真实微信、专业来源或联系任何人。
