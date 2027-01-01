# Plan — FE-001 — WeChat Runtime & Typed Transport Entry

> 2026-11-28 原实施规划与审核记录。2026-11-29 返修执行以本文末尾的返修章节为准。

## Upstream Traceability

[AUTH:ARCHITECTURE] 18. API 契约与前端提效边界
[AUTH:V1-TECHNICAL] 2. V1 最终技术栈
[AUTH:V1-TECHNICAL] 3. 代码组织
[AUTH:FE-ENGINEERING] Owner 确认的实施决策与外部 Authority 依赖

FR-001 / AC-01–02：原生微信 TypeScript/WXML/WXSS，现有“小树荫助手”主体/AppID（EAD-01），仅验证入口，不继承历史代码。

[AUTH:FE-ENGINEERING] 工具和运行环境
[AUTH:V1-TECHNICAL] 27A. API 契约与强类型客户端
[AUTH:FE-ENGINEERING] 目录和依赖方向

FR-002/003/007 / AC-03/04/08：采用微信原生 `wx.request` + 最小薄强类型 Transport Adapter，直接消费 `packages/generated/openapi.d.ts`（`paths`/`operations`/`components`，同源 `openapi.json` 约束 HTTP 语义）；禁止第二套 DTO/schema、Fetch Polyfill 与通用 Networking Framework。先以独立 T005/T006 原生 `wx.request` 普通 HTTP 真机兼容门槛验证后再准入正式 Transport，原 `openapi-fetch` 历史 BLOCKED 证据保持原样。

[AUTH:FE-ENGINEERING] 请求、可靠性与隐私

FR-004/005/006 / AC-05/06/07：请求所有权、有界生命周期、Owner 失效与晚到成功/失败回调隔离、脱敏、真实响应与取消。

[AUTH:V1-TECHNICAL] 28.1 身份与家庭
[AUTH:FE-INTEGRATION] 源文件、合同与同步
[AUTH:FE-INTEGRATION] 联调边界

FR-003/005 / AC-03/05：仅 `GET /api/v1/me`，实际 Backend 合同与合法隔离合成测试身份。

[AUTH:V1-TECHNICAL] 18.4 微信小程序 Chunked Streaming Contract

FR-006/007 / AC-07/08：独立 `wx.request`（`enableChunked` / `onChunkReceived`）平台探针与普通 HTTP Probe 分别实测，不提前实现生产 Streaming Parser 或 AI Run Recovery。

[AUTH:FE-ENGINEERING] 验证与性能
[AUTH:FE-ENGINEERING] 正式应用测试与治理自测
[AUTH:FE-DELIVERY] 适用验收
[AUTH:FE-DELIVERY] 体验验收证据与独立判断
[AUTH:FE-DELIVERY] Slice 语义声明与实现准入
[AUTH:FE-INTEGRATION] Freshness 与准入

AC-01–09：适用测试、真实平台、证据绑定、准入与独立审计。冻结 Step 1–3 体验与产品责任不改；本 Slice 不交付正式用户旅程，`Step 4 Dependency: NONE`。

## Constitution Check

1 Authority First：以当前 Registry/manifest、冻结 Spec（待 Owner 精确内容批准的候选）与实际上游 blob 为准；不写后端。
2 One Source of Truth：现有 `getMe` 合同与服务端身份事实唯一；仅工程探针读取，不推导授权、业务状态或家庭资格。
3 Spec-Driven Development：本 PR 仅规划收敛与工程 Authority 候选；待 `specs/README.md` 同步、Owner 精确批准、Audit 1 续期与精确基线 CI 合入后才可恢复实现；Developer 不能自审 Audit 2。
4 Slice-Bounded Delivery：仅 FR-001–007、AC-01–09，依下列有限路径。
5 Traceability：实际 selector、任务、验证、Ownership、Change Binding 与 Task Evidence 一一可核验。
6 Evidence Before Completion：真实编译、真机、Backend、chunk、测试与 exact-head CI；未知/缺失不通过。
7 Privacy/Safety/Compliance：合成隔离数据、最小权限、凭证仅临时内存；不发布敏感内容。
8 Experience Integrity：无正式产品页面、导航、业务旅程或视觉设计，工程页面不伪造业务状态；未来业务 Slice 仍保留所有冻结质量门禁。
9 Explicit Change Control：不兼容、相关上游漂移或路径/治理需求先 STOP，单独受审。
10 No Overengineering：一个 native bootstrap、一个最小薄强类型 `wx.request` Adapter、最少生命周期控制、一个独立普通 HTTP Probe 与一个独立 chunk probe；不建立平台框架。

ENGINEERING / Business Semantics NONE / Phase NOT APPLICABLE / Step 4 NONE。读取现有 self-read 合同及工程运行状态不改变业务能力、授权、持久化、用户业务行为；测试凭证不是 Session 实现。

## Scope Contract

### Allowed Paths

下列路径已由 PR #13 在 `.specify/implementation-ownership.json` 注册，为正式实现阶段允许路径上限。目录内仅实际最小文件，不是新增其他功能的授权，且无需创设已不再需要的依赖或文件。

[ALLOW] apps/miniprogram/app.ts
[ALLOW] apps/miniprogram/app.json
[ALLOW] apps/miniprogram/app.wxss
[ALLOW] apps/miniprogram/platform.d.ts
[ALLOW] apps/miniprogram/pages/bootstrap/
[ALLOW] apps/miniprogram/transport/
[ALLOW] apps/miniprogram/probes/
[ALLOW] project.config.json
[ALLOW] package.json
[ALLOW] bun.lock
[ALLOW] tests/fe-001/
[ALLOW] tests/evidence/fe-001/

`project.config.json` 只承载最小原生项目根、受控原生编译配置与 Owner 允许登记的既有 AppID（`wx746a39363f67ae95`）；新方案零第三方运行时 npm 依赖，不得加入私有配置、凭证或生成的 `miniprogram_npm`/构建输出。`platform.d.ts` 仅引用获准的真实官方微信平台类型（`miniprogram-api-typings@5.3.1`），不伪造 `wx` / Fetch 实现。`transport/` 仅含最小薄强类型 `wx.request` Adapter 与有限请求生命周期，不含 `openapi-fetch`、Fetch Polyfill、session、业务 DTO、通用框架。`probes/` 仅技术验收入口（普通 HTTP Probe 与 Chunked Probe），不得发布为正式产品能力。测试路径只含本 Slice 的测试和类型负例；证据路径只含该 Slice 的脱敏证据（且新候选 T005/T006 使用独立证据路径，原 `openapi-fetch` BLOCKED 历史记录原样保留）。

### Forbidden Paths

