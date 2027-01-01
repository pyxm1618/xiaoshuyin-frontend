# Checklist — FE-001 — WeChat Runtime & Typed Transport Entry

> 2026-11-28 原实施规划与审核记录。2026-11-29 返修执行以本文末尾的返修章节为准。

## Requirements Quality

This is planning quality review, not implementation evidence. Candidate Spec `29d1ab08e499520e2bec123e8119e5a576558e547160172309aa9235c2838d2f` reconciled to native `wx.request` + thin typed transport adapter; all runtime acceptance remains NOT VERIFIED.
- [x] CHK001 Scope unambiguous: FR-001–007; ENGINEERING / NONE / NOT APPLICABLE / Step 4 NONE; no user business behavior, session, persistence, authz or UI expansion.
- [x] CHK002 Real native platform and existing AppID/name (`wx746a39363f67ae95` / 小树荫助手) with EAD-01; no legacy migration or additional app.
- [x] CHK003 Native `wx.request` + thin typed transport adapter mandatory pre-implementation T005/T006 runtime decision; incompatible => STOP formal transport and targeted request; historical `openapi-fetch` BLOCKED evidence preserved unmodified.
- [x] CHK004 Generated contract (`packages/generated/openapi.d.ts` + `openapi.json`) sole type & HTTP semantics source; method/path/params/response/errors and no duplicated DTO, Fetch Polyfill, or Networking Framework; actual `getMe` operation and auth route inspected.
- [x] CHK005 Lifecycle includes timeout/network/HTTP/cancel/owner end/late success & failure response suppression and unknown cannot become success; race and single-settlement tests specified.
- [x] CHK006 Chunk probe isolated (`wx.request` `enableChunked`/`onChunkReceived`); multiple chunks before completion, bytes and interruption; AI stream/parser/recovery explicitly deferred.

## Scope and Dependencies

