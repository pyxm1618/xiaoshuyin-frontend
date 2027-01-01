# Spec — FE-001 — WeChat Runtime & Typed Transport Entry

**Slice**: FE-001
**Kind**: ENGINEERING
**Business Semantics**: NONE
**Phase**: NOT APPLICABLE
**Step 4 Dependency**: NONE

## Upstream Traceability

[AUTH:ARCHITECTURE] 18. API 契约与前端提效边界
[AUTH:V1-TECHNICAL] 2. V1 最终技术栈
[AUTH:V1-TECHNICAL] 3. 代码组织
[AUTH:FE-ENGINEERING] Owner 确认的实施决策与外部 Authority 依赖

以上约束 FR-001：原生微信端、工程入口、既有主体及 AppID，名称按 EAD-01 使用“小树荫助手”，不继承历史代码、不假设迁移需求。

[AUTH:FE-ENGINEERING] 工具和运行环境
[AUTH:V1-TECHNICAL] 27A. API 契约与强类型客户端
[AUTH:FE-ENGINEERING] 目录和依赖方向

以上约束 FR-002、FR-003、FR-007：真实平台兼容性、生成合同唯一类型来源、最小依赖及技术决策边界。

[AUTH:V1-TECHNICAL] API / Client Contract

Authority 同步记录（2026-11-28）：上游 main 1c5b64012c0b9c5b173d67eabc3acfaae9450f6c 的总体技术架构 §18 与 V1 技术设计 §2、§4.1、§27A、API / Client Contract 及相关技术栈表已解除对各端内部 HTTP 客户端库和 Transport 实现的强制绑定；两端仍必须消费同一生成 TypeScript types、保持强类型且与服务端合同无漂移，共同 API、安全及 §18.4 流式通信合同不变。PR #21 同步时保留旧前端 openapi-fetch 选型及 BLOCKED 状态。

定向修订候选（2026-11-28，Frontend base 7e104c231178ee9bcdbaecf8b153e3779bb0cf0d）：Owner 已确定微信原生 wx.request + 最小薄强类型 Transport Adapter 为技术方向；本候选 FE-ENGINEERING 与本 Spec 据此收敛。精确内容批准、下游影响评估、相关冻结规划修订及 Plan AI 2 的 Audit 1 续期仍待完成；本候选不构成正式开发准入。原 Developer head 8c72fcf231148623c1e6e027989f32692181413b 的 T005/T006 BLOCKED 证据原样保留，实际 openapi-fetch 0.17.0 打包/加载失败且真实 HTTP 语义未验证，不外推至全部版本或微信平台。新候选须独立取证并通过真实平台门槛后方可实施正式 Transport；普通 HTTP 与 Chunked Streaming 分别验证。

[AUTH:FE-ENGINEERING] 请求、可靠性与隐私

约束 FR-004、FR-005、FR-006：请求所有权、有界生命周期、脱敏、真实响应及中断处理。本 Slice 仅承担工程范围，不提前实现 actor/session 业务。

[AUTH:V1-TECHNICAL] 28.1 身份与家庭
[AUTH:FE-INTEGRATION] 源文件、合同与同步
[AUTH:FE-INTEGRATION] 联调边界

以上约束 FR-003、FR-005：已存在的 operation、合同语义、真实非生产联调及权限隔离。

[AUTH:V1-TECHNICAL] 18.4 微信小程序 Chunked Streaming Contract

约束 FR-006、FR-007：分块平台行为单独实测；生产 parser、网关端到端流式与恢复合同留给依赖该能力的后续 Slice。

[AUTH:FE-ENGINEERING] 验证与性能
[AUTH:FE-ENGINEERING] 正式应用测试与治理自测
[AUTH:FE-DELIVERY] 适用验收
[AUTH:FE-DELIVERY] 体验验收证据与独立判断
[AUTH:FE-DELIVERY] Slice 语义声明与实现准入
[AUTH:FE-INTEGRATION] Freshness 与准入

以上约束 AC-01–AC-09：适用测试、真实设备及证据、阶段隔离、合同新鲜度与独立验收。正式产品体验和视觉验收在适用业务 Slice 承担；本 Slice 不引入产品设计。

## Business Semantics Assessment

本 Slice 仅建立原生微信工程运行入口，验证冻结技术方案和现有 HTTP 合同，提供最小强类型通信、请求生命周期及平台技术探针。Bootstrap 仅为工程验证，不属于正式用户页面；GET /api/v1/me 只用合法合成测试身份读取现有合同事实，不建立身份、Session、授权或家庭业务，不改变服务器行为、权限、用户可观察业务语义、状态转换及持久化事实。依 FE-ENGINEERING 的工具和运行环境、目录和依赖方向及 FE-DELIVERY 的语义声明，Kind 为 ENGINEERING、Business Semantics 为 NONE、业务 Phase 不适用。Audit 1 独立复核此判断。Step 4 不构成本 Slice 依赖。

## Backend and Contract Dependencies

[CONTRACT] GET /api/v1/me

当前生成合同 operationId 为 getMe，bearerAuth，无 request body；200 application/json 为 MeResponse，401 application/json 为 Error（UNAUTHENTICATED）。后端现有实现 apps/server/api/src/routes/me.ts（blob 520ed19156bf2ec2c30addc057c66dd253297c7f）。源代码存在与 CONTRACT-LISTED 不代表已部署、VERIFIED-IN-TEST 或 APPROVED-FOR-TARGET。

Specify 基线：
- Frontend main: 76e103ddd156f0210afb80f8fda54e9b4c2df5cc
- Backend main: d043d07a5d9a3aa3766ff54a1582358fe5ad905c
- Imported Authority source: e8b1d490fc8dab5af6cffaf30a5651fc7f6304f7
- Contract source: 9a1589a88729be46eadf81279d8a1eb7628cf29b
- OpenAPI 3.1.0 / info.version 0.1.0-plan
- packages/generated/openapi.json: Git blob 68d3b9e620a9fc291d21b3b830ba426a3bc13101; SHA-256 9ce501df305fd767b37d6831d09ef94ebc60eac435b18f820958c868c96e6903
- packages/generated/openapi.d.ts: Git blob 84fc009cbf7beaca193987d3e6b33ebda1148bc7; SHA-256 ddfac7b93787c1ec9a4ba370ee8c699a1230cb0f74f3fd17aee1b4e37690630d

相关受控文件须在规划/实现准入时按 manifest 与当前真实上游 blob 重新核验；无关 main 变化不自动触发同步，相关变化遵循独立影响评估与同步流程。

联调依赖实际指定的隔离测试 Backend、部署 SHA、合同身份、合法最小权限预置凭证和合成测试数据。当前 VERIFIED-IN-TEST / APPROVED-FOR-TARGET 均 NOT VERIFIED；实际联调条件未满足时阻断 AC-05 和依赖该证据的交付，不用 mock 或 healthz 替代。

对话回读与延期边界：当前生成合同公开 `GET /api/v1/ai-runs/{id}`，仅回读获准对话运行的已持久化失败终态。`GET /api/v1/ai-runs/{id}/stream` 及生产 AI Run 流式交付、完整恢复和相关网关/授权端到端验收 DEFERRED，待正式合同和真实环境证据。FE-001 的隔离平台 chunk probe 按原批准范围执行。

### 2026-11-29 返修合同依赖

通用 Transport 的请求和响应派生物依赖同源 OpenAPI 的全部 operation、响应状态及传递依赖。Freshness 审查覆盖本 Spec 的全部合同声明。初始返修快照为 55 个 operation、298 个响应状态条目，各轮同步小节记录后续覆盖量。规划与实现准入核对清单与实际生成合同的覆盖一致性，相关漂移按既有流程处理。清单只记录合同生成依赖，不构成业务接入、联调、目标平台支持（含 PATCH）或发布批准。

