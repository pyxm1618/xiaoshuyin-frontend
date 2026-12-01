# Plan — FE-005 当前问题理解与纠正确认

**状态**：BLOCKED，供 Owner 决策及解阻后重新冻结。本计划按 Plan AI 1 候选编制，所有实现路径和验证目标均为预案。

**范围依据**：[Spec](spec.md)、[跨 Slice 回执与待办](handoff.md)。前端主线 `61818365ea3dd3a59913f2c783f1be33714cdc8f`，后端源码调查基线 `d9c8e083c0bd4443af1297a48911551756b359f6`，本轮后端 main 取证快照 `34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f`。

## Upstream Traceability

- 总产品需求 §4、总体技术架构 §3.2、V1 产品 §2.2/§2.5、U06、V1-C22/C24/C27/C28/C32/C38、V1-X05、§19A.4。阅读包括关键已知事实、来源、主要问题、影响因素、未知、冲突、Scene 适用理由、不能排除的解释、重判及退出条件。纠正、补充、异议、暂不确认及正式确认各自有路径。
- V1 技术 Phase 1 Common Core、Phase 2 Digital Use、Phase 3 专业知识与 AI；§8.2、§12.3B.6、§12.4、§18.4、§29.1、§29.6。Common Core 独占 PRESENT、CONFIRM 后的 Case advancement 与必要回退。只对真实依赖旧版的下游对象投影服务端独立复核/失效事实。
- 冻结 Step 1 §10.4、§14.3、§23，Step 2 §8.2/§18.4，Step 3 §3A.5/§3A.7/§22.1、屏幕架构 §4.3。M2 在当前旅程形成可纠正的理解。M7 复查上次到哪里、这次有什么变化、当前真实状态及合法的继续/等待/退出。UI 和验收依正式 Step 4。
- 适用来源、operation 闭包和准确部署在每次规划准入复核。九份导入 Authority 锁定在 `.specify/authority-source.json` 的 `8f65ac7bc2b05d90bc6682af7353fae70d3cba95`。前端 #42/#44 已合入，`.specify/contract-source.json` 锁定生成合同 `8f65ac7bc2b05d90bc6682af7353fae70d3cba95`，全量文件摘要见 Spec。四项 U06 operation、32 个唯一传递引用及适用的 bearerAuth 定义与前一基线内容相同。

## Constitution Check

| 宪法要求 | 实现预案与核验边界 |
| --- | --- |
| Authority First / Single Truth | 直接消费同源 OpenAPI 和既有原生微信 transport；服务端给出当前受众可见事实、逐命令校验并可权威拒绝，保留 Authorization / Consent / Safety / Compliance 独立。批准体验若要求提交前逐动作判定，需相应正式资格投影。 |
| Spec-Driven / Slice-Bounded / Traceability | 五份最终冻结工件绑定真实 Audit 1；实际分支、部署、Ownership 和共享文件纳入门禁；[Tasks](tasks.md) 精确引用 Spec Authority selector。 |
| Evidence / Privacy | 合成家庭数据只在批准的隔离环境；凭证、真实家庭正文、儿童标识不进入日志、URL、fixture、公共存储或媒体。未知保持未知，所有任务待证。 |
| Experience / Change Control / KISS | 使用现有进展和合法连续流程。HTML 仅做合成评审。遵循冻结 M2/M7、Safety Priority、Rights Neutrality 与 Reality First；补齐上游职责走独立同步。 |

## Scope Contract

FE-005 消费 FE-003 当前主要 Case 的进展入口及 FE-004 的合法 PRESENT 入口，提供 U06 当前版的阅读、受权动作与恢复。页面控制保存最小瞬时上下文，通过既有 session 与 transport 获得服务事实；同一页面内纯展示投影支持独立测试。当前目录名只指 U06 实现位，是否使用已有章节内呈现、既有连续流程或已批准路由取决于冻结 Step 4。M2 不获得独立页面、强制步骤或状态机。

### 候选 Allowed Paths

下列条目表示解阻后拟申请的上限，当前 FE-005 没有任何 Ownership。新增前重查现有 app 拓扑。共享 `app.json` 可由已有 owner 前置交付路由；只有实际由 FE-005 修改时，才申请精确联合 Ownership 并写入最终冻结 Plan。若入口已注册，最终冻结时删掉其 ALLOW。

