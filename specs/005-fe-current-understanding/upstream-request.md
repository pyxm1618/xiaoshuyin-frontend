# FE-005 上游变更请求

状态 **候选 / BLOCKED**。Owner 决定可披露当前稿的交付范围和上游补齐方式。四项公开接口可供静态规划。实际部署、合成数据联调、微信真机、Step 4 正式设计、独立审计均待验证。

引用入口为 [产品 §2.5][product]、[Digital Use 生命周期与回退条款][lifecycle-product]、[技术 §28.3][tech-routes]、[§28.11][tech-states]、[§29.1][tech-confirm]、[前端 Step 3 M2][m2] 和 [工程合同 U06 缺口][frontend-gap]。冻结设计要求查看当前可纠正理解、依据、未知与冲突，允许纠正/补充/不同意/暂不确认，再由显式确认写回。呈现范围沿用 Progress / Focus Flow 与现实后续，视觉与新增交互需 Owner 批准并同步 Step 4 具体适用工件。

## 最小上游 Owner 请求

1. 裁定是否先交付 FE-004 正式交接的可披露当前稿、受支持的结构化更正、不同意、暂不确认及明确确认，并记录余下能力与对应验收的处置。确定 #179 或等效披露修复的正式合入 SHA 和目标部署版本，复核授权、撤回、争议及说明、已有对象、旧缓存和幂等重放，依据实际合同和服务语义变化完成独立影响评估及适用同步。现行授权、同案、当前版本和适用动作由服务端证明。前端进入或恢复时重读当前事实，Case 级 grant 或成功读取均不足以推断某个动作许可。[正式读取][current] · [候选投影][candidate-access]
2. 明确批准范围所需的可见来源、异议说明、许可与恢复。按经验证的授权范围呈现，`current:null` 默认使用中性不可显示反馈。仅当批准体验要求细分等待、未形成、不可披露，预先判定某动作资格，查看安全的来源或关联复核事实，或归因到某一次提交时，请上游提供最小受众安全状态、资格、来源、持久化回执或可执行恢复入口。正式语义须覆盖旧稿、撤权和幂等重放；没有请求因果证据时，重读只陈述可证实的当前结果并保留本次提交未知。首份陈述回执服务于 W2。[W2 回执][w2-receipt] · [候选重放][candidate-replay]
3. 若批准用户原话补正或新增情况，先指定经授权的 Evidence 采集或纠正入口、原来源与版本、依赖复核及回到当前稿的承接。现有 `corrections` 只承载结构化更正，`note` 无法独立登记 Evidence。若批准独立生成和流恢复，正式交付 §18.4 所需的 actor、Case、版本、run、结果保护及恢复合同。呈现 AI 生成或实质改写内容时须能验证该内容的实际来源、当前版绑定和适用标识；确定性 PRESENT 可按其真实来源独立验收。[产品 §2.5][product] · [AI 流式合同][ai]
4. 交付适用的上游 Step 4 已批准工件与选择器，经 Registry 和独立同步准入。指定目标测试部署，用合成资料验证 FE-004 同案正式 PRESENT 且允许此受众进入，以及未呈现、空、失效、无权、撤回、冲突和重放分支。FE-006 已回执接收 U06→U07 交接约定，并在 [Draft #40](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/40) 的 [交接](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/0bb48e0086701e443d50ce61a83db44c9d5f997c/specs/006-fe-goal-solution-direction/handoff.md) 与 [验收计划](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/0bb48e0086701e443d50ce61a83db44c9d5f997c/specs/006-fe-goal-solution-direction/acceptance.md) 留档，目标环境联调待证。在正式联调中验证其消费真实当前 `CONFIRMED/CURRENT` 与 A2010 前置的证据。冻结、适用同步、实际部署和联调、正式开发准入及独立审计均按各自证据处理。[FE-004 交接候选][fe4] · [Step 4 目录][be-ux]

## 正式与候选版本

| 对象 | 已核证据 |
| --- | --- |
| 前端 main | 2026-11-30 核至 [001db562402766d64e50f3e0dd97d8d3ac706c2c][fe-new]，即已合并的 [#41](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/41)。两版主线仅改变共享测试入口，[#38][fe38] 的合同同步沿用。前置 [#39][fe39] 已合并于 `7a973f491d1f7c17540e76621427ba2afe4cb94a`。#38 绑定后端 [41865a496bd2d1106392ca33d13c51880b9ff191][be-sync]，承接 W1/W2 的生成合同。前端 [旧 main][fe] 的 [#28][fe28] 同步后端 #180，旧锁为 `cb77a57b5cba035db5706621d10f1ab8da88d766`。从已完成 #38 的共同基线继续，旧锁的 d.ts 漂移仍受仓库 Freshness 阻断规则约束。[当前 contract-source][fe-source] · [当前 sync-impact][fe-impact] |
| 后端 main | 当前为 [20ab14680a3bda2d55a3a6324629448ac4a44f0a][be-current]，即 #251 的合入提交。相对 [上次复核 65d935b6][be-main] 的六个变更文件只涉及 Phase 4 归属与规划，U06 依赖无变化。上次复核的版本是 #252 的合入提交，较 [上版 4962587e][be-previous] 只变更四个 Slice 17 归属与规划文件。上版已合入 [#221][pr221]，含 049、Goal 规格与归属及集成回归。先前 #162 的 041 证据见下文。九份导入 Authority、两份生成件与已核 U06 核心实现来源沿用。 [#251 主线差异][be-current-delta] · [#252 主线差异][be-main-delta] · [正式 OpenAPI][api] · [前端 Authority 清单][authority-lock] |
| 后端 [#179][pr179] | OPEN / BEHIND，当前 head [bd4e9c48424ca5bea98ff4401c75f0ab345411fe][candidate-new]，候选已同步到 [上版 main][be-previous]，落后 [正式主线][be-current]。REST 的 `merge_commit_sha` 为测试合并值，`merged=false`。上一版 `a49ce4a8c3ff9b2143064d8d9710dde42914dc01` 至当前只增 #221，U06 实现和合同闭包一致。当前 Static、Unit、DB Migration、Contract 和两项 Spec Governance 已通过，Integration 于 10:25:27 UTC 在此提交通过。更新候选后按新提交核验。历史 `a49ce4a8` 两项治理因 GitHub 安装 API 配额 403 失败。实际合入、正式披露语义及目标部署待证。 [候选差异][candidate-delta] · [当前 CI][candidate-ci] · [当前 Governance][candidate-governance-push] · [当前 Governance][candidate-governance-pr] · [历史限流][candidate-governance-previous] |
| 生成件 | 当前正式 main、前端 [#38][fe38] 所锁来源和 #179 当前 head 均为 56 路径、57 操作。JSON blob `aa0ace337f09691c3c1a473b283497011f420de7` / SHA-256 `7cf17c14eff69a33d8006c7ca6315c8b1803e1c1f21ce2d450d5f42f9c54c9ee`，d.ts blob `a9a6dce1747f53260fecd9039c030b332b151bcc` / SHA-256 `3f13e7271648b790f6f658f2dc6176b837686eeac149c3b86d64e1ebef393f05`。历史锁与 #179 历史 head 为 55 路径、56 操作，JSON blob `be6a5f072de17c863b387e7364c31eb9f09a1ec5`，d.ts blob `e626152321affc9ad012540af342ddb1fcfed9cc`。 [正式 OpenAPI][api] · [新旧同步影响][fe-impact] |

历史锁、当前锁、当前前端 main、当前后端 main 与 #179 当前候选的四项 operation、OpenAPI 版本和全局 servers、path-level 参数和 servers、有效 security 与传递组件内容一致。四项合计有 32 个递归 `$ref` 组件，再计入有效 security 所引用的 bearer scheme 共 33 个。GET current、POST confirm、POST dispute、POST corrections 分别覆盖 25、30、30、31 个含鉴权组件的传递依赖。规范化四项 operation 与这 33 个组件的 SHA-256 为 `43bde0e95f7b2fb1b2952107e04ce4508e2b91a294f64bf0b5adf237c4c4eda4`。服务端披露行为和目标部署须另行取证。 [正式 OpenAPI][api] · [历史 OpenAPI][api-old]

[#162][pr162] 已于 09:57 UTC 合入当前后端 main。Migration 041 在 `assertions` / `observations` 为已有冲突分组加写入保护，允许首次分组和相同分组重放，拒绝改组或清除。历史行原样保留，新增后继记录的 append-only 更正路径仍受其原有规则。准确的合入候选 CI 记录 PostgreSQL 执行 migration 041，冲突组 8 项及升级 2 项实际通过。041 保护分歧历史，可用于验收经授权且确实依赖该冲突组的读取和结构化更正路径。可见来源、异议说明与主体、逐动作许可及用户原话更正所需的权限与入口仍待证明，目标隔离部署的 SHA 与实际迁移状态未知。 [Migration 041][migration-041] · [迁移检查][migration-ci] · [数据库回归][migration-integration]

## 共同的请求和响应边界

- Bearer opaque session。Fastify 要求会话有 Account 和 Person，服务端解析唯一当前 Family，并在 `FAMILY_MANAGEMENT` purpose 下验证当前成员、创建该 Family 的管理者、目标与授权 Case 一致。角色称谓、参与、监护、Staff 和缓存事实本身都不提供普通 Case 权限。已知拒绝与跨 Case 在此接口族折叠为 404，页面不尝试探测原因。见 [route][route]、[policy][case-policy]。
- 三次 POST 均有 `id` Case UUID、`version` 为实际 Formulation version（1–2147483647）、`If-Match: "case-v<N>"` 绑定当前 `caseVersion`（同一数值区间）、`Idempotency-Key` 8–128 字符。同键绑定 Account、命令类型，hash 含 Family、Case、Formulation version、Case version 和原请求体。服务端按 Case guard、实际当前 Formulation 和具体命令再校验。没有 `expectedSourceVersions` 参数或提交内容。Evidence/Consent 等依赖由服务端重查，`dependencyRefs` 不是让客户端重算授权或随请求给第二套并发令牌。见 [parameters][params]、[guard][guards]、[idempotency][idem]、[confirm runtime][confirm]。
- 成功体均为严格 `{caseVersion,current}`，`current` 可空。DTO 含实体 id、Case、formulation version、status、reviewState、关键问题及来源引用、影响因素、未知、冲突、sceneFit、替代解释、复评/退出条件、依赖、`userResponse`、确认主体/时间、`supersedesVersion`、创建更新时间。`userResponse` 声明 kind、actorPersonId、respondedAt 和可选 note。只展示当前受众获准的来源摘要、异议说明及主体，整稿可见与某一来源或异议说明获准各自需要依据。来源引用是类型/ID，缺少 viewer-safe 来源正文、人工可读来源标签/摘要、独立可见性/缺失原因/操作资格、请求 receipt 或幂等键。页面消费正式授权投影与已声明 `caseVersion`。运行路由写出 ETag，生成合同的响应未声明该 header。[schema][schema] · [source types][source-types] · [GET runtime][get-route]
- 动作错误：401 登录/会话恢复后保护旧上下文；404 `CURRENT_FAMILY_NOT_FOUND` / `CASE_NOT_FOUND` 清除旧可见投影，不向用户确认实体存在；409 `CURRENT_FAMILY_AMBIGUOUS`、`CASE_NOT_PRIMARY`、`CASE_PHASE_CONFLICT`、`STALE_CASE_VERSION`、`CASE_CLOSED`、`SAFETY_HOLD_BLOCKED`、`PROBLEM_FORMULATION_VERSION_CONFLICT`、`PROBLEM_FORMULATION_STATE_CONFLICT`、`PROBLEM_FORMULATION_DEPENDENCY_INVALID`、`IDEMPOTENCY_PAYLOAD_MISMATCH`。其中版本冲突重读并再次由用户确认，primary/phase、安全或依赖按真实阻断承接，Family ambiguity 停止；键冲突停止旧 key 重放。422 `VALIDATION_ERROR`、`PROBLEM_FORMULATION_EVIDENCE_INVALID`，保留授权内的待修草稿并处理真实错误，不能前端强行改依赖。500、取消、超时、网络中断后的写入结果属于未知。GET 仅列 401/404/409 family ambiguity/500；404、空、网络故障独立处理。见 [generated errors][errors]。

## 四项操作与真实验收范围

| Operation / Method | 用户输入与返回 | 运行态及验收 |
| --- | --- | --- |
| **getCurrentProblemFormulation** · `GET /api/v1/cases/{id}/problem-formulations/current` | Case UUID；`200 ProblemFormulationCurrentResponse`。 | `CASE_READ`；授权后取实际当前行或空。公开历史版本读取、逐争议/资料项独立 audience 判定、原文接口及空态原因均缺失。只在当前身份和当前请求上下文用结果。后端正式 main 的路由鉴权后直接 DTO 映射，#179 另加证据/同意的披露过滤。必须用合成跨家庭、非授权管理者和撤回样例测试。 [OpenAPI][get] [后端正式读取][current] [候选读取][candidate-current] |
| **correctProblemFormulation** · `POST /api/v1/cases/{id}/problem-formulations/{version}/corrections` | 严格 `{changes,note?}`；`changes` 至少一个受合同支持的内容字段，`note` 单独不能构成补充。可改字段即生成 schema 的十项内容（主要问题、影响因素、证据、未知、冲突、sceneFit、替代解释、重新评估及退出条件、依赖）。`201` 返回持久化新版本。 | `CASE_CORRECT_PROBLEM_FORMULATION`；Case 普通推进、primary、phase=PROBLEM_FORMULATION、双版本匹配；当前可为 PRESENTED/DISPUTED。服务端合并全量验证，拒空/无实际变化，旧版 SUPERSEDED，新版 PRESENTED，确认清空，Case 版本递增而 phase 保留。受限来源或争议不丢失；#179 同时检查旧对象及合并后对象，无法用用户删除 refs 来修复隐藏旧对象。只规划经授权的局部更正/补充意图，独立证据记录、自由编辑所有技术字段、已确认后订正/复核另需能力。 [OpenAPI][correct-api] [正式 correction][correct] [候选 correction][candidate-correct] |
| **disputeProblemFormulation** · `POST /api/v1/cases/{id}/problem-formulations/{version}/dispute` | 必需 JSON 对象 `{}` 或 `{note}`，note 非空。`200`。 | `CASE_DISPUTE_PROBLEM_FORMULATION`，共同 Case/双版本 guard，PRESENTED → DISPUTED；Case 版本递增，仍处于 PROBLEM_FORMULATION。复核依据和合规；用户不同意与 `conflicts[]` 所表达的证据来源争议是两层事实。DISPUTED 可建纠正后继，不能直接 Confirm。暂不确认可退出/稍后重进，无 mutation。 [OpenAPI][dispute-api] [正式 dispute][dispute] [候选 dispute][candidate-dispute] |
| **confirmProblemFormulation** · `POST /api/v1/cases/{id}/problem-formulations/{version}/confirm` | 必需 JSON 对象 `{}` 或 `{note}`，note 非空。`200`。 | `CASE_CONFIRM_PROBLEM_FORMULATION`，共同 guard 和 PRESENTED/CURRENT、当前证据及同意依赖重校。记录真实确认人/时间，服务端原子推进 GOALS。FE-006 仍需实际 current Case、`CONFIRMED/CURRENT` 与 A2010/支路真实前提，不从点击、旧响应或 phase 单独推断可执行。 [OpenAPI][confirm-api] [正式 confirm][confirm] [候选 confirm][candidate-confirm] |

## 形成、恢复与边界

1. **已存在的有限生产入口**。主线 `startDigitalUseAssessment` + `getDigitalUseScene` / `getDigitalUseSceneNode` + `completeDigitalUseSceneNode`。正常已授权 Assessment 节点响应在满足后端 manifest 路由到 PROBLEM_FORMULATION 和证据前提时，同事务通过 Common Core 形成并 PRESENT 一份确定性候选。A1001 的合法不足信息纠正也有这条同源 handoff。提交响应承接 Scene，后续读 GET current 获取精确快照；服务端可持久化阻断/不足，HTTP 200 不等于生成成功。发起手势、node/Case/package revision、所需内容和表单输入由 FE-004 的真实合同承接；FE-005 不自造候选、围绕余缺作诊断或硬编码 A2003 路由。参见 [assessment contract][assessment]、[node response contract][node-api]、[正式 handoff][handoff]、[不足恢复][insufficient]、[确定性构建][builder]。
2. **U06 当前支持重读与合法重放**。全量 57 操作中，U06 仍只有上述四项。公开 Present / Reassess / Resolve Review，以及 §18.4 的 AI-run 查询和流恢复均未生成公开合同。服务内部可针对已确认且 NEEDS_REVIEW 的版本做基于证据的实质变化判断，正式用户出口、关联对象的获准逐项复核事实及已确认后重新评估仍待批准和验证。确定性 PRESENT 不依赖 AI 流。AI 生成或实质改写按实际来源、当前版和必要标识验收。[公有操作][route-surface] · [内部复核][review] · [AI 流式合同][ai]
3. **#179 行为**。候选按 actor/account、Case、用途证明输入来源可访问，包括基本及嵌套引用、显式冲突与组内各侧、证据依赖和有效同意；转述缺少原始来源或审计、其他成员私密材料、不可证明范围的整组冲突排除。确认下游也重查有效性，Phone Use Contract 的内部分支仅可按受控的原确认者查依据，不增加孩子读权限。保留真实结构化争议、未知、来源、替代解释、重新评估和退出条件，冲突两侧不成为正向支持。GET、成功 envelope 和历史幂等 replay 重投影；无法保证可披露时整份 `current:null`，连自由文本也不返回。该空值与正式生成合同“true empty state”文义共用一个 shape。应展示“当前无法显示问题理解”的中性结果，并由 Owner 决定能否与应如何安全区别未形成、等待和不可披露。候选的测试源码涵盖旧私密、未经证明转述、私密冲突两侧、已有 presented replay、冲突与独立支持。参见 [source predicate][candidate-source]、[view and consent][candidate-access]、[replay][candidate-replay]、[candidate tests][candidate-tests]。
4. **未知写入后果**。授权内先重取 Current（必要时经 FE-003 承接重读 Case），能看到当下版本和可见业务结果。相同对象/版本加 `userResponse.kind`、`actorPersonId`，以及确认主体/时间或纠正后继 `supersedesVersion`，可以确认“当前对象记录了这个 Person 的这类响应”；它没有 Account、idempotency key、请求 receipt，不能确认刚那次 HTTP 或用户手势是唯一提交来源。另一个写入或新版本可替换最近响应，null、404、无响应字段不能证明没提交。若最新身份、权限和范围仍有效且无版本变化，只允许主动选择原 command、原 Case/版本、原 body、原 key 作有界重放，再读当前。幂等执行可先回放已提交成功/持久化业务错误，旧状态/旧 ETag 或 2xx/null 仍可能返回。禁止重试时自动换新 key、更新 If-Match、改 payload、迁移草稿或据此继续下一阶段。真实冲突重新读取，让用户审视新版再创建新的意图。见 [formulation lock and guards][guards]、[idempotent execution][idem]、[candidate reprojection][candidate-replay]。
5. **已交付的前置入口与恢复**。后端 [#240][w1] 已交付 W1 普通当前主案承接或原子创建。[#246][w2] 已交付 W2 首份陈述及只读回执，[#248][w2-close] 记录合入后的证据，前端 #38 已同步。W2 写入带来源和 Case 版本的初始 `DialogueMessage`，回执只对获准的同一 actor、当前会话、同案、版本和原键返回提交元数据或空。适用状态为当前 primary、OPEN、INTAKE。W3 仍需 Evidence / 008 / 012 接收同一获准来源及版本并绑定实际 A1001。W2 的写入和回执未创建 Assertion、Observation、业务 Case event 或 AI job，作用域也未覆盖 U06 的纠正、补充或命令归因。[W2 写入][w2-write] · [W2 回执][w2-receipt]
6. **R1 与家长评估交接**。已合入的 [#97][pr97] 提供 INSUFFICIENT 的服务端 `missingRequirements[]` 及 `correctionTargetNodeCode`，已完成 A1001 仅在现行 canonical HOLD 和明确目标均匹配时可重答。已有 W1/W2/R1 的范围继续消费；W3、正式题面、实际写许可和所需可见来源按真实依赖验收。后端 [#159][pr159] 为儿童响应及 INSUFFICIENT Authority 收敛（OPEN `29ab92d0cb84b986b84cbc1bd0a741fc7d439b1b`），[#164][pr164] 为节点内容/目标目录候选（OPEN `36cc8ccdb538ca648857e192388fb91d41bde1cd`），A1001/01002/01003 仍明确缺批准题面及版本；[#185][pr185] 为下游披露/签约前引导（OPEN `a760ab812f7b5d46e6661fbe314fe2cc7e06e477`，依赖 #164）。FE-003 和 FE-004 的最新候选都要求同案正式 PRESENT 且当前受众获准，FE-005 只接收同案标识及当前会话上下文，自己重读和核对。提交结束、A2003、空或过期 current 不产生引导入口。目标部署的正向交接仍待证明。[R1 服务守卫][r1-runtime] · [FE-003][fe3] · [FE-004][fe4]
7. **正式视觉与下游复核**。正式后端 main 的 `Docs/frontend/` 保留已冻结 Step 1–3，`screens/` 只有 Step 3 屏幕架构。适用 Step 4 冻结工件及 Registry 同步待证。已合入的 [#221][pr221] migration 049 保留同一已确认 ACTIVE Goal 的原确认人、时间及版本，同时允许独立 `NEEDS_REVIEW`；U06 公开接口及受众可见的复核投影沿用。同案 Goal 行动依据 [#184][pr184] 仍 OPEN / DRAFT，head `35d63c0d1de69d884522901bec2101b4b02b29f2`。对 FE-006 交接只使用真实可读且有效的 `CONFIRMED/CURRENT`，相关受众、安全、关联复核与 A2010 前置仍需按实际部署验收。 [Step 4 目录][be-ux] · [#219][pr219]

[fe]: https://github.com/pyxm1618/xiaoshuyin-frontend/commit/74c62e217420464d76284f121744236a712fb18c
[fe-new]: https://github.com/pyxm1618/xiaoshuyin-frontend/commit/001db562402766d64e50f3e0dd97d8d3ac706c2c
[fe28]: https://github.com/pyxm1618/xiaoshuyin-frontend/pull/28
[fe38]: https://github.com/pyxm1618/xiaoshuyin-frontend/pull/38
[fe39]: https://github.com/pyxm1618/xiaoshuyin-frontend/pull/39
[fe-source]: https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/.specify/contract-source.json
[fe-impact]: https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/.specify/sync-impact.json
[authority-lock]: https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/.specify/authority-source.json
[be-main]: https://github.com/pyxm1618/xiaoshuyin/commit/65d935b6a7ee01406074ce95ae8357bbbda31542
[be-current]: https://github.com/pyxm1618/xiaoshuyin/commit/20ab14680a3bda2d55a3a6324629448ac4a44f0a
[be-current-delta]: https://github.com/pyxm1618/xiaoshuyin/compare/65d935b6a7ee01406074ce95ae8357bbbda31542...20ab14680a3bda2d55a3a6324629448ac4a44f0a
[be-previous]: https://github.com/pyxm1618/xiaoshuyin/commit/4962587eb481331d4efd5acac81eea7a01928656
[be-history]: https://github.com/pyxm1618/xiaoshuyin/commit/d9c8e083c0bd4443af1297a48911551756b359f6
[be-main-delta]: https://github.com/pyxm1618/xiaoshuyin/compare/4962587eb481331d4efd5acac81eea7a01928656...65d935b6a7ee01406074ce95ae8357bbbda31542
[candidate-new]: https://github.com/pyxm1618/xiaoshuyin/commit/bd4e9c48424ca5bea98ff4401c75f0ab345411fe
[candidate-delta]: https://github.com/pyxm1618/xiaoshuyin/compare/65d935b6a7ee01406074ce95ae8357bbbda31542...bd4e9c48424ca5bea98ff4401c75f0ab345411fe
[candidate-ci]: https://github.com/pyxm1618/xiaoshuyin/actions/runs/46398043703
[candidate-governance-push]: https://github.com/pyxm1618/xiaoshuyin/actions/runs/46398034979/job/141776969594
[candidate-governance-pr]: https://github.com/pyxm1618/xiaoshuyin/actions/runs/46398043687/job/141776997778
[candidate-governance-previous]: https://github.com/pyxm1618/xiaoshuyin/actions/runs/46395900194/job/141769707574
[migration-041]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/db/migrations/041_evidence_conflict_group_immutability.sql#L19-L43
[migration-ci]: https://github.com/pyxm1618/xiaoshuyin/actions/runs/46393749070/job/141762389294
[migration-integration]: https://github.com/pyxm1618/xiaoshuyin/actions/runs/46393749070/job/141762759785
[be-sync]: https://github.com/pyxm1618/xiaoshuyin/commit/41865a496bd2d1106392ca33d13c51880b9ff191
[be-ux]: https://github.com/pyxm1618/xiaoshuyin/tree/65d935b6a7ee01406074ce95ae8357bbbda31542/Docs/frontend
[pr97]: https://github.com/pyxm1618/xiaoshuyin/pull/97
[pr179]: https://github.com/pyxm1618/xiaoshuyin/pull/179
[pr159]: https://github.com/pyxm1618/xiaoshuyin/pull/159
[pr162]: https://github.com/pyxm1618/xiaoshuyin/pull/162
[pr164]: https://github.com/pyxm1618/xiaoshuyin/pull/164
[pr184]: https://github.com/pyxm1618/xiaoshuyin/pull/184
[pr185]: https://github.com/pyxm1618/xiaoshuyin/pull/185
[pr219]: https://github.com/pyxm1618/xiaoshuyin/pull/219
[pr221]: https://github.com/pyxm1618/xiaoshuyin/pull/221
[w1]: https://github.com/pyxm1618/xiaoshuyin/pull/240
[w2]: https://github.com/pyxm1618/xiaoshuyin/pull/246
[w2-close]: https://github.com/pyxm1618/xiaoshuyin/pull/248
[w2-write]: https://github.com/pyxm1618/xiaoshuyin/blob/d9c8e083c0bd4443af1297a48911551756b359f6/apps/server/api/src/routes/messages.ts#L237-L300
[w2-receipt]: https://github.com/pyxm1618/xiaoshuyin/blob/d9c8e083c0bd4443af1297a48911551756b359f6/apps/server/api/src/routes/messages.ts#L431-L482
[r1-runtime]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/apps/server/api/src/services/digital-use-node-response.ts#L155-L185
[fe3]: https://github.com/pyxm1618/xiaoshuyin-frontend/blob/8c2897d84bb83ce34448ac24ee051e46fd00d8bd/specs/003-fe-current-problem-journey-entry/spec.md#L108-L111
[fe4]: https://github.com/pyxm1618/xiaoshuyin-frontend/blob/3444808d2334c0017b3ec09dd1eb1ab7690784da/specs/004-fe-assessment-triage/spec.md#L97
[product]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/Docs/V1产品需求.md#L433-L463
[lifecycle-product]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/Docs/V1产品需求.md#L5319-L5329
[tech-routes]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/Docs/V1技术设计.md#L3789-L3816
[tech-states]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/Docs/V1技术设计.md#L3950-L3975
[tech-confirm]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/Docs/V1技术设计.md#L4028-L4042
[m2]: https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/Docs/frontend/interaction/V1关键状态与体验模型.md#L421-L425
[frontend-gap]: https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/Docs/frontend/engineering/前后端合同与集成规范.md#L41-L69
[api]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/packages/generated/openapi.json#L24255-L24650
[api-old]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/packages/generated/openapi.json#L24145-L24540
[get]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/packages/generated/openapi.json#L24255-L24331
[confirm-api]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/packages/generated/openapi.json#L24332-L24437
[dispute-api]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/packages/generated/openapi.json#L24438-L24543
[correct-api]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/packages/generated/openapi.json#L24544-L24650
[params]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/packages/generated/openapi.json#L24689-L24800
[schema]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/packages/generated/openapi.json#L31571-L31818
[source-types]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/packages/generated/openapi.json#L31145-L31372
[errors]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/packages/generated/openapi.json#L31819-L31865
[route]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/apps/server/api/src/routes/problem-formulations.ts#L68-L103
[get-route]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/apps/server/api/src/routes/problem-formulations.ts#L140-L160
[route-surface]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/apps/server/api/src/routes/problem-formulations.ts#L1-L12
[case-policy]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/packages/authorization/src/authorize.ts#L512-L541
[guards]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/packages/domain/src/problem-formulations.ts#L263-L383
[idem]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/apps/server/api/src/services/problem-formulations.ts#L317-L419
[current]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/apps/server/api/src/services/problem-formulations.ts#L524-L549
[confirm]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/apps/server/api/src/services/problem-formulations.ts#L932-L1022
[dispute]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/apps/server/api/src/services/problem-formulations.ts#L1109-L1149
[correct]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/apps/server/api/src/services/problem-formulations.ts#L1238-L1318
[review]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/apps/server/api/src/services/problem-formulations.ts#L1420-L1446
[candidate-current]: https://github.com/pyxm1618/xiaoshuyin/blob/bd4e9c48424ca5bea98ff4401c75f0ab345411fe/apps/server/api/src/services/problem-formulations.ts#L640-L663
[candidate-source]: https://github.com/pyxm1618/xiaoshuyin/blob/bd4e9c48424ca5bea98ff4401c75f0ab345411fe/packages/domain/src/problem-formulations.ts#L450-L505
[candidate-access]: https://github.com/pyxm1618/xiaoshuyin/blob/bd4e9c48424ca5bea98ff4401c75f0ab345411fe/apps/server/api/src/services/problem-formulations.ts#L308-L411
[candidate-replay]: https://github.com/pyxm1618/xiaoshuyin/blob/bd4e9c48424ca5bea98ff4401c75f0ab345411fe/apps/server/api/src/services/problem-formulations.ts#L468-L508
[candidate-confirm]: https://github.com/pyxm1618/xiaoshuyin/blob/bd4e9c48424ca5bea98ff4401c75f0ab345411fe/apps/server/api/src/services/problem-formulations.ts#L1083-L1110
[candidate-dispute]: https://github.com/pyxm1618/xiaoshuyin/blob/bd4e9c48424ca5bea98ff4401c75f0ab345411fe/apps/server/api/src/services/problem-formulations.ts#L1229-L1254
[candidate-correct]: https://github.com/pyxm1618/xiaoshuyin/blob/bd4e9c48424ca5bea98ff4401c75f0ab345411fe/apps/server/api/src/services/problem-formulations.ts#L1360-L1391
[candidate-tests]: https://github.com/pyxm1618/xiaoshuyin/blob/bd4e9c48424ca5bea98ff4401c75f0ab345411fe/tests/integration/problem-formulations-lifecycle.test.ts#L167-L478
[assessment]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/packages/generated/openapi.json#L3091-L3135
[node-api]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/packages/generated/openapi.json#L17324-L17382
[handoff]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/apps/server/api/src/services/digital-use-node-response.ts#L575-L645
[insufficient]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/apps/server/api/src/services/digital-use-node-response.ts#L758-L846
[builder]: https://github.com/pyxm1618/xiaoshuyin/blob/3a36339d78fe4e2f829ae4c22370e5aa5a646c5b/apps/server/api/src/services/digital-use-problem-formulation.ts#L135-L276
[ai]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/Docs/V1技术设计.md#L3054-L3080