[CONTRACT] POST /api/v1/auth/wechat
[CONTRACT] POST /api/v1/auth/logout
[CONTRACT] GET /api/v1/staff/me
[CONTRACT] POST /api/v1/staff/capability-grants
[CONTRACT] POST /api/v1/staff/capability-grants/{grantId}/revoke
[CONTRACT] POST /api/v1/families
[CONTRACT] GET /api/v1/families/current
[CONTRACT] POST /api/v1/families/{id}/members
[CONTRACT] PATCH /api/v1/families/{id}/members/{personId}
[CONTRACT] GET /api/v1/consents
[CONTRACT] POST /api/v1/consents/{id}/revoke
[CONTRACT] GET /api/v1/compliance/profile
[CONTRACT] GET /api/v1/compliance/notices
[CONTRACT] POST /api/v1/compliance/guardian-consents/requests
[CONTRACT] POST /api/v1/compliance/guardian-consents
[CONTRACT] POST /api/v1/cases
[CONTRACT] GET /api/v1/cases
[CONTRACT] POST /api/v1/cases/{id}/switch-primary
[CONTRACT] POST /api/v1/cases/{id}/messages
[CONTRACT] GET /api/v1/cases/{id}/messages/initial-statement-receipt
[CONTRACT] GET /api/v1/cases/{id}
[CONTRACT] POST /api/v1/cases/{id}/participation-invites
[CONTRACT] GET /api/v1/participation-invites/{token}
[CONTRACT] POST /api/v1/participation-invites/{token}/accept
[CONTRACT] POST /api/v1/participations/{id}/decline
[CONTRACT] POST /api/v1/participations/{id}/withdraw
[CONTRACT] GET /api/v1/participations/{id}
[CONTRACT] POST /api/v1/identity-bindings/bootstrap
[CONTRACT] POST /api/v1/identity-bindings/candidate-decision
[CONTRACT] GET /api/v1/identity-bindings/status
[CONTRACT] POST /api/v1/identity-bindings/session
[CONTRACT] GET /api/v1/identity-bindings/pending
[CONTRACT] POST /api/v1/identity-bindings/pairing-decision
[CONTRACT] POST /api/v1/cases/{id}/assessments
[CONTRACT] GET /api/v1/cases/{id}/scene
[CONTRACT] GET /api/v1/cases/{id}/scene/nodes/{nodeCode}
[CONTRACT] POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses
[CONTRACT] GET /api/v1/cases/{id}/digital-use/contract/template
[CONTRACT] GET /api/v1/cases/{id}/digital-use/contract/examples
[CONTRACT] GET /api/v1/cases/{id}/digital-use/contract/current
[CONTRACT] GET /api/v1/cases/{id}/digital-use/contract/current/versions
[CONTRACT] POST /api/v1/cases/{id}/digital-use/contract/drafts
[CONTRACT] PATCH /api/v1/cases/{id}/digital-use/contract/drafts/{version}
[CONTRACT] POST /api/v1/cases/{id}/digital-use/contract/{version}/confirm
[CONTRACT] POST /api/v1/cases/{id}/digital-use/contract/{version}/revise
[CONTRACT] POST /api/v1/cases/{id}/digital-use/contract/{version}/review
[CONTRACT] GET /api/v1/cases/{id}/digital-use/contract/faq
[CONTRACT] POST /api/v1/cases/{id}/digital-use/roleplays
[CONTRACT] POST /api/v1/cases/{id}/digital-use/roleplays/{sessionId}/turns
[CONTRACT] POST /api/v1/cases/{id}/digital-use/roleplays/{sessionId}/rate
[CONTRACT] POST /api/v1/cases/{id}/digital-use/roleplays/{sessionId}/select
[CONTRACT] POST /api/v1/cases/{id}/goals
[CONTRACT] GET /api/v1/cases/{id}/problem-formulations/current
[CONTRACT] POST /api/v1/cases/{id}/problem-formulations/{version}/confirm
[CONTRACT] POST /api/v1/cases/{id}/problem-formulations/{version}/dispute
[CONTRACT] POST /api/v1/cases/{id}/problem-formulations/{version}/corrections

返修重点回归为 `loginWithWechat` 必填正文、`createCase` 必填幂等请求头、`listPendingBindings` 必填查询参数、`logout` 的受控 HTTP 204 和 `getMe` 的受控状态、媒体与正文。真实隔离后端的验收 operation 仅 `GET /api/v1/me`。若指定隔离部署已批准使用现有合成微信登录换取短期测试凭证，可按原流程初始化合法最小权限测试身份。该准备动作只服务工程联调，凭证限于隔离环境临时使用，不证明正式微信登录、Session 或业务能力。创建 Case、绑定及登出仍只做静态或受控回归。

### 2026-11-29 上游合同同步候选

前端 #25 的返修规划以原合同 54 条路径、55 个 operation、298 个响应状态条目为历史基线。当前同步取自后端 `cb77a57b5cba035db5706621d10f1ab8da88d766`，包含后端 #180（合入提交 `3609b66d1c91e9ad677d098c43f6d14fe715191a`），以 `.specify/contract-source.json` 记录两份同源生成合同的 Git blob 与 SHA-256。同步后为 55 条路径、56 个 operation、304 个响应状态条目。通用 Transport 的生成与 Freshness 依赖前述 55 条声明和下列新增 operation 及其传递合同依赖。

[CONTRACT] GET /api/v1/service-entry

- `getServiceEntry` 声明 200 `ServiceEntryResponse`、500 `Error`，均为 `application/json`。响应定义服务范围和 AI 声明，服务开放与必要授权分别表达未验证和未获批准，不能由入口存在推导已开放或已授权。
- `loginWithWechat` 保留既有申请与响应结构。401 `Error` 补列 `WECHAT_AUTH_FAILED`，新增 500 `INTERNAL_ERROR` 与 503 `DEPENDENCY_UNAVAILABLE` 的 JSON 错误响应。
- `listConsents` 新增 500 JSON 错误。200 JSON 在 `items` 外新增必填 `consentAdministrationRecovery`，范围限监护同意管理，合同明确其不构成家庭成员名册。
- `listComplianceNotices` 新增 500 JSON 错误。200 JSON 所用的 `Notice` 新增必填 `body`、`acceptanceText`、`acceptanceHash`、`revocationText`、`revocationHash`。新旧 payload 对严格校验存在双向版本不兼容：旧版 `Notice` schema 禁止新版新增字段，旧版 payload 又缺少新版必填字段。旧 `listConsents` 响应不满足新增必填字段。没有移除 operation、旧响应状态或媒体类型。部署版本与消费合同必须一致，回退需沿独立受审同步流程核对兼容性。

返修仍为 FE-001 ENGINEERING。继续保留原 FR、AC、T001–T014 及 #25 增量任务和历史证据。真实隔离后端工程验收仍为 `GET /api/v1/me` 的 200/401，按前述边界可初始化合成凭证。此同步没有新增家庭端调用、正式微信登录、服务开放、同意业务、受众规则、Step 4 或 FE-002 的实现准入。合同列出与当前冻结规划均不证明这些能力已在目标环境通过。

真实合同同步与现有应用状态索引有顺序依赖。把这两份官方合同替入前端 #25 的独立临时副本时，冻结 TypeScript 检查通过，应用测试 42 通过、1 失败。失败用例要求已提交状态索引与生成合同全量一致，准确发现新增路由和错误状态未纳入旧索引。同步候选须经合规的先行衔接和现行门禁，维持原等值断言。

## Scope

目标：建立足够小的原生微信运行入口和直接消费 generated OpenAPI types 的最小 HTTP Transport，通过真实 Runtime Confirmation 判断冻结方案，令 FE-002 在独立准入后可直接承接身份、Session、授权及家庭业务。本 Slice 不交付正式用户业务或产品视觉。

### FR-001 — Native Runtime Entry

