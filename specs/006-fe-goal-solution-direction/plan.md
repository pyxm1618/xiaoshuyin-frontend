# Plan — FE-006 家庭目标与解决方向

**状态** 规划候选。本轮先收敛需求、核对合同与演示可点击原型。FE-006 路径登记及共享测试入口两项治理 PR 暂缓，由前端总规划在正式开发时统一分配写入人。

**目标** 在同案的当前问题理解基础上，让家长完成解决准备、保存并正式确认这一次先做的小改变，之后仍可回访、核对和处理变化。

**实现轮廓** 原生微信小程序复用合法家长入口、已准入的会话与 FE-005 同案导航。Scene 续接消费后端当步可见内容与合法动作。推荐交互为单页「小改变摘要」，提供明确的保存与正式确认，最终布局、文案、控件与状态交互以正式 Step 4 为准。前端维持请求与呈现状态，领域事实来自生成合同和合法服务响应。

**工具链** Node 26.13.0、Bun 1.4.4、TypeScript 5.9.3、Vitest 3.2.7、miniprogram-api-typings 5.3.1、Spec Kit 1.2.1、微信原生 TypeScript/WXML/WXSS。

**规划依据** [Spec](spec.md) · [Tasks](tasks.md) · [验收与联调方案](acceptance.md) · [Analyze](analyze.md)

## Upstream Traceability

| Authority | 选择器 / 职责 | 承接 |
| --- | --- | --- |
| PRODUCT、ARCHITECTURE | 家庭共同行动、真实问题与证据来源；服务端拥有 Case、Scene 和正式确认 | FR-001、003、005–008 |
| V1-PRODUCT | §2.5–2.6、U07、V1-C05、V1-C22、V1-C32、V1-D04–08、§双主线 Case Phase 条款 | FR-001–008 |
| V1-TECHNICAL | §7.3、§7.10、§12.3B.6、§12.5、§23 Goal SAVE / ConfirmGoal transport authority、§29.5–29.6、Phase 1 Common Core / Phase 2 Digital Use / Phase 4 执行闭环适用段落 | FR-001–008 |
| FE-EXPERIENCE、FE-IA | 五维度、M2/M3/M7 适用部分、Current Focus、§8.3 Goal 的 immutable version 与当前正式状态 | FR-001、003–009 |
| FE-INTERACTION、FE-SCREENS | §22.2 Goal、Recovery、Solution Preparation、Focus Flow 及正式确认入口 | FR-001–009 |
| FE-ENGINEERING、FE-DELIVERY、FE-INTEGRATION | 生成合同和薄通信层，工程与体验门、四 AI/五工件及 Ownership；U04、U06、U07/U08 局部能力与缺口 | 所有 FR；验收与准入 |

机器可核的逐项 Authority 行及正式 operation 由 Spec 登记。初审前端基线为 `58673994553734e291df5c054510aa30ce2fd6c4`。本轮复核前端 main `001db562402766d64e50f3e0dd97d8d3ac706c2c` 和后端 #221 合入 `4962587eb481331d4efd5acac81eea7a01928656`。具体影响见 [Analyze](analyze.md)。

## Constitution Check

1. **Authority First / One Source of Truth。** 只接收到同案授权上下文的引用，进页/回访及关键操作前根据冻结合同重读当前 Case、Formulation、受众和动作资格。UI 从服务端的版本、动作、Scene 结果及独立 review/validity 字段投影。所需字段缺失时明确 UNKNOWN，禁止以列表、phase、时间戳、A2010 完成、缓存或身份推断下游资格。
2. **Slice-Bounded / Change Control。** 本候选 `BUSINESS / CHANGED`，引入用户可观察的正式准备与确认旅程。FE-005 负责确认/更正当前问题理解，FE-006 负责合法续接与 Goal 保存/确认，FE-007 接收两条独立 downstream 资格并按自身准入交付。合同、专业内容与 Step 4 由上游正式批准并同步；前端薄投影不写领域状态。
3. **Privacy / Safety / Compliance。** 按 session、viewer、Case 与请求代次隔离；退出、授权撤回、换人或换案，取消前台旧请求并清理受限呈现。晚回包只有仍匹配同案、当前账号/会话、请求代次和版本才能更新界面。只用合法可见的成员来源，孩子未表达、拒绝、未知如实呈现。不借家长确认写孩子同意，不由客户端解读专业建议或 Safety/Consent 判定。
4. **Traceability / Evidence。** 冻结工件和合法路径先行，全部任务均未实施；按真实运行、合同、体验、视觉、真机分别留证并按 Exact Head 进入独立 Audit 2。

## Scope Contract

### 待批准的最小路径