- [x] CHK007 Current Frontend Main `c1d6b2eff79b6d50ad845ce404a2d5a603c477bb` (PR #22 merged, CI run `46099080689` 6/6 PASS), Backend Main `47b3d16b89d8e77d3b8e1b907a3df359cd2f26e7` (latest Consent/Compliance/Problem Formulation remediation, no imported Authority or generated contract change), Authority 9/9 (`1c5b6401...`) and Contract 2/2 (`9a1589a8...`) `CURRENT` confirmed; Candidate Spec (`29d1ab08...`) & FE-ENGINEERING (`e1f3824a...`) & FE-INTEGRATION (`512e44b5...`) SHA-256 verified from exact bytes.
- [x] CHK008 Exact Allowed/Forbidden Paths aligned; `.specify/implementation-ownership.json` already registered by PR #13 (`f66748b4...`), no duplicate Ownership application required; implementation strictly bounded to minimal actual subset.
- [x] CHK009 Root `tsconfig.json` coverage (`openapi.d.ts`, `apps/miniprogram/**/*.ts`, `tests/fe-001/contract.types.ts`) already landed in PR #14; temporary PR #16 exceptions (`lib: ["DOM"]`, `skipLibCheck: true`) verified removable via isolated joint compilation under locked toolchain (Node `26.13.0`, Bun `1.4.4`, TypeScript `5.9.3`, Vitest `3.2.7`, `miniprogram-api-typings@5.3.1`) with `ES2020`, `skipLibCheck: false`, and 5/5 negative fixtures; target `tsconfig.json` revision converged in this PR on Main `c1d6b2e` (PR #22 `specs/README.md` sync already merged).
- [x] CHK010 Node governance self-tests (`tests/bootstrap.test.mjs`) and Vitest (`3.2.7`) fail-closed application test entry already separated and landed in PR #15 (`0a61c068...`); no new test platform, governance script, or CI workflow changes required; `openapi-fetch` removed from target dependency plan.
- [x] CHK011 Admission prerequisites vs Developer runtime validation separated; Owner exact approval (`.specify/engineering-authority-approval.json`) recorded for this PR, `specs/README.md` doc sync already merged, and actual target runtime/Backend/credential/stream explicitly tracked as gates, not false PASS.
- [x] CHK012 Privacy: approved isolated synthetic data, ephemeral credential, no logs/URLs/fixture/public storage or real families.
- [x] CHK020 PATCH platform-compatibility risk probe planned only inside T005 against an approved isolated technical probe endpoint, with server-observed method, runtime-vs-typed-feasibility separation and PASS/FAIL/NOT VERIFIED recorded in `wx-request-compatibility.json`; it is a downstream business-dependency risk check (affecting `updateMemberProfile` and `updatePhoneUseContractDraft`), not a new FE-001 hard gate, with no Method Override, second DTO, generic network framework or backend contract change.

## Acceptance Coverage

- [x] CHK013 AC-01 actual DevTools + simulator; AC-02 actual target device/build/version/media; no simulator substitution.
- [x] CHK014 AC-03 real compiler positive/negative fixture (`contract.types.ts`) covering Path/Method/Parameters/Body/Response Field under `lib: ["ES2020"]` and `skipLibCheck: false`, direct `paths`/`components` type-only consumption, typed tests; AC-04 real platform ordinary HTTP via native `wx.request` without circular T007 dependency.
- [x] CHK015 AC-05 real 200 `MeResponse` and 401 `UNAUTHENTICATED` via formal transport, deployment SHA/contract/authorization/redaction.
- [x] CHK016 AC-06 deterministic RED/GREEN plus platform lifecycle and stale callback evidence; AC-07 separate real chunk timing, bytes, interruption, background/network behavior.
- [x] CHK017 AC-08 new candidate T005/T006 real device evidence before formal transport (`wx-request-compatibility.json` / `wx-transport-decision.json`); incompatible stops and no unapproved alternate; historical `openapi-fetch` `runtime-compatibility.json` / `transport-decision.json` BLOCKED records preserved untouched; AC-09 applicable machine checks, device proof, binding, exact-head CI, separate Audit 2.
- [x] CHK018 Evidence contract includes independent paths for new candidate T005/T006, all candidate paths, base, full design hashes, operations, actual media, defects/unverified, refresh on content changes; prior Developer bootstrap/tests/evidence on `8c72fcf2...` accounted for without auto-passing new candidate.
- [x] CHK019 Engineering/contract/device applicable; formal experience/visual N/A not waiver of future quality, no Step 4 dependency. Tests first (`T001→T002`), then minimal bootstrap (`T003→T004`), real native `wx.request` probe (`T005→T006`), only then formal transport (`T007→T009`), integration (`T010`), chunk (`T011→T012`), final verification (`T013→T014`).

## Audit 1 Disposition

Checklist marks only planning quality review by Plan AI 2, not Owner approval or Developer completion. Prior infrastructure prerequisites (PR #13/#14/#15) are confirmed present on Main `c1d6b2e`; PR #22 (`specs/README.md` sync) is merged and this branch is rebased onto it. Owner exact-content approval (`.specify/engineering-authority-approval.json`) is recorded for this PR. Remaining governance prerequisites before Developer admission are exact-head CI six checks and Owner merge. GitHub-native template authoring and isolated locked-toolchain joint compiler verification executed; actual Audit 1 renewal decision and UTF-8 SHA-256 bindings belong in `audit1.json`. No self-merge, formal implementation, or Audit 2.

## 2026-11-29 返修规划质量

下列勾选为 Plan AI 2 在续期 Audit 1 中对冻结要求和规划覆盖的判断。实际开发/设备验收使用 T015–T024 的完成框及真实证据。

- [x] CHK021 六类返修义务与审计第一节稳定反例一一对应，T001–T014 历史定义、完成框与所有历史证据原样保留。
- [x] CHK022 生成声明与 OpenAPI 的公开操作集一致，5 个具体回归示例可追溯，通用运行时验证覆盖更新后的 56 个 operation 与 304 个 operation/status 槽完整传递闭包。保留 5 个原定向例及同步差异受控案例，实际后端验收目标仍为 GET /me。
- [x] CHK023 编译回归覆盖必填 options、分组与字段和合法对照，保留无 options 正例与已有 path/method/类型保护；响应回归覆盖成功、HTTP 错误、协议错误、204 无正文和实际 schema/media 约束。
- [x] CHK024 本地与平台超时按两种先结算时序分开验证，保留断网、HTTP/协议错误、取消、Owner 失效、资源清理及晚到回调。
- [x] CHK025 身份探针 200/401 判定、错误 schema/media 反例及真实隔离后端复验均有任务，凭证只在指定合成隔离环境合法获得且不进日志或跨会话持久化。
- [x] CHK026 缓冲对照受完整内容或摘要、成功终态和缓冲特征约束；实际切网须满足同请求的先收数据、确切网络变化及后续可解释终态，零 chunk/未切网闭连接不通过。
- [x] CHK027 DevTools Simulator 矩阵涵盖基线 390 CSS px 重现、候选五页、390 CSS px 和更窄视口；物理设备在 T021–T023 承担实际故障、后端、流和切网独立门槛。
- [x] CHK028 实现复用所有权与现有测试入口，返修证据独立；按实际证据类型和当前候选绑定。机器验证不可冲销待验真机、切网或真实联调；正式 exact-head CI、独立 Audit 2 与 Owner 合并仍是门槛。
- [x] CHK029 产品与工程边界未扩张，合同、上游 Authority、CI、证据治理、交接说明、产品视觉、Session、生产 Streaming/Recovery、FE-002 各走原流程。
- [x] CHK030 新合同与上游生成文件逐项对应，四个受影响 operation 的响应差异、传递 schema 和旧响应兼容性进入 T016；记录先行合规治理与状态索引等值门槛，并用与当前合同匹配的候选和隔离部署重新取证。

## 定向验收修订检查

- [x] T021 同时要求真机行为及正式 Transport 回调路径的确定性竞争证据，分别标注，保留测试适用性、清理及过期写入断言。
- [x] T021 性能记录标明构建、进程重启和缓存条件，诊断数据按实际构建归属。
- [x] T023 两种真实来源均受同请求与时间顺序约束，采样有界、可清理，底层流与有效终态判定保持。
- [x] T001–T014 的任务行及既有证据按 Main 原样保留，T015–T024 规划工作树无新增勾选。独立 Audit 1 判规划，设备验收留给 #29。

## 2026-11-30 生成合同同步

- [ ] 确认当前候选覆盖 57 个操作、310 个 JSON 响应和一个空响应，完整测试通过后再接受同步。
- [ ] 在现有准入下分别审查合同镜像与兼容整改。等待可同时满足完整 CI 与路径治理的交付顺序。

## 2026-11-30 干预选项目录合同同步

- [x] 正式源 JSON 与 TypeScript 绑定同一后端提交和原始 blob。前端基线派生索引逐字节可重建。
- [x] 既有 56 个路径及其操作、传递引用一致。新 GET 含 200、401、404、409、422、500 六个 JSON 响应。
- [x] 受控 Transport 覆盖三种可用性，拒绝空 AVAILABLE 选项及两个空状态的非空选项。正式 TypeScript 类型为 `unknown[]`，长度约束由运行时校验。
- [x] 保留冻结任务与历史证明。同步交付按现行路径和计数门禁，锁定工程验证、正式 CI 及独立 Audit 2 随最终候选留证。

## 2026-12-31 T026 有限工程诊断检查单

- [ ] 只核三条既有登记工程路径与 index.ts FE-001／015 共同边界；FE-001 单写；五件冻结、旧 T001–T024 原样、T026 未勾选且原待审 T025 不占用。共同 FE-015 有真实有限技术核定；独立 A1 绑定实际规划原件和基线。
- [ ] 原真实 active outer owner 局部独立编号和成对固定事件、32 请求上限、60 秒读／写剪除、撤 owner 先 purge；无原 owner、前置失败、旧代际或迟到不造记录，诊断失败不改业务结算。固定字段、无正文／身份／路径／凭据／远端错误字串／绝对时间／日志、外发、持久化或新增 HTTP 头。
- [ ] 实际 configured-api→原 Transport 反序并发及单终态，真实原类别、窗口及清理定向；FE-015 T110 文本、T112 原字节下载精确对照，保留原权限、过期、拒绝、文件清理与错误语义，复用适用旧测试。
- [ ] 当前完整 Authority／生成合同／传递 schema／索引 freshness、锁定 TypeScript／Vitest 和既有门禁；真机或平台证据只按实际适用性复用或补齐。最终独立 A2、正式检查及实际候选证据另行确认，不能填补未验的整项 F05-1／运营／生产。

## M1 / T025 实施核查（以下尚非实施结果）

- [ ] 真实共享源和生成闭包；在同一 adapter 实测调用者原始选项、发出线上选项、完整 response schema 与所属请求四者对应；类型正反例、拒绝多义/多值/错版及媒体、旧 owner 晚回。
- [ ] 两种 members GET 按源/行形状/游标/不可用/隐私头逐支正反；暖 200、真空冷 204/503 头、两个强标签、单项 body/独立键/本地 opt-in，不可无条件降级。
- [ ] 三种 scene GET、两个显式私有错误及 01003 RECHECK POST；AVAILABLE 混发、PRESENTED/当前依据、隐去正文、自动/人工项、单动作与原答案限制及 A4011 均覆盖。
- [ ] 三种 goals GET、实际资源/案及理解/目标版本/kind、DIRECT 与仅已采用的后继，专用块不可用和默认无块；仅三个成功 200 的单一 no-store。
- [ ] 现稿消息亲自填写/独立 mode、强案版、选择/替换前 token、最小 201/现稿无 Location（仅 DIALOGUE 有）/no-store；不与既有消息或首录混用，不代采用或确认。
- [ ] 旧 T026、FE015 文本/字节下载和撤销照旧，完整生成面无错；定向元件/类型不替代 M1 真实家长、同案联调或独立产品主审。
