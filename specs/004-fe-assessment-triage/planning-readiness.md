# FE-004 评估与分流规划准备

**Plan AI 2 准备更新**　承接原 Plan AI 1 候选与既有预评估。本轮按 Owner 指示继续用可点击原型走查体验方向；正式 UI 交 Step 4 设计线。Owner 归属及 W1/W2/R1 已关闭，沿用现有建案、首份陈述与回执及部分 A1001 补答能力。Spec 尚未冻结，正式 Plan/Checklist/Tasks/Analyze/Audit 1、开发及业务验收未准入。

本稿的前端来源核对基于 `58673994553734e291df5c054510aa30ce2fd6c4`（#38 已合入）。现行工程基线另含下文 #41。本稿固定来源核对时的后端 Main 为 `d9c8e083c0bd4443af1297a48911551756b359f6`，后续源提交与依赖状态见 [上游请求](upstream-request.md#核对基线)。九份 imported Authority 与两份生成合同逐路径 Git blob 一致（11/11）；Authority 固定源 `1c5b64012c0b9c5b173d67eabc3acfaae9450f6c`；合同固定源 `41865a496bd2d1106392ca33d13c51880b9ff191`，OpenAPI 3.1.0 / 0.1.0-plan，JSON blob `aa0ace337f09691c3c1a473b283497011f420de7`，TS blob `a9a6dce1747f53260fecd9039c030b332b151bcc`。 [Authority 来源](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/.specify/authority-source.json) · [合同来源及登记 SHA-256](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/.specify/contract-source.json) · [#38](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/38)。本轮通过 GitHub 核对 Git blob，并本地重算两份生成合同的 SHA-256，结果与主线登记一致。JSON 为 `7cf17c14eff69a33d8006c7ca6315c8b1803e1c1f21ce2d450d5f42f9c54c9ee`，TS 为 `3f13e7271648b790f6f658f2dc6176b837686eeac149c3b86d64e1ebef393f05`。业务、数据库及设备验收待正式条件。

## 正式准入所需交回

