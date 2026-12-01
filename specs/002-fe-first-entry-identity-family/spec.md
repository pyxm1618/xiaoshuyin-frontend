# Spec — FE-002 首次进入、微信登录与最小家庭建档

**Slice**: FE-002
**Kind**: BUSINESS
**Business Semantics**: CHANGED
**Phase**: Phase 1：Common Core 地基
**Step 4 Dependency**: REQUIRED — BOUNDED
**状态**　Phase A 规划草案 · 待澄清与冻结 · 2026-12-01

家长应能了解小树荫助手可以支持哪些数字使用问题，知道为什么需要某项资料，并在重新打开小程序时从已确认的身份和家庭继续。当前服务入口报告实际开放未经验证、一般入口授权未获批，两项均不可用。下文同时保留获批后的正向需求及当前可核验的阻断行为。

## Upstream Traceability

U01 对应服务与登录，U02 对应隐私与授权，U03 对应最小家庭资料。首次进入、再次进入和邀请隔离另依据 Step 1–3 与身份、合规合同。

<details>
<summary>逐条 Authority 选择器与适用需求</summary>

```text
[AUTH:PRODUCT] 11. 最少一个人即可启动，家庭成员按需要加入
[AUTH:PRODUCT] 16.3 受邀既有 Person 身份关联的安全边界
[AUTH:PRODUCT] 16.4 Account Disable 是身份 Authority，不是界面状态
[AUTH:ARCHITECTURE] 18. API 契约与前端提效边界
[AUTH:FE-DESIGN] 1. Authority Hierarchy
```

FR-03～12 承接家庭参与、身份隔离与服务端决策权。§16.4 具体约束 FR-03、FR-04 与 AC-05 的账号禁用和旧凭证失效。

```text
[AUTH:V1-PRODUCT] U01
[AUTH:V1-PRODUCT] 1.3 V1 正式服务范围
[AUTH:V1-PRODUCT] 1.4 V1 不提供
[AUTH:V1-PRODUCT] V1-C38
[AUTH:V1-PRODUCT] 19A.4 AI 身份与生成合成内容标识
[AUTH:V1-PRODUCT] V1-C36
[AUTH:V1-PRODUCT] V1-X02
```

以上约束 FR-01～03 的服务范围、AI 透明和真实微信登录。

```text
[AUTH:V1-PRODUCT] U02
[AUTH:V1-PRODUCT] V1-C21
[AUTH:V1-PRODUCT] V1-C39
[AUTH:V1-PRODUCT] V1-C41
[AUTH:V1-PRODUCT] 19A.2 未成年人和不满 14 周岁
```

以上约束 FR-05～07 的用途隔离、年龄来源与同意先行，详见 §19A.2 的 D4、D5。

```text
[AUTH:V1-PRODUCT] U03
[AUTH:V1-PRODUCT] 1.2 参与原则
[AUTH:V1-PRODUCT] 1.5 身份与家庭归属边界
[AUTH:V1-PRODUCT] 2.2 证据、陈述、事实和假设必须分开
[AUTH:V1-PRODUCT] V1-C20
[AUTH:V1-PRODUCT] V1-C27
[AUTH:V1-PRODUCT] V1-C28
[AUTH:V1-PRODUCT] V1-C29
[AUTH:V1-PRODUCT] V1-C44
```

以上约束 FR-03～04、FR-08～11 的主体边界、逐值来源、恢复、错误与邀请隔离。

```text
[AUTH:V1-TECHNICAL] Phase 1：Common Core 地基
[AUTH:V1-TECHNICAL] 27A. API 契约与强类型客户端
[AUTH:V1-TECHNICAL] 7.7A Compliance 数据
[AUTH:V1-TECHNICAL] 8.5 幂等
[AUTH:V1-TECHNICAL] 9. Authorization & Consent
[AUTH:V1-TECHNICAL] 10. V1 的孩子参与
[AUTH:V1-TECHNICAL] 28.1 身份与家庭
[AUTH:V1-TECHNICAL] 28.11 U01—U20 页面 / 任务验收合同
```

以上约束 FR-03～11 的真实合同、幂等与服务端授权边界。§28.11 同时约束 FR-01、12 的入口与交接。