[ALLOW] apps/miniprogram/pages/current-understanding/
[ALLOW] apps/miniprogram/app.json
[ALLOW] tests/fe-005/
[ALLOW] tests/evidence/fe-005/

### Forbidden Paths

[FORBID] Docs/
[FORBID] packages/generated/
[FORBID] apps/miniprogram/transport/
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.wxss
[FORBID] apps/miniprogram/probes/
[FORBID] apps/operations/
[FORBID] .github/
[FORBID] .specify/
[FORBID] scripts/verify-all.mjs
[FORBID] tests/bootstrap.test.mjs
[FORBID] package.json
[FORBID] bun.lock
[FORBID] tsconfig.json

其他 Slice 的页面、测试、Authority、已冻结设计和证据禁止由本线实现改写。`.specify/` 禁止项针对实现授权；正式实现 PR 仅按治理要求提交自身的 `.specify/change-binding.json` 和 `.specify/task-evidence.json` 精确记账，不把它们当实现路径。Ownership 独立受审，CI／验证入口由治理责任人批准交付。实现阶段只按规则勾选已有任务定义。

### 数据与请求生命周期

1. 基础适配由 FE-001 已核准的 `wx.request` transport 和 FE-002 当前 actor/session 提供。读取进入、返回、重新进入、前后台恢复、写后及冲突时的权威 current。入口只接同案标识及现有有效会话上下文。请求归属关联 actor、session generation、Case、页面活跃/请求世代。读结果核对服务端准予当前受众读取、同案、当前版本、生命周期和 `reviewState`；涉及动作时适用服务端逐命令校验。从 A2003/问完/Case Phase/缓存均不得产生授权入口。视图失去有效性，撤下正文和待发操作，取消旧请求，丢弃晚回调。退出、取消或受众改变时清除本次未提交的编辑内容和提示，防止重进或切换主体后回显。可重读时读取当前上下文，离开不触发写入。
   - 从既有进展重查时使用中性的进展动作。按当前有效会话重读后，只有获准、同案、当前且有可读内容的结果才可进入 U06。空值或不可披露保持同一中性反馈；读失败与 Safety 分别按实际情况在进展反馈，清除旧理解和操作，保留获准的退出或再查。取消及过期响应均不改变当前进展。这一验证对应 AC-08/09 与 T001、T002、T010、T015。
