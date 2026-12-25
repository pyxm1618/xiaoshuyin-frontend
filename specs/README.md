# Frontend implementation specifications

使用官方 Spec Kit 1.2.1 的 sequential 编号和 `fe-` slug，例如 `001-fe-example` 对应 FE-001。以 CLI 生成的路径为准，使用 `SPECIFY_FEATURE_DIRECTORY` 选择当前目录。正式流程及人员隔离见工程验收规范。单独获审的 PR 将允许路径登记在 `.specify/implementation-ownership.json`，使用文件或以斜杠结尾的目录前缀，最长匹配，所有者为 feature 目录名数组。

[FE-001](001-fe-wechat-runtime-transport/spec.md) 已交付原生小程序入口、通信层及技术探针。历史 T001–T014 与 A 批 T015–T022、T024 已合入，合计 [23/24 项](001-fe-wechat-runtime-transport/tasks.md)。T023 为 DEFERRED / EXTERNAL DEPENDENCY PENDING，仍须真实切网验收。原实现 PR 的观察记录保存在 Git 历史和 [`tests/evidence/fe-001/`](../tests/evidence/fe-001/)。家庭业务 Slice 仍按下文和工程规范准入。

- `spec.md` 含 `**Slice**: FE-NNN` 与 `**Kind**: BUSINESS|ENGINEERING`。在 Upstream Traceability 下以 `[AUTH:V1-TECHNICAL] V1-C36` 形式逐行引用实际源标识或标题。Authority Unit ID 由 registry 给出。BUSINESS Slice 至少引用一个 upstream canonical product/technical selector（例如 Uxx、V1-Cxx、V1-Dxx、Axxxx、010xx）；Frontend Experience Authority 可以补充，但不能成为业务行为的唯一依据。ENGINEERING 不能豁免业务追溯。所有 Spec 必须声明 `**Business Semantics**: NONE|CHANGED`，并在 `## Business Semantics Assessment` 说明实际范围。BUSINESS 必须为 CHANGED；ENGINEERING 若新增或改变用户可观察业务语义也须 CHANGED。CHANGED 同时引用 V1-PRODUCT canonical requirement 和 V1-TECHNICAL 的 `Phase N：原文标题`（N=1–6），在 `## Backend and Contract Dependencies` 登记后端依赖和 `[CONTRACT] METHOD /真实路径`，缺失时写 `[CONTRACT] GAP: 原因及阻断`。NONE 使用 `**Phase**: NOT APPLICABLE` 并解释工程依据。静态脚本只核覆盖和一致性；Audit 1 / Audit 2 必须检查谎报 NONE 或 ENGINEERING。
- `plan.md` 包含范围、以 `[ALLOW] path` / `[FORBID] path` 逐行记录的允许/禁止路径、依赖、适用验证和 STOP 条件；Checklist 与 Analyze evidence 交 Audit 1。
- `tasks.md` 使用 `- [ ] T001 描述 [REQ:V1-C36] [VERIFY:test:tests/example.test.mjs]`。REQ 与 spec 实际 selector 一致。Verification type 支持 `test`、`device`、`visual`、`manual`；历史 `[VERIFY:tests/example.test.mjs]` 继续按 `test` 解析。
- `test` 必须引用真实 `tests/**/*.test.mjs` 自动测试。非自动验证使用 `tests/evidence/*.json`，例如 `[VERIFY:device:tests/evidence/device.json]`，须记录同类型 `type`、`result: "PASS"`、非空 `reference`、准确 `base`、`candidateFiles`、冻结 `design`、`observedAt`、`environment`、实际 `operations`、`artifacts`、`defects`、`unverified`。结构见下文。机器通过仅证明证据结构与版本绑定，独立 Audit 2 必须读取实际截图/录屏/操作和设备证据；不得凭 PASS JSON 或 CI 代替体验判断。
- 实现 PR 的 `.specify/change-binding.json` 包含 `repository`、`feature`（目录名）和 `files`（实际变更路径到 SHA-256）。本轮工具只允许含可核验目标内容的绑定。需要删除、跨 Slice 实现或调整历史已完成任务时先单独评估并修改治理合同。
- `.specify/task-evidence.json` 包含相同 repo 和 feature、准确基线 `base`、`binding`（binding 文件的 SHA-256）、`tasks`（每个本次完成的 ID 到 `taskDigest` 和 `files`）。taskDigest 为 tasks.md 该行去除 `- [x] ` 的 UTF-8 SHA-256。验证引用必须出现在本次 diff 和对应任务中；非自动 evidence 的接受结果还由治理器读取验证。实际执行结果看当前 head 的 CI；已合并证明通过 Git 历史及原 PR 保存。历史 PR 的成功结果不替代当前测试。