[ALLOW] apps/miniprogram/pages/goals/
[ALLOW] apps/miniprogram/app.json
[ALLOW] tests/fe-006/
[ALLOW] tests/evidence/fe-006/

[FORBID] apps/miniprogram/pages/bootstrap/
[FORBID] apps/miniprogram/probes/
[FORBID] apps/miniprogram/transport/
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.wxss
[FORBID] apps/miniprogram/platform.d.ts
[FORBID] packages/generated/
[FORBID] Docs/
[FORBID] .specify/
[FORBID] .github/
[FORBID] scripts/
[FORBID] project.config.json
[FORBID] package.json
[FORBID] bun.lock
[FORBID] tsconfig.json
[FORBID] tests/bootstrap.test.mjs
[FORBID] tests/fe-001/
[FORBID] tests/evidence/fe-001/

- `pages/goals/` 仅覆盖 FE-006 自有的原生页面与相邻映射、请求协调、恢复文件。优先沿用 FE-003/005 最终获审的正常导航接缝、现有类型生成输出和 `apps/miniprogram/transport/index.ts` 的薄请求。接缝尚未合入，须在冻结计划明确 review 后的实际入口和调用边界。若已有接缝可注册页面，优先使用；若需直接改 `app.json`，本基线仅有 FE-001 Ownership。正式开发时由前端总规划统一分配页面、路由和测试入口写入人，协调是否联合登记或单独整合及合并顺序。此处的条件路径不授权 FE-006 自行覆盖；若必须改这些 Slice 的页面或共享能力并超出本候选范围，先另行协调归属及更新准入，不从本 Slice 私改它们。
- `tsconfig.json` 已覆盖 `apps/miniprogram/**/*.ts`、生成声明及 FE-001 单独的类型用例。新增 FE-006 一般应用文件沿用默认根编译。额外类型负例若需根入口，提交独立治理方案。初审的 `scripts/verify-all.mjs` 接纳 FE-001/002/003。前端 #41 合入后接纳 FE-001/002/003/004，FE-006 仍待接入。Owner 已暂缓本轮该治理 PR。恢复时由前端总规划安排正式治理写入，沿用 Vitest 精确文件覆盖。单独运行 `bun x --no-install vitest run tests/fe-006` 仅作 Targeted 测试，不能替代正式入口。现行 `bun run test:app` 只运行 FE-001。
- Owner 暂缓本轮 FE-006 自有路径登记。前端总规划正式开发时分配写入人，由相应负责人为实际路径取得 Ownership 准入及确认合并顺序。实现 PR 仅按已登记和已冻结 Allow 交集执行。开发若触碰 `app.json`，审核且保留既有入口及探针路由。
- 非目标包括 FE-005 问题理解编辑器、FE-007 主线操作、Plan/Intervention、A3000/A4001 业务页面、儿童确认入口、客户端工作流状态机、自创 API、持久化额外数据、任何后端修改。

### 依赖次序