[FORBID] Docs/
[FORBID] packages/generated/
[FORBID] apps/server/
[FORBID] apps/operations/
[FORBID] apps/miniprogram/session/
[FORBID] apps/miniprogram/pages/home/
[FORBID] apps/miniprogram/pages/progress/
[FORBID] apps/miniprogram/pages/me/
[FORBID] apps/miniprogram/miniprogram_npm/
[FORBID] tests/bootstrap.test.mjs
[FORBID] tsconfig.json
[FORBID] .github/
[FORBID] .agents/
[FORBID] scripts/
[FORBID] specs/
[FORBID] .specify/

现有门禁明确允许实现 PR 在冻结 `tasks.md` 仅更新完成框，并写 `.specify/change-binding.json` / `.specify/task-evidence.json`；这三个治理元数据不是实施 Allowed Paths 的业务文件。禁止改其他规划内容、Authority、Registry、CI、验证入口或治理规则。正式登录/Session/家庭/身份、Home/Progress/Me、导航、Focus Flow、AI streaming/recovery/parser、TDesign 全面建设、状态管理/重试框架、运营、漫画/媒体、Foundation Hardening、Step 4、FE-002 全部排除。禁止修改任何后端仓内容。

## Dependencies

### A — planning admission (current)

当前核验基线：Frontend Main `c1d6b2eff79b6d50ad845ce404a2d5a603c477bb`（PR #22 合并后 CI run `46099080689` 6/6 PASS）；Backend Main `47b3d16b89d8e77d3b8e1b907a3df359cd2f26e7`（最新变化仅涉及 Consent、Compliance 与 Problem Formulation 整改，未修改已导入 Authority 或生成合同文件，按实际 Freshness 规则核验不触发同步）；Authority source manifest `1c5b64012c0b9c5b173d67eabc3acfaae9450f6c`（9/9 远端 `CURRENT`）；Contract source manifest `9a1589a88729be46eadf81279d8a1eb7628cf29b`（2/2 远端 `CURRENT`）。OpenAPI 3.1.0 / `info.version 0.1.0-plan`：`openapi.json` blob `68d3b9e620a9fc291d21b3b830ba426a3bc13101`（SHA-256 `9ce501df305fd767b37d6831d09ef94ebc60eac435b18f820958c868c96e6903`），`openapi.d.ts` blob `84fc009cbf7beaca193987d3e6b33ebda1148bc7`（SHA-256 `ddfac7b93787c1ec9a4ba370ee8c699a1230cb0f74f3fd17aee1b4e37690630d`）。

候选规划分支 `plan/001-fe-transport-authority-reconciliation` 承载 Plan AI 1 的工程 Authority 与 Spec 定向修订（`V1前端工程技术设计.md` SHA-256 `e1f3824acb9e5ca308fd0f403881c4ccbc0ad12731dad08458b0a2d042257184`、`前后端合同与集成规范.md` SHA-256 `512e44b5e2bb5d79864efce101098c8ac08d1fedfa0e5284966a1b5d95f967fd`、`spec.md` SHA-256 `29d1ab08e499520e2bec123e8119e5a576558e547160172309aa9235c2838d2f`）、Plan AI 2 下游规划收敛、`.specify/authority-downstream-impact.json`、经联合编译实证的根 `tsconfig.json` 修订及续期 Audit 1。原 Developer Head `8c72fcf231148623c1e6e027989f32692181413b` 上的 Bootstrap、测试、类型负例及 `openapi-fetch` 真机 BLOCKED 证据保留作历史追溯，不作为新候选 PASS。`specs/README.md` 最小文档同步 PR #22（`c1d6b2eff79b6d50ad845ce404a2d5a603c477bb`）已由 Owner 合并并 6/6 PASS，本分支已基于该 Main 收敛 `authority-downstream-impact.json` 的 `base` 与 `audit1.json` 的 `authorityImpact`。Owner 对本 PR 两份工程 Authority 的精确 before/after SHA-256 已明示批准并按 `.specify/engineering-authority-approval.json` 落盘。本规划 PR 仍待：
1. 在最终基线上通过 exact-head CI 六项并完成独立 Audit 1 复审；
2. 由 Owner 合并本规划 PR。
上述准入依赖、Owner 批准事实、锁定工具链联合编译证据与 PATCH 平台风险探针均已分别记录，不以候选 CI 或模拟批准冒充最终结果。

### B — developer admission prerequisites (status on Main c1d6b2e & current planning convergence)

1. **Implementation Ownership（已具备）**：PR #13（`f66748b4dc29766678081ac34c6cad8598ea75a9`）已在 `.specify/implementation-ownership.json` 为 `001-fe-wechat-runtime-transport` 登记了全部 12 条 Allowed Paths。无需重新申请 Ownership 或重建 Registry；开发交付仅在已登记范围的最小实际子集内进行（且不安装/保留不需要的 `openapi-fetch`）。若未来确需超出已登记范围的新路径，必须 STOP 并另行提交治理变更。
2. **Static TypeScript Config & 临时例外撤销（范围已具备；目标配置随本轮收敛）**：PR #14（`618c84d9d2d1925118c110f519985bfc22b4997f`）已将根 `tsconfig.json` 检查范围扩展至 `packages/generated/openapi.d.ts`、`apps/miniprogram/**/*.ts`、`tests/fe-001/contract.types.ts`。PR #16（`31cb32f02e8492942241b0b1aa2e00088bf978fa`）曾引入仅适用于 `openapi-fetch 0.17.0` + `miniprogram-api-typings 5.3.1` 联合冲突的临时例外（`lib: ["ES2020", "DOM"]`、`skipLibCheck: true`）。Plan AI 2 已在隔离工作区按锁定工具链（Node `26.13.0`、Bun `1.4.4`、TypeScript `5.9.3`、Vitest `3.2.7`、`miniprogram-api-typings 5.3.1`）完成实际联合编译验证（最新 Main `openapi.d.ts`、Developer 原生应用入口、原生 `wx.request` 最小探针编译上下文及正反例 `contract.types.ts`），确认移除 `openapi-fetch` 与 `"DOM"` 后，恢复 `lib: ["ES2020"]`、`skipLibCheck: false` 并保留 `strict: true`、`exactOptionalPropertyTypes: true`、`noUncheckedIndexedAccess: true`、`noEmit: true`、`types: []` 达到 `tsc` 退出码 0（0 错误）且 5 类 `@ts-expect-error` 负例 5/5 真实触发并由 Vitest PASS。依 PR #20 生效的 `scripts/governance.mjs` 规则，目标 `tsconfig.json` 修订随本工程 Authority 规划 PR 共同交付；Developer 不得重新引入 `"DOM"` 或 `skipLibCheck: true`。
3. **Test Entry & Fail-Closed Guard（已具备）**：PR #15（`0a61c068dc9d0c124d00969f80b70f3b705e2ba5`）已在 `scripts/verify-all.mjs` 分离并保留 `node --test tests/bootstrap.test.mjs` 治理自测，并对任何存在 `apps/miniprogram`、`project.config.json` 或 `tests/fe-001` 的应用候选执行 fail-closed 检查（强制 `scripts['test:app'] === 'vitest run tests/fe-001'` 及精确 `vitest@3.2.7`）。无需重建测试平台或修改治理脚本/CI。Developer 实施包仅在 `package.json` 添加非受保护脚本 `"test:app": "vitest run tests/fe-001"`，并锁定 `vitest@3.2.7`、`typescript@5.9.3`、`miniprogram-api-typings@5.3.1`（不得引入 `openapi-fetch`）。
4. **开发前重读基线**：正式开发恢复前，须重新读取合并后的最新 `main`、已批准规划工件精确摘要、`.specify/implementation-ownership.json` 与远端新鲜度检查；禁止越权路径或未批准重构 Foundation。
5. **外部运行与环境依赖（Developer 验收门槛）**：Owner/授权操作人提供既有 AppID（`wx746a39363f67ae95`）、微信开发者工具及目标真机访问、指定隔离非生产后端、合法预置测试凭证与受控 Chunked 流源。规划阶段不宣称上述依赖通过；任一缺失将阻断相应开发验收任务，不得用 mock 或模拟替代。