Authority 同步的 `.specify/sync-impact.json` 包含 `repository` 和 `snapshots` 对象，每个变化种类记录 `previous`、`next`（源 SHA）、精确变化 `files`、影响说明 `rationale` 和实际下游改动 `changedSpecArtifacts`。

合同独立同步可刷新目标基线已经存在且登记所有权的 `apps/miniprogram/transport/contract-statuses.ts`。门禁跳过 OpenAPI Path Item 元数据字段（`parameters`、`summary`、`description`、`servers`），仅统计与校验真实 HTTP 方法操作，分别使用基线与候选提交的 OpenAPI 重建整个文件并逐字节比较两边的结果。基线包含 `tests/fe-001/generate-transport-contract.mjs` 且未声明受控传输维护时，从基线 Git 对象读取该生成器；旧版状态索引由 `scripts/governance-policy.mjs` 的 `renderLegacyContractStatuses(document)` 重建。

合同独立同步刷新索引时，可同步更新既有 `tests/fe-001/transport-contract.test.mjs` 全量断言中的 `operationCount`、`jsonCount`、`contentlessCount` 三个数字。无受控维护时，门禁各自从基线和候选提交的 OpenAPI 计算计数，核对基线固定断言，从基线文件生成预期候选并比对整份测试文件的字节。

当上游 OpenAPI 出现既定生成器、响应校验器或合同测试尚不支持的新结构时，可在 `.specify/sync-impact.json` 的 `snapshots.contract.maintenance` 声明受控传输层维护（`feature`、`rationale`、`files`），仅限在目标基线已登记所有权且受冻结 `plan.md` `[ALLOW]` 授权的 `apps/miniprogram/transport/` 与 `tests/fe-001/` 合同生成器/测试/类型夹具；不得更改 `plan.md` 权限、已完成任务、所有权或非传输路径。启用该通道时，门禁使用候选提交生成器再生索引，通过 TypeScript AST 提取 `contract-statuses.ts` 元数据并独立核对与 `openapi.json` 全量操作、状态、媒体及传递 schema 闭包等价；同时保全受维护测试的全部既有用例、完整 matcher/实参、模块导入与辅助函数、共享 setup、suite 包装和注册顺序。仅规范化按实更新的三项计数、只过滤合法 Path Item 元数据的等价遍历，以及向既有 schema 展开逻辑追加已支持的单 schema 递归分支；其他既有可执行断言和依赖须保持 AST 一致，不接受注释 marker、死分支或自比较替代。允许追加用例与独立 suite，但注册参数、默认参数和测试体须一并检查，不能通过解构赋值、依赖别名、原生 matcher 覆写、计算属性或间接 mock 调用替换既有依赖；无法证明值隔离时保守阻断，已知深复制仍可用于独立合成夹具。类型夹具使用 TypeScript 实际解析的 `@ts-expect-error` 及其原断言目标保全，不以注释字串计数代替，不接受 `@ts-ignore`、`@ts-nocheck` 或向既有声明新增抑制指令。