在 apps/miniprogram/ 建立最小原生微信小程序入口，使用 TypeScript / WXML / WXSS，真实 DevTools 编译、Simulator 和目标真机运行。沿用 Owner 确认的小树荫助手及现有 AppID；按全新代码处理，不要求复用历史代码。Bootstrap 页面仅服务工程验证，不属于正式页面或导航。

### FR-002 — Runtime Compatibility Confirmation

在目标真实微信 Runtime 验证新候选原生 wx.request 的实际调用、请求方法/路径/参数、HTTP 状态码、响应读取、网络错误与 HTTP 错误区分、有界超时和显式取消（RequestTask.abort）、单次结算与晚到回调隔离；记录实际平台、工具、客户端、基础库版本、覆盖范围及限制。T005/T006 是正式 Transport 实现前的真实设备硬门槛，采用独立新候选证据，不复用或覆盖旧方案 BLOCKED 记录。普通 HTTP 与 chunked probe 分别取证，不以 Node/浏览器或模拟器代替目标真机。

### FR-003 — Typed Transport Entry

通过微信原生 wx.request + 最小薄强类型 Transport Adapter 直接消费 packages/generated/openapi.d.ts 的生成类型，HTTP 语义依据同源 openapi.json，保持方法、路径、参数、请求、响应及错误合同。禁止重复 DTO/schema、无约束类型断言掩盖不匹配、Fetch Polyfill 及通用 Networking Framework。依 FR-007 的批准及真实平台证据决定正式实现。

### FR-004 — Request Lifecycle

最小通信入口具备有界超时、显式取消、网络失败、HTTP 错误、单次结算、请求所有者生命周期及失效请求晚到成功/失败回调隔离。请求所有者结束后不得再更新其状态；取消、未知、失败不可视为成功。HTTP 错误与网络/取消/超时区别处理。不得提前实现 Session Framework、Session 世代管理、缓存、重试系统或业务状态管理平台。

### FR-005 — Real Backend Communication

使用 GET /api/v1/me 对实际非生产测试 Backend 验证合法预置测试凭证的 HTTP 200 与合同响应、无凭证 HTTP 401 与合同错误。记录部署 SHA、合同身份、环境与脱敏操作结果。凭证通过合法隔离方式提供，不写入代码、日志、fixture、URL 或公共存储；不收集真实家庭资料。不得提前实现登录、Session 或身份业务。healthz 不得单独替代正式 Typed Transport 合同验收。真实合同变化依当前 Authority 及正式影响评估处理。

### FR-006 — Chunked Runtime Probe

用 wx.request、enableChunked、onChunkReceived 在明确隔离的技术探针与非生产受控流源验证真实分块交付、字节读取、取消和中断，以及适用的切后台、网络变化。观察多个 chunk 在完整响应结束前到达，并与完整响应缓冲区分；记录实际交付行为与限制。不得实现生产 Streaming Parser、AI Run Recovery 或增量业务渲染，不得新增虚假 AI Run API，不以平台探针证明生产流式 readiness。

### FR-007 — Transport Decision Boundary

Owner 已确定的新候选为 wx.request + thin typed transport adapter（非上游强绑库）。工程 Authority 精确批准、相关冻结规划修订及独立于本角色的 Audit 1 续期完成且合入后，才可按冻结任务开展候选技术探针；T005/T006 必须以独立真实目标设备证据验证 FR-002，确认兼容且保持合同语义后才可继续 T007 起的正式 Transport 实现。不能满足则 STOP，提交真实证据及 targeted technical authority change request，等待正式批准；不得自行切换方案。原 openapi-fetch BLOCKED 证据保持原样，新候选使用独立证据记录。generated OpenAPI types 仍为唯一 Contract Type Authority；不因普通 HTTP 验证通过而宣称 AI 流式交付就绪。

### Engineering dependencies and phase boundary

- 遵循冻结工程工具版本 Node 26.13.0、Bun 1.4.4、TypeScript 5.9.3；直接依赖 exact version、lockfile 可复现。
- 首个正式应用测试接入范围仅限 Transport、请求生命周期和适用自动化联调，采用主仓锁定 Vitest 3.2.7（本次 backend main bun.lock 实际解析版本）；保留 Node 治理自测，不迁移无关测试，不建立通用测试平台。涉及验证入口或 CI 的必要接入遵守既有独立治理规则，不由本 Spec 自动批准治理变更。
- FE-001 当前 lib:["ES2020","DOM"]、skipLibCheck:true 是旧方案临时例外；优先恢复 lib:["ES2020"]、skipLibCheck:false，保留 strict、exactOptionalPropertyTypes、noUncheckedIndexedAccess、noEmit、types:[] 和现有应用/生成合同/类型负例检查范围。Plan AI 2 须基于实际候选应用代码、生成合同、实际锁定官方微信类型及真实有效类型负例的联合编译证据收敛；无应用代码 Main typecheck PASS 不足以撤销例外。不得伪造平台声明或自行延续/扩大例外；若联合编译冲突，STOP 并经最小受控工程决策解决。直接相关 tsconfig 修订可按现行工程 Authority 同 PR 机制办理，独立 tsconfig-only 路径仍可用；本候选不修改 tsconfig 或宣称验证通过。
- 实现路径 Ownership 在适用后续阶段仅登记实际需要的最小路径；本 Spec 不修改注册表或批准实现。
- 目标 DevTools、真机、基础库和测试部署、凭证、探针流源是 Developer 验收依赖，不是 Specify 阶段运行条件。实际缺失时对应开发验收 BLOCKED，不伪造。
- Step 4: NONE；正式用户体验、视觉及业务旅程不适用，仍须完成本 Slice 工程、合同、生命周期与真机验收。

### 2026-11-29 工程返修范围（Specify / Clarify 冻结）

返修基线为前端 `f206009406c634804cdf563709ea55d895ca3c90`，依据 2026-11-29《小树荫前端审核》第一节的工程缺陷。仍由 FE-001 承担，继续适用 FR-001–FR-007、AC-01–AC-09 与原 T001–T014 的定义、完成记录和证据。以下验收增量用于返修候选。冻结本节供 Plan AI 2 制定实施步骤、检查清单、增量任务和续期 Audit 1，按现行流程取得实施准入。

- **合同必填请求（FR-003，AC-03）。** 在现有 Transport 入口按 method/path 从生成合同派生 path、query、header 和 JSON body 的类型与必填性。存在任一必填输入时，省略整个 options 或省略必填分组、字段均应编译失败。以锁定编译器覆盖三个审计反例：微信登录无 body、创建 Case 有合法 body 但无幂等请求头、读取待绑定列表无 `personId`。各自保留合法对照，并保留可省略 options 的合法调用与现有错误 method/path 负例。
- **运行时协议（FR-003，AC-03、AC-04）。** 对正式 Transport 接受的每个 operation 和 status，依据同源生成 OpenAPI 判定响应媒体类型、是否有正文以及成功和错误正文的 schema，完成运行时验证后才返回有类型的结果。未声明状态、媒体类型不符、无效 JSON、缺失必填字段或字段类型不符进入明确的协议失败，既不返回成功数据，也不冒充合法 HTTP 错误。合法 HTTP 错误应保留合同状态和错误体。受控回归至少覆盖 `getMe` 的合法 200/401、200 空对象、缺账号 ID 和时间的身份 JSON、结构正确但声明 `text/plain` 的身份响应、合法媒体类型下缺字段或畸形 JSON 的 401，以及需要 JSON 的 200 空正文。覆盖 `logout` 合同允许的 204 无正文成功，调用端可识别成功且结果不携带数据；不接受带正文的 204。保留生成合同单一来源，无单独手写 DTO/schema。
- **平台超时（FR-002、FR-004，AC-04、AC-06）。** 本地超时先结算和微信报告平台超时先结算都归为 timeout。分别回归断网、显式取消、所有者失效、HTTP 或协议失败与晚到回调；同一请求仅结算一次，终态不受之后回调影响。确定性测试覆盖两种超时时序，适用真实微信运行时复验平台故障行为。
- **身份工程探针（FR-005，AC-05）。** 沿用指定隔离后端 `GET /api/v1/me` 与合成身份，凭证来源遵循上文的隔离初始化边界。合法凭证的 200 必须经过 Transport 合同验证并读出合同账号 ID；无凭证的 401 必须具备合同错误体且错误码为 `UNAUTHENTICATED`。受控反例复验缺字段或媒体类型错误时，探针不得显示对应 PASS、`account=undefined` 或总体通过。受控反例用于回归判定，实际隔离后端上的 200/401 仍需独立验收。
- **流式工程探针（FR-006，AC-07）。** 缓冲对照必须核验成功响应终态、实际最终有效载荷与同一受控流源预先可知的完整有效载荷相符（字节数及内容或摘要），并验证其缓冲交付特征。零字节、截断或错误内容均不得通过。切网用例须在同一请求已有数据交付后观察到目标真机实际网络变化，记录请求、变化时序及变化后继续交付或中断的可解释终态。缺实际切网证据、零 chunk 的连接关闭、单独出现失败回调或时间间隔均不足以通过。复验空缓冲和未切网的服务端关闭连接两个反例，并保留原分块、取消、切后台和中断覆盖。
- **工程页面布局（FR-001，AC-01、AC-02）。** 启动及既有全部技术探针页面在 390 CSS px 和至少一个更窄的受支持视口中保持控件、边框及诊断区域在可用宽度内。长诊断内容可完整读取，页面无横向溢出。以 DevTools Simulator 重现 390 px 的启动按钮与后端探针输入框、按钮问题，检查修复候选及其余探针；在适用目标真机复核正常启动和实际工程页可用性，记录实际视口。此项是工程布局验收。保留普通 HTTP、真实联调、请求故障和流探针各自的目标真机验证义务；Simulator 可以验布局及受控反例，不能代替真机网络、切后台或分块观察。

