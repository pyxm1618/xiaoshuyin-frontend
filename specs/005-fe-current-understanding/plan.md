# Plan — FE-005 当前问题理解与纠正确认

**状态**：BLOCKED，供 Owner 决策及解阻后重新冻结。本计划按 Plan AI 1 候选编制，所有实现路径和验证目标均为预案。

**范围依据**：[Spec](spec.md)、[跨 Slice 回执与待办](handoff.md)。前端基线 `74c62e217420464d76284f121744236a712fb18c`，后端调查 main `dd1e3b8203903f485f7c6362e59d9736026d1f91`。

## Upstream Traceability

- 总产品需求 §4、总体技术架构 §3.2、V1 产品 §2.2/§2.5、U06、V1-C22/C24/C27/C28/C32、V1-X05。阅读包括关键已知事实、来源、主要问题、影响因素、未知、冲突、Scene 适用理由、不能排除的解释、重判及退出条件。纠正、补充、异议、暂不确认及正式确认各自有路径。
- V1 技术 Phase 1 Common Core、Phase 2 Digital Use、Phase 3 专业知识与 AI；§8.2、§12.3B.6、§12.4、§18.4、§29.1、§29.6。Common Core 独占 PRESENT、CONFIRM 后的 Case advancement 与必要回退。只对真实依赖旧版的下游对象投影服务端独立复核/失效事实。
- 冻结 Step 1 §10.4、§23，Step 2 §8.2/§18.4，Step 3 §3A.5/§3A.7/§22.1、屏幕架构 §4.3。M2 在当前旅程形成可纠正的理解。M7 复查上次到哪里、这次有什么变化、当前真实状态及合法的继续/等待/退出。UI 和验收依正式 Step 4。
- 零候选变更写入产品／设计 Authority。适用来源、operation 闭包和准确部署在每次规划准入复核。当前锁定 `.specify/authority-source.json`、`.specify/contract-source.json`，生成合同来自 `cb77a57b5cba035db5706621d10f1ab8da88d766`。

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