仅在后端 #449 → #459（含 #458）的精确合同同步中，Owner 授权 FE-001 的 `maintenance.files` 同时绑定 `scripts/governance.mjs` 中 `nodeAliases` 列出的八处普通节点类型。八处必须齐全，逐项核对原 Slice 所有权、冻结路径、文件摘要及完整字节差额，只允许将既有响应类型收窄为 `Extract<原类型, { caseId: string }>`。不授予页面运行逻辑、模板、样式或独立维护权限。其余同步与验证规则不变。

仅在 #459 → #461 的独立合同同步中，FE-001 可一次性绑定 FE-013 原有的 `apps/miniprogram/pages/action-feedback/plan-review.ts`。治理校验两个源提交和四个生成件 blob、完整十件差异路径、原唯一归属、冻结路径、Audit 1 与复盘读取文件前后 SHA-256。此兼容仅保护原三种结果，维持和依据已过期的完成记录与同 ID 开放记录不进入旧待办，混合历史保留原有结果并停止写入。新详情展示和命令另行准入，不授予其他页面维护权限。

索引刷新 PR 范围限于官方合同快照、来源与同步影响记录、该索引、上述按实计算的测试计数或经 `maintenance` 声明的传输层兼容性文件，以及索引已登记所有者受到本次同步影响的现有标准规划工件。Plan 的允许与禁止路径以及已完成任务保持原有约束。续期 Audit 1 须绑定候选五份规划工件，`changedSpecArtifacts` 须列出实际改动的规划文件及续期的 `audit1.json`（若除 `tasks.md` 外的规划文件有变更则须同步续期 Audit 1）。同步仍执行正式来源核验、freshness 和独立审核。应在其他实现或治理 PR 中交付非传输应用、门禁或授权记录的变更。

Authority 与合同可在同一受控同步 PR 更新并刷新派生索引。两份快照须来自同一个正式上游提交，额外路径仅限本次变化的已登记上游 Authority 文件、Authority 来源清单和 Authority 下游影响记录。两类快照各自核验正式来源、变更范围与影响，并同时通过 freshness。索引、计数、规划及下游审核仍执行各自的完整门禁。

## 交付流程

常规 Slice 使用两个 PR。规划与开发准入 PR 收口 Spec Freeze、Plan、Checklist、Tasks、Analyze、Audit 1、有限 Ownership 及 Owner 开发授权。合入后，实际开发与交付 PR 消费相同的受审规划与已生效路径登记。基线已具备所有适用准入且有实际交付价值时，使用一个交付 PR。只有实际依赖、Authority 同步、冲突或机器门禁要求时才拆分。阶段登记、审计报告和交接留在对应 PR，记录范围、审查时的提交及工件、授权和真实验证。技术交付、机器任务登记及产品开放资格分别按其适用证据判定。

保持四类 AI 的独立职责。Plan AI 1 冻结 Spec，Plan AI 2 完成规划和 Audit 1。Developer AI 在 Owner 授权范围内实施、测试和收敛。新加入的独立 Audit 2 审查最终 Exact Head。正式 CI、实际要求的合并基线、review thread 解决及 Owner 最终合并决定继续适用。

无实质 Main Drift 时沿用同一规划和既有证据。最终独立审查记录原证据身份、基线及候选提交和树、冻结工件与相关 Authority、实现及合同增量、环境差异、有效范围及补跑结果。只有比较证据成立时才继承对应部分。实质差异回到受影响的规划、验证和审查，最终候选仍须取得独立 Audit 2 与正式检查。

## Audit 1 实现准入

