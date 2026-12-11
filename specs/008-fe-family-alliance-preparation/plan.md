# Plan · FE-008 家庭联盟准备

## Upstream Traceability

用已有 [Spec](spec.md) 连接冻结 Step 1–3 和当前正式操作。审核五件承接历史 `b7a4ee048ec47ef81f5825cca1a7a87e39f4b9df`。本地父是已经审核的 FE-003 `8bd9ece4b68edcdda42ee38b6990ae6200857316` 与它实际包含的后端 #411 合同。

## Constitution Check

复用原生小程序组件、FE-001 请求层和受信普通宿主。凭据、家庭、Case 定位只在受控内存交接。每次动作以服务端正当授权、最新版本与适用节点为准。四次独立受权读取是逐次核对。退出、撤权、切案或取消后，已发出、已结算但尚未采用的旧结果均舍弃。

## Scope Contract

复用已运行的五个 preparation 文件；改接 FE-007 `current-scope.ts` 和 `command-key.ts`。独立完成原生组件。FE-009 在共同进展内按相同 locator 和 context 注册 `alliance-preparation`，不增加全局路由，也不依赖 A3002 已保存。A3000 最新自评只在具有当前可信本人回执证明时标识，现有 projection 的无作者 artifact 不能在新会话重建作者。

取整合 `tests/action-feedback/selection.test.mjs` A3000/A3001 双主线场景的调用、节点和回执夹具，落到本 Slice 独立定向入口。对同案、两次自评、新会话无本人作者证明、已结算未采用的旧响应分别断言。

[ALLOW] apps/miniprogram/pages/action-feedback/preparation-content.ts
[ALLOW] apps/miniprogram/pages/action-feedback/preparation-reader.ts
[ALLOW] apps/miniprogram/pages/action-feedback/preparation.json
[ALLOW] apps/miniprogram/pages/action-feedback/preparation.ts
[ALLOW] apps/miniprogram/pages/action-feedback/preparation.wxml
[ALLOW] tests/fe-008/alliance-preparation.test.mjs
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.json
[FORBID] apps/miniprogram/transport/
[FORBID] apps/miniprogram/pages/family-entry/
[FORBID] packages/generated/
[FORBID] .github/
[ADMISSION] {"tasks":["T001","T002"],"paths":["apps/miniprogram/pages/action-feedback/preparation-content.ts","apps/miniprogram/pages/action-feedback/preparation-reader.ts","apps/miniprogram/pages/action-feedback/preparation.json","apps/miniprogram/pages/action-feedback/preparation.ts","apps/miniprogram/pages/action-feedback/preparation.wxml","tests/fe-008/alliance-preparation.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/scene/nodes/{nodeCode}","POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses"],"gaps":[]}

## Verification Plan

先用现有 Vitest 原生断言跑定向测试，覆盖注册组件、点击后实发请求、必要版本和回执重读，实际写入和不确定/无权停点都需证明。测试夹具使用合成身份。集成在普通宿主内打开当前案进展并在合成环境完成对应动作，同步验证安全/撤权后清理。最终按实际实施父运行锁定工具链的 `verify-all` 和认证远端治理。

## STOP Conditions

专业帮助和长期自评历史需要正式能力证据。现有六题自评和 A3001 的确认/回读按已发布 Scene 合同可各自完成。本次合成复跑没有目标微信或真实服务开放证据。

按仓库规则将本地冻结交独立 Plan AI 2 和 Audit 1。正式 Owner 开发授权、代码交付和最终合并沿现有流程，按当前头留取相应证据。