1. 基础适配由 FE-001 已核准的 `wx.request` transport 和 FE-002 当前 actor/session 提供。读取进入、返回、重新进入、前后台恢复、写后及冲突时的权威 current。入口只接同案标识及现有有效会话上下文。请求归属关联 actor、session generation、Case、页面活跃/请求世代。读结果核对服务端准予当前受众读取、同案、当前版本、生命周期和 `reviewState`；涉及动作时适用服务端逐命令校验。从 A2003/问完/Case Phase/缓存均不得产生授权入口。视图失去有效性，撤下正文和待发操作，取消旧请求，丢弃晚回调。可重读时读取当前上下文，离开不触发写入。
2. 展示只用可见的服务端事实。不向下猜测 evidence refs 的原话、私密来源、时间、作者、参与或缺失原因。把已知与未知、本人原话、转述、共同确认、系统候选及合法来源分开；两方冲突继续保留来源，不合并成事实。技术响应的异议 note/actor 字段不证明可向其他家人分享，只展示有独立授权依据的摘要。文本编排围绕现实问题、为何先看、哪些信息支持、哪些仍未知，而非把字段堆成卡片。Safety 抢占普通处理；仅呈现获准可见且真实存在的下一步。
3. 读 `getCurrentProblemFormulation` 200 返回 `caseVersion` 和可空 `current`。`current` 有独立生命周期 `DRAFT/PRESENTED/CONFIRMED/DISPUTED/SUPERSEDED` 与 `CURRENT/NEEDS_REVIEW`。状态不自动授予任何按钮。null 与不可披露统一提示当前无法显示，非当前或过期不创建入口。只有另有 viewer-safe 权威信号时，才区分无当前、等待、拒绝等用户状态。经批准的入口可以呈现用户发起请求的意图，服务端针对当前 actor、同案版本及具体命令校验并可拒绝。若批准体验要求客户端在提交前预先显示具体动作是否可用，须有正式、当前受众可读的资格投影；不能由角色、读取成功或生命周期自行推断，也无需为四个已列接口统一新增资格字段。
4. 准确区分三种被用户发起的写入。confirm/dispute 等待 200，body 独立为已声明的对象，允许非空 note（可省）；corrections 仅用经批准的结构化 `changes` 非空对象，note 可省且若传须非空，期待 201。禁止用 note 代替将来源纠错／补充映射到真实合同或伪造引用。写操作绑定 actor、会话、Case、path version、`If-Match: "case-vN"`、`Idempotency-Key` 及原始语义 payload。权限、版本冲突、依赖无效、422、401/404、传输失败等分开处理，既保留合法重读能力，也不泄露资源和来源。
5. 请求中断、未知、失败冲突、成功更正或再进入先重读并复核身份、同案、权限、最新版本。谨慎区分 2xx 回执、可归因的最新服务事实及未知；有权读取的业务事实可呈现真实当前状态；只有反馈为本次手势成功时，才需要归因证据。同账号在另一设备操作可产生相同记录，不能由同一 Person 或时间推定本次手势成功。按批准的合同和资格，在原请求与当前上下文仍一致时只允许用户主动选择有界重放原命令、原键、原 payload 和原 If-Match。旧命令禁止改投新版本，也禁止以重新发明命令清除未知。新版本由使用者再次阅读、明确操作。放弃或退出无需补签。
6. 不由客户端计算依赖闭包、失效或回退。来源变更后从实际服务事实展示真正依赖版受影响对象的 `NEEDS_REVIEW`、阻断与恢复，历史确认与当前可用性分开；无关对象无变化。不能从旧场景/建议继续动作。FE-006 仅接同案授权引用、当前服务端 `caseVersion`、精确 formulation ID/version 与读回的 `CONFIRMED/CURRENT`，接收侧重读 Case/current/获准的 Scene。GOALS 后仍可有 A2003–A2010，A2010 完成是 ConfirmGoal 前置；A3000、A4001 各自资格由服务端定；不把 GOALS、Scene progress、Goal SAVE、Goal CONFIRM 与 PLANNING 混用。FE-005 独立验证确认和交接边界，直到 FE-006 接收侧对接才执行跨线验收。

### 依赖、重启及共享顺序

| 依赖 | 现况与所需证据 |
| --- | --- |
| 产品冻结与 Step 4 | 尚缺 Step 4 正式批准及本仓受控同步；Owner 处理口语纠正、补充、重判、来源与复核范围。若决定分段，只能在 §2.5/U06 完整义务持续跟踪的前提下，明确保留边界、延后验收与独立入口证据，然后重新冻结。 |
| 当前合同与后端行为 | 4 个直接 operation CONTRACT-LISTED；读写 envelope 缺逐动作资格投影、viewer provenance 与下游逐对象事实。当前服务端可逐命令校验和拒绝；逐动作资格投影只在批准体验要求提交前作可用性预判时成为依赖。后端 #179 尚开放，候选才对读取、写入与重放做可访问来源及最新 Consent 过滤，可能返回 2xx + null。以真实合入和隔离部署、生成件/manifest 重新对齐、范围受控的安全及正向证据解除阻断。完整 U06 的上游生成、流与恢复继续按 §18.4。FE-005 若承接已获准输出，只集成及验证适用消费边界；上游职责的实现保持 Spec 非目标。 |
| 入站 transport、身份、Case、Assessment | FE-001 正常 HTTP/错误/取消需当前目标运行和调用证明；#29 开放，仅在影响本线时按其实际落地重验。FE-002 证明当前 actor/session、适用当前 Family 创建管理者与真实受众，FE-003 证明当前主要 Case 与可达入口，FE-004 已回执边界，仍须证明实际同案 PRESENT 正向和阻断分支；#159/#164 是否仍为相关前置待正式候选复查。 |
| 出站 | FE-006 接收人待确认，跨线 E2E 待真实接入。跟踪后端 #184 open 及正式 Goal 证据。U06 本身的真实确认、同案输出和 invalidation 可以独立验收，FE-006 的业务完成只约束联调及其自身准入。 |
| 共享文件 | Owner 指定 `app.json` 单一协调写入人或显式顺序，按合入顺序重基、跑受影响测试。当前 `scripts/verify-all.mjs` 明确拒绝 FE-005 未受审 test scope，#32 正在调整 FE-003；等涉及同一路径的变更落定后由治理责任人接入 FE-005 Vitest，验证确实发现和运行全部适用 suite。两类协调可与 Step 4/合同调查并行；不等待无关 PR，也不在 FE-005 业务 PR 内修改治理入口。 |

