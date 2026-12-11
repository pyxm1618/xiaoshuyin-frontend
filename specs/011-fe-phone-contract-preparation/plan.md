# Plan · FE-011 家长准备手机约定

## Upstream Traceability

从 [Spec](spec.md) 和原五件的已发布范围续接。采用正式生成合同和当前前端的已审普通入口。

## Constitution Check

复用 FE-001 Transport。授权、生命周期、内容可披露和允许动作以服务端为准。应用页只显示当前受众实际获准的必要数据，主体或授权变化时清理旧投影与晚到结果。

## Scope Contract

FE-003 从普通进展传受信会话和当前 Case 定位；FE-011 持有准备组件与其测试。FE-012 持有拟稿命令与条款投影。FE-012 的监督查看进入本组件时传精确合约 ID、版本及修订，返回时由原宿主重新核对同版，路由与共享文件归原 owner。

复用现有 phone-contract-preparation、答题、reader、roleplay、tools。沿用 FE-001 Transport 和原批准的共用请求生命周期，使用 FE-003／FE-007 的合法主体和当前案读取。调用前按当前节点可达和获权状态重读；A4001/A4002 的实际版本与本人动作贯穿提交和读回。

保留现有 A4003 真人练习与 HOLD 的完整组件；普通宿主当前没有已核专业版本生产者。只有可核批准版本带来正式客户可用入口时才开放写，用实际 `expectedCaseVersion`、节点及会话修订约束。服务决定已批准内容、模型和 Prompt、年龄/合规与阻断，参与人或帮助按钮无法解除。以原同案授权与可披露产物保持清理和受众隔离。

A4004 至 A4009 重验证 Case、节点、同一目标、包、实际可达性和本人产物。复用已发表结构槽、用语和实录；例子、FAQ、练习的发布分别取各自服务端事实。保留模板/示例返回同一工具输入的位置，切换 Case、版本或授权时清理。

[ALLOW] apps/miniprogram/pages/phone-contract-preparation/index.json
[ALLOW] apps/miniprogram/pages/phone-contract-preparation/index.ts
[ALLOW] apps/miniprogram/pages/phone-contract-preparation/index.wxml
[ALLOW] apps/miniprogram/pages/phone-contract-preparation/index.wxss
[ALLOW] apps/miniprogram/pages/phone-contract-preparation/quiz.ts
[ALLOW] apps/miniprogram/pages/phone-contract-preparation/reader.ts
[ALLOW] apps/miniprogram/pages/phone-contract-preparation/roleplay.ts
[ALLOW] apps/miniprogram/pages/phone-contract-preparation/tools.ts
[ALLOW] tests/phone-contract-preparation/reader.test.mjs
[ALLOW] tests/phone-contract-preparation/roleplay.test.mjs
[ALLOW] tests/phone-contract-preparation/tools.test.mjs
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.json
[FORBID] apps/miniprogram/family-entry-host.ts
[FORBID] apps/miniprogram/pages/family-entry/
[FORBID] apps/miniprogram/pages/current-problem/
[FORBID] apps/miniprogram/pages/action-feedback/
[FORBID] apps/miniprogram/transport/
[FORBID] packages/generated/
[FORBID] .github/
[ADMISSION] {"tasks":["T101","T102","T103"],"paths":["apps/miniprogram/pages/phone-contract-preparation/index.json","apps/miniprogram/pages/phone-contract-preparation/index.ts","apps/miniprogram/pages/phone-contract-preparation/index.wxml","apps/miniprogram/pages/phone-contract-preparation/index.wxss","apps/miniprogram/pages/phone-contract-preparation/quiz.ts","apps/miniprogram/pages/phone-contract-preparation/reader.ts","apps/miniprogram/pages/phone-contract-preparation/roleplay.ts","apps/miniprogram/pages/phone-contract-preparation/tools.ts","tests/phone-contract-preparation/reader.test.mjs","tests/phone-contract-preparation/roleplay.test.mjs","tests/phone-contract-preparation/tools.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}/scene","GET /api/v1/cases/{id}/scene/nodes/{nodeCode}","POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses","GET /api/v1/cases/{id}/digital-use/contract/template","GET /api/v1/cases/{id}/digital-use/contract/examples","POST /api/v1/cases/{id}/digital-use/roleplays","POST /api/v1/cases/{id}/digital-use/roleplays/{sessionId}/turns","POST /api/v1/cases/{id}/digital-use/roleplays/{sessionId}/rate","POST /api/v1/cases/{id}/digital-use/roleplays/{sessionId}/select","GET /api/v1/cases/{id}/digital-use/contract/current/versions","POST /api/v1/cases/{id}/digital-use/contract/drafts"],"gaps":[]}

## Verification Plan

用现有根用例验证准确请求、当前专业内容和合法命令、相邻状态、HOLD、错案、换受众和 help 返回。真配置缺失分支按零启动验证；实际正向运行待适用发布和正式目标环境。只复用现有模板及组件样式。 根测试复用 `735b78e` 的真实断言。测试只使用既有允许的共用输入，原组合 fixture 若依赖未入基线的路由，取其最小合成输入并接到当前受审 Transport，保留原验证的所有关键断言。使用锁定 Node/Bun 运行定向测试、`verify-all` 和正式远端治理。

## STOP Conditions

正式开发和发布沿用独立 Audit 1、有效 Ownership、Owner 和各自的真实验收。共享入口由其现有负责人接线与验证。适用的资格、批准内容或服务投影无法确认时，停在该用户动作的现行合法状态。
