# Analyze — FE-001 — WeChat Runtime & Typed Transport Entry

> 2026-11-28 原实施规划与审核记录。2026-11-29 返修执行以本文末尾的返修章节为准。

## Review basis and method

Plan AI 2 independent final planning closeout & Audit 1 review on `plan/001-fe-transport-authority-reconciliation` against live remote truth:
- Frontend Main: `c1d6b2eff79b6d50ad845ce404a2d5a603c477bb` (PR #22 merged; CI run `46099080689` 6/6 PASS). This branch was rebased onto it and `authority-downstream-impact.json` `base` plus `audit1.json` `authorityImpact` are recomputed for that exact base.
- Backend Main: `47b3d16b89d8e77d3b8e1b907a3df359cd2f26e7` (latest commit closes a Consent propagation finding and Compliance lock contention; it does not touch imported Authority or generated contract files, so the freshness rules yield `CURRENT`, not a mechanical block).
- Authority source manifest `1c5b64012c0b9c5b173d67eabc3acfaae9450f6c` (9/9 blobs `CURRENT`), Contract source manifest `9a1589a88729be46eadf81279d8a1eb7628cf29b` (2/2 blobs `CURRENT`), verified via `authority:check --remote` and `contract:check --remote` against upstream main `47b3d16`.
- Plan AI 1 exact candidate files (unchanged by Plan AI 2, byte-level SHA-256 independently recomputed and verified):
  - `Docs/frontend/engineering/V1前端工程技术设计.md`: before `b5176fa3e9460f5efd30ead31fa1421518568167f0dd966e2445b1c006928a62` -> after `e1f3824acb9e5ca308fd0f403881c4ccbc0ad12731dad08458b0a2d042257184` (blob `8001da926e3d48cdbb1da57b0473efdaee3ce97c` -> `41bde47f87c99569b93c37cbd57360378adb9aca`).
  - `Docs/frontend/engineering/前后端合同与集成规范.md`: before `8b21da566808171b34e18cfa9c35933759de218a0189b2b3dfce6fb7d34687f8` -> after `512e44b5e2bb5d79864efce101098c8ac08d1fedfa0e5284966a1b5d95f967fd` (blob `2ace93f1b5e865492f8f459d7f9006270e0c6a06` -> `05cba375d85e8d57a4a8a44683d66c361a9cd5f1`).
  - `specs/001-fe-wechat-runtime-transport/spec.md`: before `3ee21155974f6d52431bd77e60d1e57c0276ce1b3ef3e52e30b200628505a599` -> after `29d1ab08e499520e2bec123e8119e5a576558e547160172309aa9235c2838d2f` (blob `4e0d6db53920a31869ebba135daadc5f07df152e` -> `0fc594b2150c0b2bc589e535bab9779660156682`).
- Original Developer Head `8c72fcf231148623c1e6e027989f32692181413b`: inspected existing app/bootstrap/probe/test/evidence files (`runtime-compatibility.json` and `transport-decision.json` BLOCKED records for `openapi-fetch 0.17.0` confirmed intact).
- Locked TypeScript Joint Compilation Verification: executed in an isolated scratch workspace with the exact locked toolchain (Node `26.13.0`, Bun `1.4.4`, TypeScript `5.9.3`, Vitest `3.2.7`, `miniprogram-api-typings@5.3.1`), combining Main `c1d6b2e` generated `openapi.d.ts`, Developer `8c72fcf2` valid native bootstrap (`app.ts`, `pages/bootstrap/index.ts`, `platform.d.ts`), and a minimal native `wx.request` probe/thin-typed-contract compilation context (replacing only the old `openapi-fetch` fixture without implementing the formal Adapter). Result under target `tsconfig.json` (`lib: ["ES2020"]`, `skipLibCheck: false`, `strict: true`, `exactOptionalPropertyTypes: true`, `noUncheckedIndexedAccess: true`, `noEmit: true`, `types: []`): `tsc` exit 0 (0 diagnostics, empty log) and `vitest run contract.test.mjs` 6/6 PASS, with all 5 `@ts-expect-error` negative variants for Path, Method, Parameters, Body, Response Field confirmed individually by removing each directive and observing the intended diagnostic (TS2322 / TS2344 / TS2322 / TS2322 / TS2339). A separate official-typing diagnostic showed `wx.request` `method` union excludes `PATCH` (TS2322), recorded as a typing limitation only, not a runtime conclusion.
- PR #15 reference corrected to the actual merge commit `0a61c068dc9d0c124d00969f80b70f3b705e2ba5` (independently read from GitHub PR metadata); the previously cited `0a61c068...705e2ba5` does not exist.
- Owner approval recorded: on 2026-11-28 the Owner stated both engineering Authority revisions may be approved and closeout should return to development; `.specify/engineering-authority-approval.json` records this truthful decision plus the exact before/after SHA-256 pairs.

## Coverage and consistency

| FR | AC | Tasks | Verification |
| --- | --- | --- | --- |
| FR-001 | 01,02,09 | T003,T004,T013,T014 | Native build manual, physical device, exact CI |
| FR-002 | 02,04,08,09 | T004,T005,T006,T013,T014 | Independent native `wx.request` ordinary HTTP probe (`wx-request-compatibility.json` / `wx-transport-decision.json`) |
| FR-003 | 03,04,09 | T001,T005,T007,T014 | Positive/negative real TS compiler (`ES2020`, `skipLibCheck: false`) and Vitest, generated contract |
| FR-004 | 06,09 | T002,T008,T009,T014 | RED/GREEN lifecycle tests, actual device failure/cancel/late callback matrix |
| FR-005 | 05,09 | T010,T014 | Real isolated `GET /api/v1/me` 200/401, schema and redacted deployment evidence |
| FR-006 | 07,09 | T002,T011,T012,T014 | Isolated `enableChunked`/`onChunkReceived` probe tests and actual early byte arrivals/interruption |
| FR-007 | 03,08,09 | T001,T005,T006,T007,T014 | Native `wx.request` T005/T006 gate before T007 formal Adapter; STOP if incompatible; historical BLOCKED preserved |

7/7 FR, 9/9 AC covered; T001–T014 original IDs, sequence, and acceptance obligations preserved without reduction or orphan tasks. T005/T006 depend directly on native `wx.request` Probe and have no circular dependency on T007 formal Adapter. All 14 tasks remain `[ ]`.

## Findings and admission implications

| ID | Actual finding | Disposition |
| --- | --- | --- |
| P-01 | Implementation Ownership for all 12 Allowed Paths already registered on Main by PR #13 (`f66748b4...`). | RESOLVED_PREREQUISITE: No re-registration; Developer restricted to minimal actual subset of registered paths. |
| P-02 | Root `tsconfig.json` coverage landed in PR #14; temporary PR #16 exceptions (`DOM`, `skipLibCheck: true`) proven unnecessary for `wx.request` + `miniprogram-api-typings@5.3.1` under the locked toolchain. | CONVERGED_IN_PR: Target `tsconfig.json` (`lib: ["ES2020"]`, `skipLibCheck: false`) included in this planning PR on Main `c1d6b2e`; PR #22 `specs/README.md` sync already merged. |
| P-03 | Node governance self-tests and fail-closed Vitest (`3.2.7`) app suite entry separated and landed in PR #15 (`0a61c068dc9d0c124d00969f80b70f3b705e2ba5`). | RESOLVED_PREREQUISITE: No governance script, test framework, or CI changes needed. |
| P-04 | Real AppID/DevTools/device, isolated test backend, pre-provisioned credentials, and controlled chunk stream source remain runtime dependencies. | DEVELOPER_RUNTIME_GATE: Not verified in planning; mandatory STOP/BLOCKED if unavailable during execution. |
| P-05 | Owner exact-content approval for `FE-ENGINEERING` (`e1f3824a...`) and `FE-INTEGRATION` (`512e44b5...`) recorded in `.specify/engineering-authority-approval.json` on 2026-11-28 based on the Owner's explicit statement. | RESOLVED_ADMISSION_GATE: Exact before/after bytes already verified; approval does not substitute for exact-head CI or Owner merge. |
| P-06 | `specs/README.md` on Main had lagged PR #20 `tsconfig.json` co-delivery wording. | RESOLVED: Minimal doc-sync PR #22 merged into `main` at `c1d6b2e` (CI 6/6 PASS); branch rebased. |
| P-07 | Generated contract exposes `PATCH /api/v1/families/{id}/members/{personId}` (`updateMemberProfile`) and `PATCH /api/v1/cases/{id}/digital-use/contract/drafts/{version}` (`updatePhoneUseContractDraft`); WeChat's public `wx.request` method list does not document PATCH, so real platform support and official typing are unproven. | PLANNED_NON_BLOCKING_RISK_PROBE: minimal probe added only to T005 (server-observed method, runtime vs typed feasibility separation, PASS/FAIL/NOT VERIFIED in `wx-request-compatibility.json`); it is a downstream business-dependency check, does not gate FE-001's original acceptance, and must not be misread as a new hard gate or a circular dependency on T007. |

## Business semantics assessment

`Business Semantics: NONE` is verified from actual scope, not merely the `ENGINEERING` label. Native `wx.request` + thin typed transport adapter, diagnostic bootstrap, owner-local request lifecycle, isolated `GET /api/v1/me` contract check (with synthetic test identity), and isolated chunked byte probe introduce zero formal user journeys, domain states, roles, session epochs, authorization rules, persistent data mutations, or backend API changes. `Phase: NOT APPLICABLE` and `Step 4 Dependency: NONE` remain valid; all future business, Experience Quality Gate, and Visual Fidelity obligations remain unwaived.

## Risk, scope and evidence audit

- Scope Drift / Overdesign check: PASSED. No Session Framework, global retry, cache, generic Networking Framework, Fetch Polyfill, second DTO/schema, TDesign buildout, or FE-002 business code introduced in planning or candidate engineering rules. The PATCH risk probe is scoped to T005 as a downstream business-dependency check and does not expand FE-001 scope or create a circular dependency on the formal Adapter.
- Evidence separation: T005/T006 use dedicated paths (`wx-request-compatibility.json`, `wx-transport-decision.json`), keeping Developer Head `8c72fcf2...` `openapi-fetch` `BLOCKED` records (`runtime-compatibility.json`, `transport-decision.json`) intact and preventing historical evidence from masquerading as new-candidate PASS; the PATCH probe result lives inside the T005 device record.
- Governance & CI boundary: The recorded Owner approval matches the exact changed Authority bytes, so `scripts/governance.mjs` `Invalid frontend engineering Authority approval` is resolved for `localChanges` (`FE-ENGINEERING`, `FE-INTEGRATION`); Spec Governance, downstream impact base, Audit 1 hashes, `tsconfig.json` co-delivery and remote freshness remain subject to exact-head CI, not asserted here.

## Conclusion

Planning artifacts (`spec.md`, `plan.md`, `checklist.md`, `tasks.md`, `analyze.md`), target `tsconfig.json`, `.specify/engineering-authority-approval.json` and `.specify/authority-downstream-impact.json` are reconciled for the `wx.request` + thin typed transport adapter direction on Frontend Main `c1d6b2e`, with locked-toolchain TypeScript joint-compilation evidence removing the two temporary compiler exceptions, the PR #15 reference corrected, and a non-blocking PATCH compatibility risk probe planned in T005. Planning Review (`Audit 1`) satisfies all technical and traceability criteria. Owner Approval is recorded; Governance Admission still requires exact-head CI six checks and Owner merge. Developer Runtime Gate remains CLOSED. Stop at `READY_FOR_FINAL_BOUNDED_INDEPENDENT_REVIEW`.

Final bounded correction (2026-11-28, independent replacement executor): F-01/F-02 planning wording is corrected in plan.md/tasks.md only; T005/T006 now explicitly cover FR-002 single settlement and late-callback isolation and distinguish non-blocking PATCH operations/defects from mandatory global unverified. The earlier locked-toolchain result above is historical, not a new run. B-01 remains OPEN: the original scratch workspace was absent in the accessible environment; installed Node 22.16.0 and TypeScript 5.8.3 do not match the lock, Bun is unavailable, and npm registry lookup for the required Node/Bun failed with EAI_AGAIN. No original evidence ZIP or new locked-toolchain results are available from this executor. Independent final recheck and Owner merge remain blocked pending complete transferable evidence; no real-device execution or developer admission is claimed.

## 2026-11-29 #25 独立返修分析（同步前历史）

### 当前依据与状态账

在独立 Plan AI 2 上下文读取 `AGENTS.md`、四份上位 Authority、冻结 Step 1–3 的适用边界、三份前端工程规范、合并基线 FE-001 与《小树荫前端审核》第一节。GitHub 前端 main 基线为 `f206009406c634804cdf563709ea55d895ca3c90`，审查时实际后端 main 为 `2c07764a30e0ed428ee8fd3d8c88a1c825c95cd9`。原 T001–T014 共 14 项在基线已完成，任务行及原证据维持；新增 T015–T024 共 10 项均待实施验收，拒绝/删除 0 项、未知编号 0 项，合计 24 项。规划技术判断、候选验收、正式 CI 与独立 Audit 2 各有证据，规划门通过不产生候选真机/联调/切网结果。

### 补充验收覆盖

| 审计第一节稳定问题 | 本轮合同 | 完成任务及关键证据 |
| --- | --- | --- |
| 漏传登录 body、Case 幂等 header、待绑定 query | FR-003 / AC-03 | T015 锁定编译器，缺选项、分组、字段负例及合法对照 |
| getMe 错判合法及 logout 空正文错判无效 | FR-003/005 / AC-03/04/05 | T016 运行时状态/媒体/schema、空正文 204 与坏 200/401；T018 身份输出受控回归；T022 指定真机和实际隔离后端 |
| 微信平台超时误判为网络 | FR-002/004 / AC-04/06 | T017 双时序、断网/取消/Owner 失效/HTTP/协议失败与双向晚到，T021 拿到实际平台故障观察 |
| 缓冲空内容与未切网关闭连接误判 | FR-006 / AC-07 | T019 正反例及单请求时序，T023 在同一请求中记录真实切网前后和物理设备流表现 |
| 390 CSS px 工程页面横向溢出 | FR-001 / AC-01/02 | T020 检查候选五页 390 与窄视口并重现原两页，T021 复核实际目标设备 |
| 真机媒体脱节和交接说明滞后 | AC-09 | 证据治理与交接修订单独处理；本任务 T020–T024 只使用当前实际适用证据，独立媒体对应当轮操作，不以历史结果或旧截图替代 |

### 合同闭包与行为边界

`openapi.json` (3.1.0，`0.1.0-plan`) 由 54 条路径组成，公开通用签名与当前运行时索引覆盖 55 个 operation，共 298 个 operation/status 槽；297 个响应声明 `application/json`，唯一无正文槽为 `POST /api/v1/auth/logout` 204。响应闭包有 69 个不同本地 schema 引用。实际检查了闭包关键字、组合、`nullable` 及 `uuid`/`date-time` 格式，参见计划的支持和遇到新结构失败规则。返修生成逻辑和一致性断言应逐个比较 operation、状态、媒体、正文与引用内容，不能只核总数。Freshness 依 Spec 显式声明和传递组件闭包，不从通用 TypeScript 签名自动推断依赖。已独立比较最终 Spec 的 55 条唯一声明与 OpenAPI method/path 集合，并用 TypeScript AST 比较同源声明中 55 个 method/path/operationId 及每个 operation 的 298 个 status，结果逐项一致。五个重点例由具体任务区分编译、受控运行时和真实后端验收。

| Operation | 同源合同事实与验收用途 |
| --- | --- |
| `GET /api/v1/me` (`getMe`) | 无必需的 options 参数；200 JSON `MeResponse`、401 JSON `Error`。定向媒体/错误体回归。真实隔离验收包括匿名与合法合成短时凭证两种请求。 |
| `POST /api/v1/auth/wechat` (`loginWithWechat`) | JSON body 必填，body 内 `code` 必填；用于编译负例与合法对照。既有测试专用的隔离短时凭证流程仅服务 GET /me 验收。 |
| `POST /api/v1/cases` (`createCase`) | JSON `CreateCaseRequest` 与引用的请求头 `Idempotency-Key` 均必填；仅编译回归，不触发真实业务写入。 |
| `GET /api/v1/identity-bindings/pending` (`listPendingBindings`) | 引用的 query `personId` 必填；仅受控编译回归，不执行绑定流程。 |
| `POST /api/v1/auth/logout` (`logout`) | 204 无正文成功与 401 JSON 错误；在受控平台保留空 204 成功及带正文失败，禁用真实登出写入。 |

T015–T020 可基于代码、受控测试与实际 Simulator 分别完成。T021–T023 的真实验收可在同一未合入的实现候选后补并更新绑定；外部条件缺失时保留相应项未完成。T024 负责实际工程证据的当轮版本绑定，最终仍检查最新候选的正式 CI 与独立 Audit 2。未观测真机、网络切换或真实联调不能提前通过。原 T005/T006 决策与独立 PATCH 风险处置保留；返修新候选以适用的 T021 真机验证补充实际行为，若现有 Authority 无法承接则 STOP。

使用锁定 TypeScript 5.9.3 在临时目录对合入基线复编三条审计缺参调用、合法对照和错误 method 对照。基线接受三条缺参调用，合法对照均编译成功，只有错误 method 对照产生预期 TS2345；临时夹具未写入仓库。原运行时和布局问题以原审计反例、记录及基线实现作为独立规划依据，不用旧实测冒充候选验证。

### 独立语义判定

返修限制在请求类型完整性、合同运行时校验、平台故障判定、已有工程探针及适用布局。对既有业务 operation 加强通用验证不执行相应真实业务，也不新增页面、业务语义、客户端授权、Session、家庭数据处理或上游合同。ENGINEERING / NONE / NOT APPLICABLE / Step 4 NONE 判断成立。真实资格、身份状态、错误码及数据仍来自服务端。Audit 1 只批准本轮规划；正式规划合入、Developer 具体执行、真实外部验收与独立 Audit 2 仍按现行门禁。

## 2026-11-29 合同同步独立影响复核

前端 main `35869b7883d1f18fd33aa706ec9fcaaf416701f8`，后端实际 GitHub main `cb77a57b5cba035db5706621d10f1ab8da88d766`（#180 合入 `3609b66d1c91e9ad677d098c43f6d14fe715191a`，#181 合入当前后端 main）。Plan AI 1 的候选 `a9f35f4f8dd33917cef65641190bf51b0ee39f07` 镜像两份生成合同、更新溯源、影响记录及 Spec。独立逐路径、operation、状态及本地 schema 引用检查得到以下结果。

| 项目 | #25 历史 | 同步候选 |
| --- | ---: | ---: |
| Path / operation | 54 / 55 | 55 / 56 |
| 响应状态 / JSON / 无正文 | 298 / 297 / 1 | 304 / 303 / 1 |
| 不同本地响应 schema 引用 | 69 | 71 |

56 条有效 Spec 合同声明与生成 JSON 对应。响应闭包新增引用 `ServiceEntryResponse` 和 `ConsentAdministrationRecovery`，`Notice` 原引用的目标内容发生变化。现有 schema 约束关键字类型及格式集合不变。唯一无正文仍为 `logout` 204，现有 operation 和响应状态保留。以下差异对应 T016 与实际部署前提。

| Operation | 精确变化 | 回归或部署限制 |
| --- | --- | --- |
| `getServiceEntry` | 新增 200 JSON 入口披露与两个 UNAVAILABLE 固定原因，以及 500 JSON Error | 受控验证完整响应、错误响应、错常量拒绝；服务开放和必要授权仍需实际批准 |
| `loginWithWechat` | 401 描述包含 `WECHAT_AUTH_FAILED`，通用 Error schema 保留。新增 500/503 JSON Error，描述分别为 `INTERNAL_ERROR`、`DEPENDENCY_UNAVAILABLE` | 受控验证新增状态与合法错误体，保留既有请求类型。实际合成凭证只在批准隔离部署中取得 |
| `listConsents` | 200 JSON 新增必填 `consentAdministrationRecovery`，新增 500 JSON Error | 合法恢复对象使用当前合同的固定 scope/completeness，缺字段旧 200 不满足当前 schema |
| `listComplianceNotices` | 200 仍用 `Notice`，其五个新增必填字段、非空文本与哈希格式改变闭包，新增 500 JSON Error | 旧响应缺新版必填字段，新响应的额外属性也不符合严格旧 schema。部署与合同必须匹配 |

上列为通用生成校验，保持 ENGINEERING / NONE / NOT APPLICABLE / Step 4 NONE。T001–T014 的 14 个已完成任务行及证据原样。T015–T024 共 10 个仍待实施验收，拒绝/删除 0，未知 0。现有冻结状态索引仍基于旧合同，当前等值断言应发现差异。先完成独立治理衔接和官方生成索引，再核验精确新同步基线与正式六项 CI。T021–T023 使用新候选和匹配合同的隔离部署，真实联调仅 GET /me，设备与实际切网留待现场。独立 Audit 1 仅判定规划。

## 2026-11-30 定向验收证据边界

主分支历史台账为 14 已完成、10 待实施、0 拒绝、0 未审。实施 PR #29 的 24 项台账为 22 已完成、2 待补证、0 拒绝、0 未审，本次规划不移植其勾选。T001–T014 使用历史冻结条款和原始证据；此前当前返修对原生事件及真机晚到的叙述，按本次修订解释 T021、T023。后续 #29 同步时仅协调这两个未完成任务定义，保持其余任务状态及证明。

- T021 真机已有 10/10 普通 HTTP、8/8 生命周期。诊断预览记录实际 393 × 754 CSS px，两次 appLaunch/firstRender 为 5015/39 和 5092/34 ms，第二次重启微信且保留缓存。诊断预览有工程页插桩，两次测量按各自构建及条件归档。晚到 success、非取消型 fail 未从微信观察到。lifecycle.test.mjs 覆盖 owned promise 取消与超时后的两类迟到；lifecycle-probe.test.mjs 经正式 Transport page 路径验证部分组合，现有结果不能直接代替六个组合及过期状态写入断言。最终实施逐项核实并仅补实际缺口。
- T023 原真机双轮各 5/6。关闭 Wi-Fi 的空闲预检只有初始 wifi，未观察原生事件，未发起正式流请求。没有平台绝对限制结论。真实微信状态采样弥补单一事件观察不足，查询在首块后开始且终态前返回、按请求失效并保留可审时序，仍须证明实际状态转换及变化后交付或离线终态。无新增真机 PASS。
- 变更属于 FE-001 工程验收方法。FE-ENGINEERING 要求的适用性能观察、取消、Owner 失效及回调隔离维持。§18.4、上游合同及业务语义无变更。工程 Authority 无需修订。源码、治理、历史证据及其他 Slice 无改动。最终实施仅在 Owner 批准并合并本规划后启动。

## 2026-11-30 生成合同同步

对前端 Main 9c9d1a9075a9491d1c6a7a12c287c1495d52f944，9 份上游 Authority blob 一致。POST /api/v1/cases 的请求 schema 变化，新增承接当前主案的 200，并更新 409 说明。POST /api/v1/cases/{id}/messages 的请求 schema 变化，409 union 增加首份陈述冲突。新增 GET /api/v1/cases/{id}/messages/initial-statement-receipt 的 200/401/404/409/422/500 响应。无删除路径、操作或状态。业务入口、陈述写入和只读恢复的实际消费分别由下游规划评估，本次仅同步通用 Transport。锁定工具链下类型检查及合同完整性通过，原应用套件 155 通过、1 失败，失败集中于旧快照的固定计数。

## 2026-11-30 干预选项目录合同同步

基线前端 `001db562402766d64e50f3e0dd97d8d3ac706c2c` 的合同 pin 是 `41865a496bd2d1106392ca33d13c51880b9ff191`。后端正式 `465008fb118fe07a740733dced3321cbc9b764d9` 新增目录 GET。旧路径、既有 operation、嵌套引用和所有 components 均一致。无删除或修改既有响应，路径 / 操作 / 响应槽由 56 / 57 / 311 到 57 / 58 / 317。影响限定在 FE-001 通用传输合同与自动化验证覆盖，工程性质 ENGINEERING、业务语义 NONE、Step 4 不适用。前节固定计数失败与治理整改为 #38 的历史记录。

#257 原生成件中的空元组在基线派生器的 `options.items` 失败。#262 的源端修复保留空选项语义，两分支使用 `type: array` 和 `maxItems: 0`。基线生成器可直接重建全表，运行时使用数组长度验证。受控调用对照 18 项，旧合同拒绝矩阵中的八个有效响应样本，同步后接收三种有效 200 与五种合法 HTTP 错误，拒绝十种畸形样本。旧计数断言单独复现 57 / 310 与现行 58 / 316 的不一致。冻结 24 项任务保持 23 已完成、T023 待实物切网验收。

## 2026-12-01 同源同步影响

- Authority 导入：V1 产品需求有关参与邀请生命周期来源、INSUFFICIENT 恢复和情绪调节 1；V1 技术设计有关 A3081 历史读取及 A3080 完成后进入 A3082。FE-001 已登记的流式 §18.4 及其验收义务继续适用。产品规则的消费由业务切片负责。
- Contract 导入：新增参与应答及其请求和 DTO 结构，四个既有场景相关 operation 的导出定义更新。#164 的 node read 200 新增必填 `content` 与必填、可空 `targetCatalog`。输入和输出按官方生成件处理，通用 Transport 再生索引，保留既有类型和逐响应断言。
- 传播范围：本变更仅同步上游镜像、通用 Transport 合同索引及冻结规划影响。原任务行与历史证据保留，T023 继续待同步合入后的真实验收。

## Digital Use 节点指引同步影响

以前端 `61818365ea3dd3a59913f2c783f1be33714cdc8f` 和后端 `4b3f2ad1a73f1afa46aab3944c557dc667444a2e` 为依据，直接对比公开操作及其传递响应约束。唯一受影响的槽为既有节点详情 GET 的 200 JSON。既有必填项和原合法响应形状保持；基线 Transport 会拒绝新增对象及新增枚举值，应将两个同源生成文件、来源记录及派生索引同批交付。#307 从源端移除了两处仅作说明的注解，正式生成件可直接交给基线生成器。FE-001 的 24 项完成记录和 #45 的 T023 真机切网证据均按原构建及验收范围保留。

FE-003 #33、FE-004 #34、FE-006 #40 均声明此操作。FE-003 核对同案获准事实的只读回访和合法交接。FE-004 核对 A2001 明确意图、A2002 正式选项和 01004 真实披露，并继续跟踪 A2003 后续采集、01004 决策写入范围及 01000 工具的批准。FE-006 核对其范围内 A2003–A2010 的节点内容和下游交接。签约前的 `navigation` 指向服务端已开放的家庭联盟节点。A4001 的准备与测题由合约流程承接，已授权的既有答题命令仍按原范围验证。

## 节点答复、参与应答与对话同步影响

前端基线 `7827efb0a0e0b35248002e170aeee4ae4d97afa4` 固定后端 `4b3f2ad1a73f1afa46aab3944c557dc667444a2e`。正式后端主线 `f44ba73d7e8565539dd91171647f5caa0fc088bd` 改变三个已有操作的请求闭包，仅参与应答和消息提交的 201 扩充响应闭包，新增一个获准对话回读 GET。旧 59 个操作的参数、响应状态、媒体和授权声明一致，320 个 JSON 响应和一个空响应的传递闭包一致，两个扩充的 201 继续接收原回执。9 份已导入 Authority 来源未漂移。本次是 FE-001 工程同步，沿用已准入的生成器、响应解码器与冻结的 24 项任务。

#310 使生成请求可承载 A3000 初次答复与 A3002 场景包、选择版本，继续校验顶层多余字段和负修订号。FE-004 #34 与后续家庭联盟消费按对应节点核对版本来源与失败恢复。#298 扩充同一参与应答的 201 联合类型，调用方按回执形状收窄类型。FE-010 在孩子本人参与的批准范围内核对私密应答与责任回执，FE-006 核对同案 Goal 与参与的交接边界。适用资格、真实部署及设备验收由各消费切片承接。

#326 在消息入口增加显式 DIALOGUE 模式，并公开已持久化失败终态的正文回执和独立 GET。FE-004 #34 复核原消息及首份陈述的兼容消费。对话消费保留 FAILED 及允许回读的范围，用回执 `run_id` 构造获准的回读请求；发布的 `Location` 仅对 DIALOGUE，FE-001 保持当前响应正文边界。该 GET 的适用下游复核只涵盖失败终态，完整 AI 运行恢复和流式 API 继续跟踪。

## 照护者干预与行动计划草案同步影响

前端基线为 `08ec33c040dcdcb9d7240d1a77056a26e870fe2a`。#49 前一候选将合同源由 `f44ba73d7e8565539dd91171647f5caa0fc088bd` 更新至 `597d7408c9f7863f277c1d4d39611efd6e05a089`。逐项对比保留既有 60 个操作、其传递闭包及全部原组件。三条新增操作的状态分别为 201/201/200，三者均声明 401/404/409/422/500。原生成器派生响应 schema 由 414 增至 428。按实更新原计数断言，冻结 Plan、Checklist、Tasks 及原证据继续按各自批准范围适用。五份规划工件交独立 Plan AI 2 续审。

U08/U09 的 FE-007 可对照生成合同准备获准干预选择、同案草案及已知计划版本 ID 的回读。选择与草案应复核当前授权、Goal 和定义版本、重复提交及陈旧条件。正式专业发布、任何目标环境、当前计划和历史发现或列表、确认及实际激活仍待取证或正式合同。草案 `tasks` 仅描述候选动作，FE-009 的已生效任务与 Checkin、FE-013 的正式复盘、FE-014 的真实随访接力均保持原待证范围。共享 Transport 的合同同步不计作业务或目标设备验收。

## #308 正式评估启动合同并入同步候选

当前候选维持同一前端基线 `08ec33c040dcdcb9d7240d1a77056a26e870fe2a` 和原合同源 `f44ba73d7e8565539dd91171647f5caa0fc088bd`，终点更新至 BE 正式 main `499cf1bfef3a9ee5156975c2fe5e542ba2691f50`。生成 JSON 的 Git blob 为 `cf6a70e0bb1836cee0c8dcde86ddde5834787622`、SHA-256 为 `8cb2367645c733bb62c2d8b2488378a468f8fad92c487b0e5189dbce58e13b64`。生成 TypeScript 的 Git blob 为 `e0e426c21c6b5f00758a7936c5fb4284c7eff8ca`、SHA-256 为 `3afc34b40cd7d77f501928f7c2328cef3c3432857a6b1e0da8125735b607b9ce`。

相对 FE main，新增上节三条照护操作，60 条已有操作中只有 `POST /api/v1/cases/{id}/assessments` 的请求与 422 扩充。相对 #49 前一候选 `b5fccd39d878eab2cbf59035c01ba73f9306d446`，没有新增或移除操作，Assessment 是唯一变化，其他 62 项及传递引用一致，三条照护操作保留。该 POST 保留原普通分支，增加 `INITIAL_PROBLEM_STATEMENT` 与必填 UUID `initialStatementId`。422 增加独立 `TRACEABLE_PROBLEM_STATEMENT_REQUIRED` 错误分支，原错误分支、其余五个响应槽、参数及 bearer 授权保持。通用 Transport 仍为 62 路径、63 操作、345 个 JSON 响应及 1 个空响应。原生成器派生 schema 从前一候选的 428 增至 431，原覆盖计数和语义断言继续适用。 [后端 #308](https://github.com/pyxm1618/xiaoshuyin/pull/308)

共享同步只覆盖正式生成件、来源与影响以及通用解码。FE-004 #34 继续负责 W2 的首份陈述与 W3 的准确评估启动、错误后的现况复核及合成与目标环境验收。调用方使用已授权的真实陈述和 Case 版本。该同步未改变 FE-004 实现、规划或治理，也不登记 #332 的并列读取。原五份规划工件与独立 Audit 1 按现行流程重核，原测试与设备历史证据保留。

## #332 手机合约并列读取同步影响

前端基线 `3094666b02e867ab5fd4c5b454e73e2c947ac903` 对应旧后端生成源 `499cf1bfef3a9ee5156975c2fe5e542ba2691f50`。正式后端 main `3a1f3b33290658e95ca594026caec4fbd9d2bd9a` 是 #332 合并提交。生成 JSON blob `f77617706f9a6424c62fa6d2f3380143d2478e60`，SHA-256 `1c6c19b3d51b030cce6764ad55a2fcc6d85119740b3802f07b91b65d3adaa7ad`；d.ts blob `4f5921640d62a885b7b6f9132dda6753492c6b3e`，SHA-256 `44bdf14f01df5b14473515d0bfcead9d1b7b1eca7bed351516eacb99b8e44710`。

全量逐项比较 63 个既有操作及其传递引用与 bearer 方案，均保持一致。旧 `getCurrentPhoneUseContract`、FAQ、写操作、#49 的三条照护操作及 `startDigitalUseAssessment` 均保留；既有组件不变。唯一新增 GET `/api/v1/cases/{id}/digital-use/contract/current/versions`，操作 ID `getCurrentPhoneUseContractVersions`，声明 200／401／403／404／409／422／500，媒体均为 `application/json`。新增组件为 `PhoneUseContractCurrentVersionsResponse`，该操作总计 5 项传递引用（含 bearer 方案）。原生成器输出 63 路径、64 操作、352 个 JSON 槽与 1 个空槽，派生 schema 由 431 增至 441。既有全量响应语义、媒体和空正文断言保持，仅更新测得的覆盖计数。 [正式生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/3a1f3b33290658e95ca594026caec4fbd9d2bd9a/packages/generated/openapi.json)

FE-012 取得有权受众的执行版与开放修订并列投影，实际合法资格、双方签署、换版和退出重进依独立运行证据。FE-011 准备、FE-013 独立复盘和其他共享操作继续沿用原合同。此同步不实现页面、运行时业务状态或规则，也不作目标环境、业务或真机验收。保留冻结 Plan、Checklist、Tasks、原任务和证据，交独立 Plan AI 2 续期 Audit 1。

## #333 照护者行动计划可行性及确认同步影响

本次在 #50 的既有候选 `bdfef7315e6b655de1a2e569b3292451bb992bb5` 上继续。累计影响从前端基线 `3094666b02e867ab5fd4c5b454e73e2c947ac903` 的正式 pin `499cf1bfef3a9ee5156975c2fe5e542ba2691f50` 开始。新来源为后端 #333 的正式合入提交 `d49697143a4e5104e5998a5e486fbca4faa2ef1e`。JSON blob 为 `9a51761fbe6693edc422c66b29b9cbd274cb669a`，SHA-256 为 `26e5452a98be512905b73c2e041d6da5bf64c3ff8730ff60bd752708d4732143`。d.ts blob 为 `359fadd598ef6fde25c65c20782e010f07b94bb8`，SHA-256 为 `1e146ef695b96e4a902a458790e0598e51450f9d36548dfb7ee0654a04d242ea`。[正式生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/d49697143a4e5104e5998a5e486fbca4faa2ef1e/packages/generated/openapi.json)

逐项比较操作原始定义与传递引用，并纳入各操作 bearer 方案。相对累计基线，新增 #332 的一个 GET 和 #333 的两个 POST，63 个既有操作中 62 个定义和闭包一致。相对 #332 的后端源 `3a1f3b33290658e95ca594026caec4fbd9d2bd9a`，仅新增两个 POST，64 个既有操作中 63 个定义和闭包一致，包括 `getCurrentPhoneUseContractVersions` 和它的五项传递引用。两组比较均无操作删除或旧组件改写，唯一变化的旧操作是 `getCaregiverActionPlanVersion` 的 200 及其闭包。相对 #332 新增两个 schema 组件 `CaregiverPlanVersion` 与 `CaregiverPlanFeasibility`。

| 操作 | 200 及影响 |
| --- | --- |
| `recordCaregiverPlanFeasibility` | 指定版本的答复与可行性结果。请求新增三种正式答复和可选约束说明。回复包括 `outcome`（`READY_TO_CONFIRM`、`NEEDS_ADJUSTMENT`、`UNVERIFIED`）、`reasonCodes` 和 `checkedAt`。 |
| `confirmCaregiverActionPlan` | 精确确认请求指定 `decision: CONFIRM`。200 采用同一 `CaregiverPlanVersion`，从服务端回执读取激活结果。 |
| `getCaregiverActionPlanVersion` | 200 从原草案形状换为 `CaregiverPlanVersion`。保留原 21 个必填字段，增加可选 `feasibility`，计划状态扩为 `DRAFT/PENDING_CONFIRMATION/ACTIVE/SUPERSEDED/PAUSED`，计划和干预的复核状态允许 `CURRENT/NEEDS_REVIEW`，`followup`、`confirmation` 接受各自的实值对象或 null。旧严格解码器遇到扩展形状可能拒绝，消费者需锁定部署与合同版本。其余五个状态的响应、参数和授权声明保持一致。 |

新 POST 使用同一计划版本 ID 路径参数、bearer、`If-Match` 与 `Idempotency-Key`，请求体都带 `version`、`contentHash`。均声明 200／401／404／409／422／500 JSON，409 覆盖当前权限、精确版本或可行性冲突。旧草案提议及干预选择的操作和闭包一致。

正式基线 → #332 → #333 的通用 Transport 覆盖是路径 62 → 63 → 65、操作 63 → 64 → 66、JSON 响应槽 345 → 352 → 364、派生 schema 431 → 441 → 454。唯一空响应槽为 logout 204。同步只重建原通用索引并按实更新全量计数，增加业务实现、页面、设备及目标环境验收义务为零。FE-007 的真实隔离联验继续独立取证。冻结 Plan、Checklist、Tasks、原任务和证据继续适用，规划工件交独立 Plan AI 2 续期 Audit 1。

## 2026-12-08 正式同源同步独立影响续审

> 本节保留会话 `ses_dacafe759ffe3U5HXimkOyH1Iy` 的历史分析原文；其因容量错误未交付签发，后续 `ses_dac7e621dffe7fNRDWbOYvwSET` 也只完成 identity 核验。文末“最新正式来源独立 Audit 1 收敛”才是当前复核；本节关于签发的文字是当时拟办事项，不代表已完成。

### 依据、身份与继承边界

本轮为新的独立 Plan AI 2（GPT 6.1 SOL，会话 `ses_dacafe759ffe3U5HXimkOyH1Iy`），仅续审 Owner 授权第二 PR 的 FE-001 接口兼容性与正式同源同步。前端基线和读取时 checkout Head 均为 `5761e8fdaa0a4e57d98fa31c06afde7c6b48f65e`，不是尚不存在的交付提交。GitHub #53 已合入，该基线 Main CI `47957332729` 六项成功；不重复其治理或模拟审核，不借既有工程批准扩大权限。

前次 Plan AI 2 会话 `ses_dacc22a81ffe0P5CHEdPxuC38U` 因 `no_capacity` 结束，无审核结论。其 context、Authority／Contract diff、正式来源核验、脚本和日志逐份重算摘要，并核对 176 项工作树文本输入完全未变后继承事实。旧 SYNTHETIC 与容量错误均不作 PASS。六份已转移实现／测试／索引的当前 SHA 与实际应用输入一致；旧候选 Git 对象在本 checkout 不可读，未访问原工作区或虚称重读其字节，而由可转移摘要、当前输入与本轮独立完整检查判断适用性。

已读适用宪法、四份上位文档、冻结 Step 1–3 边界、三份前端工程规范和 FE-001 规划。未变部分以完整字节／blob 及冻结审核身份继承，不重开规划。显式选定现有 feature 后只读 prerequisites 通过；未创建 feature 状态或重生成 Plan／Checklist／Tasks。

### 正式来源与 Authority 传播

两份来源清单保持正式同源 `80db608d21cdccf82fec1abb6a22dc4a94a49525`。前次 GitHub commit→tree→blob→raw/hash 与本轮预览／工作树逐字节比较相符。本轮实际后端 Main 为 `6066948d8c179f715458d9f65cbc1755e08e4869`，tree 为 `1db43666ee0ceda791b923491584fcf3979af64f`；#371 只有无关工程变化，九份 Authority 与两份生成合同的完整 blob 均未漂移。保留授权的正式 `80db608d`，不改镜像或以旧合同绕过相关漂移。

唯一 Authority 增量为 V1 技术设计 §28.3 的 12 个新增行，整份文件的 before／after tuple 为 `f84ed89710bf040500f520e5b6e82362c2cd5a26` → `669230cca52262ed88f9442dadd8ef8f6539077d`，完整 SHA-256 为 `4043f7407efd7b11fc3de9611a22d6f65b0fbb780eafddcadbeb67434e230041` → `ac12004f9dbecb8911b0d300532eb5d7baa27ec744e750e8d67e04551afa9551`。基线 Registry 与全部基线 Spec 引用推导的受影响集合只有 FE-001；其六个 V1-TECHNICAL 选择器、§18.4、前端工程规则及冻结体验未变。下游收敛只追加 Spec 和本分析，Plan／Checklist／Tasks／Ownership 继续适用。`authorityImpact` 按准确 base 与该唯一文件 tuple 的 `JSON.stringify({base, authority})` 重算为 `6b2a0fee9527308faf2fc7a3e9c969e049eda2f5556a99774f19c00ce1cf2c6e`。

return-summary 与 goals/current 两个文档 GET 不在当前生成 JSON／TypeScript，未补造 operation 或资格。其冻结 DTO、源矩阵、授权与真实发布依赖由原业务工作线承担；本轮不将这些依赖变成 FE-001 新任务。

### 全量合同与既有覆盖

完整比较旧 66 项操作的请求、响应、媒体、参数、Path Item 元数据、安全、servers 与所有传递引用，逐项相同；全部旧 components 和非 paths／components 的顶层字段相同，无删除。新增 29 个 schema 和一个 `CaseVersion` 参数；四条路径中的五项 operation 已在 Spec 末尾逐行追加，不取假局部范围。

| 覆盖 | 基线 | 当前正式输入 |
| --- | ---: | ---: |
| 路径／操作 | 65／66 | 69／71 |
| JSON／无正文响应 | 364／1 | 394／1 |
| 派生响应 schema | 454 | 525 |

独立 TypeScript AST 核对 71 个 JSON→generated TypeScript 的 method／path／operationId、响应状态与媒体、必填请求体和路径级／操作级合并参数的名称及必填性；保全旧 66 个生成操作类型及全部旧组件声明。71 项完整依赖表覆盖 141 个本地传递引用，其中响应引用 93 个，安全方案另逐操作核对。两代 Transport 元数据均与各自正式 JSON 的全部响应闭包等价，当前候选生成器再生索引逐字节相同。

合法 Path Item 元数据仅过滤 parameters／summary／description／servers。`number` 生成与有限数值判定、`contains` 子 schema 递归及至少一个成员匹配维持原 fail-closed；原 items、长度、组合、媒体、空正文和错误体语义不减。原测试完整 matcher／实参、导入、辅助函数、共享 setup、suite 包装和注册顺序，以及编译器实际识别的原类型负例目标经未变 #53 policy 的最小只读 AST 检查保全。新增合成用例与必填 query 类型反例只验证工程合同，不充当专业答案。

FR 7／7、AC 9／9 与既有 T015／T016 的通用类型／响应覆盖保持；新合同不需要改变任务或权限。冻结 `tasks.md` 的 24 行均勾选，而规格索引仍记 23／24、T023 DEFERRED，这是既有记述差异。本次保留两者原字节，不重判历史状态或将任一旧记录／自动化结果当成本轮真机切网 PASS。

### 实际验证与结论范围

核验继承当前候选的 `bun run typecheck`（退出 0，log SHA-256 `d64604b27931d41654ab5a29e766844ffd5d783dccdd8ece436df5164d478990`）和 `bun run test:app`（7 文件、158／158，退出 0，log SHA-256 `018879bf79342c6010c112fb731c29acdab73d944d049f183751711fb2db1f24`）。两份记录的全部实际输入与当前候选相同，运行前后无变化；它们不是本角色重跑、未来 commit、正式 CI 或设备证据。本轮仅补做完整来源／依赖比较和最小 AST／再生检查，未重复全套治理或模拟。

详细证据位于仓库外 `evidence/plan-ai2-renewal-20261208-dacafe759/`：`review-inputs.json` SHA-256 `6b3811b9ac1950a53f8e564e6776beaa8c7bc367ee6b20099fb957af70c40125`；`review-ast.json` SHA-256 `4289e2215a59971a4ba44acbfc260aee46f85c0c8e5f48b7b973763636ff166b`；`main-drift-exact-tree.json` SHA-256 `b7873e6ffb127418747dd1591379eaba0c8d153eb92d2ed90c629da59f728d89`。脚本、实际成功／失败命令与日志均独立保留；已解决的读证失败不作为 PASS。

本轮语义判断为 NONE：只同步官方生成输入、严格通用传输约束及合成回归，无页面、业务命令执行、客户端领域状态／资格／权限、专业判断或后端变更。FE-009 的任务／打卡、FE-013 的机械 Open 与正式复盘区别、FE-014 的随访及实际触达，以及 FE-003／FE-006 的只读投影均继续各自取证。不存在新增 FE-001 同步依赖阻断；Audit 1 的正式决定与准确五份摘要由本角色续签于 `audit1.json`。最终正式 remote、Exact Head CI、独立 Audit 2 与 Owner 合并仍待后续交付，不宣称 MERGE SAFE、业务／微信／切网／法律或发布验收通过。

## 2026-12-08 最新正式来源独立 Audit 1 收敛

### 当前身份与证据继承

本次由新加入、未开发本修复的独立 Plan AI 2（GPT 6.1 SOL，真实会话 `ses_dab15410effelO3I4FXaD0L2Mf`）接管，只续审这一受控 FE-001 修复 PR，不做 Audit 2、不委派、不写后端或 GitHub。基线、checkout Head 均为 `5761e8fdaa0a4e57d98fa31c06afde7c6b48f65e`；尚无交付提交，不借 #53 的 Main CI 当作候选 CI。

逐份重算 handoff、三个原独立目录中的报告／脚本／成功与失败日志、`identity-verification.json`、实现转移证明及旧应用运行记录的 SHA，并核对真实会话及逻辑。原前两会话的 `no_capacity` 和第三会话的未签发 identity 仅提供可继承事实，全部失败与模拟记录保留且不作 PASS。相比第三会话的 176 项输入，变化仅为两份来源清单、sync-impact、两份合同、派生索引和按实计数测试；其余输入未变。原 Spec／Analyze 及其历史身份保留，本次明示来源事实收敛，不伪称原会话完成签发。

### 最新正式源与准确影响

两份正式 preview 的命令、退出 0、日志摘要及输出字节已核对；本次独立 GitHub GET 确认后端 Main 和正式 pin 均为 `54f622e990cd63152ea96d20bece05cc4da279c6`，commit→tree→blob 与九份 Authority、两份合同的当前 bytes／manifest 逐项一致。旧远端 CURRENT 结果仅保留其当时身份，不替代本轮或最终正式 remote。

九份 Authority 与 `80db608d` 完整字节相同，整份 V1 技术设计相对基线仍仅增 §28.3 的 12 行。按基线 Registry 和全部基线 Spec 引用推导，受影响 Spec 仍只有 FE-001；六个技术选择器、§18.4、工程规则及冻结 Step 1–3 保持。tuple `f84ed89710bf040500f520e5b6e82362c2cd5a26` → `669230cca52262ed88f9442dadd8ef8f6539077d`，`JSON.stringify({base, authority})` 的 SHA-256 仍为 `6b2a0fee9527308faf2fc7a3e9c969e049eda2f5556a99774f19c00ce1cf2c6e`。只收敛 Spec／Analyze 及续期 Audit 1，Plan／Checklist／Tasks、所有权、工程批准和治理均保持原字节。

| 全量覆盖 | 前端基线 | 旧候选 80db608d | 当前 54f622e9 |
| --- | ---: | ---: | ---: |
| 路径／操作 | 65／66 | 69／71 | 70／72 |
| JSON／无正文响应 | 364／1 | 394／1 | 400／1 |
| 派生响应 schema | 454 | 525 | 575 |
| 本地全部／响应引用 | 既有闭包 | 141／93 | 142／94 |

重新核对旧 66 项及前候选 71 项的完整 operation、Path Item 元数据、合并参数、请求、响应、媒体、安全、servers 和传递引用，均保持；旧全部 components 与全局字段不变。相对前候选仅新增 `getCurrentGoal` 与 `CurrentGoalResponse`；累计六项新增 operation 和五条路径全部列入 Spec，72 条唯一声明与真实 JSON 集合一致。上节“两 GET 未导出”收敛为 `goals/current` 已导出、`return-summary` 仍缺合同，不补造 API。

### 最小独立补验与未变部分

独立 TypeScript 5.9.3 AST 验证新 GET 的 path／operationId、必填 `id`、无请求体、六个状态／JSON 媒体／响应类型引用；原 71 个生成 operation 及原 components 声明保持。按真实响应 schema 展开比较 200／401／404／409／422／500 六个槽，新增 50 个 metadata schema 全在新 GET 闭包内。原 395 个 metadata 响应槽语义保持，原 525 个 schema 均保留；候选生成器再生索引逐字节相同。

四份未变的维护实现／类型夹具与已核验完整 AST 输入摘要一致；第五份 `transport-contract.test.mjs` 只将原 `toEqual` 对象中的 71／394 改为 72／400，整份其他字节一致。由此继承原断言、matcher／实参、import、setup、helper、suite／注册顺序及实际类型指令保全，不重做 #53。实际读取确认有限 `number`／const、`contains` 至少一项并继续约束 items／minItems、未知关键字拒绝的原正负例未变。新 DTO 各分支及 readiness 仅为服务端事实；本角色不补充专业判断或业务资格。

父执行者已在最新合同与索引的 72 项应用输入上实际完成 typecheck（退出 0）和 test:app（7 文件、158／158，退出 0）；本角色重核记录、日志及全部输入摘要。最新 typecheck 日志 SHA 为 `d64604b27931d41654ab5a29e766844ffd5d783dccdd8ece436df5164d478990`，应用日志 SHA 为 `536e351754e87e48d52bbfc26b7ed05f9728d932985d8e14f1062dffe0d839d7`。旧运行有四个输入已变，不能称最新全量运行；本角色也不声称重跑完整应用、真机、切网、真实业务或正式 CI。

本角色最初两个外部读证命令因错误假设计数用独立 `toBe` 而退出 1；确认真实 `toEqual` 对象后仅更正外部精确定位，完整文件比较及其他标准不变，旧失败保留。修正后的 input／increment 命令分别退出 0；证据为仓库外 `evidence/plan-ai2-final-20261208-dab15410e/input-verification.json`（SHA `402aa1aa59547cd04c750439d1f7afbbc8f6e168d868fb0da10023d18e46b0b2`）和 `increment-verification.json`（SHA `d14604afff9c68f89bfbe10ef24a691270a8fbd2f3eb4723ce9192a5bb9cd563`），不是历史 PASS 复用。

### 判定与剩余门槛

当前同步范围内无未关闭 finding；FR 7／7、AC 9／9 和原 24 项任务覆盖维持，未新增或修改任务。Tasks 的 24 个既有勾选与索引 23／24、T023 DEFERRED 记述差异原样保留，不重判或宣称本轮真机切网通过。ENGINEERING／NONE／NOT APPLICABLE／Step 4 NONE 依实际纯通用传输范围成立。FE-003／FE-006、FE-009、FE-013、FE-014 的业务、专业、权限、真实联验及发布仍分别负责。

本次独立 Audit 1 可签 PASS，仅绑定当前五份规划和上述 Authority 影响，由 `audit1.json` 记录真实身份／证据及准确摘要；不是 Audit 2 或 MERGE SAFE。最终正式 remote、最终 Exact Head CI、全新独立 Audit 2、适用讨论解决及 Owner 合并决定仍待后续门禁。

## 2026-12-10 Case 回访摘要合同同步候选影响

正式预览从后端 GitHub 提交 `45ace996e6306ff50e930e32add69e8c2349b62d` 取得两份官方生成件，且报告唯一新增 `GET /api/v1/cases/{id}/return-summary`，移除 0。将新合同仅移除新增路径及 `CaseReturnSummaryResponse`、`CasePhaseConflictError` 后，完整 OpenAPI 与冻结基线结构相等，原 72 操作、全局安全／服务器及传递组件闭包均保留。

沿用原 FE-001 生成器与严格响应解码器。派生范围从 70 路径、72 操作、400 JSON、575 schema 增至 71 路径、73 操作、405 JSON、612 schema；唯一无正文响应仍为 logout 204。现有全量等值断言保持，只按实刷新数量。权威镜像、Plan、Checklist、Tasks、Ownership、工程批准与历史证据保持。此次对当前冻结范围的影响是共享合同输入变更，实施范围继续为 ENGINEERING／Business Semantics NONE／Phase NOT APPLICABLE／Step 4 NONE，FR 7 项、AC 9 项及 24 个任务均保留，拒绝、删除与未知 0。T023 外部实际切网义务与历史索引记载继续适用。

FE-003 可审阅正式回访读取合同。业务接入准入、目标后端与微信真机验证、独立 Audit 1 续期、Exact Head CI、独立 Audit 2 及 Owner 合并决定仍待各自取得。本记录为开发者对同步候选的事实分析。

## 2026-12-10 首答合同同步影响

后端 #399 的固定生成 JSON／TypeScript 与正式 preview 逐字节相同，两份 blob 与后端 Main `e5cab73d3772255faf3bcca356179f975ab237d7` 相同。相对已审回访候选，变更仅涉及已有 `getDigitalUseSceneNode`、`createCaseMessage` 和相关 schema。原生成器的派生 schema 从 612 增至 614，现有 73 操作、405 JSON 和 1 个无正文断言适用。FE-001 任务、权属、验收定义和历史证据保持。此联合候选须独立续签 Audit 1，再按其准确 head 独立审查及运行正式 CI。家庭首答业务接入及验收按业务 Slice 另行准入。

### 2026-12-11 正式合同同步影响

前端基线为 `94d10eaadeb5971fb192f16a64641dd8c70666c1`。候选两份生成件的 Git blob 与后端 Main `fedff1331474ec97f30926ec8cdaed0761c5e0c5` 完整一致，摘要见合同来源清单。相对基线新增回访读、结案、复发以及八项家庭和工作人员转介操作。六项已有操作的直接声明变化涉及 Case 消息提交、评估启动、Digital Use 节点详情、手机合约版本及两项复盘操作。无 operation 移除。相对集中交付原候选 `bfed8aa60627985215ebb8531744d818ce1beb27` 的唯一新增直接操作为工作人员读取本人分派个案的转介列表。

沿用 FE-001 既有生成器和全量响应约束断言。派生索引包含 657 个 schema，唯一无正文响应仍为 logout 204。保留 Plan、Checklist、Tasks、既有验收证据和权限。同步范围限于正式合同、派生 Transport 和相关影响记录。

### 2026-12-11 Case 复盘合同差量影响

前端 Main `af960f7ec906ff22c469ce9f7a67c590ab566b44` 与已审 #55 候选树一致。Main 后验 CI 的远端规格检查发现后端 #420 已正式落地。同步 `d216e1274f7db7a58cced6a927a46360928c6ae6` 对应的两份生成件，记录准确 blob 与 SHA-256。

正式合同变更涉及 `GET /api/v1/cases/{id}/reviews`、`POST /api/v1/cases/{id}/reviews` 和对应的读响应、写响应与写请求闭包。读侧包含 `VOLUNTARY_PAUSE`，写侧加入 `PAUSE_PLAN` 和 `RESUME_PLAN`。现有 Transport 生成器可直接处理。响应数量不变，原全量断言保持，派生 schema 增至 683。冻结 Plan、Checklist、Tasks、业务入口与 CI 定义保持。既有复盘消费者在集中交付的候选上复核兼容性。暂停与恢复前端功能仍遵循独立工作线。

### 2026-12-11 正式回访与本人参与标识合同影响

前端 Main `8451e1968e61c9ccad0a9557961282eea1c5f337` 的后验 CI 在远端 Spec Governance 发现后端 Main 的 Authority 漂移。正式后端 `0936da22c0b6a08b42bef76d7ac9b20ae168c1b3` 的 V1 技术设计新 blob `6e4f449bffb4aa776479b9ffbd82b9bf493113a2` 仅在 §28.6 增列本人 ACTIVE 参与标识查询与当前权限、隐私约束。其余八份导入 Authority 字节一致。已逐项登记实际引用文件的下游范围。

正式生成 JSON `70d40429d79652955a2e447dbeceb7f8171c001f` 与类型 `fa66e1a736210905e2662aa74c3c9a48ee3356ed` 来自同一正式树。现有 followups GET 的精确 Plan 历史成功分支与 schema 保留，查询与成功响应新增互斥的当前回访分支。本人参与标识的 GET 新增一个最小响应组件，既有组件及全局认证、servers 不变。操作总数 83→84，JSON 响应 481→484，派生 schema 683→691，无正文响应仍为原 logout 204。严格生成器及原断言继续适用，计数只按真实产出更新。后端 #418/#424 的新前端路径与业务准入另行处理。

只替换正式生成件时，现有 FE-014 精确历史消费者在开发检查中因成功响应联合类型无法解构而触发 TypeScript 错误。适用既有受控 Transport 维护规则，在已批准的 Transport 请求边界按实际编码的 Plan ID 查询核对成功分支，先完整执行原正式 schema 解码；错配返回协议 invalid。保留现有精确历史消费文件、Scope 与业务行为，新增正负例复验两分支与旧类型入口。

## 2026-12-31 T026 狭域分析及完整共享依赖

前端准确集成基线 `1367993bb19f190c730b7dd98ffb9c1054500317`（树 `0b424107617f63d51b2b5f04caad11f956644be5`）。原 FE-001 24 任务与签字原字节保持；本新增 T026 独立规划候选不占真实 RR9 T025 或混入其私有规划。不由本次改历史证据、审计数字或候选。工程设计《V1前端工程技术设计.md》L33–36 已明确请求生命周期及有限诊断字段；原 configured-api.ts 只按获准 HTTPS 配置创建原 Transport，current-problem 等原 owner 会在实际范围失效时取消。原 index.ts、lifecycle.ts 只分类返回与单次结算，没有本次的同 owner 关联工程记录，工程探针合成 ID 不能替代普通应用通路。因共同 post-preflight 入口也命中 FE-015 T110 与 T112，不能解释成只某一普通页面。真实 FE-015 共同技术限定核定允许统一固定类别、局部 owner 编号、原字节不变；记录摘要 SHA-256 `445b3054080fd4bdbcfe70153efdb132f2e300ff200c59a9edd247a30effe50b`。原 registry 已登记 index.ts 共同 001／015，lifecycle 和测试属 001；不改任何登记或业务规则，无 Step 4 依赖。原 authority 与合同声明保持，新增任务没有外部权利或 clinical judgment。

本轮实核官方后端 integration `1d4a28c3303264daafef2cd076079cbe3890df4b` 与既有 FE pin 的每一份 imported Authority（10 份）及两份 generated 合同全部实际逐字相同，与各项 manifest SHA-256 一致。前端 contract-source 固定后端 `fb6f8b08b6a924d1ee0dcb32dacca0d26676d9f5`；Authority pin 为 `d6081325376e1abfb9f5348ca63e5c30a58dbe21`。当前实际 JSON SHA-256 `e79229f03281d8cc14c81672f0f2e969a231962d66b7186aa7daf30fa3dbe0ec`、d.ts `2be6e671c06e1bdb08bf9e03e2f2211b41abc0ba553930289aca9bbe506a0a46`。OpenAPI 实际 96 路径、102 operations、611 状态槽、210 components.schemas，使用完整生成合同及约束闭包，不依赖局部 operation 投影，保当前索引和全部原 Authority。该事实只说明相关原件相等，不将 BE 1d4a 尖端或私有 RR9 等待中的合同宣称已经正式受理。后续若实际集成父或原合同有差异，依法复核全量 freshness、全部原与新任务及共享范围。

FR-004／005 与现有 AC-03／06／09 的技术增量覆盖 T026：普通 configured-api 请求的分类、匿名同 owner 关联、过期和取消隔离；新增本地诊断不得影响既有 T015–T024 类型、回执、原权限、附件、真实微信行为和对照证据。BE §31A 监控不是客户端读服务端关联 ID 或生产 APM 的授予。普通 HTTP 工程证和原工程 probe 分开，新本地合成定向验证不替代真实微信、服务端、生产、运营或整 F05-1 证据。新增实际冻结五件由 Plan AI 2 独立审、T026 未勾；不把预演、自测、共享域限签或旧 PASS 当作正式准入或独立 A2。

## M1 / T025 · 当前源和旧实现差距

依工程 §27A、FR-004/005 与冻结规格，NONE 指不新增用户业务语义，非免除 API/隐私检查。正式 FE fe508a2d 与 BE f0e4c771 已同源；openapi.json / .d.ts 的 blob 分别 8638acc3 / c67fd0f5。96 路径、102 operations，611 个响应槽（609 有媒体、2 无正文）、210 个命名 schema；共享消费不可只查六个相关 operations。既有 index.ts 的 LegacyMessageBody 排除 FIRST 但未隔离 CURRENT，私有读按 status 提取的泛型可误容另一种 AVAILABLE；response-contract.ts 的强条件只认 ppv，ownObservedResource 只接受原 after；sceneRead 当前只接受 after-advice。由此必须实际修改原两共享文件及既有两测试/类型路径；单靠生成 types 或页面判断不成立。服务端真实 members 和 scene 头策略不同于 goals 成功头；消息最小成功有运行时 no-store；生成 201 的 Location 原文限 DIALOGUE，正式 messages.ts 仅该分支设置，现稿与首录不收该头。传递结构、传输模式、分派和 owner 均须核，不能把一个未带资源字段的裸不可用或相同最小字形当可验证来源；只归本次真实请求。

T025 在当前表未出现；已有真机 T023、其它已完成任务和后加 T026 的文本不改。既有 FE015 共同路径的完整下载权限/文本/字节约束保持。过去私链及旧 pin 资料只提供样本，不是本候选的正式功能、CI、业务和真机通过证明。上游漂移走独立同步；批准合本规划和开发候选的正式门槛均不由 Audit 1 取代。