```text
[AUTH:V1-TECHNICAL] Phase 3：专业知识与 AI
[AUTH:V1-TECHNICAL] Phase 5：长期资料、安全运营与权利
[AUTH:V1-TECHNICAL] Phase 6：真实小范围验证
```

Phase 3 仅承接 FR-02 的 AI 透明要求，Phase 5 约束 FR-05、07、12 的适用合规与权利，Phase 6 约束真实家庭开放。

```text
[AUTH:FE-IA] 5. Pre-Case / First Entry
[AUTH:FE-IA] 14.3 Invitation-aware Identity Bootstrap
[AUTH:FE-SCREENS] 6. Pre-Case Entry
[AUTH:FE-INTERACTION] 20. Return after interruption
[AUTH:FE-ENGINEERING] Owner 确认的实施决策与外部 Authority 依赖
[AUTH:FE-EXPERIENCE] 6. Pre-Case Entry Principle
[AUTH:FE-EXPERIENCE] 14. AI 身份与生成内容透明
[AUTH:FE-EXPERIENCE] 16. Rights Neutrality Guard
[AUTH:FE-ENGINEERING] 请求、可靠性与隐私
[AUTH:FE-DELIVERY] 适用验收
[AUTH:FE-DELIVERY] 体验验收证据与独立判断
[AUTH:FE-INTEGRATION] Freshness 与准入
```

以上约束 FR-01～02、FR-04～05、FR-08～12 及验收。FR-05、07 的拒绝和撤回遵循 Rights Neutrality；FR-09、10 及 AC-14、15 的中断恢复从当前事实重新确认。Pre-Case 属于支持流程。依据 FE-ENGINEERING 的 Owner 决定，小树荫助手沿用现有微信主体。

</details>