### C — Developer execution dependencies & contract

锁定工具链：Node `26.13.0`、Bun `1.4.4`、TypeScript `5.9.3`、Vitest `3.2.7`、`miniprogram-api-typings` `5.3.1`（精确版本与 `bun.lock` 可复现；`bun install --frozen-lockfile`）。不安装 `openapi-fetch`、Fetch Polyfill 或任何网络框架；不使用 DevTools npm 打包链路。

`GET /api/v1/me` — `operationId: getMe`，`bearerAuth`，无 request body 或 path/query/header/cookie parameters（Bearer 通过 Header 传输，不伪造操作参数）。200 `application/json` `MeResponse` 包含 `account`（`id`/`createdAt`/`status: ACTIVE|DISABLED`）、`person`（`id`/`createdAt` 及可选字段）；401 `Error`（`code`/`message` 必填，`details` 可选），`UNAUTHENTICATED`。后端源码 `apps/server/api/src/routes/me.ts` blob `520ed19156bf2ec2c30addc057c66dd253297c7f`，`plugins/auth.ts` 校验 Bearer/有效账户/epoch/person 与 `SELF_IDENTITY`。`VERIFIED-IN-TEST` / `APPROVED-FOR-TARGET` 均为 NOT VERIFIED；联调须由后端操作人带外提供合成绑定身份与临时凭证，记录部署 SHA、合同身份、非生产地址及脱敏结果，不写入代码/日志/URL/fixture。隔离 Chunked 流源须为经批准的非生产定时分块端点，不得新增虚假 AI Run API；生产 `GET /api/v1/ai-runs/{id}/stream` 和完整恢复 DEFERRED。`GET /api/v1/ai-runs/{id}` 已导出获准对话运行的失败终态回读。

### Implementation sequence — TEST-FIRST

严格保持原顺序：`T001→T002→T003→T004→T005→T006 (hard gate)→T007→T008→T009→T010→T011→T012→T013→T014`。

- **T001–T002 (RED)**：在具备已合入规划基线后，首先基于新候选薄强类型 `wx.request` 契约签名更新/定义 `tests/fe-001/contract.types.ts` 与 `contract.test.mjs`（正例 `getMe` 200/401 及带参数/Body 合约检验；5 类 `@ts-expect-error` 负例覆盖非法 Path、Method、Parameters、Body 与 Response Field，并在 `lib: ["ES2020"]`、`skipLibCheck: false` 下全量编译与逐条剥离校验），并定义 `lifecycle.test.mjs` 与 `probe.test.mjs` RED 断言及真机/HTTP/Chunked 操作规程。初始 RED 记录真实失败边界，不靠破坏无关导入凑 RED。
- **T003–T004 (Native Bootstrap & Device)**：保留/复用原 Developer 分支的合法原生入口（`app.ts`、`app.json`、`app.wxss`、`platform.d.ts`、`pages/bootstrap/`），移除旧 `openapi-fetch` 专用 Probe 与依赖，在微信 DevTools 编译并在目标真机运行当前候选 Bootstrap；记录设备/OS/微信/基础库/DevTools 版本与真实媒体。
- **T005–T006 (Hard Gate — 原生 `wx.request` 普通 HTTP Probe，独立于 T007)**：
  - T005 在正式 Transport 实现之前执行，不得形成对 T007 正式 Adapter 的循环依赖！直接在 `apps/miniprogram/probes/runtime/` 通过原生 `wx.request` 行使普通 HTTP 能力（请求成功、方法/路径/参数及必要 Header、HTTP 状态码读取、响应读取、HTTP 错误与网络错误区分、有界超时、`RequestTask.abort` 显式取消、成功/失败/完成回调行为及平台限制）。不采用模拟器、Node 或浏览器替代真机。必须记录成功、失败、完成以及取消/超时相关回调，并在该独立最小 HTTP Probe 中明确断言同一请求仅产生一次有效终态；以适用的延迟响应、取消或超时场景观察晚到回调，验证其不改变已结算结果。分别记录真实平台回调观察与 Probe 自身最小结果隔离行为；未观察到晚到回调不得直接视为已验证隔离能力，未验证的 FR-002 强制义务不得 PASS。这里只实现未来技术探针的最小隔离，不提前实现 T007 Adapter；完整 Owner 失效、竞态、资源清理与生命周期矩阵仍由 T007–T009 承担。
  - T005 同时执行最小 PATCH 平台兼容性风险探针（后续业务依赖风险验证，不是 FE-001 新增整体硬门槛）：对经批准的隔离技术探针 HTTP endpoint 发送 `PATCH`（仅探针，不调用正式业务写入接口），在目标真实微信 Runtime 观察是否真实发送，并以服务端观察记录确认实际收到的 HTTP Method，而非仅凭客户端回调判断；记录实际请求方法、响应、错误、微信版本及官方类型限制。须分别判断运行时支持情况与正式强类型实现可行性；如探针需要绕开官方类型限制，仅允许明确隔离的诊断手段，不得污染正式 Adapter 或伪造平台声明，不得引入 Method Override、第二套 DTO、通用网络框架或无约束类型断言。独立 PATCH PASS / FAIL / NOT VERIFIED 及证据如实写入 `wx-request-compatibility.json` 的 `operations`；真实限制或未验证风险可同时记录于 `blocking: false` 的 `defects`，非阻断 PATCH 风险不计入全局 `unverified`。全局 `unverified` 仍须准确记录全部未完成的强制验收义务；仅当原有普通 HTTP 及 FR-002 强制验收均真实通过、无 blocking defect 且全局 `unverified` 为空时，T005/T006 才允许 PASS。PATCH FAIL / NOT VERIFIED 不得表述为支持。当前生成合同存在 `PATCH /api/v1/families/{id}/members/{personId}`（`updateMemberProfile`）与 `PATCH /api/v1/cases/{id}/digital-use/contract/drafts/{version}`（`updatePhoneUseContractDraft`）；若 PATCH 不支持或无法验证，仅记录真实限制、不宣称 PATCH 可用、向 Chief Planner 报告受影响的两个 Operation（必要时转交后端负责人），并只阻断依赖相关接口的后续业务能力，不阻断已满足原有验收义务的 FE-001，也不自行修改后端合同。
  - T006 基于 T005 真实真机证据作出兼容决策，必须明确覆盖 FR-002 全部前置验收义务（含单次结算与晚到回调隔离）；T005/T006 使用独立新候选证据路径 `tests/evidence/fe-001/wx-request-compatibility.json`（及对应媒体/日志）与 `tests/evidence/fe-001/wx-transport-decision.json`，原 `openapi-fetch` 的 `runtime-compatibility.json`、`runtime-compatibility.log`、`transport-decision.json` BLOCKED 历史记录原样保留，不得覆盖或充当新候选 PASS。若不兼容，立即 STOP T007 起实现并提交定向工程变更请求。