规划 PR 在 `specs/<feature>/` 合入冻结的 `spec.md`、`plan.md`、`checklist.md`、`tasks.md`、`analyze.md` 和 Plan AI 2 的 `audit1.json`。运行工作流前显式设置 `SPECIFY_FEATURE_DIRECTORY`。工作流检查文件与治理后停在审查门，由 Plan AI 2 提供实际审核记录。通过的记录包含 `feature`、`role: "Plan AI 2"`、`decision: "PASS"`、可追溯 `evidence` 及 `artifacts`，后者将上述五个文件名映射到 UTF-8 SHA-256。另需 `semanticAssessment: {businessSemantics, rationale, evidence}`，由 Plan AI 2 对声明与实际行为进行审查；不得仅凭 Kind 字段批准免除业务 Authority。计算 tasks 摘要时仅将任务完成框规范化为 `[ ]`。实现门禁从目标基线读取准入记录，并比对实际规划内容；CI 核验版本绑定，审核人身份和判断由正式评审确认。

Change Binding 的 `kind` 使用 `implementation`，若涉及共享工程文件则使用 `shared-engineering`；若在当前权威与合同已同步前提下仅对已有传输层合同入口进行兼容性维护，可使用 `transport-maintenance`（附 `rationale` 与仅限基线已授权传输/合同测试路径的 `files`，保持 `tasks.md` 与 `plan.md` 不变且须通过完整 AST 等价与远端 freshness 检查）。两类常规实现均需要同一冻结计划的路径允许、已先行登记的所有权和当前 Task Evidence。普通实现包括小程序 `apps/miniprogram/` 和相应测试。根目录共享工程配置为有限名单，应用构建脚本可在 `scripts/build/`，通用工程工具可在 `scripts/engineering/`。可在正常规划 PR 中登记所需共享路径，再随实现一并交付其变更。治理规则、CI 和验证入口属于治理变更，未知路径直接失败。新增路径类别经治理评审。

### 相互依赖的跨 Slice 实施

既有跨 Slice 实现无法在中间提交保持可运行时，可以使用一个实施 PR。全部 Slice 的冻结规划、Audit 1 和所有权必须先在目标基线生效。Change Binding 使用 `kind: multi-slice`，`slices` 以冻结目录为键，各值含原有实施 `kind` 和 `files`。Task Evidence 使用同一 `kind`、精确 `base`、整个绑定文件的 SHA-256，以及同键的 `slices`，每项含该 Slice 的 `tasks`。

每个路径恰由一个基线已有 Owner 的 Slice 绑定，完整覆盖实际实施差异。每个 Slice 独立核对基线准入、允许和禁止路径、完成任务、无 Gap 的任务组、文件与实际测试。批次仅适用于自动测试任务，其他验收证据继续使用既有独立交付规则。批次使用完整远端 freshness 检查。共享路径的非主交付 Owner 仍参与独立 Audit 2 的适用性审查。合同、Authority、所有权、冻结规划、CI 或治理变化仍依既有方式独立交付。

### 通用应用测试

`verify-all` 执行所有正式应用套件。测试及支持文件须在有效 Ownership 和对应冻结 Plan 路径内。完成的任务引用必须是当前提交中的普通 `tests/**/*.test.mjs` 文件。纯规划的未完成任务可以先写预期引用，已提交的额外回归测试仍全部执行。Vitest 使用锁定版本，核对真实发现、运行文件及用例终态。每个用例须通过 Vitest 原生断言要求。根目录 `tests/bootstrap.test.mjs` 继续用 Node 做治理自测。`test:app` 保留为 FE-001 单独执行入口。

### 局部合同阻断

在现有冻结 Spec 的 `Backend and Contract Dependencies` 可用 `[CONTRACT] GAP: local:<id> <原因>` 标明可证明局部的缺口。普通 Gap、范围未知及共同身份、授权、安全或合规前提仍阻断整个适用 Slice。Plan 以 `[ADMISSION] {"tasks":["T001"],"paths":["apps/miniprogram/feature/","tests/fe-019/"],"operations":["GET /api/v1/example"],"gaps":[]}` 记录每个有交付价值的任务组，样例 operation 须替换成 Spec 已声明的真实能力。每个任务恰由一组覆盖，每项声明的合同和局部缺口至少映射一组。路径必须互斥，任务的验证引用也在组内。对组间共享且无法证明可分离的路径维持原阻断。