本次规划记录返修要求。当前候选的真机、外部联调及实际切网结果待实现阶段验证，缺条件时按原门禁记录 BLOCKED 或未验证。证据治理和交接文档更新由独立分支处理。家庭业务、Step 4、后端改动、上游条款及合同缺口继续遵循其各自的准入流程。

## Non-goals

正式登录、Session、家庭及身份业务；Home / Progress / Me 正式页面；正式导航和 Focus Flow；AI Chat、完整 AI Streaming / Recovery；Design System、TDesign 全面建设；通用 Networking Framework、全局状态管理平台；Backend Domain Logic、Backend API 重新设计、第二套 DTO/schema；漫画、教学媒体或媒体基础设施；运营后台实现；Foundation Hardening、治理系统重构；FE-002 或后续 Slice 提前开发。不得改变既有产品/技术 Authority、合同、权限、业务流程或自创产品状态。

## Acceptance Scenarios

### AC-01 — Native Build (FR-001)

使用实际微信 DevTools 构建最小原生项目，编译成功且 Simulator 正常运行 Bootstrap；记录实际构建、操作与观察结果。不以普通 TypeScript 构建代替原生编译。

### AC-02 — Real Device (FR-001, FR-002)

目标真机运行真实候选构建；记录设备、系统、微信客户端、基础库及 DevTools 版本、实际环境、操作和媒体证据。Simulator 不可替代真机。

### AC-03 — Contract Types (FR-003, FR-007)

直接使用 generated types；合法方法/路径及参数通过静态检查，非法路径、方法、参数、body 或响应字段有真实类型负例约束，响应和错误类型保持生成合同语义。实际候选应用、生成合同、官方微信类型与类型负例的联合编译用于验证临时 TypeScript 例外撤销条件。不得以重复 DTO/schema 或无约束断言绕过。

### AC-04 — HTTP Compatibility (FR-002, FR-003)

在目标真实微信 Runtime 实测新候选 wx.request 普通 HTTP 请求、状态码、响应读取、HTTP/网络错误区分、超时与显式取消及回调行为；独立记录真实平台限制与候选证据。若不兼容，按 AC-08 停止正式实现，不宣称通过；不得以模拟器、Node 或旧方案证据替代。

### AC-05 — Backend Integration (FR-005)

实际指定隔离测试 Backend 中，合法预置凭证请求 GET /api/v1/me 获得 200 与 MeResponse 合同响应，无凭证请求获得 401 与 UNAUTHENTICATED 合同错误。记录真实部署 SHA、合同身份及脱敏证据，不用 fixture/mock/healthz 代替。

### AC-06 — Failure and Cancellation (FR-004)

分别验证有界超时、网络失败、显式取消、HTTP 错误、请求所有者生命周期结束、失效请求晚到响应。观测失败分类、单次结算、取消或失效后的成功/失败回调不再更新对应状态；自动化可重复验证与适用真实平台证据结合，不能用 mock 证明平台事实。

### AC-07 — Chunked Platform Behavior (FR-006)

目标真实 Runtime 取得完整响应结束前的多次 chunk 交付、字节读取、取消/中断及适用的切后台和网络变化证据；区分实际分块与完整缓冲。若目标平台无法验证该行为，明确记录限制与未验证项，不宣称 AC-07 PASS 或生产 Streaming readiness。

### AC-08 — Authority Decision (FR-002, FR-007)

以新候选 T005/T006 独立真实设备证据支持 Transport 兼容性决定，满足 FR-007 才能实施 T007 起的正式 Transport；不兼容时 STOP 正式 Transport 实现，按 Authority 变更流程提交 targeted request，未批准不得替换方案或将阻断报告视为实现完成。历史 BLOCKED 证据不得覆盖或作为新候选 PASS。

### AC-09 — Engineering Verification (FR-001–FR-007)

完成适用 Authority/Contract Integrity 与 Freshness、Spec Governance、TypeScript、Vitest 正式应用测试及保留的治理自测、真实联调、真实设备证据和最终 Exact-head CI。所有适用未验证项或阻断缺陷须关闭后方可声明交付完成；独立 Audit 2 不由 Developer 或 Plan AI 1 替代。无产品视觉和正式业务旅程，明确标记不适用。

## Acceptance Evidence

本阶段只冻结验收义务；AC-01–AC-09 的实现、Runtime、联调、真机及应用测试均尚未执行，不得以本规划候选 CI 代替。

后续 Developer 依 specs/README.md 与 FE-DELIVERY 的正式证据规则提交适用 manual/device 记录于 tests/evidence/：type、result、reference、准确 base、candidateFiles（Change Binding 中排除 tests/evidence/ 的全部路径与 SHA-256）、design（真实 unit、selector、完整文件 SHA-256）、observedAt、environment、operations（action/expected/actual）、artifacts（真实路径与 SHA-256）、defects、unverified。device 至少一份当前候选真实适用媒体；manual 按实际适用性留证，不强造截图。证据仅使用隔离测试内容并脱敏。候选内容变化导致绑定失配时重新取证；未验证或有阻断缺陷不能标记 PASS。独立 Audit 2 绑定实际 Exact Head 并读取真实媒体、环境、操作及结果；CI 只证明适用机器检查，不代替独立判断。

Specify / Clarify：FR-001–FR-007、AC-01–AC-09 的原验收义务保持，仅收敛新技术选型及其验证边界。历史 Specify 采用 GitHub-native 创建，未执行 Spec Kit CLI，不冒充 CLI 结果。本次定向候选同样仅 GitHub-native 修订；待 Owner 精确内容批准、Plan AI 2 下游规划收敛及 Audit 1 续期、现行治理及正式合入。Developer 恢复与新候选 Runtime PASS 均未授权/验证。

## T021 / T023 定向验收修订

本节仅更新当前返修 T021、T023 的证据方式。此前原生事件和真机晚到回调的执行描述，以本节和对应 Plan 为准。T001–T014 的冻结定义、完成记录及原始证据保持原样，T015–T020、T022、T024 的验收条件维持。