- **T007–T009 (GREEN — 最小薄强类型 Transport Adapter & Lifecycle)**：仅在 T006 兼容门槛 PASS 后，在 `apps/miniprogram/transport/` 实现消费 `packages/generated/openapi.d.ts`（type-only import）与原生 `wx.request` 的最小薄强类型 Transport Adapter（禁止 `any`、无约束断言、第二套 DTO/schema、Fetch Polyfill 或通用网络框架）及请求所有者生命周期（有限正超时、`RequestTask.abort`、单次结算、清理、Owner 失效与代际守卫隔离晚到成功/失败回调，未知/失败/取消不视为成功）。使 `contract.test.mjs` 与 `lifecycle.test.mjs` 跑通 GREEN 并完成 T009 真机失败/取消/晚到回调矩阵验证。
- **T010 (Real Backend Integration)**：使用同一正式 Transport 对指定隔离非生产后端实测 `GET /api/v1/me` 合法预置凭证 200 `MeResponse` 与无凭证 401 `UNAUTHENTICATED` `Error`；记录部署 SHA、合同身份、环境与脱敏证据；不用 mock/fixture/healthz 替代。
- **T011–T012 (Independent Chunked Streaming Probe)**：在 `apps/miniprogram/probes/` 保持隔离的 `wx.request`（`enableChunked: true` / `onChunkReceived`）字节与时序探针，运行 `probe.test.mjs` GREEN，并在目标真机连接受控非生产定时流源验证完整响应结束前的多次 chunk 到达（含相对时间戳）、字节读取、完整响应对照、取消/中断及适用切后台/网络变化；不提前实现生产 Streaming Parser、AI Run Recovery 或业务渲染。
- **T013–T014 (Final Candidate Refresh & Audit 2 Handoff)**：对最终代码候选在目标真机重新编译与复测（更新并绑定 `final-device.json` 及受影响证据，采集真实包大小/启动/请求测量），执行 `bun install --frozen-lockfile`、`authority:check -- --remote`、`contract:check -- --remote`、`governance:check`、`typecheck`、`test`、`test:app`、`verify-all` 及适用联调命令，生成精确 Change Binding 与 Task Evidence，在精确 Head CI 全绿后移交独立 Audit 2。所有任务在规划阶段保持 `[ ]` 未勾选。

## Verification Plan

Engineering Correctness APPLICABLE：`bun install --frozen-lockfile`；Node `26.13.0` / Bun `1.4.4` / TypeScript `5.9.3` / Vitest `3.2.7` / `miniprogram-api-typings` `5.3.1`；`bun run authority:check`；`bun run contract:check`；`bun run authority:check -- --remote` 与 `bun run contract:check -- --remote`；`bun run governance:check` 与 `node scripts/governance.mjs --remote`（精确 `GOVERNANCE_BASE`）；`bun run typecheck`（`lib: ["ES2020"]`, `skipLibCheck: false`）；`bun run test`（Node 治理自测）；`bun run test:app`（Vitest 3.2.7）；`bun run verify-all` 与当前 CI 矩阵。运行真实 RED/GREEN 检查及 5 类负例独立编译器检查，不降低断言。

Business / Contract Correctness：合同部分 APPLICABLE，真实 200/401/强类型/错误语义；无业务语义改变。
Experience Correctness：正式业务旅程与体验质量门禁 NOT APPLICABLE（仅工程 Bootstrap，无产品 UX）；工程生命周期与错误区分仍 APPLICABLE，完整保留未来 Experience Quality Gate，不修改 Step 4。
Visual Fidelity：NOT APPLICABLE（无产品视觉或正式页面）；真机媒体证据仍 REQUIRED。
Real-device Acceptance APPLICABLE：实际 DevTools 编译 + Simulator + 指定目标真机；覆盖原生 Bootstrap、T005 新候选 `wx.request` 普通 HTTP Probe、真实生命周期矩阵、指定非生产后端 `/api/v1/me`、独立 Chunked Probe 与最终候选复测；双端目标时均须验证；记录真实测量、限制与脱敏情况。

Evidence files：
- 自动测试与类型契约：`tests/fe-001/contract.test.mjs`、`tests/fe-001/lifecycle.test.mjs`、`tests/fe-001/probe.test.mjs`、`tests/fe-001/contract.types.ts`（含辅助本地测试桩如 `probe-server.mjs`）。
- 正式证据记录：`tests/evidence/fe-001/native-build.json`（manual）、`wx-request-compatibility.json`（device，新候选 T005，含普通 HTTP 与 PATCH 风险探针的方法/响应/错误/版本/限制及 PASS/FAIL/NOT VERIFIED 记录）、`wx-transport-decision.json`（manual，新候选 T006）、`lifecycle-device.json`（device）、`backend-me.json`（device）、`chunk-device.json`（device）、`final-device.json`（device）、`engineering.json`（manual）。
- 历史证据原样保留：`tests/evidence/fe-001/runtime-compatibility.json`、`runtime-compatibility.log`、`transport-decision.json`（原 `openapi-fetch 0.17.0` BLOCKED 历史事实，不复用为新候选 PASS）。

Each non-test JSON per `specs/README.md`：`type`、`result`、`reference`、精确 `base`、`candidateFiles`（等于 Change Binding 中排除 `tests/evidence/` 的全部路径与 SHA-256）、`design`（非空真实 Registry unit/selector/完整文件 SHA-256）、`observedAt`、`environment`、`operations`（`action`/`expected`/`actual`）、`artifacts`（绑定 diff 中实际路径与 SHA-256，device 至少一份当前候选真实适用媒体）、`defects`（`description`/`blocking`）、`unverified`（PASS 时必须为空）。独立 Audit 2 绑定最终 Exact Head 并核验媒体与实测。本规划阶段不含任何实际 PASS 证据。

