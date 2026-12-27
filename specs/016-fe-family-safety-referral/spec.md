# FE-016 家庭同案转介读取与本人选择

**Slice**: FE-016
**Kind**: BUSINESS
**Business Semantics**: CHANGED

原 FE-016 安全优先、真实支持及 Staff 解除规格与隔离证据见 `26e1567`。本轮冻结家长对已有、已发布转介的可操作范围。

## Scope

- 在同案「进展」或获准的安全优先入口，家长可主动打开已有转介。父级按已核当前本人、家庭和 Case 进行定位。组件重读默认 return-summary 的本案状态及转介列表。区分 COMPLETE 中的记录/空、UNKNOWN、UNAVAILABLE、权限或失败。资源仅展示当前受众获准的称呼和联系信息；当前安全状态保持优先。
- 非只读当前家长可以为确切可辨的转介明确接受或拒绝。接受须核准现行资源及已提出状态。拒绝使用同案有权可见且未拒绝的准确记录，资源失效时可用正式记录时间和状态辨认，隐藏失效联系方式。有多个无法区分的条目时保持只读。提交前重读目标、权限和转介版本，使用该条自己的 If-Match 和幂等键。冲突与未知先重查，相同未决意图若仍合法才沿原键继续。已记录状态按真实回包和准确回读显示。
- 保留 PROPOSED、ACCEPTED、CONTACTED、CONNECTED、DECLINED、UNREACHABLE 的真实阶段与可用资源。本人接受只表示选择，联系、连接、结果依据服务端各自证据。父级换案、会话失效、退出或迟到清理旧投影。

## Non-goals

家庭新建转介等候获准资源目录及可用版本。Staff 联系/连接/无法联系和安全解除等候各自合法受众、权限和证据。真实资源和运营办理按既有流程验收。

## Upstream Traceability

[AUTH:V1-PRODUCT] U19
[AUTH:V1-PRODUCT] V1-C25
[AUTH:V1-TECHNICAL] Phase 5：长期资料、安全运营与权利
[AUTH:V1-TECHNICAL] 27. Safety 实现
[AUTH:FE-IA] 15. Safety / Referral / Out-of-scope
[AUTH:FE-INTERACTION] 16. Serious / Safety

## Business Semantics Assessment

现有转介可查看并由合适家长明确接受或拒绝。服务端负责可用支持、实际权利、状态变化和连接证据。家长明确决定和现实进展使用自己的正式字段。

## Backend and Contract Dependencies

前端正式同步父 `01989610893a953884bb112c9c6f8300b4a92119` 对应后端主线 `af60173aefcf3540dc4f3cf3181c141ac80b74c9`。OpenAPI JSON 与生成声明 blob 分别为 `799f8bf9a63a3556fc2cc3bcf08d76845afb344b`、`f35813e7a50fc61d78254dec87754a625f2f36c1`。 [生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/packages/generated/openapi.json)

[CONTRACT] GET /api/v1/me
[CONTRACT] GET /api/v1/families/current
[CONTRACT] GET /api/v1/cases
[CONTRACT] GET /api/v1/cases/{id}
[CONTRACT] GET /api/v1/cases/{id}/return-summary
[CONTRACT] GET /api/v1/cases/{id}/referrals
[CONTRACT] POST /api/v1/cases/{id}/referrals/{referralId}/accept
[CONTRACT] POST /api/v1/cases/{id}/referrals/{referralId}/decline

依据 #393 正式合同及 FR-003、AS-05 的拒绝条件。前四个 GET 是普通本人、家庭和当前定位的 FE-002/003 前置。组件单独消费默认 return-summary 和本案 Referral 操作。#414 扩展了显式评估选择分支，转介继续读无查询参数的默认投影。 [#393 正式合同](https://github.com/pyxm1618/xiaoshuyin/blob/c210afce1efd1d33575cff7f97f4ec705c111371/specs/035-referral-foundation/contracts/referrals-api.openapi.yaml) · [当前服务](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/apps/server/api/src/services/referrals.ts#L414-L447)

## Acceptance Scenarios

| 场景 | 可观察结果 |
| --- | --- |
| 读取与 Safety | 正常进展与获准安全入口皆读取本案当前范围。真实空、未知、不可用和加载失败分开。Safety 时普通计划不能因转介显示而打开。 |
| 明确选择 | 可辨目标经明确手势、版本、同案核验后仅提交一笔。资源不可用时接受零写，可辨的获准原条目仍能明确拒绝并读回。错案、不可辨或只读保持合法读取。 |
| 收据与隐私 | 冲突先重读，未知按原意图，服务证据与读回不相符时保留未知。换案、退出、失权及模糊记录不会保留旧联系信息或动作。 |

## Acceptance Evidence

原生和应用证据按各自真实候选与开发环境使用。现冻结提交不包含业务实现。详见 [Analyze](analyze.md)。

## T103 · 当前转介会话失效后的家长重登
家长在普通进展或已准入的 Safety 支持面板手动读取/明确决定时，若本次真实 HTTP 返回 401，立即停止当前意图、清空该面板的旧条目、详情、联系方式、待提交及重试钥，不再使用失效 bearer。仅通知与原 context、runtime handoff 同一的原宿主；普通已获准入口重新提供原登录手势，不主动登录。重新登录后由本人手动打开主案/查看转介，以服务器当前授权重新定位与读取；不缓存或透传原 Case、转介、联系信息、旧决定或凭据。仍是同一授权关系才可看到同一真实记录；当前不同人/家庭/Case 或失权绝不能自动找回、展示或重放。
不把 403、404、UNKNOWN、UNAVAILABLE、503、取消、网络错误或合同失配当作会话过期；不改变原接受/拒绝语义、Safety 优先或现有来源要求。原客户端到时清理与主动退出机制不改。本范围针对后端已判当前会话无效（例如另一处退出），并非声称本地定时器一概失灵。