Plan AI 2 在原 Audit 1 中核查所有路径和显式及传递依赖，包括共有前提、不可见的后台调用以及测试或支持文件。经同一冻结记录和 Owner 授权，候选可以交付无 Gap 的完整任务组范围。当前 Task Evidence 的每个文件须属于对应组。缺口未解决时保留依赖组的阻断，技术开发资格和真实开放资格按各自条件核验。

## 静态验收配置

TypeScript 从仓库根 `tsconfig.json` 执行检查。配置直接声明检查范围和编译标准，禁止通过 `extends` 或 project references 委托配置。新增源目录、平台类型或调整编译选项时，可通过仅修改 `tsconfig.json` 的独立治理 PR 提交，也可按现行门禁与直接相关的前端工程 Authority、`specs/<feature>/` 规划工件、Authority 下游影响记录及工程批准记录同 PR 共同交付，不得混入实现代码或无关治理改动。审查核对代码覆盖范围和检查标准。后续 Slice 从已合入该配置的基线开展实现。

## Authority 下游影响记录

新增导入文件由目标基线的 Registry 准入。已登记但尚无文件和 manifest 条目的 Authority 可以保持待同步。验证 PR 时将准确目标 SHA 传入 `GOVERNANCE_BASE`。本地快照验证默认信任已检出的 HEAD。

导入或本地工程 Authority 的文件发生变化时，门禁使用目标基线的 Unit Registry 和 `spec.md` 引用推导待评估清单。按文件评估全部基线引用，即使引用标题未变或在候选移除。无引用时可省略下游记录。已有引用时，同步 PR 须更新 `.specify/authority-downstream-impact.json`：

- `repository` 为本仓，`base` 为准确基线 SHA。 `authority` 是按路径排序的 `[路径, 基线 Git blob（新增为 null）, 候选 Git blob]` 列表。
- `specs` 以完整 `spec.md` 路径为键，覆盖全部推导出的引用。每条列出 `disposition`、`rationale`、可追溯的独立 `evidence` 和实际 `changedArtifacts`（完整规划工件路径）。 `unchanged` 需要说明规则变化为何不改变该 Spec 的义务，此时保留原工件和既有 Audit 1。 `converged` 更新 Spec 及实际受影响的 Plan、Tasks 或其他准入工件。理由应交代保留工件为何仍适用。
- 已存在 Audit 1 的收敛项需要 Plan AI 2 提供新的证据，重新绑定五份工件，并写入 `authorityImpact`。其值为 `JSON.stringify({base, authority})` 的 UTF-8 SHA-256。审核前尚未准入的 Spec 仍按正常流程获得首次 Audit 1。已完成任务及既有交付证据由任务门禁和 Git 历史保留。

机器核对覆盖和版本，不根据标题判断语义。审查人对评估决定与证据负责。


## 当前候选的体验与设备证据

非 test 验收记录的 `candidateFiles` 必须精确列出 Change Binding 中排除 `tests/evidence/` 后的全部路径及 SHA-256；证据及媒体因此无需自引用摘要或自身最终 commit SHA。`base` 绑定当前目标基线。`design` 为非空 `{unit, selector, sha256}` 数组，指向 Registry 中实际冻结文件和内容摘要。`observedAt` 为真实观察时间，`environment` 描述构建、后端、设备/系统/微信/基础库/DevTools（按适用范围）。`operations` 是非空 `{action, expected, actual}` 数组，记录操作过程和真实结果。

`artifacts` 为 `{path, sha256}` 数组，引用本次候选实际提交、已纳入 Ownership / Allowed Paths / Change Binding / Task Evidence 的 `tests/evidence/` 附件。新完成的 `visual` 和 `device` 任务至少绑定一份与当次候选和操作相符的图片或录屏（`.png`、`.jpg`、`.jpeg`、`.webp`、`.mp4`、`.mov`）。`.txt` 和 `.log` 可补充媒体，也可作为 `manual` 的唯一附件类型。`manual` 可按适用情况记录空附件数组。`defects` 显式列 `{description, blocking}`；存在 blocking defect 不能完成该验收任务。`unverified` 必须显式记录，非空时不能以 PASS 完成任务，保持 BLOCKED / DEFERRED。