## STOP Conditions

1. 在 `specs/README.md` 文档同步合入、Owner 精确批准（`.specify/engineering-authority-approval.json`）、Plan AI 2 Audit 1 续期及本规划 PR 合入前，禁止恢复正式开发或进入 T005/T007。
2. 相关上游 Authority 或 OpenAPI 合同漂移、出现未登记路径、Ownership 缺失、或冻结规划/摘要不匹配时立即 STOP，禁止自授权修改。
3. T005/T006 新候选原生 `wx.request` 普通 HTTP Probe 若无法满足合同语义、状态码/响应读取、错误区分或 `RequestTask.abort` 取消要求，立即 STOP T007 起正式实现，记录真实证据并提交定向技术 Authority 变更请求。
4. 若指定非生产后端不可达、部署不匹配或缺少合法隔离预置凭证，STOP 依赖的 AC-05，严禁使用 mock/fixture/healthz 替代。
5. 若目标真机无法观察到完整响应结束前多次 chunk 交付或无批准流源，STOP AC-07 并如实记录限制与未验证项，严禁宣称生产流式就绪。
6. 任何阻断性缺陷、未验证项、缺失测试/真机/CI 证据或环境版本不符时，禁止标记任务完成或 PASS；不得越权引入 Session/缓存/重试/TDesign/FE-002/Step 4；Audit 2 不得由 Developer 或 Plan AI 替代；Owner 掌控合并。
7. T005 的 PATCH 平台兼容性探针若 FAIL 或无法验证，按事实记录并报告受影响的 `updateMemberProfile` 与 `updatePhoneUseContractDraft`；不得宣称 PATCH 可用、不得自行改后端合同或引入 Method Override 等替代，仅阻断依赖这两个 PATCH 的后续业务能力，不据此阻断 FE-001 原有验收义务。

## 2026-11-29 返修实施计划

返修依据为冻结 Spec 的 2026-11-29 增量、原审计第一节及其前端历史基线 `f206009406c634804cdf563709ea55d895ca3c90`。#25 已合入，当前同步候选基于前端 `35869b7883d1f18fd33aa706ec9fcaaf416701f8` 与后端合同源 `cb77a57b5cba035db5706621d10f1ab8da88d766`。沿用上列 Allowed/Forbidden Paths 及已经登记的 Ownership，实际改动只用 `apps/miniprogram/{transport,probes,pages/bootstrap}/`、必要的 `apps/miniprogram/app.wxss`、`tests/fe-001/` 与候选专属 `tests/evidence/fe-001/correction-2026-11-29/`。规划采用锁定工具链与现行 Spec Kit 1.2.1；Developer 在 Owner 合入已通过门禁的规划后重新核对 main、Audit 1 摘要、已登记路径和上游 freshness。工程说明与证据治理返修另有授权范围；不改变本轮产品、体验、合同、依赖、根配置或后端。历史任务和证据原样保留。

### 通用请求和响应合同

- **T015 请求类型。** 在 `transport/index.ts` 的现有公开入口按同源生成 `paths` / `operations` 推导配对的 `Path`、`Method` 和选项。将含任一必填字段的 path/query/header 分组、合同必填 JSON body 及外层 options 标成必填；保留可选分组与无输入调用，禁止用联合类型推断绕过 path/method 与所需选项的绑定。检查 `contract.types.ts` 并通过 `contract.test.mjs` 使用锁定编译器对正例、负例进行真实编译，逐条拆除 `@ts-expect-error` 或进行等效定向诊断。用已有 pathParams 编译与编码测试保护原行为。三项审计反例分别断言缺失 options、分组及必填字段时失败，合法对照来自生成类型（`loginWithWechat` 的 `{code}`，`createCase` 的 `{body: {}, header: {"Idempotency-Key": ...}}`，`listPendingBindings` 的 `{query: {personId}}`）；保留 getMe 或 logout 无 options，保留错误 method/path 与不正确字段/值的负例。
- **T016 运行时响应。** 唯一输入是 `packages/generated/openapi.json`，在 `tests/fe-001/` 实现确定性生成/校验入口，在 `transport/` 提交可被原生微信编译的产物，并替换只检查状态的现行 `contract-statuses.ts` 逻辑。按模板 path、method、status 取媒体、正文模式以及确切响应 schema 与传递引用。与 OpenAPI 逐项比较 56 个 operation、304 个 operation/status 槽，覆盖所有 303 个 JSON 槽及唯一无正文 204；不为未声明响应或无法解析的约束放行。生成断言应比较响应语义与完整引用闭包，不止数量、状态列表或定向样例。在应用端跑轻量可验证的数据/校验逻辑，复用现有入口和测试工具，不维护手写 DTO/schema，不将 Node/生成工具或全量上游文档引入微信 bundle。
- 在 `transport/index.ts` 请求结果按 status 缩窄成功/错误体，校验成功后才返回对应类型；现有 `invalid` 可继续承载明确协议失败。按实际 `Content-Type` 的媒体类型判断 JSON（允许合法参数及大小写变化），正文须可完整解析且符合生成 schema；无正文槽不接受任何正文，包括字面 JSON `null` 与非空空白字节。允许微信实际表示的无正文字段/零长度值；用现有受控技术端点复验，遇到实际平台表示差异按原适用真机门槛如实记录。为 JSON 槽禁用会隐藏原始解析错误的隐式容错，避免把收到的畸形正文转成合法结果。合法 204 缩窄后可识别成功且不携带数据值；其他成功与 HTTP 错误保留合同状态及相应已验证的数据或错误体。覆盖不同媒体、未知 status、数组、嵌套必填、真实格式和组合约束，确保某一 operation 的合法 body 不能借位验证另一 operation/status。
- 当前响应闭包包含本地 `$ref`、`type`（含类型联合和 null）、`required`、`properties`、`additionalProperties`、`propertyNames`、`items`、`minItems`、`maxItems`、`uniqueItems`、`minLength`、`maxLength`、`pattern`、`minimum`、`maximum`、`enum`、`const`、`allOf`、`anyOf`、`oneOf`、现有 `nullable`（包括包装 `allOf` 的既有形态，与生成 TS 一致）及 `uuid` / `date-time`。明确区分注解与约束；例如 `oneOf` 必须恰好一支，`anyOf` 至少一支，`allOf` 每支均满足。测试未支持关键字、格式、无效引用或意外媒体/正文结构导致生成或检查失败并指出位置。当前闭包将来变动依正式同步；平台 PATCH 历史限制仍按已批准的独立风险判断，通用合同支持不代表真机支持对应 HTTP method。
- 本次同步为 T016 增补受控回归：`getServiceEntry` 验证 200 完整 `ServiceEntryResponse` 的两个 `UNAVAILABLE` 状态及各自原因常量、缺失字段或错常量时拒绝，并保留 500 错误；`loginWithWechat` 保留 401 的 `UNAUTHENTICATED` / `WECHAT_AUTH_FAILED` 与新增 500 `INTERNAL_ERROR`、503 `DEPENDENCY_UNAVAILABLE` 的 JSON 错误。错误码描述用于代表性定向用例，运行时按生成通用 `Error` schema 验证。`listConsents` 核对 200 必填 `consentAdministrationRecovery` 及监护同意管理的固定 scope/completeness，旧 200 缺该字段应失败，并保留 500。`listComplianceNotices` 核对 200 的严格 `Notice` 形状（五个新增必填字段、非空文本、哈希格式及拒绝额外字段），旧 200 缺字段应失败，并保留 500。用通用校验路径处理这些 schema，工程任务范围仅含生成合同和受控回归。
- **T017 超时。** 在 `transport/index.ts`、`lifecycle.ts` 的现有单次结算路径区分微信实际报告的超时与断网、取消、Owner 失效、HTTP 合同错误和协议失败。用现有 `contract.test.mjs` 与 `lifecycle.test.mjs` 的受控平台回调/计时，分别证明本地 timer 先、微信超时回调先；分别验证资源清理与相反/晚到回调不改终态。T021 验证微信实际错误表现及普通 HTTP 独立探针，不因一类竞态由确定性测试先覆盖就将对应真实观察写成 PASS。