- **T021。** 组合证据须同时包含当前适用构建的真机原生回调、实际超时、显式取消、Owner 失效及单次结算，以及经正式 Transport 回调路径的确定性竞争证据。分别验证显式取消、本地超时、Owner 失效后的晚到成功和非取消型失败，覆盖平台先超时分类及适用资源清理。终态不可改写，失效请求不得产生过期状态写入。确定性证据与真机观察分别标注。实际视口、工程页可用性和适用性能测量须记录构建、启动和缓存条件，不设新增性能阈值。
- **T023。** 必须在同一实际真机请求中确认初始网络、首个有效 Chunk、首块后且终态前真实观测的状态改变、变化后正确数据交付或具有正确部分数据的可解释离线失败，以及实际终态与同轮媒体。微信原生网络事件与微信运行时有界状态采样均可作为变化来源。未知、过期、跨请求、终态后或模拟状态无效；仅服务端断流、手机操作或网络图标不足以通过。真实变化未观察到时保持 NOT VERIFIED。

## 2026-11-30 生成合同同步

后端 #240、#246 对应当前锁定的同源生成合同。通用 Transport 覆盖 56 条路径、57 个操作和 311 个响应槽，其中 310 个为 JSON，唯一无正文响应仍为 logout 204。新增的首份陈述回执读取也纳入完整合同闭包。已完成 T016 的历史数量和证据按当时快照保留。

## 2026-11-30 干预选项目录合同同步

后端 #257 新增的只读干预选项目录及 #262 的源约束修复纳入通用 Transport 的合同闭包。以 `.specify/contract-source.json` 绑定的后端 `465008fb118fe07a740733dced3321cbc9b764d9` 为本轮快照。前节 #240、#246 的数量为上一轮同步记录。

[CONTRACT] GET /api/v1/cases/{id}/interventions

通用覆盖为 57 条路径、58 个操作、317 个响应槽，含 316 个 JSON 响应及唯一无正文的 logout 204。新增目录的 200、401、404、409、422、500 均为 JSON。`AVAILABLE` 要求至少一个选项。`UNAVAILABLE` 和 `NONE_ELIGIBLE` 的正式 JSON 约束为空数组，生成声明以 `unknown[]` 表示两分支的选项字段，实际 Transport 按 schema 检查长度。目录、权限和资格由后端提供。本切片仅负责工程传输。

## 2026-12-01 V1 Authority 与生成合同同步

以来源清单绑定的后端 `8f65ac7bc2b05d90bc6682af7353fae70d3cba95` 为本轮正式快照。后端 #159、#161、#164 更新参与应答与证据恢复、情绪调节 1 的进度路径及服务端节点内容。已登记的工程 Authority 引用与 §18.4 流式验收判定继续适用。业务流程、受众、状态及内容语义由后端提供，由对应业务切片评估消费。

[CONTRACT] POST /api/v1/participations/{id}/responses

通用 Transport 覆盖 58 条路径、59 个操作、323 个响应槽，含 322 个 JSON 响应及唯一无正文的 logout 204。新增参与应答为 201、401、403、404、409、422。既有 assessments、scene、node read 和 node response 的响应定义按正式快照再生，不实现参与应答、情绪调节或节点渲染业务逻辑。

## Digital Use 节点指引合同同步

来源清单绑定的后端正式快照 `4b3f2ad1a73f1afa46aab3944c557dc667444a2e` 扩充已登记的 `GET /api/v1/cases/{id}/scene/nodes/{nodeCode}`。200 JSON 的 `content` 增加可选的 `disclosure`、`navigation`（#185）、`explicitIntentSubmission`、`interview`（#290）和 `quiz`（#294）。其中披露正文仍使用 `content.body`，分流题的 `submissionKind` 增加 `CHOICE`。节点内容和目标清单的 `missing[].contentKind` 增加 `CLARIFICATION_STATE_UNAVAILABLE`。通用覆盖为 58 条路径、59 个操作、322 个 JSON 响应及唯一无正文的 logout 204。

## 节点答复、参与应答与对话合同同步

后端正式快照 `f44ba73d7e8565539dd91171647f5caa0fc088bd` 纳入 #310、#298 和 #326。通用 Transport 覆盖 59 条路径、60 个操作、327 个 JSON 响应及 logout 204 空响应。

- `POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses` 的既有请求支持初次节点修订号 0，并声明三个可按命令提供的字段 `expectedScenePackageVersion: "v1"`、`expectedSelectionRevision` 和 `expectedTargetRevision`。服务端按节点和命令确定所需版本，客户端按获准事实提供版本，不推断可达性或填补缺失值。该操作各响应槽保持原合同。
- `POST /api/v1/participations/{id}/responses` 保留原私密对话请求与 201 响应。同时支持本人确认、撤回 Goal 责任，201 由原应答 DTO 或按 `operation` 区分的两种受限回执组成。两种责任回执均不含私密对话或行动正文，撤回回执必有 `retractedAssertionId`。FE-001 只负责类型与通用 Transport；参与资格和对 Goal 的影响由后端确定。

[CONTRACT] GET /api/v1/ai-runs/{id}

- `POST /api/v1/cases/{id}/messages` 保留既有普通消息与首份问题陈述请求，新增 `mode: "DIALOGUE"`。201 响应为原有消息回执或已持久化的对话终态回执 `persisted: true`、`state: "FAILED"`、`error_code: "DIALOGUE_RUNTIME_UNAVAILABLE"`。只有 DIALOGUE 返回指向运行资源的 `Location`，当前通用 Transport 读回执正文中的 `run_id` 作为回读路径参数。
- `GET /api/v1/ai-runs/{id}` 的获准回读返回同一终态形状，HTTP 响应覆盖 200、401、404、409、500。客户端保留正文终态，HTTP 201 或 200 表示回执传输成功。助手回复、生产流与完整 AI 恢复仍待相应合同及验收。

## 照护者干预与行动计划草案合同同步

三条操作最初随 #247 合入 `597d7408c9f7863f277c1d4d39611efd6e05a089`，在 #49 同步源 `499cf1bfef3a9ee5156975c2fe5e542ba2691f50` 中逐项一致。涵盖当前获准的干预选择回执、照护者 `ACTION_PLAN` 草案提议及按已知版本 ID 的准确读取。两个 POST 要求正式 `If-Match` 和 `Idempotency-Key`，成功响应均为 201；准确读取为 200。选择回执为 `NEEDS_REVIEW`，提议和读取的计划为 `DRAFT / NEEDS_REVIEW`，`confirmation` 与 `followup` 均为 null。通用 Transport 覆盖 62 路径、63 操作、345 个 JSON 响应和 1 个无正文响应。相应当前权限及实际可用性由后端决定。[后端 #247](https://github.com/pyxm1618/xiaoshuyin/pull/247)

[CONTRACT] POST /api/v1/cases/{id}/interventions/{code}/select
[CONTRACT] POST /api/v1/cases/{id}/plans/propose
[CONTRACT] GET /api/v1/plans/{id}

## 首份问题陈述与 Assessment 启动合同同步

- 正式后端快照 `499cf1bfef3a9ee5156975c2fe5e542ba2691f50` 保留只含 `targetPersonId`、`expectedCaseVersion` 的原请求分支，并新增显式 `mode: "INITIAL_PROBLEM_STATEMENT"` 分支。该分支须带真实的 `initialStatementId`。两分支均限制顶层附加字段，使用同一公开路径和既有响应状态。422 保留前一版本的响应分支，并新增 `TRACEABLE_PROBLEM_STATEMENT_REQUIRED` 错误形状。FE-001 只同步生成类型和通用响应校验。陈述来源、Case 绑定、适用分支与 W2/W3 消费和验收，继续由 FE-004 #34 与其后端 Owner 负责。 [后端 #308](https://github.com/pyxm1618/xiaoshuyin/pull/308)

## 手机合约生效版与待签修订的并列读取合同同步