1. **正常入口和同案导航。** FE-002/003 的真实家长身份/当前案入口、FE-004 的合法前序和 FE-005 #35 的 `4ae6394f41f7ed8129a61f688502490b54dbc514` 交接回执对齐。#35 最新候选 `e387412c4349286397a0b561f03bbfade305cfb0` 已回确认接收 Draft #40，保留同案与授权重读边界，联调及真机结果待回传。正式冻版按实际版本再核对。接收当前合法 Case 的引用，自有效会话重读当前 Case version、CONFIRMED/CURRENT Formulation ID/version 与服务端合法动作；不得以传参授予权限。入口与交接须有正式合入和隔离版本。FE-001 工程探针只能供 SDK/transport 比较。
2. **场景、写操作与读事实。** 依据 Spec 合同执行当步 Scene read/response。A2003–A2010 各分支、内容和产物需实际部署、适用的 APPROVED/PUBLISHED 专业内容及授权读取。Goal SAVE 通过同一个 `POST /api/v1/cases/{id}/goals` 的 `operation=SAVE`、当前 Formulation exact ID/version、正式合法基线和依赖引用，按生成合同传递 `If-Match` 与 `Idempotency-Key`，以 201 核对保存的版本，保留 GOALS。弱网、撤回或跨设备回访依据官方现行读投影，写回执只适用于本次请求。CONFIRM 发送 `operation=CONFIRM` 与已保存 exact Goal ID/version，无 Goal 内容，处理真实 200、实际冲突/权限语义和授权变化。A2010 读到已完成只满足一项前提。按服务端绑定包的同案节点确认场景进度，Scene `downstream.available`、`currentNode` 或历史摘要均不能证明 Confirm 或两条主线的各自资格。A2010 尚未完成仍可承接服务端独立核准的 SAVE；走到正式确认再读取实际授权、Consent、Safety、Compliance 与其他 gate。A3000 和 A4001 在 GOALS 或后续合法 phase 都各按服务端资格呈现，不统一绑定到 Goal CONFIRM。没有足以驱动本体验的 Goal 当前/历史/有效性读取、用途获准依据、逐动作资格、域内容与节点 payload 或复验合同，保持对应行为阻断。详见 [合同核查](contract.md)。
3. **恢复。** 拒绝/冲突后重读；能保留的合法编辑草稿按批准设计保留，继续操作须用户核对新依据。提交后的断网、超时、取消与前后台切换按合同分别复验当前 Goal 的可见/有效状态和原命令是否提交。同账号的另一设备可在超时期间确认同一精确 Goal；当前 GET 已确认和原命令 UNKNOWN 可同时成立。仅凭当前读取禁止自动重试或归因，归因要有与原请求关联的正式回执。只有正式合同允许且用户主动发起时才精确重放；复验同案、原动作和当前会话资格，保留原幂等键、If-Match、精确对象版本、请求内容和语义。版本或权限变动触发复核。
4. **更正与当前有效性。** #221 已合入后端，049 迁移在数据层允许独立复核。A3000 同案证据更正的后端样例保留该案 Case phase、Goal lifecycle 和原确认历史，实际受影响 Goal 则进入独立 NEEDS_REVIEW。正式当前 Goal、有效性及动作资格读取仍缺，FE-006 实际部署和 D07a 联调仍待证明。FE-005 实质更正当前问题理解时，由中央 Case lifecycle owner 执行适用的正式回退与失效传播，前端按授权重读实际阶段、理解、Goal 及合法动作，停止继续使用已失效依赖。两种更正分别验收。
5. **冻结和批准。** 补齐正式 Goal read/review 与恢复能力、入口合入、Step 4 及必要专业材料。保持已授权的隔离环境边界，取得 FE-006 当前部署和实测条件。Workflow 审查五份工件和实际依赖，正式 Audit 1 结论与冻结规划同基线生效。当前范围内完成规划、合同复核与交互演示。既有条件开发授权在正式门禁和所有权准入满足后才能启动实施。与基线变更重新核对上游 freshness、跨 Slice 触碰、测试接线及受影响证据。

## Verification Plan

- **Engineering Correctness** 依次运行 `bun install --frozen-lockfile`，`bun run authority:check -- --remote`，`bun run contract:check -- --remote`，`bun run governance:check`，`bun run typecheck`，`bun run test`，针对 FE-006 的 Vitest 命令及受审后的 `bun run verify-all`。正式 CI 按六项检查、准确 `GOVERNANCE_BASE` 与 Exact Head 验证实际纳入 FE-006 用例。规划工作流用 `SPECIFY_FEATURE_DIRECTORY=specs/006-fe-goal-solution-direction specify workflow run .specify/workflows/frontend-audit1.yml`，停在实际审查门。
- **Business / Contract Correctness** 使用已授权的隔离后端，按验收表从正常入口做合成数据的真实交互；结合当前正式 generated 证据和部署服务观测。契约负例包括旧/跨案上下文、不能合法获取基线、双设备漂移、A2010 完成但资格缺失、不同请求重复提交、分辨更正类型和原命令可归因的三种超时。
- **Experience / Visual / Real-device** 三类均适用。对照 Step 4 正式设计和 Step 1–3 的正确性、体验质量、适用 Core Moments、无障碍与恢复，照 [验收与联调方案](acceptance.md) 在实际设备执行。保留测试、视觉、真机及服务观测各自证据。依据 `tests/evidence/fe-006/` 与 Task Evidence 绑定，冻结计划上只可更新实际完成的任务框。Audit 2 检查真实当轮媒体和操作并绑定最终 Head。

## STOP Conditions

- 正式 Step 4、冻结 Spec、五工件有效 Audit 1 或批准 Ownership 任一门禁未满足，现有条件开发授权尚不能启动实现。
- Authority、合约或真实部署不一致；受众、动作资格、内容/历史/有效性或复验事实不具备；专业/合规批准缺失；正常入口未可用时，登记对应阻断并向 Owner 描述事实、影响和最小的权威交接。相关漂移走独立同步和影响评估。`validateDelivery` 对任何仍标有 `[CONTRACT] GAP:` 的 Spec 阻断整 Slice 的实现 PR。讨论中的局部可识别能力不得绕过该门。
- 路径登记和 `verify-all` 接入在本轮暂缓。正式实现时须先完成实际路径准入和受审测试接线，依前端总规划协调共享文件及合并次序。验收仍执行正式 CI 和原断言。
- 真实设备、部署、媒体或独立复核缺失时，适用验收和合并保持待定。可继续完善纯规划、审核覆盖和测试矩阵。