### 探针、布局与实际平台

- **T018 身份探针。** `probes/backend/index.ts` 的 PASS 来自正式 Transport 验证后的 `getMe` 200 合同账号 ID 和 401 `UNAUTHENTICATED` 合同错误。受控误报回归验证 200 缺账号字段或错误媒体、401 无合法错误体或错误码时对应项与总体均不可通过，也不能显示 `account=undefined`。必要时复用 `tests/fe-001/probe-server.mjs` 做隔离合成响应，正式 API 验收目标只为 T022 的 GET /me，合法短时合成凭证隔离取得。
- **T019 流探针。** `probes/chunks/`、`probes/chunk.ts` 与受控流源共同用可预知的同源完整消息检查缓冲对照的成功状态、字节和内容或摘要、完成前无增量交付；空、截断或错内容皆失败。继续验证多 chunk 在完成前的有序时间、取消、切后台及中断。同请求先有 chunk、再通过微信原生网络事件观察目标真机网络实际改变、再有后续交付或可解释中断终态，才允许切网用例通过。无实际网络事件、零 chunk、仅失败回调/时间间隔均不能通过；清理网络监听，防止前一请求或无关事件越过请求边界。工程探针只记录脱敏字节、来源约定和相对时序，不实现生产 parser/recovery。
- **T020 DevTools 布局。** 先在基线 Simulator 390 CSS px 重现出现问题的启动按钮与后端输入框/按钮，随后实编候选并覆盖 `app.json` 注册的 bootstrap、普通 HTTP、生命周期、后端和 chunk 五页。390 CSS px 及至少一种更窄的受支持视口均实测控件、边框、诊断区右缘与可用内容宽度，长诊断行可完整读，无页面横向溢出。最小 WXSS 收敛选在已有 app/probe/页面样式，保留可点击与页面垂直阅读。记录视口、DevTools、编译及布局结果。Simulator 可运行 T018/T019 的合成场景，真实微信网络/切后台/分块由 T021/T023 观察。
- **T021 物理设备普通 HTTP。** 保留实际普通 HTTP、正式 Transport 故障分类、有界超时、取消/Owner 失效、原生回调顺序和单次结算的真机记录。记录当前候选与测量构建的源码差异、实际微信 CSS 视口、启动/工程页可用性、适用包体及微信性能指标、进程是否重启和缓存条件。根据《V1 前端工程技术设计》验证与性能条款记录值，区分诊断预览与正式候选，不引入阈值。使用现有测试入口，经正式 Transport adapter 的 success/fail 回调分别覆盖显式取消、本地超时、Owner 失效后的晚到成功与非取消型失败，断言初始终态、单次有效结算、适用资源清理及无过期状态写入。保留平台先超时真机与确定性分类证据。先核对既有覆盖，仅补缺组合，不能用 abort 回执替代非取消型失败，受控注入仅属确定性证据。
- **T022 物理设备真实联调。** 在实际指定隔离非生产后端上复验 200 与 401。记录当前前端构建、后端部署 SHA、合同身份与合成短时凭证来源的脱敏描述，200 的 ID 只保留脱敏可核对证据，401 保留合同错误判定。只有受控替身、探针画面或仅后端日志不足以联合证明端到端通过，不应因匿名 401 已观察就判 200 已完成。
- **T023 物理设备流与切网。** 沿用批准定时流源及既有通过的同构建分块、缓冲、取消、切后台与中断证据。记录同一实际请求 ID、确认的初始网络、首个有效 Chunk、真实状态变化及其来源、时序、后续有效交付或正确部分数据加可解释离线失败、真实终态和当轮媒体。保留现行原生事件路径。若增加采样，仅在工程流探针内使用 wx.getNetworkType，首块后发起，串行有界且仅采信查询发起和返回均处于该请求首块后、终态前的结果。记录查询发起和返回相对时间，丢弃 unknown、过期、相同状态、已终结或前一请求结果；较旧采样不得覆盖更新的有效事件。终态、取消、卸载时清除定时器并使在途查询回执失效。禁止由采样推迟终态，禁止修改有效负载、可解释离线分类与先后关系判定。待验现象缺失保持 NOT VERIFIED。
- **T024 工程验证与绑定。** 记录实际 RED/GREEN、编译诊断、再生一致性和完整性/正式远端门禁/全套机器验证，并检查适用证据是否完整，冻结候选交独立 Audit 2 前确认最新提交六项正式 CI。任务记录不提前绑定自身未来 CI 或自引用 commit。分批交付时每批独立绑定实际变更和当批完成项，整个返修的最终结论等待所有强制任务、exact-head CI 与独立 Audit 2。

### 同步顺序与候选版本

当前 `contract-statuses.ts` 基于原合同，原等值测试应准确拒绝新合同状态和旧索引的混用。先独立完成受控治理衔接，严格限定只接受从官方合同生成的既有索引，维持验证断言。随后以实际最新前端 main 重审同步候选、生成状态索引的合规并入方式、changedSpecArtifacts、五个摘要、真实上游 freshness、正式六项 CI 和独立审核。开发准入使用合入后的最新同步基线。运行时联调仅实际指定的隔离 `GET /api/v1/me` 200/401，凭证初始化受原批准范围约束。记录与本轮合同匹配的部署身份和新候选 SHA，历史真机、后端和切网证据原样保留；新增 operation 和错误响应仅受控验证。未获新匹配部署或设备时保留适用 T021–T023 阻断。

### 验证命令