[产品 U01–U03](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/61818365ea3dd3a59913f2c783f1be33714cdc8f/Docs/V1产品需求.md#L5950-L5959) · [对应技术合同](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/61818365ea3dd3a59913f2c783f1be33714cdc8f/Docs/V1技术设计.md#L3947-L3955) · [首次进入](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/61818365ea3dd3a59913f2c783f1be33714cdc8f/Docs/frontend/information-architecture/V1前端信息架构.md#L351-L375) · [中断后恢复](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/61818365ea3dd3a59913f2c783f1be33714cdc8f/Docs/frontend/interaction/V1关键状态与体验模型.md#L1256-L1282)

## Business Semantics Assessment

成年家长在现有小程序建立或恢复合法身份，创建或复用最小家庭。用户能看出哪些事项已完成、哪些处理需要自己选择、何时可以继续。服务端决定当前主体、授权、同意和后续资格。这些用户可观察的行为属于业务语义变化。

## Backend and Contract Dependencies

前端对照基线为 `61818365ea3dd3a59913f2c783f1be33714cdc8f`，后端 Main 核对点为 `34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f`。#44 同步了更新的 V1 产品和技术原文，登记来源为 `8f65ac7bc2b05d90bc6682af7353fae70d3cba95`。邀请生命周期由 V1 技术设计 §10 决定。G02 的开放与授权及 G04 的孩子资料读取仍待正式决定。[Authority 登记](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/61818365ea3dd3a59913f2c783f1be33714cdc8f/.specify/authority-source.json) · [同步 #44](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/44)

后端 #180 交付入口、微信适配和同意恢复的有限能力，#181 归档证据，前端 #28 首次同步。现行生成合同由 #44 同步至来源 `8f65ac7bc2b05d90bc6682af7353fae70d3cba95`。下列 13 个操作均在现行合同内。[合同登记](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/61818365ea3dd3a59913f2c783f1be33714cdc8f/.specify/contract-source.json) · [同步影响](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/61818365ea3dd3a59913f2c783f1be33714cdc8f/.specify/sync-impact.json) · [后端交接](https://github.com/pyxm1618/xiaoshuyin/blob/34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f/specs/fe002-upstream-integration-readiness/evidence.md)

| 生成文件 | Git blob | SHA-256 |
|---|---|---|
| `packages/generated/openapi.json` | `d2aa9f1ccb4407cddf0a09567206c7d98ad0714b` | `c91eeff42b21d56ca19b4a0e649e0f7073cbddf96551db710061aad7f63c3d37` |
| `packages/generated/openapi.d.ts` | `5dbfdad95762c65320e5bcb8a690b95e74cd52e0` | `e1f5352995e0666858f00e237767dbd498281da92d52508212ddc4cbd58813da` |

```text
[CONTRACT] GET /api/v1/service-entry
[CONTRACT] POST /api/v1/auth/wechat
[CONTRACT] POST /api/v1/auth/logout
[CONTRACT] GET /api/v1/me
```

匿名读取 getServiceEntry 获取产品范围、AI 说明、实际开放与一般入口授权事实。普通登录 loginWithWechat 使用新鲜 code；logout 退出当前会话；getMe 验证当前主体。

```text
[CONTRACT] POST /api/v1/families
[CONTRACT] GET /api/v1/families/current
[CONTRACT] POST /api/v1/families/{id}/members
```

家庭与成员。createFamily 限符合条件的首建；getCurrentFamily 只读当前家庭概况；createMember 限受权的最小建档。

```text
[CONTRACT] GET /api/v1/compliance/profile
[CONTRACT] GET /api/v1/compliance/notices
[CONTRACT] POST /api/v1/compliance/guardian-consents/requests
[CONTRACT] POST /api/v1/compliance/guardian-consents
[CONTRACT] GET /api/v1/consents
[CONTRACT] POST /api/v1/consents/{id}/revoke
```

getOwnComplianceProfile 仅读本人。listComplianceNotices 提供正式版本的告知与声明；createGuardianConsentRequest、grantGuardianConsent 分别处理最小请求和明确同意。listConsents 提供适用历史及当下的有限管理视图；revokeConsent 用于适用撤回。

[CONTRACT] GAP: G02（T008）现有 service-entry 仅定义开放与一般入口授权的不可用分支。正式决定须明确目标环境、开放受众、开放范围和权威运营事实源，以及一般入口授权的用途、范围、版本、必要或可选的选择、拒绝或撤回后的影响。受限业务保持阻断，正向分支依赖上游批准和相应正式合同。

[CONTRACT] GAP: G04（T008）现有同意管理视图不提供孩子资料读取资格。现行 v1 告知未覆盖不满 14 岁的 MEMBER_PROFILE；14–17 岁基本资料读取和非监护人（包括仅具家庭管理权者）的可见范围尚待裁定。恢复和交接依赖上游批准的最小 Person 事实、用途、受众和读取合同；缺少事实时禁止补造资料、重新建档或进入依赖该事实的后续流程。

**现行合同支持的行为与限制**

- **G01。** 真实 `code2session` 服务端适配已交付。401 可表示微信认证拒绝，503 表示依赖不可用，500 表示内部故障。失败后由用户发起新登录并取得新鲜 code。可能已消费的 code 禁止自动重放。T007 已在获准 iPhone 和隔离后端记录两次普通微信真实交换、同一 Account/Person 复用及当前会话。T007 剩余受邀既有 Person 的真实认证、双确认和入口隔离需批准独立的受控测试身份及有权确认方，再按 Slice 006 现有技术接口补测。[普通登录真机记录](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/30#issuecomment-7268599331) · [后端复核与待测范围](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/30#issuecomment-7268648188)
- **G02。** 服务入口 200 返回版本、产品范围、AI 说明，以及 `availability.status` 和 `necessaryAuthorization.status`。匿名读取不缓存。两项目前都是 `UNAVAILABLE`，原因分别为 `SERVICE_OPENING_NOT_VERIFIED` 与 `ENTRY_AUTHORIZATION_SCOPE_NOT_APPROVED`。公开入口停在相应限制处，保留用户能了解、重查或退出的路径。健康检查、HTTP 200 和页面勾选均不能授予资格。
- **G03。** v1 监护告知有 `body/hash`、`acceptanceText/acceptanceHash` 和 `revocationText/revocationHash`。展示对应版本正式原文，使用各自哈希核对；所需内容缺失、版本不符或读取失败时，暂停相应动作。该版本覆盖取得监护同意所严格必要的处理。
- **G04。** `consentAdministrationRecovery` 明示 `GUARDIAN_CONSENT_ADMINISTRATION` 和 `NOT_A_FAMILY_ROSTER`。仅向同家庭的当前监护人返回已绑定且适用的不满 14 岁主体标识及 `CURRENT_VALID / REVOKED / UNAVAILABLE`，同意标识和版本可以为空；后续命令仍由服务端复核。投影不枚举未绑定的 grant。历史项只作为历史，即使有请求标识也不能据此恢复当前 grant 或权限。空投影、人数、管理标记和先前写入回执不能证明当前孩子资料可见，也不能证明不存在孩子。完整资料可见性与 G02 的开放授权决定同属后端 T008。[上游各接口的正式语义](https://github.com/pyxm1618/xiaoshuyin/blob/cb77a57b5cba035db5706621d10f1ab8da88d766/specs/fe002-upstream-integration-readiness/evidence.md#L24-L75) · [事前同意合同](https://github.com/pyxm1618/xiaoshuyin/blob/cb77a57b5cba035db5706621d10f1ab8da88d766/specs/001-family-identity-core/contracts/consent-onboarding.md)

**隔离联调发现。** 固定后端 `62f74170` 的当前家庭 404、家庭歧义 409 和同意管理因家庭歧义返回的 409，JSON 均额外含 `statusCode`。生成合同允许 `code`、`message` 及可选 `details`。本人合规资料缺失时也返回带该字段的 404，而该操作的合同只声明 200、401、403。主线请求层把这四种结果归为 `invalid`。核对的后端 Main 仍包含相同分支。后端须使前三个响应体符合现行合同，并明确本人资料缺失的状态及语义，完成适用同步后复测。无法解码时界面只显示状态待确认。首建仍以当前家庭接口明确返回 `CURRENT_FAMILY_NOT_FOUND` 及其他适用资格为前提。[当前家庭响应](https://github.com/pyxm1618/xiaoshuyin/blob/34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f/apps/server/api/src/routes/families.ts#L220-L228) · [同意管理与本人资料响应](https://github.com/pyxm1618/xiaoshuyin/blob/34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f/apps/server/api/src/routes/consents.ts#L348-L385)

## Scope

| 编号 | 可观察需求 |
|---|---|
| FR-01 | 首次说明 V1 数字设备使用范围与当前开放状态。能力未获批时明确不可用，避免承诺诊断或危机救援。 |
| FR-02 | 入口清楚披露 AI 服务身份；实际出现适用的 AI 生成或实质改写内容时，才对该内容作相应标识。正式告知保留其来源与版本。 |
| FR-03 | 普通微信登录由服务端建立或复用同一 Account/Person。账号禁用时拒绝签发。 |
| FR-04 | 以服务端身份恢复有效会话；过期、禁用、退出或切换主体后，清理旧主体敏感状态并丢弃晚到响应。待校验凭证期间不展示受保护内容。 |
| FR-05 | 家长能读到对应当前用途的告知，区分必要授权与可选选择，知道拒绝或撤回影响哪项处理。获批的一般入口可选项被拒绝时，仅停依赖该选择的用途；一般入口授权尚无获批合同，当前明确受限。不满 14 岁监护同意独立处理，通用选择和监护同意互不替代。适用、已授权的拒绝与撤回等权利入口保持可达，不与进度或奖励绑定。 |
| FR-06 | 年龄、监护与管理权各取服务端事实。年龄未知、来源无效或冲突时停止依赖年龄的处理，不采集生日来推定。 |
| FR-07 | 不满 14 岁时先处理取得同意所需的最少信息，不预采姓名、正式资料或评估内容。服务端确认当前监护人和有效同意后，才可用未绑定的同意记录按合同创建最小 Person 和 Compliance Profile。现行 v1 同意不自动开放孩子资料读取、Case、Assessment 或 AI 用途。 |
| FR-08 | 当服务端确认无当前家庭且资格满足时，成人以 `SELF_STATEMENT` 首建家庭并纳入已有 Person。成员创建须由服务端授权；14–17 岁按真实来源记录，合同允许四类为 `SELF_STATEMENT`、`GUARDIAN_OBSERVATION`、`GUARDIAN_RELAY`、`OTHER_MEMBER_RELAY`；不满 14 岁仅接受监护观察或转述，提供者绑定同意监护人。资料来源逐值保留。家长可独立开始，孩子无需创建微信账号。 |
| FR-09 | 既有用户恢复已核实身份和家庭。退出、重开或会话更新后重新校验主体与当前授权事实，再继续可确认的步骤。缺证、同意历史或空投影均不能激活已完成状态、补造资料或重建孩子。当前监护投影必须标识为不完整，`CURRENT_VALID`、`REVOKED`、`UNAVAILABLE` 仅解释当前同意管理状态。 |
| FR-10 | 区分无当前家庭、家庭歧义、无权、会话失效与依赖失败。建家庭、建成员、同意请求、授予及撤回各按合同使用幂等键。同一交互仅在可重新确认当前授权、主体、家庭和处理范围时，携原键与原载荷重试。会话或授权上下文变化后只按当前授权事实恢复；无足够证据时保持未知，不换键重建。同键异载荷按 409 冲突处理。 |
| FR-11 | 已知邀请入口隔离；未绑定时对外结果不可用于枚举孩子、账号或绑定状态，不回退普通登录、不建立第二个 Person 或普通会话。 |
| FR-12 | 仅在服务端证实当前有效主体属于正式批准受众、已具备最小家庭与适用 Person 事实、当前部署开放且适用授权与交接资格成立时提示可继续。任一前提未知、失败或无权时说明可公开的限制和下一步。 |

### FE-003 交接候选接口

交接所需的是经服务端确认的当前主体、当前家庭、适用且获准的 Person 关联及当前交接资格，后者须覆盖环境开放、受众和适用用途授权。优先使用稳定标识和服务端判定结果。已对照的交接候选尚未确立另行读取姓名、生日、花名册或其他孩子档案字段的需要。具体最小字段和合同仍须随 G02/G04 确认。[对齐的 FE-003 候选](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/4e772a8d5fb5d9d0756f633aecb025e8bbd97334/specs/003-fe-current-problem-journey-entry/spec.md)

重新打开、恢复会话、切换主体或当前家庭变化时，应重新核实当前资格，并使旧交接上下文失效。若不能确认，保留已核实且可公开的状态，提供受支持的复查或返回路径，不进入 FE-003 的正向旅程。本人资料、当前家庭摘要及同意管理投影均须按各自用途消费，不拼装为交接资格；FE-002 交接不写入 Case。

## Non-goals

后续工作线承接 FE-003 的问题入口与 Case、Assessment、Triage，FE-010 的邀请确认、配对与孩子参与，FE-015 或相应权利 Slice 的完整家庭管理、历史及数据权利。具体归属以其正式 Spec 为准。最小建档使用获准创建合同；已列出的 `PATCH /api/v1/families/{id}/members/{personId}` 本轮不作依赖。若设计要求更正已持久化资料，需复核 PATCH 的权限和真实业务表现。客户端只投影服务端事实；通用注册或会话框架、客户端领域状态机和场景资格判定均在范围外。

## Acceptance Scenarios

以下是验收设计。涉及真实登录、写入和继续业务的正向场景，均以相应用途具备批准依据为前提。当前公开入口的合同仅定义明确不可用的状态。

| 验收 → 需求 | 给定情境、用户动作及可核对的结果 |
|---|---|
| AC-01 → FR-01/02/05 | 匿名家长首次打开，服务入口返回 200 且两项均不可用。用户能识别数字使用范围、AI 服务身份和两项限制。该入口未呈现适用的生成内容时不要求内容级标识，也不得把正式固定告知标为 AI 生成。受限业务无写入。若入口请求失败，则显示暂时无法确认，可重新读取或退出。 |
| AC-02 → FR-03 | 在获准隔离环境用新测试身份发起普通微信登录，服务端成功交换新鲜 code 后才建立一组 Account/Person。交换失败时用户仍未登录，也无新主体。 |
| AC-03 → FR-03/09 | 已有微信身份以新 code 再登，身份 ID 不变。 |
| AC-04 → FR-04/09 | 凭证有效时重新打开，校验当前主体后恢复可见状态。 |
| AC-05 → FR-04/10 | 会话过期或账号禁用后刷新，受保护内容不可见；禁用时不能签发新会话。重新启用须重新登录，旧凭证持续失效。 |
| AC-06 → FR-04 | A 的请求未返回时退出或切换至 B，A 的缓存和晚到结果不出现在 B 的界面。已获服务端确认的退出使旧凭证失效；退出请求结果未知时，即刻结束本地访问，并保留服务端结果未知。 |
| AC-07 → FR-06/08 | 服务端确认无家庭，成年 actor 以本人陈述创建，返回其唯一新家庭并纳入原 Person。 |
| AC-08 → FR-08/09 | 当前家庭已存在，返回入口，复用原家庭 ID。 |
| AC-09 → FR-09/10 | 仅 `404 CURRENT_FAMILY_NOT_FOUND` 表示服务端确认无当前家庭。`409 CURRENT_FAMILY_AMBIGUOUS` 时不自动选择或创建家庭；无权或读取失败也不能触发首建。 |
| AC-10 → FR-06/08 | 授权主体给出 14–17 岁真实来源时，创建一名无 Account 的成员；来源违规无写入。 |
| AC-11 → FR-05/06/07/08 | 首次为不满 14 岁孩子建档时，先展示正式告知与接受声明；同意请求体只含 `declaredAgeBand`、`noticeVersion`、`channel`，首次无 `existingSubjectPersonId`。对照界面、请求和服务端记录，确认有效同意前无正式 Person、Compliance Profile，也无姓名、精确年龄或后续资料的预采。服务端确认明确同意后才可建立最小 Person 并绑定一次，重复提交无第二个 Person。原文或相应哈希不符即停止。 |
| AC-12 → FR-05/07/09 | 一般入口授权目前不可用，缺失必要授权时阻断受限入口；获批后才验证通用可选项的拒绝仅停相应用途。另验监护人拒绝、同意请求过期、已成立同意撤回及用途或版本变化，本次拒绝或请求过期不产生有效 grant，撤回成功即停止所依赖的处理。页面勾选或 v1 监护告知不能替代一般入口授权，历史或旧版本不能延续权限；适用的权利入口仍可达。 |
| AC-13 → FR-06/10 | 输入 UNKNOWN、年龄冲突或缺来源时尝试依赖年龄的操作，阻断并保留未确认状态。 |
| AC-14 → FR-03/08/10 | 区分微信认证拒绝、依赖不可用、内部错误、断网和超时。重新登录取得新 code。同一交互中当前授权及主体、家庭、用途仍成立时，双击或超时后用原键和原载荷重试，只有一份业务结果；同键异载荷返回 409 且无第二次写入。切换主体或在另一窗口撤回授权后，晚到或重放响应不可当作当前成功或权限，无法确认时显示未知。 |
| AC-15 → FR-04/07/09/10 | 分别在身份建立、家庭创建、同意授予及成员写入后退出或重开，包含会话更新；校验当前主体与授权后先只读恢复，复用可确认的步骤。未绑定 grant 无法从 `subjects` 枚举，历史请求标识也不能确认当前 grant。仅有历史、空投影、成员数、管理标记或先前回执，或已失去监护关系时，保留未知或受限，不展示孩子资料、不重放旧写入或重建，也不宣布交接成功。 |
| AC-16 → FR-03/11 | 分别以已绑定的正确账户、其他账户、不可用或无效邀请打开已知邀请入口，并覆盖中断重开，各分支普通登录调用数均为零。对未获证实为目标身份的候选，反馈和可操作下一步不能透露目标存在、绑定或限制原因。FE-002 保留边界，专用入口不可用时在此停止；不新增普通会话、Person 或参与记录，不改绑或作废邀请。获准的绑定复用和参与由后续邀请流程负责。 |
| AC-17 → FR-05/09/12 | 返回入口时，获批合同能证实当前有效主体、正式受众、家庭与适用 Person、目标环境开放、适用授权及交接资格全齐，才提示合法下一步。逐项缺失、未知、无权或失败时停在对应边界；人数、资料标识和凭证有效期不能拼出资格。正向分支待正式合同及合法试验条件，两种分支均无 Case 写入。 |

## Acceptance Evidence

正确性与体验质量分别评审。让家长在实际操作中说明服务范围、资料用途和下一步（Clarity、Reality Orientation）；核对重新进入后只补未确认步骤（Continuity）；在拒绝、撤回和失败时检视选择是否清楚、用户是否感到被催促或评判（Emotional Response）；检查首次进入是否围绕家庭面对的现实困扰，让用户感到被理解而无需先管理一套档案（Distinctiveness）。重点检查「从混乱到被接住」及「调整不是失败，回来不是重来」。两项适用核心时刻各自保留否决权，且 Correctness Gate 与 Experience Quality Gate 都须独立通过。成长世界如被采用，按其对连续性和情绪的贡献做删除测试；具体表现由正式设计负责人决定。

| 验收层 | 适用证据 |
|---|---|
| 工程正确性 | 当前候选的静态检查与自动回归，覆盖并发、幂等、操作失败和旧主体响应隔离。 |
| 业务与合同 | 对照现行 OpenAPI 与获准隔离后端，验证 AC-01～17 的适用分支、真实读写、受众、状态和错误。尚无批准的正向分支保持阻断。 |
| 体验正确性 | 对照正式设计操作首次进入、既有家庭、中断恢复、拒绝和撤回、邀请边界及交接，保留实际观察与适用的双门禁证据。 |
| 视觉保真 | 正式 Step 4 冻结后，在微信模拟器和适用设备核对指定尺寸、关键状态、设计版本及适用的触控、对比、可访问性与减动效表现，保留对照截图或录屏。 |
| 真机 | 使用现有小程序、获准隔离后端与专用测试身份，记录真实登录、返回、失效、故障和主体隔离。T007 真实微信交换是独立证据，模拟器和既有 FE-001 探针不能替代。 |

现行合同满足 `CONTRACT-LISTED`。上游 T001–T006 记录有限实现，T007 普通登录复用已有单人真机证据。正式前端实现的 `VERIFIED-IN-TEST` 与 `APPROVED-FOR-TARGET` 待取证。正式验收使用专用测试身份和合成资料，记录候选与部署 SHA、合同及冻结设计版本、设备和工具版本、实际步骤、结果、原始媒体与未验项。最终独立 Audit 2 对当前实现 PR 的准确提交复核原始证据。[后端既有实测与未验事项](https://github.com/pyxm1618/xiaoshuyin/blob/34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f/tests/evidence/fe002-verification.md) · [前端验收规范](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/61818365ea3dd3a59913f2c783f1be33714cdc8f/Docs/frontend/engineering/V1前端开发与验收规范.md#L26-L54)

### 阶段准入

1. **Phase A 规划草稿。** 以 Step 1–3 与现行合同审阅 FR-01～12 和 AC-01～17。按 Owner 允许的范围，通过隔离环境核验已有接口的已授权分支并保留可重放证据。两仓当前没有适用的正式 Step 4。
2. **完整范围冻结。** G02/G04 先取得足以确定本期正向或阻断结果的上游决定及适用合同，相关变更经独立同步与影响评估。局部 Step 4 只覆盖本 Slice，须包含首次进入、登录、隐私与同意、家庭和年龄、返回与异常、邀请边界和交接，明确关键状态与尺寸。设计经后端主仓批准冻结后，前端先独立登记 Authority Unit 与冻结决定，再同步并引用原文。T007 和目标真机是实测条件，需求澄清与设计可以并行。
3. **实现和交付。** 正式 Spec 报告合同 GAP 时，治理门禁阻断整个 Slice 的实现。Spec 冻结后由 Plan AI 2 做独立的规划与 Audit 1。规划与 Ownership 合入并完成准入后，才可由 Owner 授权实现。已合入的 [#31](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/31) 提供 FE-002 Vitest 入口并保留 FE-001 覆盖。正式开发阶段在该入口添加当前候选的实际场景测试，按适用范围记录执行结果。适用验收、当前 Head 的 CI 和独立 Audit 2 满足后由 Owner 决定合并。真实家庭开放另需目标环境及合规批准。 [当前测试验证入口](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/71d6cbf12976640b9276d9d11dc87e639bd2472c/scripts/verify-all.mjs#L67-L105)

[Step 3 屏幕架构](https://github.com/pyxm1618/xiaoshuyin/blob/34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f/Docs/frontend/screens/V1页面与屏幕架构.md#L552-L578) · [Authority Registry](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/61818365ea3dd3a59913f2c783f1be33714cdc8f/.specify/authority-unit-registry.json) · [四 AI 流程](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/61818365ea3dd3a59913f2c783f1be33714cdc8f/Docs/frontend/engineering/V1前端开发与验收规范.md#L9-L24) · [当前实现门禁](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/61818365ea3dd3a59913f2c783f1be33714cdc8f/scripts/governance.mjs#L623-L652)