后端 #332 正式发布源 `3a1f3b33290658e95ca594026caec4fbd9d2bd9a` 新增 `getCurrentPhoneUseContractVersions`。该 bearer GET 以 Case ID 定位，200 返回两个必有且分别可以为空的字段。 `activeVersion` 存在时包含准确的合约 DTO 与服务端当前 `execution` 结果，状态为 `EXECUTABLE` 或带 `reasonCode` 的 `BLOCKED`；`openRevision` 返回开放修订的准确 DTO。旧 `current` 仍是单份 DTO。FE-001 镜像类型与通用响应校验。FE-012 按服务端受众与执行结果消费，在真实同案签署、失权、回访和目标设备中取证。前端不从草稿存在、Case 状态或 FAQ 自行判断执行资格。 [后端 #332](https://github.com/pyxm1618/xiaoshuyin/pull/332)

## 照护者行动计划可行性及确认合同同步

后端 #333 正式生成源 `d49697143a4e5104e5998a5e486fbca4faa2ef1e` 增加 `recordCaregiverPlanFeasibility` 和 `confirmCaregiverActionPlan`。两个写操作均使用 bearer、`If-Match` 和 `Idempotency-Key`，请求必须绑定准确的 `version` 和 `contentHash`。可行性写入接受 `CAN_EXECUTE`、`NEEDS_ADJUSTMENT` 或 `UNSURE` 及可选 `constraintNote`，200 返回原答复、服务端结果及原因和评估时间。确认请求明确提交 `decision: CONFIRM`，200 返回激活后的指定版本。两个写操作的响应均为 JSON（200／401／404／409／422／500）。[后端 #333](https://github.com/pyxm1618/xiaoshuyin/pull/333)

[CONTRACT] POST /api/v1/plans/{id}/feasibility
[CONTRACT] POST /api/v1/plans/{id}/confirm

既有 `getCaregiverActionPlanVersion` 的 200 与确认 200 共同采用 `CaregiverPlanVersion`。指定版本读取保留原必填字段并增加可选 `feasibility`，同时扩展 `status`、计划及干预回执的 `reviewState`，允许返回当前确认和跟进事实。读路径、方法和错误响应继续沿用。草案提议的响应形状与 #332 手机约定并列读取的完整合同均保持一致。

FE-001 通用 Transport 覆盖 65 路径、66 操作、364 个 JSON 响应与 1 个无正文响应。FE-007 负责真实照护者答复、精确版本回读、确认和权限的产品联验。生效任务、实际触达、目标环境与微信设备仍依各自的合同和实际取证。

## 2026-12-08 正式同源同步与 FE-001 接口兼容性影响

> 以下是 `80db608d` 候选的历史中间事实，原续审未完成签发；当前来源、数量及 GET 导出状态以本文末尾“最新正式来源收敛”节为准。保留该候选及原始证据，不将其当作当前 Audit 1。

前端基线为 `5761e8fdaa0a4e57d98fa31c06afde7c6b48f65e`（#53 合入；该 Main 的 CI `47957332729` 六项成功，仅证明基线）。本次两份来源清单均绑定正式后端 `80db608d21cdccf82fec1abb6a22dc4a94a49525`，不采用旧预览或模拟规划／审核。复核时实际后端 Main 已推进至 `6066948d8c179f715458d9f65cbc1755e08e4869`（#371），全部九份 Authority 与两份生成合同的完整 blob 仍与正式同源 `80db608d` 一致。依既有 Freshness 规则记录无关主线漂移，不手改官方镜像或扩大同步范围。

- `packages/generated/openapi.json`：Git blob `f4ecb63090e769f6a8240f928220e0194c7d6be2`；SHA-256 `709f461c94e7cd548812e50e9e169b070c63cb76567ee8c648e1957e4766ba19`。
- `packages/generated/openapi.d.ts`：Git blob `863671181704f9602a711bab5754615a5dc93d69`；SHA-256 `07bbfd12cb49aef10802ec3fdf3f1618835fe3f1590b5affcd1b4f67451a0d45`。
- [正式生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/80db608d21cdccf82fec1abb6a22dc4a94a49525/packages/generated/openapi.json)与来源清单共同确定本轮输入；OpenAPI `3.1.0`、`info.version: 0.1.0-plan` 保持。

### 新增的通用合同生成依赖

[CONTRACT] GET /api/v1/cases/{id}/tasks
[CONTRACT] POST /api/v1/cases/{id}/checkins
[CONTRACT] GET /api/v1/cases/{id}/followups
[CONTRACT] GET /api/v1/cases/{id}/reviews
[CONTRACT] POST /api/v1/cases/{id}/reviews

| Operation ID | 成功 JSON 合同 | 必填输入 |
| --- | --- | --- |
| `listCaregiverPlanTasks` | 200 `CaregiverExecutionTaskCollection` | 路径级 `id`；query `planVersionId` |
| `recordCaregiverPlanCheckin` | 201 `CaregiverCheckinReceipt` | 路径级 `id`；`If-Match`、`Idempotency-Key`；JSON `CaregiverCheckinRequest` |
| `listCaregiverPlanFollowups` | 200 `CaregiverExecutionFollowupCollection` | 路径级 `id`；query `planVersionId` |
| `listCaregiverPlanReviews` | 200 `CaregiverReviewCollection` | 路径级 `id`；query `planVersionId` |
| `mutateCaregiverPlanReview` | 200 `CaregiverReviewOpenView` | 路径级 `id`；`If-Match`、`Idempotency-Key`；JSON `CaregiverOpenReviewRequest` |

五项均声明 bearer 认证及 401／404／409／422／500 JSON 错误。三个 GET 没有请求体，两个 POST 的 JSON 请求体必填。成功响应声明 ETag 与 `Cache-Control: no-store`；本轮不扩展 Adapter 的响应头暴露边界。完整请求、响应、参数、安全、servers 和传递引用进入 FE-001 的全量依赖，不以局部任务范围缩减 Freshness。

相对基线，无旧操作或组件删除、改写，既有 66 项操作的完整依赖及全局安全／servers 保持。新增四条路径、五项操作，累计 69 路径、71 操作、394 个 JSON 响应和唯一无正文的 logout 204。受控传输维护只承接合法 Path Item 元数据过滤及当前响应的 `number`／`contains`：数值须有限，数组须有符合子 schema 的成员，并继续满足原 items、长度与其他约束。保留原媒体、空正文、错误、类型及完整闭包断言；新增合成回归与路径级参数／必填 query 类型正负例，不另建 DTO、业务规则或测试平台。

### Authority 影响与未授予能力

唯一变化的 imported 文件为 `Docs/V1技术设计.md`，Git blob 从 `f84ed89710bf040500f520e5b6e82362c2cd5a26` 到 `669230cca52262ed88f9442dadd8ef8f6539077d`（新 SHA-256 `ac12004f9dbecb8911b0d300532eb5d7baa27ec744e750e8d67e04551afa9551`）。§28.3 新增 12 行，说明 FE-003 回访与 FE-006 当前 Goal 的有限只读边界。FE-001 已登记的六个技术选择器、§18.4、工程边界和冻结 Step 1–3 不变；仍按整个已引用文件同步并评估基线唯一相关 Spec。

文档中的 return-summary 与 goals/current 两个 GET 尚未在本轮生成合同导出，不能列为已有 operation 或自行实现替代接口。真实来源、当前授权和动作资格仍由后端拥有。任务／打卡、机械 Open 与随访读取只增加通用传输依赖，不证明现实行动完成、正式专业复盘结论、实际联系／投递、目标环境或发布资格；FE-009、FE-013、FE-014 及 FE-003／FE-006 继续在各自批准范围取证。

FR-001–FR-007、AC-01–AC-09、Plan、Checklist、全部任务定义／完成框和 Ownership 保持原字节。本次仅补录真实同步依赖与影响，ENGINEERING／Business Semantics NONE／Phase NOT APPLICABLE／Step 4 NONE 继续成立，不重规划或新增任务。现有 T023 外部真实切网义务及历史台账不由本次工程回归改写。最终候选的正式 remote 检查、Exact Head CI、独立 Audit 2 与 Owner 合并决定仍由后续交付取得，不在此宣称通过。