2. 展示只用可见的服务端事实。不向下猜测 evidence refs 的原话、私密来源、时间、作者、参与或缺失原因。把已知与未知、本人原话、转述、共同确认、系统候选及合法来源分开；两方冲突继续保留来源，不合并成事实。技术响应的异议 note/actor 字段不证明可向其他家人分享，只展示有独立授权依据的摘要。文本编排围绕现实问题、为何先看、哪些信息支持、哪些仍未知，而非把字段堆成卡片。Safety 抢占普通处理；仅呈现获准可见且真实存在的下一步。根据获准的当前受众、精确版本、可见内容来源及适用合规依据，清楚提示适用的 AI 服务身份，并在获准显示的 AI 生成或实质改写内容旁保留必要生成内容标识。已证实为确定性的输出保留真实来源。来源或必要标识无法核实时只省略相应内容，其他可独立核实且获准的事实继续显示。若被省略的是必须先读的主要理解，则该版不可确认，仍可查看获准依据、重读或离开；仅可选说明缺失不额外阻断其他本来获准的动作。证据可来自任何适用的正式证明路径。
3. 读 `getCurrentProblemFormulation` 200 返回 `caseVersion` 和可空 `current`。`current` 有独立生命周期 `DRAFT/PRESENTED/CONFIRMED/DISPUTED/SUPERSEDED` 与 `CURRENT/NEEDS_REVIEW`。状态不自动授予任何按钮。null 与不可披露统一提示当前无法显示，非当前或过期不创建入口。只有另有 viewer-safe 权威信号时，才区分无当前、等待、拒绝等用户状态。经批准的入口可以呈现用户发起请求的意图，服务端针对当前 actor、同案版本及具体命令校验并可拒绝。若批准体验要求客户端在提交前预先显示具体动作是否可用，须有正式、当前受众可读的资格投影；不能由角色、读取成功或生命周期自行推断，也无需为四个已列接口统一新增资格字段。
4. 准确区分三种被用户发起的写入。confirm/dispute 等待 200，body 独立为已声明的对象，允许非空 note（可省）；corrections 仅用经批准的结构化 `changes` 非空对象，note 可省且若传须非空，期待 201。禁止用 note 代替将来源纠错／补充映射到真实合同或伪造引用。服务端确认当前版已异议后，该版不能直接确认。重新读取后继版，并在适用资格下由用户另作确认。写操作绑定 actor、会话、Case、path version、`If-Match: "case-vN"`、`Idempotency-Key` 及原始语义 payload。权限、版本冲突、依赖无效、422、401/404、传输失败等分开处理，既保留合法重读能力，也不泄露资源和来源。
5. 请求中断、未知、失败冲突、成功更正或再进入先重读并复核身份、同案、权限、最新版本。谨慎区分 2xx 回执、可归因的最新服务事实及未知；有权读取的业务事实可呈现真实当前状态；只有反馈为本次手势成功时，才需要归因证据。同账号在另一设备操作可产生相同记录，不能由同一 Person 或时间推定本次手势成功。按批准的合同和资格，在原请求与当前上下文仍一致时只允许用户主动选择有界重放原命令、原键、原 payload 和原 If-Match。旧命令禁止改投新版本，也禁止以重新发明命令清除未知。新版本由使用者再次阅读、明确操作。放弃或退出无需补签。
6. 不由客户端计算依赖闭包、失效或回退。来源变更后从实际服务事实展示真正依赖版受影响对象的 `NEEDS_REVIEW`、阻断与恢复，历史确认与当前可用性分开；无关对象无变化。空的获准关联条目列表不展示特定对象或暗示其存在。不能从旧场景/建议继续动作。FE-006 仅接同案授权引用、当前服务端 `caseVersion`、精确 formulation ID/version 与读回的 `CONFIRMED/CURRENT`，接收侧重读 Case/current/获准的 Scene。GOALS 后仍可有 A2003–A2010，A2010 完成是 ConfirmGoal 前置；A3000、A4001 各自资格由服务端定；不把 GOALS、Scene progress、Goal SAVE、Goal CONFIRM 与 PLANNING 混用。FE-005 独立验证确认和交接边界，直到 FE-006 接收侧对接才执行跨线验收。

### 依赖、重启及共享顺序