门禁核对附件路径、扩展名与摘要，并检查图片文件头或视频容器结构是否与媒体后缀一致。MP4 和 QuickTime 共用容器结构，门禁按偏移读取容器头并跳过媒体负载，兼容分片 MP4 及早期没有文件类型原子的文件。Audit 2 必须对最终 Exact Head 检查媒体是否可读取、是否记录当轮真实操作，并逐项复核适用交互和冻结设计、五个质量维度、关键体验时刻、独立一票否决、Signature Experience、Reality First 与 Growth World 删除测试。历史记录按原候选保留；验收新候选时重新取得适用证据。

## FE-001 T023 单独提交真机验收

当 T019 已在主分支完成，而且只剩 FE-001 T023 的真实切网验收时，可使用 `kind: evidence-only-t023`。候选仅提交冻结 T023 的勾选、新的 `tests/evidence/fe-001/correction-2026-11-29/chunk-device.json` 与同目录当轮附件，以及新的 Change Binding 和 Task Evidence。Task Evidence 使用现有的冻结行摘要和完整路径绑定。仅提交结构和正文空白的占位证据不能通过。

- `base` 使用当前仓库 `main` 的完整 SHA。`candidateFiles` 为 `{}`。`buildInputs` 精确列出该主分支的整个 Git `apps/miniprogram/` 文件树、`project.config.json`、`package.json`、`bun.lock`、`.node-version`、`tsconfig.json`、锁定的两份 `packages/generated/` 合同和 `.specify/contract-source.json`，以及隔离流源 `tests/fe-001/probe-server.mjs`，按路径记录文件 SHA-256。门禁从 Git 树和项目入口核对完整覆盖、所有权及字节。其他 Slice 的受管文件进入该应用树后也须纳入。工程版本或输入变化后按实际观察重新核对适用性。
- `deviceRun` 记录 `platform`、`model`、`os`、`wechat`、`sdk`、`devTools` 和 `build: clean-preview`。从固定 Git 树和锁定依赖编译，排除本地私有配置、诊断插桩和额外输入。在 `fixture` 写批准的隔离流源 `source`、实际部署与 fixture 版本的脱敏 `identity`、批准记录 `approval`。`media` 列当轮媒体路径并与 `artifacts` 一致。既有媒体不可重命名充作本轮媒体。沿用正式验收对来源、Authority、操作、缺陷和未验证项的要求，`design` 包含 V1 技术设计 §18.4。
- 同请求记录 `requestId`、`initialNetwork`、`chunkCount`、`firstMs`、`lastMs`、`bytes`、`expectedBytes`、`change`、`terminalMs`、`terminal`、`payloadMatches` 和 `partialMatches`。时序使用探针的请求内毫秒值。`change` 含相同 `requestId`、真实来源 `wx.onNetworkStatusChange` 或 `wx.getNetworkType`、`from`、`to` 和实际 `atMs`。采样还含 `sampledFromMs`，核对首块之后的调用和既有回执时限。初始网络若与变化前状态不同，记录同请求在首块或之前实际观察到的原生 `priorChange`（同样的事件字段）。必须真出现变化后的正确交付及 HTTP 200 完整负载，或有正确部分负载并观察到独立 `offline` 失败终态。
- `deviceRun.cases` 覆盖 `chunked`、`buffered`、`cancelled`、`background`、`disconnected`。每项记录 `result: PASS`、实际 `requestId` 与 `source: current` 或 `source: baseline`。沿用先前五项时，在 `caseArchive` 提供主分支已提交的 `candidate-<sourceHead 前八位>/device/t023-partial.txt` 的 `path`、`sha256`、原实际构建的 `sourceHead` 和 `applicability`。门禁核对归档中的实际任务、请求结果、原媒体摘要与构建输入。历史构建须保留在主分支祖先链。门禁仅对 `4ecda529` 的 `apps/miniprogram/probes/chunks/stream.ts` 接受已知的一对采样变更前后摘要，独立 Audit 2 复核该差异及其余五项的适用性。源提交或构建输入不再适用时，用当前构建重新实测。

