# FE-015 本人资料与获准的监护同意撤回

**Slice**: FE-015
**Kind**: BUSINESS
**Business Semantics**: CHANGED

完整 U18 权利需求和原隔离证据保留在 `a387035`。本轮接现有可操作的本人资料与监护同意范围。

## Scope

- 普通成人管理者能从本人当前监护关系和正式告知辨认同一位已建档孩子及其当版 REVOKED 记录时，可主动重新同意（Mode B）。查看最新告知后主动勾选并确认，使用 `existingSubjectPersonId` 申请并授权。两步保留各自原键，仅用同一孩子、已撤回前任和新版本的本人同意链重读确认结果。

- 从「我的 → 本人及家庭资料」读取获准的本人资料、证据来源与当前家庭。不因完整资料办理尚未上线而拦住读取。本人和当前家庭重新核对后，已有管理资格的普通成人可显式更正本人称呼，使用本人的 Person 路径、原写入键和 SELF_STATEMENT 来源。写前检查已核来源是否变化，读回核本人、版本关系及实际称呼。
- 从「我的 → 监护同意」读现行获准告知、同意范围和本人的管理投影。对于普通非只读会话，当前本人、家庭、当前有效授权记录、用途、绑定对象、版本和撤回声明都可独立复核，而且家长能辨认确切对象时，允许查看声明后明确撤回。多对象无法辨认、专项只读、未取得当前投影或声明时停在获准读取，忽略旧回包。
- 撤回只经 `revokeConsent` 对服务端精确同意 ID 发出。只在重新读取获得同一受众、绑定对象、supersedesId 和下一版本的 REVOKED 后确认结果。拒绝、提交未知、旧记录和退出分别表达。

## Non-goals

新成员身份及首次 Mode A 监护授予保留 FE-002。Mode B 只对已存在的同一位孩子和可辨认的原撤回记录。正式资料查阅套餐、争议链、导出、删除、处理与清除证明继续按原 U18 规格，取消处理或退出登录各由原操作管理。没有实际资料办理进度来源时只提供已获准资料与现有返回。

## Upstream Traceability

[AUTH:V1-PRODUCT] U02
[AUTH:V1-PRODUCT] U03
[AUTH:V1-PRODUCT] U18
[AUTH:V1-PRODUCT] V1-C20
[AUTH:V1-PRODUCT] V1-C21
[AUTH:V1-TECHNICAL] Phase 5：长期资料、安全运营与权利
[AUTH:FE-EXPERIENCE] 16. Rights Neutrality Guard
[AUTH:FE-IA] 12. Me / Ownership / Rights / Settings

## Business Semantics Assessment

Mode B 只复核同一既存孩子的已撤回同意链，再形成新一版。本人的最新告知、用途、可辨对象及明确接受各有来源。成功响应和读取投影仍未知时保留未知。

让当前有权本人看和更正自己的称呼，能基于服务端当前的监护关系、适用声明和可辨记录明确撤回准确同意。本人自述资料和原 Consent 记录各从当前服务核实，保留来源及真实状态。

## Backend and Contract Dependencies

当前公共技术父 `362a42de4eda2fc16d920c867b27ad75c0332f04` 已同步后端 `af60173aefcf3540dc4f3cf3181c141ac80b74c9`。历史版本保留原证据。 [当前正式生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/packages/generated/openapi.json)

前端正式同步父 `01989610893a953884bb112c9c6f8300b4a92119` 对应后端主线 `af60173aefcf3540dc4f3cf3181c141ac80b74c9`。OpenAPI JSON 与生成声明 blob 分别为 `799f8bf9a63a3556fc2cc3bcf08d76845afb344b`、`f35813e7a50fc61d78254dec87754a625f2f36c1`。 [生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/packages/generated/openapi.json)

[CONTRACT] GET /api/v1/me
[CONTRACT] GET /api/v1/families/current
[CONTRACT] GET /api/v1/service-entry
[CONTRACT] PATCH /api/v1/families/{id}/members/{personId}
[CONTRACT] GET /api/v1/compliance/notices
[CONTRACT] GET /api/v1/consents
[CONTRACT] POST /api/v1/consents/{id}/revoke
[CONTRACT] POST /api/v1/compliance/guardian-consents/requests
[CONTRACT] POST /api/v1/compliance/guardian-consents

`listConsents` 的 consentAdministrationRecovery 仅供本人成员监护同意管理，筛选当前绑定、本人监护关系、合法受众及准确记录版本。GET 成功后仍须经撤回端点独立核 `GUARDIAN_CONSENT_REVOKE` 和当前记录链。既有普通宿主无 `guardianConsentRevoke` 生效来源，复用现有非只读本人、可辨确切目标及正式读写，避免补造宿主能力。 [正式管理读取](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/apps/server/api/src/routes/consents.ts#L63-L132) · [正式撤回检查](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/apps/server/api/src/routes/consents.ts#L176-L260)

服务在申请、授权各自事务中重验本人家庭及孩子当前资格，按真实 existing subject 生成已绑定的同一记录链后继。 [申请](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/apps/server/api/src/routes/compliance.ts#L151-L193) · [授权](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/apps/server/api/src/routes/compliance.ts#L264-L331)

## Acceptance Scenarios

| 场景 | 可观察结果 |
| --- | --- |
| 本人称呼 | 查看本人的当前可见来源。提交前重验上下文、已核本人资料和家属管理权限；明确更正，经服务回执与后续 GET 核准才能展示已更正。 |
| 普通监护人撤回 | 实际登录交接进入 My，服务确认为当前本人的可辨对象，读取该条声明及用途，明确确认才提交。取消或专项只读零写，多条难以区分时零写。 |
| 权限与回执 | 同意链变化、已撤回记录、错家庭、失败与网络未知按真实结果显示。退出、换人或晚到不会展示旧记录或重复发送。 |
| 同一孩子重新同意 | 只对本人可辨的当前已撤回链确认。同一孩子的新告知和记录精确匹配才可申请及授权。暂未取得读回只保留未知，刷新零写。 |

## Acceptance Evidence

复用原生源码与测试来源 `53d76f2a3cb0bc5acb9a6b737d19325f45de0af7`。按原路径重跑，并核对合法普通入口与有意动作、版本变化、拒绝及撤场。待独立 Audit 1 与候选交付核验。

原生和应用证据按各自真实候选与开发环境使用。现冻结提交不包含业务实现。详见 [Analyze](analyze.md)。