## Verification Plan

当前候选运行 `SPECIFY_FEATURE_DIRECTORY=specs/005-fe-current-understanding` 下的 Spec Kit setup 和 checklist/tasks/analyze prerequisite；适用版本 Node 26.13.0、Bun 1.4.4。执行 `bun run authority:check --remote`、`bun run contract:check --remote`、`bun run governance:check --remote` 与 `specify workflow run .specify/workflows/frontend-audit1.yml`。目录及静态/新鲜度门禁与产品/实现正式准入分开。无最终提交时无正式 Exact Head CI。确定正式候选后，以目标基线和真实 PR head 执行仓库 CI / remote governance。

| 验收面 | 执行及判定 |
| --- | --- |
| Engineering / Contract Correctness | `bun install --frozen-lockfile`、`bun run typecheck`、`bun run verify-all`；定向 `bun x vitest run tests/fe-005` 只在本 Slice 实际测试存在后执行。Vitest 使用生成类型、验证薄 transport 请求/失败和纯投影/生命周期。用批准的隔离部署与合成家庭验证 GET、三个 mutation、强制授权、exact version、cross actor/case、回执/重放/并发、当前有效 scope/safety 和真正依赖受影响；测试桩单独标明合成。 |
| Experience Correctness / Experience Quality | 用冻结 M2 相关实际状态让使用者不经引导复述当前问题、为何先处理、哪些未知/冲突、如何纠正/补充/异议/暂不确认，以及现在可以继续、等待或退出的依据。用 M7 复述上次走到哪里、变化、当前状态与可行下一步。独立记录 Clarity、Continuity、Emotional Response、Distinctiveness、Reality Orientation；每个适用时刻保留否决权。校验 Signature Experience、真实离开及非惩罚恢复，适用 Growth World 删除测试以时间／连续性／闭合或情绪的体验损失判定。低刺激处理安全、私密与退出。Correctness 和 Experience Quality 分别通过才可 Overall PASS。 |
| Visual / Real Device | Step 4 正式版本、尺寸/状态、真实微信/基础库/系统/DevTools/部署矩阵；覆盖获准章节入口、空/未知/拒绝和 Safety、复核和改版、低宽及字号/读屏/触控/动效适用性。真机含切后台、切网、退回、跨设备竞争、超时提交结果已发生/未发生/无法归因、授权撤回、旧响应清除。流属于正式部署和获准范围才验证，若依赖流须逐块解析、服务端恢复和微信网关透传实证。 |
| Evidence / Audit 2 | 每份 manual/visual/device 按 `specs/README.md` 提交 `type/result/reference/base/candidateFiles/design/observedAt/environment/operations/artifacts/defects/unverified`。实际视觉与设备媒体纳入同一 change binding 和任务证据。仅真实验证通过、无阻断缺陷及未核验项可勾选。独立 Audit 2 按最新 Exact Head 复核 diff、操作、媒体与存在的缺陷；Owner 批准合并。 |

## STOP Conditions

Step 4 或产品承接尚未获批并同步、任一 [CONTRACT] GAP 影响当前范围、来源/合并/部署无法对齐、受众或资格无法证明、实现路径或共享写入无准许、冻结 Spec/Audit 1 尚未合入或 Owner 没有正式开发授权时，停止 FE-005 代码。运行合同/体验/视觉/设备无法取得真实前置时，各适用验收保持阻断；已知私密、授权、并发或范围问题禁止用旧证、局部快照与客户端补规则规避。事实或五份工件更新后重新检查影响、关键资格与独立 Audit。