| 条件 | 负责交回与复验 |
| --- | --- |
| 身份、家庭、目标、开放与用途授权 | Owner 协调产品、合规与后端明确目标环境、受众、purpose/scope/version、最小 Family/Person 事实和合法可用的评估目标。FE-002 提供获准且与当前身份、家庭绑定的事实与隔离证据。当前 `service-entry` 的开放与一般入口授权均为 `UNAVAILABLE`，监护同意管理主体也不足以证明资料或评估授权。 [后端接入记录](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/specs/fe002-upstream-integration-readiness/evidence.md) |
| 评估可进入与首次写入顺序 | FE-003 只读、FE-004 获准 Pre-Case、普通建案/承接、首陈述及启动责任已批准，W1/W2/R1 已交付并随 #38 同步，不重开。W3 合法 W2 与 A1001 同源绑定、R2 当前操作/等待、J01/G02/G04 真实目标/用途仍待。服务端许可后用户主动启动；详见 [Spec](spec.md) 与 [W1/W2 正式交接](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/34#issuecomment-7272498311)。 |
| 题目、选项、来源及节点提交 | 专业内容负责人交回 A1001、01002、01003 及实际纳入范围的题目、选项、批准版本与适用范围。后端和合同负责人交回获准的 viewer-scoped 内容、每节点提交结构和运行校验。现有 GET Scene/Node 返回节点和版本等元数据，提交的 `response` 在生成合同中仍是开放对象。协议缺口应落实到 Zod/Fastify 与生成合同链。 [节点 Zod 与提交结构](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/packages/contracts/src/digital-use-assessment-schemas.ts#L60-L169) |
| 补充、冲突、退出与支持 | 已合入的后端 #97 提供 `INSUFFICIENT` 恢复。服务端在 01002/01003 因缺项挂起且判定 A1001 为纠正目标时允许已完成 A1001 补答，写入后用新的权威当前证据重算。`recovery` 返回原因、缺失项和纠正目标。待交回面向家长的获批题面及补答展示、目标的当前可读/可写资格与隔离端到端证据，以及冲突和不可用时允许的操作。页内返回、暂停与真实退出分别追溯上游。正式退出、真实外部支持、补充评估或 AI 流式能力若被纳入，逐项核其授权和合同。当前生成合同无 `GET /ai-runs/{id}/stream` 和 `GET /ai-runs/{id}`。 [后端 #97](https://github.com/pyxm1618/xiaoshuyin/pull/97) · [恢复投影](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/apps/server/api/src/services/digital-use-assessment.ts#L427-L476) |
| 同案交给 FE-005 | 已对齐交接约定。FE-004 只交合法 viewer/session 世代与同案标识，并如实呈现服务端分流和待处理状态。FE-005 重读正式 current，按同一 Case、受众、版本和操作许可独立验收。U06 的 current、confirm、dispute、corrections 已列入合同，受权的 `current` 可能为空。后端 #179 的来源可见性和依赖授权重核已随 `ff98983e711cf317c486c10cc388880e38e03984` 合入。FE-004 与 FE-005 仍须在获准目标部署核验同案、当前受众与用途、正式 PRESENT 及重读时的空值和失权；W3/R2 的独立合同与准入仍待交。FE-005 可独立准备空、未知、冲突和版本变更用例，当前写集限 `specs/005-fe-current-understanding/`。共享路由及验证入口由相应负责人统一交付。 [后端 #179](https://github.com/pyxm1618/xiaoshuyin/pull/179) · [合入后的当前理解读取](https://github.com/pyxm1618/xiaoshuyin/blob/ff98983e711cf317c486c10cc388880e38e03984/apps/server/api/src/services/problem-formulations.ts#L640-L665) |
| 普通 HTTP 与适用流式证据 | 复用已合入 [FE-001 #29](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/29) 的普通 HTTP transport 及其后续 [#38](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/38) 合同和响应索引。普通 HTTP 可作为当前工程基线，FE-004 仍须在目标环境独立验证其实际调用、版本冲突、取消与旧上下文的迟到响应。FE-001 T023 真实切网仍待验，[#37](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/37) 已合入的是单独接收该证据的准入规则。普通 HTTP 的验收独立推进。若获准范围涉及流式，按实际合同另行验流、恢复和真机切网。 |
| 体验冻结、授权和真实环境 | Owner 交回 Step 4 的局部正式批准、冻结上游文件、负责人、隔离部署 SHA、合成账号及数据、微信 App 测试权限与设备。前端依次登记导入单元、同步并评估影响。前端 Developer AI 才能执行正式交付。上游 #159、#164、#185 仍开放，合入后须重查所声明 Authority、operation 及传递组件。 [同步与准入规范](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/Docs/frontend/engineering/前后端合同与集成规范.md) |

## 工作区、写入与提交顺序

1. **候选可并行审阅。** 使用 `codex/fe-004-assessment-triage` 的独立工作区。从当前主线独立起步，依赖 FE-003 的候选结论时记录读到的提交。Plan AI 1 负责本 Slice 的 Spec 与交互候选。交接负责人写上游请求，Plan AI 2 负责本准备稿。公开候选前确认文件内只有合成示例和可公开来源，提交范围限于 `specs/004-fe-assessment-triage/`。正式合同未具备时，可离线核对候选的展示、返回、缺失与不可用分支以及追溯覆盖。
2. **独立同步先行。** 后端 Owner 处理 Authority 和合同 PR。前端同步负责人从新主线走 Step 4 独立 Registry 准入、独立 Authority/合同同步及影响评估。只由同步线更新相应 `Docs/`、`packages/generated/`、source/impact manifests，以及规范准用的已有生成索引。FE-004 只消费正式合同和共用 FE-001 transport。
3. **验证入口已合入。** [#41](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/41) 的受审提交 `fa240682630145e34739c3394ad28d6d6d6bf41e` 六项 CI 和独立工程 Audit 2 均通过，经 Owner 批准合入。已从前端主线 `001db562402766d64e50f3e0dd97d8d3ac706c2c` 读回 `verify-all` 的 FE-004 可选测试入口。正式 FE-004 应用测试随获准实现交付。 [独立工程审查](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/41) · [合入前六项检查](https://github.com/pyxm1618/xiaoshuyin-frontend/actions/runs/46399215207)
4. **冻结后完成规划及所有权准入。** Plan AI 2 依据 Frozen Spec 交付 `plan.md`、`checklist.md`、`tasks.md`、`analyze.md` 与正式 Audit 1。受审规划 PR 可登记直接相关路径，所有权必须在实现前落入目标基线。暂拟独占允许前缀为 `apps/miniprogram/pages/assessment/`、`tests/fe-004/`、`tests/evidence/fe-004/`，以冻结规划登记的最小路径为准。当前 `app.json`、`app.ts`、`app.wxss`、transport、`package.json` 与 `bun.lock` 仅登记给 FE-001。确需新增页面注册时，Owner 与相邻 Slice 确认唯一提交顺序或显式联合所有权，先审 `.specify/implementation-ownership.json` 变更，再由已获准负责人按统一路由表修改 `app.json`。优先复用已获准入口。共享文件、FE-001/002/003/005 文件、`Docs/`、`packages/generated/`、`.github/`、治理脚本与登记文件均在 FE-004 默认禁写范围。实现 PR 的例外仅为经准入的确切共享路径及当前 `.specify/change-binding.json`、`.specify/task-evidence.json` 和本 Slice 的任务完成标记。
5. **Developer AI 实现与交接。** 从已合并规划和治理的最新 main 实现。接入共享路由的实际顺序遵守 Owner 的路径分派。#33 目前仅增加 FE-003 的 Spec、交互稿、上游请求，无应用路由。#30 目前仅增加 FE-002 Spec，#29、#26、#38 已合入核对基线，其共享工程与合同变更直接复用，不重复提交。提交前重查两仓 main、开放 PR 文件及着手分支的未提交变更；有重叠即协调归属和写入顺序。改变基线或候选时，重新核对相关证据。独立 Audit 2 只读审核最终 PR SHA。Owner 在审计、六项 CI、讨论和适用批准齐备后行使合并权。 [前端开放 PR](https://github.com/pyxm1618/xiaoshuyin-frontend/pulls) · [当前路径所有权](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/.specify/implementation-ownership.json)

## 当前可交接与真正剩余条件

- 本轮实际 8 FR、11 AC（原 8 AC 保留，补 AC-09/10/11），Spec 内 D01–D09 可直接交设计负责人；W1/W2/R1 已关闭，#97 限域恢复及 FE-005 责任也不重复建设。T01–T05 四类依赖以 [上游请求](upstream-request.md) 最新分层为准。
- [首次承接候选](pre-case-candidate.html) 用离线固定样本走查 D01 的已知与未定困扰、开放和权限边界，D02 的旧案核对、W1 201/200 及并发和未知、W2 首份陈述及原键回执，D07 的未提交、已确认、结果未知、回访重读和受众权限变化。W3 正向开始及已启动回访仅供显式开启的未来演练，常规入口如实显示可核验状态。样稿使用固定预置，无真实输入、联网、持久化或写入。[首次承接关键画面](pre-case-screens.png) 为上一公开版本的离线样本。
- [评估入口后候选](interaction-candidate.html) 补充中断回访、当前补答资格、事实及版本冲突和 FE-005 同案重读的独立预置，沿用两种 A2002 状态的首页返回。[原图](key-screens.png) 为历史样本。新旧演示用于对照 D01–D09，正式视觉和体验验收待批准的 Step 4 与实际环境。冻结的 M1/M7、Signature Experience 及适用 Growth World 是评审依据，由设计方确定 Motion/Sound/Haptics，Correctness 与 Experience Quality 独立判断。
- 仍须有权方给 G02/G04、三题批准内容及适用范围、A2003 后续采集/01004 决策/A1000 支持归属；后端交 W3/R2、真实内容版本/提交/恢复/出口、FE-005 PRESENT 与许可。只有真实依赖或 Owner 有据分期、局部 Step 4 上游批准冻结及独立登记同步、影响收敛后才可正式冻结 Spec。目标部署及实际业务/设备/体验验收属于后续证据，不能用缺失设备测试暂停候选设计。
- 本轮无正式 Plan、Checklist、Tasks、Analyze 或 Audit 1。原以下未来准备内容保留，不代表已执行。测试入口与路径准入由原治理线负责，Owner 保留开发及合并权。

### 本轮体验方向评审

按 [连续演练](spec.md#连续演练) 完整走一次，再切换中断、补答、冲突和分流对照。逐步记录实际动作、看到的结果和未能核实的项目。[六幅连续演练画面](walkthrough-screens.png) 来自家长侧离线操作，评审场景选择保留在原型外层。Step 4 设计线现可接收 D01–D09、可点击原型与浏览器关键画面，并行准备正式 UI 的候选原件并在 #34 回填。体验方向待确认，具名设计负责人和排期待回填。方向获认可后，正式 Step 4 仍须经上游批准和冻结，再按流程登记、同步并评估影响。专业负责人可并行准备 A1001、01002、01003 的版本与适用范围，正式使用前须取得批准。后端 008/012 可并行回传 W2 同源启动及补答、分流、退出的真实合同与运行证据。前端总规划协调在 #34 汇总具名承接及实际证据，业务开发依正式准入推进。 [上游请求与分工](upstream-request.md)

## 正式规划四份工件的准备

| 工件 | 冻结后填入及复核 |
| --- | --- |
| Plan | 按已获准的操作和路径冻结入场、答复、恢复、结果四段，登记版本、授权、失败边界和 STOP 条件。记录锁定 Node、Bun、Vitest、适用微信环境、合成数据、真实后端及现有 transport 分工。 |
| Checklist | 逐项核对 U05 内容、缺失与冲突区分、受众和来源、已授权状态、隐私、安全和正常分流；核对无新领域状态机、无本地资格或分流判定。登记两道质量门、适用核心时刻、视觉和真机证据计划。 |
| Tasks | 候选顺序为入口/重新读取 → 获批题目投影与答复 → 失败/中断/补充 → 服务端分流与 FE-005 交接 → 真实联调及视觉真机。以稳定 Task ID 追溯实际 REQ，绑定实际 `tests/fe-004/*.test.mjs` 或获准的 manual/visual/device 证据。当前没有可勾选的实现任务。 |
| Analyze | 对 Frozen Spec、Plan、Checklist、Tasks 与 Authority、合同和批准设计逐条核对，列未覆盖与冲突。核审相关 upstream blobs、operation 及传递组件闭包、路径所有权、用例与实际命令。当前合同缺口阻断整体实现准入。独立候选审阅和不依赖缺口且已获授权的工作可继续。若 Owner 批准缩小正式范围，应先修订 Scope、验收及合同依赖。 |

## 验证及证据

- **候选现在可验**　前端 diff/路径、上游来源与合同字段、静态稿离线展示和键盘/触控可达、缺失和不可用状态表达、操作的预期读写矩阵。静态稿可从合成示例检查 320/375/390 CSS px 下的溢出、焦点和退出。经审阅的规格与合成状态可在本 Slice 隔离准备，正式 `tests/fe-004/` 随获准实现进入。
- **Correctness Gate**　已核对 Node `26.13.0`、Bun `1.4.4` 与主线要求一致，锁文件安装成功，安装后的 Vitest 为 `3.2.7`。在获准实现和有效 CI 入口上先运行 `bun exec vitest run tests/fe-004`，再运行 `bun run verify-all` 和 `GOVERNANCE_BASE=<目标主线SHA> node scripts/governance.mjs --remote`。验证打开/返回/重查零业务写入，家庭或受众变更使旧响应失效，拒绝/撤回/安全停止，真实服务端允许的目标和节点。覆盖 01002 两选且 A 可同选、第三项要求用户取舍、01003 单选、估计和未知来源不丢失，按实际合同覆盖版本冲突、相同幂等键重放、响应未知后复读。服务端实际给出缺失/冲突、普通或优先分流结果，客户端分别如实呈现，无结果时保留未知。拒绝和退出语义按上游凭据逐项核对。
- **Experience Quality Gate**　独立核对 Clarity、Continuity、Emotional Response、Distinctiveness、Reality Orientation 及适用核心时刻与 Signature Experience。家长能理解为何此时提问、选择暂离、知道补充什么并在回访后重新确认真实状态。尊重权利中立、非惩罚和现实行动。Growth World 适用时用删除测试检验其连续性贡献。Visual Fidelity 对冻结 Step 4 核对表单、缺失/冲突、真实分流、返回与窄屏，按批准设计和内容版本留证。两门分别通过才可 Overall PASS。
- **微信与跨 Slice**　在获准隔离后端及真机，用合成家长身份按 FE-002 → FE-003 → FE-004 → FE-005 执行。覆盖微信登录、家庭权限、进入评估、答复中途返回或退后台、断网与重开、重复提交、过期版本、授权撤回、服务端分流、同案交给真实当前理解。回到小程序应从服务器刷新已授权的当前状态，按实际合同恢复。记录构建、后端部署 SHA、设备/系统/微信/基础库/DevTools、实际操作、截图/录屏、结果和未验项。按规范绑定 `base`、`candidateFiles`、冻结设计摘要和本次媒体。证据中仅用合成或隔离数据。 [适用验收和证据规范](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/Docs/frontend/engineering/V1前端开发与验收规范.md)

阶段验收沿用 [Spec 的 AC-01 至 AC-11](spec.md#acceptance-scenarios)。每次复验记录候选提交和基线、输入版本、实际操作、预期与实测、证据位置及未验项。

| 阶段 | 复验依据和当前状态 |
| --- | --- |
| 离线候选 | 按 [连续演练](spec.md#连续演练) 核对入口、操作、退出和对照状态。[证据记录](spec.md#本轮连续演练的离线证据) 绑定实际 HTML 摘要、Chrome 的 4,707 项断言和返修后的中性回读，仅供合成候选评审。 |
| 隔离业务联调 | AC-01、AC-09 至 AC-11 核对接入与回访。AC-02 至 AC-06 核对获批答复、恢复与服务端分流。AC-07 核对 FE-005 同案重读。记录部署 SHA、实际回执和授权上下文。待适用合同与环境。 |
| 正式视觉与微信真机 | 依 AC-04、AC-06、AC-08 复核关键状态与实际出口。绑定批准的 Step 4、设备、构建与本次媒体，分别判定 Correctness 和 Experience Quality。待设计冻结与真机环境。 |

Audit 1 只在 Owner 授权、Spec 冻结、真实依赖及适用设计就绪、路径和测试入口有受审落点、四份配套工件满足准入后作正式判断。通过时由 Plan AI 2 提交仓库格式的 `audit1.json`，精确绑定五件摘要与 `semanticAssessment`，并从合入主线读回。本次为候选预评估，当前未进入正式 Audit 1。