## 2026-12-08 最新正式来源收敛（54f622e9）

同一受控修复 PR 继续以前端 `5761e8fdaa0a4e57d98fa31c06afde7c6b48f65e` 为准确基线。两份来源清单现均绑定后端 Main `54f622e990cd63152ea96d20bece05cc4da279c6`（#378）；独立 Plan AI 2 通过 GitHub 只读 commit→tree→blob 及正式 preview／当前文件字节核对全部九份 Authority 和两份生成合同。不得继续把 `80db608d` 或旧远端结果作为最新全量合同准入。

- `packages/generated/openapi.json`：Git blob `4c3261703115c8f2d5c42a8673c5f05fcb4612cc`，SHA-256 `8b52aa522d7aa736b26f5f3f2886499191cd05bbd9838fd3202fdeb0f8da6d02`。
- `packages/generated/openapi.d.ts`：Git blob `981f7d5e7283ccde926bea35761a4568ce882b12`，SHA-256 `9b8cd2fdf57a513d4b8af1b68262f65f1af86ac06bd118fec66eb4f1fa45e612`。
- [当前正式生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/54f622e990cd63152ea96d20bece05cc4da279c6/packages/generated/openapi.json)保持 OpenAPI `3.1.0`、`info.version: 0.1.0-plan`。

[CONTRACT] GET /api/v1/cases/{id}/goals/current

`getCurrentGoal` 使用 bearer 及必填 `CaseId` 路径参数 `id`，无请求体、query、header 或 cookie 参数；声明 200／401／404／409／422／500，全部为 JSON。200 使用新增的严格独立 `CurrentGoalResponse`，必有 `caseId`、`caseVersion`、`currentFormulation`、`goal`、`save`、`confirm`。当前 F 与 Goal 所绑定 F 分开，Goal 的 `ABSENT`、`MASKED`、`PRESENT` 及 SAVE／CONFIRM 的 `ALLOWED`、`BLOCKED`、`UNKNOWN` 均是服务端投影，不是客户端资格判断；后续写命令仍由原 owner 独立重验。

相对 `80db608d`，仅新增此 GET、`CurrentGoalResponse` 及六个响应，原 71 项操作的完整请求／响应／参数／权限／servers／传递组件保持；原组件和生成操作类型保持。相对前端基线，累计新增五条路径、六项操作、30 个 schema 和一个 `CaseVersion` 参数，无旧操作或组件改写／删除。全量 Transport 现覆盖 70 路径、72 操作、400 JSON 响应及唯一 logout 204 空响应；派生响应 schema 从历史 525 增至 575，新增 50 项全部属于新 GET 的真实闭包。全量依赖为 142 个本地引用，其中响应引用 94 个；不缩成局部任务检查。

九份 Authority 与前候选完整字节一致，唯一相对基线的变化仍为 V1 技术设计 §28.3 的 12 行，整文件 tuple 和 `authorityImpact` 不变。上节“两项 GET 均未导出”只适用于旧候选：`goals/current` 现在真实导出；`return-summary` 仍未导出，不能伪造 operation、替代 API 或据此开放 FE-003。Authority 同步记录中的文档 GET 不单独构成导出证明，以真实合同分别判定。

本次维护仍只使用冻结权限内的五份生成器／解码器／合同测试／类型夹具及派生索引，除按实刷新 72／400 计数外兼容实现未再改变。保全既有断言与依赖，继承 `number` 有限数／const、`contains` 至少一项、items／长度及未知关键字拒绝的正负例。只同步通用工程传输，不实现 Goal 读取页面、业务命令、授权／资格／专业判断；FR 7／7、AC 9／9、ENGINEERING／NONE／NOT APPLICABLE／Step 4 NONE 与原 Plan、Checklist、Tasks、Ownership 继续适用。

新独立 Plan AI 2 的真实身份、继承范围、增量判断和候选五工件绑定见本次 `audit1.json` 与仓库外 `evidence/plan-ai2-final-20261208-dab15410e/`。原会话及 `no_capacity`、模拟、未签发记录均不作 PASS。Tasks 的既有 24 个勾选与索引 23／24、T023 DEFERRED 差异保留，不重判历史切网验收。正式 remote、最终 Exact Head CI、全新独立 Audit 2 和 Owner 合并决定仍是后续门槛。

## 2026-12-10 Case 回访摘要合同同步候选

本候选以前端 `94d10eaadeb5971fb192f16a64641dd8c70666c1` 为基线，导入后端正式生成合同 `45ace996e6306ff50e930e32add69e8c2349b62d`。两份文件的 blob 和 SHA-256 按正式预览落入 `.specify/contract-source.json`。

[CONTRACT] GET /api/v1/cases/{id}/return-summary

`getCaseReturnSummary` 使用 bearer 认证及必填 Case ID 路径参数，无查询参数或请求体。200 返回独立 `CaseReturnSummaryResponse`，401、404、409、500 也返回 JSON，409 可返回 `CurrentFamilyAmbiguousError` 或 `CasePhaseConflictError`。Case 状态、当前查看者可见事实和可执行资格由服务端返回。原 `getCase`／`listCases` 合同保持。

共享 Transport 依赖总量为 71 路径、73 操作、405 JSON 响应、1 个 logout 204 无正文响应及 612 个派生 schema。原 FR-001–FR-007、AC-01–AC-09 及冻结任务继续适用。参见本候选影响分析；独立 Audit 1 续期仍待签发。

## 2026-12-10 首答合同同步增量

后端正式源 `5d1b8eb542f535e03aa8a4579d124c4503fa505b` 在前节已审回访合同基础上，扩充两条原有合同。读取 Digital Use 节点可得到可选的 `firstAnswerChallenge`，签发时响应声明 `Cache-Control: private, no-store`。既有 `DIALOGUE` 消息请求可携带该 challenge，409 新增 `A2001_FIRST_ANSWER_UNAVAILABLE` 分支。回访操作和计数保持，派生 schema 增至 614。FE-001 继续执行原全量 Transport 验证及冻结验收义务。

### 2026-12-11 正式合同同步

正式生成件固定在后端 Main `fedff1331474ec97f30926ec8cdaed0761c5e0c5`，保留前节回访和首答协议。基于原生成器更新共享 Transport 索引，当前覆盖 80 个路径、83 个操作、481 个 JSON 响应及 1 个无正文响应。FR-001–FR-007、AC-01–AC-09 及冻结任务继续适用。工作人员转介读取接口随上游原件导入，前端功能依其独立工作线准入。

### 2026-12-11 Case 复盘合同差量

后端 Main `d216e1274f7db7a58cced6a927a46360928c6ae6` 扩展既有 Case 复盘读写合同。共享 Transport 对正式原件再生索引，继续覆盖 83 个操作、481 个 JSON 响应及 1 个无正文响应。原冻结要求、任务及验收约束继续适用。暂停与恢复的前端功能依独立工作线准入。

### 2026-12-11 正式回访与本人参与标识合同同步

后端 Main `0936da22c0b6a08b42bef76d7ac9b20ae168c1b3` 的正式合同与 V1 技术设计同源。#418 的 `GET /api/v1/cases/{id}/followups` 保留按 `planVersionId` 读取的精确历史，新增与其互斥的 `view=CURRENT_CONFIRMED_RETURN`。#424 的 `GET /api/v1/participations/self/active` 只读本人当前获准的参与标识，成功响应标明 `private, no-store`。Transport 继续从正式生成件派生索引，覆盖 84 个操作、484 个 JSON 响应与 1 个无正文响应。原冻结要求、任务、授权与验收仍适用。新增前端业务按独立工作线准入。

按 Plan ID 读取的既有 Transport 调用在生成解码后仅接受对应的精确历史分支，保持现行应用类型兼容。当前回访通过正式 opt-in 查询，生成的通用响应仍保留两分支。