机器门禁核对摘要、媒体格式和时序字段的一致性。取得当轮真机证据后才能勾选并提交 T023。独立 Audit 2 在当前 Exact Head 阅读实际媒体和原始观察，核实目标真机、构建、批准的隔离流源、预期字节与负载、请求关联、时间关系及归档适用性。正式 CI 与独立审计均通过后，由 Owner 决定合并。

## 上游依赖与开发阻断

以下交接项以审核时的后端 `2c07764a` 和前端 `f2060094` 为依据。2026-11-29 复核时，上游 #159、#161、#164 仍为提案。U01/U02 的上游准备规划、受限实现与证据已分别通过 #176、#180、#181 合入。前端已同步后端 `cb77a57b` 的正式生成合同，并续期 FE-001 的规划准入。后续依赖按适用 Slice 核验。 [前端同步 #28](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/28) · [U01–U20 完整登记](../Docs/frontend/engineering/前后端合同与集成规范.md#u01u20-后端依赖与合同缺口登记)

| 事项 | 权威依据与变更请求 | 暂缓或阻断范围 |
| --- | --- | --- |
| U05 资料不足后的恢复 | V1 产品需求的 `INSUFFICIENT` 条款有两处不同指引；V1 技术设计 §12.3B.2、§28.11 要求展示缺项并进入授权可达的 A1001、01002、01003 补充或更正。请上游收敛 A2001/A2002 条款及恢复投影。 [R03 · #159](https://github.com/pyxm1618/xiaoshuyin/pull/159) | 依赖歧义条款的恢复文案与导航待冻结；客户端消费服务端的更正目标。 |
| U11 孩子本人答复 | V1 产品需求参与原则与 V1 技术设计 §10、§28.8；已注册的 `POST /api/v1/participations/{id}/responses` 缺于前端锁定的生成合同。请上游正式导出答复并明确邀请生命周期事实源。 [R01/R03 · #159](https://github.com/pyxm1618/xiaoshuyin/pull/159) | 孩子本人答复待合同同步及身份、受众与授权联调；家长代述须保留来源。 |
| 情绪调节 1 | V1 产品需求 A3080/A3081 与 V1 技术设计 §12.3B.3 要求先完成可行性评估。上游提案要求改为直接记录进度并保留历史，待 Owner 裁决。 [R05 · #161](https://github.com/pyxm1618/xiaoshuyin/pull/161) | 依赖新语义的流程待批准与同步。 |
| 首轮测评及目标内容 | U05/U07、V1 技术设计 §28.3；节点详情 `GET /api/v1/cases/{id}/scene/nodes/{nodeCode}` 需提供题目、合法选项及专业内容版本。 [R07 · #164](https://github.com/pyxm1618/xiaoshuyin/pull/164) | A1001、01002、01003 实际题目待专业批准及合同；目标目录亦须同步及联调。 |
| U01/U02 微信身份与首次进入 | V1 技术设计 §28.1、§28.2；后端已接入微信 `code2session` 适配器，新增 `GET /api/v1/service-entry`，并更新 `GET /api/v1/compliance/notices` 和 `GET /api/v1/consents`，分别提供告知正文和仅供当前监护人管理同意的恢复信息。 [实施 · #180](https://github.com/pyxm1618/xiaoshuyin/pull/180) · [证据交接 · #181](https://github.com/pyxm1618/xiaoshuyin/pull/181) | 仍待正式微信登录、目标设备和指定环境验收。开放状态和进入资格仍为 `UNAVAILABLE`，完整儿童资料可见性待 Authority 决定，U02 完整用途授权及功能适用性仍有缺口。 |
| 品牌勘误 | V1 产品需求 §1.1 / V1-C36 与 V1 技术设计 §1 的原文仍为“小树英助手”。按 EAD-01 记录的 Owner 决策请求主仓勘误为“小树荫助手”。 [EAD-01](../Docs/frontend/engineering/V1前端工程技术设计.md#owner-确认的实施决策与外部-authority-依赖) | 对外文案和上架材料的验收需核对正式名称及批准记录。 |
| 家庭旅程其余关键依赖 | V1 技术设计 §18.4、§28.4、§28.7、§28.9、§28.11 所需的 AI 流及恢复、计划/反馈/复盘/随访、数据权利及安全转介和解除须由上游提供对应的正式合同和环境。家长首页还依赖当前重点和阻断事实。 | 依赖这些能力的用户流程保持阻断。业务页面另须等待适用的 Step 4 正式冻结、同步及 Slice 准入。 |

## Upstream freshness

本地 integrity 重算 pinned 字节。`authority:check --remote` / `contract:check --remote` 同时验证 pinned 来源和真实上游 Main 的相关 blob。后端内部变化若受控 blob 一致，继续为 `CURRENT`。只有已受审的局部任务能证明 operation 的响应、请求、权限、协议、错误、传递组件及实际引用的生成类型等价时，才可将合同增量判为 `CURRENT_WITH_UNRELATED_DRIFT`。无法证明等价的生成类型变化继续要求影响评估。Transport 索引和计数仍从正式来源重新生成并校验字节。纯派生更新且冻结义务未变时，在原同步 PR 记录影响和验证，沿用有效的规划与 Audit 1。

远端实现准入仅在本次完成任务和全量改动均能按已冻结的审查范围绑定时，采用该任务组的 operation 及组件闭包。Audit 1 须确认该组的共享与传递依赖已完整声明，完整类型面或泛型消费纳入其实际依赖。共享工程、全量索引或泛型消费者、规划、同步、公开检查和无法证明局部范围的候选执行全量合同比较。FE-001 按其冻结 Spec 作为全量 Transport 消费者，新增 operation 或生成类型成员也须评估。Imported Authority 保持完整已引用文件的 blob 比较。实际相关漂移须完成适用的影响评估、受控同步和复核。纯治理修复的受控范围不授予业务准入；在官方 `refs/heads/main` `push` 触发且未传 `GOVERNANCE_BASE` 时，如由有效 GitHub `push` 事件载荷可核实精确 `before` 基线（与 `HEAD` 绑定且为其祖先），门禁按合并前后实际差异执行同一规则与全量远端源完整性校验，使纯治理合并后 `main` 不致因上游待同步漂移而阻断，而同步/规划/实现合并后仍强制要求 freshness 通过；未提供 `push` 基线与事件上下文的独立 `--remote` 运行继续执行全量 freshness。Step 4 路径沿用正式主仓 `Docs/frontend/design-system/` 与 `Docs/frontend/screens/` 的独立 Registry 准入及已批准来源。

## 专用集成分支

`integration/dot-v1` 是受独立同强度规则保护的集成基线，不是 `main` 的替代名。来自同仓的集成 PR 在六项正式检查中按事件里的 PR 编号、目标分支、base SHA、head SHA 及对应合成提交验明身份；六项均使用同一经验证基线。合并后的正常 push 另验事件的 before/after。独立审核与合并窗口须核 **本 PR、此目标分支和此基线** 对应的真实 Actions 运行，不能拿另一 PR 同一 head 的绿灯代替；合后再核集成 push。集成分支不豁免任何业务任务或 T023 主线来源要求。管理员核验无 bypass；只读 CI 若未获该字段，不能作为无 bypass 的证明。