| 依赖 | 现况与所需证据 |
| --- | --- |
| 产品冻结与 Step 4 | 尚缺 Step 4 正式批准及本仓受控同步；Owner 处理口语纠正、补充、重判、来源与复核范围。若决定分段，只能在 §2.5/U06 完整义务持续跟踪的前提下，明确保留边界、延后验收与独立入口证据，然后重新冻结。 |
| 当前合同与后端行为 | 四项直接 operation 为 CONTRACT-LISTED。[#179](https://github.com/pyxm1618/xiaoshuyin/pull/179) 已在 `ff98983e711cf317c486c10cc388880e38e03984` 合入。授权后 GET、成功写入回复及幂等重放按当前来源可见性与 Consent 投影，可能返回 2xx + `current:null`；无可读版本时使用中性反馈。九份导入 Authority 与四项 U06 operation 及其 33 个组件闭包一致。[#262](https://github.com/pyxm1618/xiaoshuyin/pull/262) 修复 #257 的空数组 schema，前端 [#42](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/42)、[#44](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/44) 已同步。运行时语义进入隔离验收。须在获准隔离部署验证同案、实际受众、动作、来源、有效版本、撤权、复核、重放与适用 AI 标识。须证明预先显示的具体动作资格和获准可见的来源/异议说明。后端 [#221](https://github.com/pyxm1618/xiaoshuyin/pull/221) migration 049 支持同一已确认 Goal 进入独立待复核状态并保留原确认事实。完整生成、流与恢复按 §18.4 另取证。 [正式披露投影](https://github.com/pyxm1618/xiaoshuyin/blob/ff98983e711cf317c486c10cc388880e38e03984/apps/server/api/src/services/problem-formulations.ts#L399-L411) · [幂等与写入投影](https://github.com/pyxm1618/xiaoshuyin/blob/ff98983e711cf317c486c10cc388880e38e03984/apps/server/api/src/services/problem-formulations.ts#L468-L508) |
| FE-001 / FE-002 | #29 A 批已合入，T021 真机普通 HTTP 与生命周期通过，部分晚到和清理组合用正式 transport 确定性验证。FE-001 [#45](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/45) 的 T023 同一请求首块后真实微信切网已通过，证据范围限 FE-001。复用普通请求层时，在本线目标部署实验证明调用、取消、失效和恢复。若批准的 U06 范围适用流，另验证该业务的真实 run 与流恢复。FE-002 T007 已有限实测普通微信登录和会话，完整 T007 的受邀认证、双确认与路径隔离由 FE-002 收口。G02/G04 仍 PENDING，T008 仍 BLOCKED。FE-005 在获准的同案目标环境证明 AC-17 所需的有效 actor/session、当前 Family 创建管理者及用途/受众授权。 [T007 Owner 授权登记](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/30#issuecomment-7267878206) · [T007 证据复核](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/30#issuecomment-7268648188) |
| FE-003 / FE-004 | FE-003 按已定 R1 只读呈现及主动交接；FE-004 拥有合法建案、首份陈述、评估启动与分流。W1/W2 已合入同步。R2 待实际可见变化和资格；W3 待首份合法陈述与 A1001 的同源和精确版本证明。#97 只恢复有实际目标的 INSUFFICIENT hold。[FE-004 #34](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/34) Draft `3444808d2334c0017b3ec09dd1eb1ab7690784da` 已对齐交接。真实入站全程从 FE-004 正常入口证明同案已正式 PRESENT、当前受众获准进入，以及答完/A2003、空/旧版和失权等负例。已有合法 PRESENT、同案受权且版本可核的正式样本时，可独立验证本线四项操作、确认和失效。当前缺相应样本、环境和授权。 |
| 出站 | FE-006 [Draft #40](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/40) `0bb48e0086701e443d50ce61a83db44c9d5f997c` 已书面接收同案交接，并用合成数据离线演练。T020 的真实隔离联调及适用真机证据待交。后端 [#184](https://github.com/pyxm1618/xiaoshuyin/pull/184#issuecomment-7277337557) 已合入 `679fc5e9215ac07fbee71dc317dc800a2905720e`。SAVE 与 CONFIRM 逐项核对同案、本人且与该行动相符的获准依据，migration 044 在数据库确认时复核。读取和回访、当前受众与 T020 仍待真实验收。U06 自身的确认、同案授权输出与失效可独立验收。FE-006 负责 U07、服务端准许的 A2003–A2010、SAVE 和精确 Goal CONFIRM。接收侧使用同一获准合成 Case，从实际入口重读 Case/current/获准 Scene，分别证明 A2010 未完成时服务端拒绝确认、完成但其他条件未满足时仍阻断、全部条件满足时才能确认精确 Goal。再重读验证当前理解更正或授权撤回使旧交接失效。 |
| 共享文件 | `app.json` 和 transport 仍属 FE-001。新增共享导航由 Owner 指定单一协调人或批准明确联合 Ownership，随后按实际合入次序重读文件。主线 `scripts/verify-all.mjs` 受审应用测试范围为 FE-001–004。[FE-004 #41](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/41) 的 `fa240682630145e34739c3394ad28d6d6bf41e` 有独立 Audit 2 PASS，于 `001db562402766d64e50f3e0dd97d8d3ac706c2c` 合入。变更仅接入发现的 FE-004 测试。FE-005 的写入顺序由总规划协调，正式开发前须完成自己的路径与验证入口审批，并证明适用 Vitest 文件实际运行。 |

## Verification Plan

正式设计暂缓。取得隔离部署、获准用途与受众、合成同案及会话并获准相应操作后，可先做 T015 非 UI 接口预联调。当前无 FE-005 正常业务入口，预联调只使用获准的真实后端。正式应用实现与 UI 验收仍须冻结规划、适用 Step 4、Audit 1、Ownership 和 Owner 开发授权。

后端 main `34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f` 的 PostgreSQL 18 CI 通过 Fastify `app.inject` 实跑同案 GET/PRESENTED、结构化依赖更正和精确版本确认。更正依赖项由同一提交 T1 的通过结果与源码条件交叉核实，日志只到用例粒度。异议和错误版本拒绝已有真实数据库 service 证据，尚无公开路由对应实测。外部 HTTPS、获准同案完整链、前端与微信真机均待证。 [后端运行](https://github.com/pyxm1618/xiaoshuyin/actions/runs/46559684334/job/142343969531)

当前候选运行 `SPECIFY_FEATURE_DIRECTORY=specs/005-fe-current-understanding` 下的 Spec Kit setup 和 checklist/tasks/analyze prerequisite；适用版本 Node 26.13.0、Bun 1.4.4。对照当前前端基线运行 `bun run verify-all` 与本地、远端 governance；远端复核 Authority 与生成合同。执行 `specify workflow run .specify/workflows/frontend-audit1.yml` 的前置步骤，在人工 gate 保持暂停。当前结果见 [Audit 1](audit1.json)。 [#177](https://github.com/pyxm1618/xiaoshuyin/pull/177) 分离 Stage A 迁移作业与 API 应用角色连接，提供隔离环境配置依据；FE-005 仍需另行批准并证明目标实例、迁移状态与同案授权。正式候选提交后，以真实 PR base 与 head 执行仓库 CI 和独立 Audit 2。

| 验收面 | 执行及判定 |
| --- | --- |
| Engineering / Contract Correctness | `bun install --frozen-lockfile`、`bun run typecheck`、`bun run verify-all`；定向 `bun x vitest run tests/fe-005` 只在本 Slice 实际测试存在后执行。Vitest 使用生成类型、验证薄 transport 请求/失败和纯投影/生命周期。在隔离环境用获准合成家庭和有效会话验证 GET 与三个 mutation。将实际前端构建提交、后端部署 SHA、适用的生成合同源及 blob/SHA-256、Case/理解精确版本、受众用途和脱敏请求结果关联起来。核对同案合法 PRESENT、跨 actor/Case、授权撤回、当前有效 scope/Safety、回执与原请求可归因性、合法重放、并发、实质依赖者复核、同版异议后确认拒绝及 T021 来源和合规标识。已有合法同案 PRESENT 样本时可独立执行 T015，完整入站与 T020 各留证。 |
| Experience Correctness / Experience Quality | 用冻结 M2 相关实际状态让使用者不经引导复述当前问题、为何先处理、哪些未知/冲突、如何纠正/补充/异议/暂不确认，以及现在可以继续、等待或退出的依据。用 M7 复述上次走到哪里、变化、当前状态与可行下一步。独立记录 Clarity、Continuity、Emotional Response、Distinctiveness、Reality Orientation；每个适用时刻保留否决权。校验 Signature Experience、真实离开及非惩罚恢复，适用 Growth World 删除测试以时间／连续性／闭合或情绪的体验损失判定。低刺激处理安全、私密与退出。Correctness 和 Experience Quality 分别通过才可 Overall PASS。 |
| Visual / Real Device | Step 4 正式版本、尺寸/状态、真实微信/基础库/系统/DevTools/部署矩阵；覆盖获准章节入口、空/未知/拒绝和 Safety、复核和改版、低宽及字号/读屏/触控/动效适用性。真机含切后台、切网、退回、跨设备竞争、超时提交结果已发生/未发生/无法归因、授权撤回、旧响应清除。流属于正式部署和获准范围才验证，若依赖流须逐块解析、服务端恢复和微信网关透传实证。 |
| Evidence / Audit 2 | 每份 manual/visual/device 按 `specs/README.md` 提交 `type/result/reference/base/candidateFiles/design/observedAt/environment/operations/artifacts/defects/unverified`。实际视觉与设备媒体纳入同一 change binding 和任务证据。仅真实验证通过、无阻断缺陷及未核验项可勾选。独立 Audit 2 按最新 Exact Head 复核 diff、操作、媒体与存在的缺陷；Owner 批准合并。 |

## STOP Conditions

Step 4 或产品承接尚未获批并同步、任一 [CONTRACT] GAP 影响当前范围、来源/合并/部署无法对齐、受众或资格无法证明、实现路径或共享写入无准许、冻结 Spec/Audit 1 尚未合入或 Owner 没有正式开发授权时，停止 FE-005 代码。运行合同/体验/视觉/设备无法取得真实前置时，各适用验收保持阻断；已知私密、授权、并发或范围问题禁止用旧证、局部快照与客户端补规则规避。事实或五份工件更新后重新检查影响、关键资格与独立 Audit。