## 2026-12-31 T026：正式应用非流式 HTTP 本地脱敏诊断（F05-1 工程子件）

[AUTH:FE-ENGINEERING] 请求、可靠性与隐私

在既有 FR-004／005 的请求所有权、唯一结算、可靠性及隐私约束内，为正常应用进入同一通用 Transport 的已获准非流式 HTTP 请求新增有限本地工程诊断。该范围不是某一页面独占：包括原 FE-015 T110 正常文本下载与 T112 原 `originalAttachment:true` 字节下载成功通过原前置校验的请求。只有原 `createRequestOwner` 产生的 authentic active outer signal 可观察；不为诊断新增 owner。预检拒绝、已撤 owner、未提供或非原 signal 不产生可读 HTTP 诊断记录。

同一 owner 范围内的独立局部匿名编号关联原受理 START 及唯一终态 TERMINAL；编号不从身份、路由、请求内容或时间派生，不用全进程公用递增序号。仅记录固定 result.kind（data/progress/http/network/timeout/cancelled/invalid）与有限非负相对毫秒，不记录远端错误字符串、HTTP 状态明细、URL、身份、凭据、请求或响应内容、头、文件及原始字节、版本、游标、收件号、绝对时间或任何业务标签。最多保留 32 个请求的成对事件；自受理 60 秒后查询不可读，通过读／写惰性剪除，不承诺定时物理擦除。撤销外层 owner 先清所辖记录再通知原监听，已取消范围不可查询，迟回不能复活或影响当前 owner；已取得的安全快照不承诺强制擦除。无存储、网络上报、日志、追加 HTTP 头、跨端 trace、运营人员入口、新业务权限或消费者。诊断时钟或记录故障不得改变原请求及终态。固定 data 仅指原 Transport 解码结果，不代表业务处理、实际文件写入或送达。

维持 ENGINEERING / NONE / NOT APPLICABLE / Step 4 NONE。新诊断不改变任何正式业务或临床语义、合规、安全、身份、授权、附件或服务端合同。全部既有任务和证据继续有效，仅新增 T026，实际应用定向验证不等同真实微信、服务端 APM、生产或整项 F05-1。

## M1 · T025：按实际发出的请求严格分派同一操作的回包

**性质：** 在原 FR-004/005、API 契约与强类型客户端（§27A）下限定通用传输层；维持 ENGINEERING / NONE / NOT APPLICABLE / Step 4 NONE。前端只证明“这是当前请求的有效回包”，不判断家庭身份、领域资格、专业分流、目标合格或是否已得到家长确认。以下分别是收到回包的必要条件，不是页面可推进的充分条件。

1. **请求、线路与回包三者相符。** 先以现有强类型入口和调用者明确给出的 method、资源、query/body、条件头、幂等键及必要的本地选择项确定唯一分支，再核真实序列化 URL、请求头和正文；不能用返回值反选请求。按同源生成合同解码该 operation/status 的完整形状，再按以下请求条件收窄；字段、资源、状态、媒体、头或分支错配均不交付成功。不得重复、混用、自动降级、从相同 URL 或同名状态推断。只在原请求所有权内交付；换案、换人、撤权或迟回不能恢复旧私有资料。本地专用选项不进入 HTTP。
2. **成员资料。** 原 GET own-observed-member-names 默认（可有适用 after）只能收 AVAILABLE 的本人已记称呼行或仅 state=UNAVAILABLE；显式 view=OWN_CREATED_UNNAMED 只能收同名 state 的本人创建行或同形不可用。前者是 personId、valueId、displayName、source=GUARDIAN_OBSERVATION、recordedAt，后者是 personId、creationRef、createdAt、ageBand=MINOR_14_17；保留各自的服务端游标，不能交叉。GET 无正文，所声明的 200/401/403/422/503 均要求 private, no-store。原条件 PATCH members/{personId} 必须经本地 ownObservedMemberName=true 入口且仅有单项 DISPLAY_NAME/GUARDIAN_OBSERVATION、独立幂等键、一个强 If-Match。已记称呼用精确 "ppv-<valueId>"，首填用精确 "created-<creationRef>"；弱、通配、多值或错类一律不当合法条件写。冷写成功只收空 204/private, no-store，冷支 503 保留其隐私要求；原暖态 200、原错误及普通资料办理不变，不以暖 200 代冷成功。
3. **原案重核。** GET scene 无 view 沿用 DIGITAL_USE 快照；A2001_AFTER_ADVICE 仅原可用选择或原不可用；PROBLEM_FORMULATION_RECHECK 仅接同案重核专用 AVAILABLE、PRESENTED_RECHECK 或仅 status=UNAVAILABLE。两个显式私有读保留实际 private, no-store（含错误），普通读不强加该条件。重核 AVAILABLE 核目标、案版、场景包 v1、节点修订、理解 ID/版、currentBasis、manualReview、items 和唯一 allowedActions=[RECHECK_PROBLEM_FORMULATION]；PRESENTED_RECHECK 有相应身份/版本与人工项，无 currentBasis、allowedActions，不是 CONFIRMED。AUTOMATIC_ONLY 的 items 必空；可保留或须另审的内容严格按各类原定义，已移除/不可用项不得夹带正文。任何 AVAILABLE 不能与 after-advice 的 allowedChoices 相互冒用。POST scene/nodes/01003/responses 在原动作外仅新增准确 RECHECK_PROBLEM_FORMULATION 分派：原目标、预期案版/节点修订/场景包 v1 与预期理解 ID/版、manualReviewAction、原幂等条件俱全；拒把答题输入/发布凭证混入本动作，别的节点不走此分支。200 是原 DigitalUseSceneResponse，不是重核 GET 投影，更非家长确认。既有答题、A4011、其它节点及其输入限制保留。
4. **同版目标的三种读。** GET goals/current 无相关 query 不得返回两种本人资料；完整 baselineForGoalId + baselineForGoalVersion 只收 ownOriginalBaseline；完整 observationForGoalId + observationForGoalVersion + observationKind=PENDING/ADOPTED 只收 ownCurrentObservation。互斥、无缺项/多值，ID 与正整数版本按合同。专用可用内容须匹配本次请求、外层案/案版、当前理解及目标 ID/版，观察种类也须一致；不可用是对应资料块内仅 state=UNAVAILABLE。DIRECT 只携 selectionToken；RESPONSIBILITY_SUCCESSOR 仅在真实已采用来源携 adoptedGoalVersion，不作待采用 token 或 SAVE 权。三个读的成功 200 按实际合同要求单一 no-store，不把私有 scene 的头套到此处，不把错误当预期成功。
5. **消息与首录/现稿区分。** 原普通消息、DIALOGUE、INITIAL_PROBLEM_STATEMENT 和已经独立选择的 FIRST_GOAL_BASELINE 与回执不变。CURRENT_GOAL_OBSERVATION 须经独立本地选择，除原路径及幂等条件外须有该 mode、本人 content、expectedCaseVersion、formulationId/version、goalId/version 和 selection：RECORD_IF_NONE 或 REPLACE_PENDING + expectedSelectionToken；单一强 "case-vN" 与所发正文案版精确相同。201/no-store 按原 Location 与本次资源核最小 id、caseId、recordedAt，不接对白运行回执或基线回执冒名，不把记录视作采用、SAVE 或 CONFIRM。
6. **验收边界。** 同 URL 的正反交换、相同不可用形状、缺/多/矛盾条件、丢版本、错人错案、旧所有者和晚回、错误状态/媒体/头以实际原传输入口检验。类型只从正式生成件派生，不增加影子 DTO 或削弱旧校验。保留完整生成闭包、FE015 原普通文本及字节下载、T026 原真实 active owner、相对时钟、唯一终态、撤销与隐私；不新增诊断字段/正文留存。各业务页实际可达、资料来源、同案推进及普通 PG 回读另行验证，不能用本条传输测试代替。