以本轮候选实际规划基线设置 `GOVERNANCE_BASE`，使用现有锁定工具链运行 `bun install --frozen-lockfile`、`bun run typecheck`、`bun run test:app`、`bun run verify-all` 和经认证的 `bun run governance:check --remote`。生成检查由 T016 纳入现有 `contract.test.mjs`；受控流源复用 `tests/fe-001/probe-server.mjs`，真实 DevTools 与设备按各任务现场验证。

### 停止条件与分批证据

T015/T016/T017 可分别交付，T018 依赖 T016，T019、T020 可独立推进。T021 依赖相关 Transport 与布局修复，T022 依赖 T016/T018，T023 依赖 T019。真实设备、隔离部署或切网条件不足可保留 T021–T023 对应项未完成，不能让其他机器验证或 Simulator 代替这些项。用对应新证据 JSON 与当前媒体，历史路径原样保留。可在同一个尚未合入的实现 PR 后补真实设备及外部证据并按固定规划基线更新绑定。分批合入前核对当前治理器实际要求：非自动证据必须绑定至少一个本次相关的非 evidence 候选文件；若下一批只剩外部证据且门禁仍要求候选文件，保持待验证或先走独立治理批准，禁止制造无关代码 diff 或改历史证据凑门禁。适用视觉是工程布局取证，手工非视觉工程命令只需实际适用记录，家庭体验/Step 4 不产生验收证明。需新增未授予路径、上游漂移、生成闭包不可判定或微信方案不兼容时，按归属 STOP 并走独立评估。

## 2026-11-30 生成合同同步

合同同步候选仅镜像同源文件和清单，使用基线 FE-001 生成器刷新 Transport 索引，并更新本规划及独立 Audit 1。后续测试整改保持响应逐项闭包相等和错误媒体、空正文断言，更新独立计数预期。当前门禁禁止将测试改动放入同步 PR，计数失败是合并阻断。实际隔离后端联调范围仍为 GET /api/v1/me。

## 2026-11-30 干预选项目录合同同步

按 #38 流程提交独立合同同步。复制同源 OpenAPI JSON、TypeScript 及来源清单，用前端基线已获准的生成器再生 `contract-statuses.ts`，更新影响记录及受影响规划。依 #39 只刷新已有全量测试的计数断言（58 个操作、316 个 JSON 响应、1 个无正文响应）。前节 #240、#246 的整改安排属于该次同步记录。

按锁定工具链复验全部响应的 schema 展开、媒体和空正文，并用受控响应覆盖新目录的三种 200 状态、空数组正反例和各声明 HTTP 错误。先通过远端 Authority、Contract、Governance 和完整 `verify-all`，再以正式 PR 的精确提交核对六项 CI 及独立 Audit 2。接口上屏、动作资格及实际业务验收由依赖它的业务切片按其准入计划进行。

## 2026-12-01 Authority 与合同同步验证

两份更新的上游 Authority 文档和两份生成合同从同一正式后端提交逐字节镜像。记录来源、影响及独立审核，使用目标前端基线生成器重建 Transport 索引，并仅按实更新既有计数。以全量逐响应验证、锁定类型检查及双 Freshness 核对工程接入。因完整构建输入变化，T023 的控制中心预检和六项流式场景在同步后的正式构建上取证，沿用原冻结判定与证据治理。

## Digital Use 节点指引合同同步

用基线已准入的生成器直接从正式 OpenAPI 再生 Transport 索引，验证逐响应闭包、锁定类型及原计数断言。受控节点响应对照覆盖原有形状、披露与导航、分流题、确认明确意图提交字段、访谈元数据、合约测题和澄清不可用原因，并检查对象成员及数组长度约束。合同与规划记录交独立 Audit 1。正式 CI 和独立 Audit 2 随最终候选核对。

## 节点答复、参与应答与对话合同同步

从正式后端快照复制逐字节一致的 OpenAPI、TypeScript 类型和来源清单，用前端基线已准入的生成器重建索引。逐操作比较请求、响应及传递 schema，以全量闭包、媒体、空响应、类型检查和远端来源门禁验证正式快照。既有闭包测试仅按实际生成件刷新计数，校验方式沿用当前门禁。

受控验证覆盖场景请求的版本边界和原样转发、原私密应答、两种责任回执、原消息回执、对话失败和按 `run_id` 回读，检查缺字段、错误状态及私密字段混入。核对仅 DIALOGUE 声明 `Location` 以及回读的各个 JSON 状态。相关业务切片在各自获准范围内核对命令版本、受众及读写消费。这个同步沿用冻结任务和 #45 原构建的真机证据，交付验收为正式 CI 与独立 Audit 2。

## 2026-12-31 T026 有限工程维护实施计划（F05-1）

前端准确集成基线 `1367993bb19f190c730b7dd98ffb9c1054500317`（树 `0b424107617f63d51b2b5f04caad11f956644be5`）。沿前述 Allowed Paths 与原已登记 Ownership，T026 只允许 `apps/miniprogram/transport/lifecycle.ts`、`apps/miniprogram/transport/index.ts`、`tests/fe-001/lifecycle.test.mjs`。index.ts 共同 FE-001／015，原 FE-001 通用工程单写；不借 FE-015 T110／T112 已有批准授权新业务或读取。FE-015 共同技术接点有限核定记录 SHA-256 `445b3054080fd4bdbcfe70153efdb132f2e300ff200c59a9edd247a30effe50b`，不替代 Audit 1／2 或授权业务办理。 不写 configured-api.ts（FE-002）；实际正常应用从该既有入口进入原 Transport。原 FE-015 导出、回执、原附件读写、当前授权、原消费者及原测试路径一律不改，只作适用差额回归。实现 kind 按现有 implementation，仍执行共同路径全量与非主归属复核，非 transport-maintenance 豁免；无新归属、依赖、API 或 Authority 变更。

原前置校验和调度边界之后挂接一次观测，原 runOwnedRequest 结算后仅投影固定 kind。真实 owner.signal 作为 WeakMap 的局部能力，局部编号独立递增，32 请求有界、60 秒自受理后读／写剪除，原取消先清该 owner 再通知，防止过期及旧代际回包重新追加。读取只按该信号返回允许字段拷贝，诊断错误不影响原请求。无原 owner、被拒或预取消不观测，绝不生成虚构 HTTP 事件；实际 owner 取消仍保原 cancelled 结果，不保可读已失效记录。应用无新增页面或消费者，不上传、不记录任何敏感数据、也不通过附件类型区分用户操作。

实施前以真实目标基线的完整 imported Authority、两套 OpenAPI 生成件、原索引再生及全部操作和传递 schema 确认 freshness。共享通用 Transport 不使用局部合同等价豁免或新 ADMISSION 小组覆盖旧任务。维持既有请求、状态／媒体／正文校验、强类型与 owner 生命周期不变。

验证以实际 configured-api→原 typed Transport 合成平台回调路径为定向入口，覆盖并发反序、独立 owner 局部编号、合法 HTTP 成功／HTTP 错误／网络／平台超时／本地超时／取消／协议 invalid、单终态和迟到清理；原无有效 owner 或预检不放行不建记录，容量及 60 秒读界、诊断时钟失败、输出字段精确无敏感内容。FE-015 两条合法下载走原真实调用条件，对照普通文本 T110 和 T112 byte-preserving 非规范排版 UTF-8，验证同 URL／原头／次数／模式／原返回值；拒绝／到期／取消／迟回时原不写文件、不交付，依原有各入口语义区分 401／403／404、到期及暂时失败，不以技术诊断类别重新解释。复用既有 return-export.test.mjs、cold-return-history.test.mjs、return-session-expiry.test.mjs 的适用回归，不改其原定义、断言、历史证据或勾选。原正式 T005、T021–T024 证据按实际适用性复核，必要目标 Runtime 验证、锁定 TypeScript/Vitest、全量合同与既有工程门禁后交新独立 Audit 2；纯本地合成测试不冒真机或后端。T026 未验不勾选。原审计签字由实际 Plan AI 2 续签新五件，不由开发者替代；如 RR9 先整合，机械保留 T025／T026、重绑实际父树与受影响规划摘要，核实共同合同，不重做无关成果。

## M1 / T025 · 实际请求限定回包（本轮增量）

以 Plan AI 1 的 T025 六条为验收合同。前端集成基线 fe508a2d、合同来源 f0e4c771。只由 FE001 修改原 transport/index.ts、transport/response-contract.ts（均位于 apps/miniprogram/ 且与 FE015 共有），以及 tests/fe-001/transport-contract.test.mjs 与 tests/fe-001/contract.types.ts；单写共享两文件，FE015 只核现有文本与原字节响应，无新 owner 或局部准入组。实现及 task evidence 只能绑定上述实际净改路径；标准任务勾选/绑定依原门禁。旧 T026 不是本项任务，诊断记录、owner 边界与时钟维持不变。使用原生成件、现有索引/递归 schema 校验、真实 wx.request 适配器；不加第二套 DTO、不改生成索引、业务页、生命周期、服务端、鉴权或其它验收。

| 操作 | 发出什么 / 交付什么 | 必须拦下或区分 |
| --- | --- | --- |
| 自己记录的称呼 GET / 成员 PATCH | GET 分 default 与显式 OWN_CREATED_UNNAMED，以本分支合法 after，分别 AVAILABLE/OWN_CREATED_UNNAMED 或仅 state=UNAVAILABLE；声明状态全 private, no-store。条件 PATCH 只通过 ownObservedMemberName:true 本地入口、独立键、精确单项来源/称呼、唯一强 ppv-valueId 或 created-creationRef；冷成功空 204/private,no-store，冷 503 仍有隐私头，其他错误按合同。 | 两种条目或游标不上错用；GET 无 body；原不带条件的暖写保 200，禁止 200 代冷成功、204 代暖、无条件降级、猜身份。 |
| 场景 GET / 节点响应 POST | 默认 DIGITAL_USE；A2001_AFTER_ADVICE 仅原 allowedChoices / 原不可用；PROBLEM_FORMULATION_RECHECK 仅精确重核 AVAILABLE/PRESENTED_RECHECK/裸不可用。两个显式读含错误保原 private,no-store。匹配本次案、案版、目标/理解 ID 和版、包 v1、原节点修订、当前依据、manualReview 和 items；AVAILABLE 唯一重核动作，PRESENTED 无 currentBasis/allowedActions，AUTOMATIC_ONLY 无 items，移除/不可用项无正文。 | 不能只看共有 status=AVAILABLE。对同样的裸不可用保持原请求归属；仅在 01003 原幂等 POST 合法重核动作/精确预期版本/人工项选择；拒混答题或发布凭证，旧答题及 A4011 不改。200 仍是原 scene 回执；不是私有投影/确认；解析出重核动作后保服务端原私密头。 |
| 同版目标 GET | 三类请求互斥：默认、完整 baseline ID/version、完整 observation ID/version/kind；仅对应块可出现，专用不可用块保留单一 state。实际可用块须对真实外层 caseId/version、理解、目标 ID/version 与 kind；PENDING/ADOPTED 区分。 | DIRECT 的 selectionToken 与仅已采用 RESPONSIBILITY_SUCCESSOR 的 adoptedGoalVersion 不互换；后者不能进入 PENDING 或授 SAVE 权。三种 200 按原路由单一 no-store，不能从状态构造授权。 |
| 目标观察消息 POST | 保独立 FIRST_GOAL_BASELINE、DIALOGUE、INITIAL_PROBLEM_STATEMENT 与普通原入口。新增独立本地选择 currentGoalObservation:true 方可发送 CURRENT_GOAL_OBSERVATION，排除原普通 overload。真实所发正文含本人 content、案版、理解/目标 ID 与版本、选择 RECORD_IF_NONE 或 REPLACE_PENDING + expectedSelectionToken，唯一强 case-vN 与正文、资源一致，原独立键；201/no-store，核本次资源与最小 id、caseId、recordedAt；现稿的 Location 必须缺省。正式生成合同将 Location 限于 DIALOGUE 的持久 run 路径，不能给现稿要求、接受或构造这个头。 | 本地字段不得上网；正文/头/选择不匹配、对话运行或其它可辨的回执拒收。若两个合法最小回执线形相同，靠**本次请求**绑定，不从回包猜来源；记录不算采用、SAVE、CONFIRM。 |

顺序：先用实际 request 入口记录现有正/反样本及旧失败，再做生成类型的显式 overload、raw 参数检查和真实序列化 URL/头/body 一致性；按原 route/status 完整校验后才依请求收窄，不根据响应倒推发出的模式。拒重复/矛盾条件、错误媒体/状态/私密头；JWT/正文/身份及选择材料不留诊断、不外发。保共享 owner 失效、乱序晚回、单一终态、T026 相对时钟。请求前检查、wx 适配器真实发送/分派、页面业务上下文和普通 PG 证据分层记录。使用锁定 Node/TypeScript typecheck（含 contract.types.ts）；Vitest 定向实际 transport-contract、原 T026 与 FE015 T110/T112 受影响回归；运行原 governance/contract/完整共享 freshness 并核 102 operations 的传递闭包。缺源/真实契约或共同路径冲突仅阻断相应改动；不假借旧签、旧 pin 或真实设备记录。

实施候选使用已锁环境：bun run typecheck；bun x --no-install vitest run tests/fe-001/transport-contract.test.mjs tests/fe-001/lifecycle.test.mjs tests/parent-data-rights/return-export.test.mjs tests/parent-data-rights/cold-return-history.test.mjs，并按真实文件中既有 T026 定向补跑。原命令 bun run contract:check 及本规划要求的全量 freshness 由正式候选执行；本规划不宣称运行上述业务测试。
