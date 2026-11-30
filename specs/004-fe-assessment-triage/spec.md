# Spec — FE-004 评估与分流

**Slice**: FE-004
**Kind**: BUSINESS
**Business Semantics**: CHANGED
**Status**: Draft · Phase A · 待澄清与冻结
**Step 4 Dependency**: REQUIRED — BOUNDED

从 FE-003 的合法只读入口接住家长首次困扰（已知数字使用问题或尚不清楚），承接或原子建立当前主案、正式提交首份陈述，并在服务端许可后进入评估。让家长逐步说清设备使用及其现实影响，能停下来，回来时知道哪些情况已记录、现在可以做什么。评估向家长说明本次已能得出的分流和仍不确定的事项。团队须先确认正式入口、内容来源、恢复方式和体验稿，才能验收相应分支。

前端核对 Main `58673994553734e291df5c054510aa30ce2fd6c4`（#38 已合入），后端 Main `d9c8e083c0bd4443af1297a48911551756b359f6`。九份 imported Authority 与两份生成合同逐路径 Git blob 一致（11/11）；Authority 固定源 `1c5b64012c0b9c5b173d67eabc3acfaae9450f6c`；合同固定源 `41865a496bd2d1106392ca33d13c51880b9ff191`，OpenAPI 3.1.0 / 0.1.0-plan，JSON blob `aa0ace337f09691c3c1a473b283497011f420de7`，TS blob `a9a6dce1747f53260fecd9039c030b332b151bcc`。 [Authority 来源](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/.specify/authority-source.json) · [合同来源及登记 SHA-256](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/.specify/contract-source.json) · [#38](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/38)。本轮通过 GitHub 核对 Git blob，并本地重算两份生成文件的 SHA-256，均与登记摘要一致。实际业务、数据库与目标设备待正式验收。

延续原《V1前端交互与屏幕状态设计.draft.md》§5.2、§5.10、§6 的渐进提问和真实连续性。[Owner 两项决定](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/33#issuecomment-7267608570) 已明确 FE-003 只读、FE-004 负责 Pre-Case、正式建案/陈述/启动；普通开始有主案即承接，不隐式新增候选。[FE-003 最新交接](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/8c2897d84bb83ce34448ac24ee051e46fd00d8bd/specs/003-fe-current-problem-journey-entry/upstream-request.md)；[W1/W2 正式交接](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/34#issuecomment-7272498311)。FE-002 J01 仍受 G02/G04/AC-17 约束。旧源码链接与设计证据仅说明各自历史/限定范围。

本次核对未见 FE-004 的适用 Step 4、冻结 Spec 或开发准入。候选供审阅，正向流程及本地演示均不能用于证明部署、应用实现、专业内容批准或业务测试通过。

## Upstream Traceability

[AUTH:PRODUCT] 5. 总入口与问题分诊
[AUTH:PRODUCT] 9. 流程应严格，但交互不能机械
[AUTH:ARCHITECTURE] 18. API 契约与前端提效边界
[AUTH:ARCHITECTURE] 19A.1 Single Case Lifecycle Authority
[AUTH:V1-PRODUCT] U05
[AUTH:V1-PRODUCT] U06
[AUTH:V1-PRODUCT] V1-D01
[AUTH:V1-PRODUCT] V1-D02
[AUTH:V1-PRODUCT] V1-D03
[AUTH:V1-PRODUCT] V1-D04
[AUTH:V1-PRODUCT] Digital Use Integrated Triage Authority Contract（A2001 / A2002 / A2003）
[AUTH:V1-PRODUCT] 01004 Supplemental Assessment Disclosure V1（产品冻结 Authority）
[AUTH:V1-TECHNICAL] 12.3A Integrated Triage Evaluator：确定性 Authority Contract
[AUTH:V1-TECHNICAL] 12.3B V1 Authority Convergence Implementation Contract（2026-11-16）
[AUTH:V1-TECHNICAL] 12.5A 01004 Supplemental Assessment Product-Frozen Disclosure Identity V1
[AUTH:V1-TECHNICAL] 28.11 U01—U20 页面 / 任务验收合同
[AUTH:V1-TECHNICAL] Phase 2：Digital Use Scene 忠实实现
[AUTH:FE-DESIGN] 3. Non-Authority Boundary
[AUTH:FE-EXPERIENCE] 23. Step 1 Targeted Reconciliation
[AUTH:FE-IA] 18.1 Return home 只是 navigation
[AUTH:FE-IA] 18.3 Canonical decline / return
[AUTH:FE-IA] 22.1 Assessment / Triage
[AUTH:FE-INTERACTION] 2. Focus Flow：交互容器，不是状态机
[AUTH:FE-INTERACTION] 3A.1 M1 — Initial Containment Contract
[AUTH:FE-INTERACTION] 3A.7 M7 — Positive Continuity Contract
[AUTH:FE-INTERACTION] 4. Recovery：四条正式规则
[AUTH:FE-INTERACTION] 16. Serious / Safety
[AUTH:FE-SCREENS] 1A. Step 3 Screen-level Experience Quality Gate
[AUTH:FE-SCREENS] 7. Focus Flow
[AUTH:FE-SCREENS] 12. Safety / Referral / Out-of-scope Surface
[AUTH:FE-DELIVERY] Slice 合同
[AUTH:FE-DELIVERY] 体验验收证据与独立判断
[AUTH:FE-INTEGRATION] U01–U20 后端依赖与合同缺口登记

## Business Semantics Assessment

FE-004 交付 U05 的获准首次困扰表达、主案承接或创建、首份陈述、评估启动及家长端评估、真实状态和分流呈现，以及向 U06 的受权交接。评估、分流、安全、授权和 Case 转换均由服务端负责。已生成的 API、服务端源码和已批准内容各证明各自范围。FE-004 向 FE-005 只传当前合法 viewer/session 世代下的同一个 Case 标识，受众和上下文改变后旧交接失效。若完整 U05 无法达成，由 Owner 明确批准分期、阻断分支及界面出口。U06 的理解、纠正、补充、异议和确认由 FE-005 验收。

## Backend and Contract Dependencies

前端核对 Main `58673994553734e291df5c054510aa30ce2fd6c4`（#38 已合入），后端 Main `d9c8e083c0bd4443af1297a48911551756b359f6`。九份 imported Authority 与两份生成合同逐路径 Git blob 一致（11/11）；Authority 固定源 `1c5b64012c0b9c5b173d67eabc3acfaae9450f6c`；合同固定源 `41865a496bd2d1106392ca33d13c51880b9ff191`，OpenAPI 3.1.0 / 0.1.0-plan，JSON blob `aa0ace337f09691c3c1a473b283497011f420de7`，TS blob `a9a6dce1747f53260fecd9039c030b332b151bcc`。 [Authority 来源](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/.specify/authority-source.json) · [合同来源及登记 SHA-256](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/.specify/contract-source.json) · [#38](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/38)。本轮通过 GitHub 核对 Git blob，并本地重算两份生成文件的 SHA-256，均与登记摘要一致。实际业务、数据库与目标设备待正式验收。

W1 #240、W2 #246、证据登记 #248、前端 #38 已合入；R1 已有主案授权读取验证。新增写入与恢复合同见 [W1/W2 正式交接](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/34#issuecomment-7272498311)。此处为 CONTRACT-LISTED；上游测试不等同 FE-004 联调或目标批准。

[CONTRACT] GET /api/v1/cases
[CONTRACT] POST /api/v1/cases
[CONTRACT] POST /api/v1/cases/{id}/messages
[CONTRACT] GET /api/v1/cases/{id}/messages/initial-statement-receipt
[CONTRACT] GET /api/v1/cases/{id}
[CONTRACT] POST /api/v1/cases/{id}/assessments
[CONTRACT] GET /api/v1/cases/{id}/scene
[CONTRACT] GET /api/v1/cases/{id}/scene/nodes/{nodeCode}
[CONTRACT] POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses
[CONTRACT] GET /api/v1/cases/{id}/problem-formulations/current

- `startDigitalUseAssessment` 要目标 Person、当前 Case 版本与幂等键。A1001 启动需正式可追溯的问题陈述。采集和写入已归 FE-004；W3 仍须验证合法 W2 绑定与当前权限，现行旧 carrier 解析不证明 W2 合法前置。GET 复核现有 Scene 或节点，不探测写资格。`currentNode` 是代表节点，须结合当前受众、权限、Case、目标、Scene、服务端可达事实及当次操作条件。`completeDigitalUseSceneNode` 还需节点 revision，生成合同的 `response` 为开放对象，确认可提交的结构须追到实际节点校验。 [生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/41865a496bd2d1106392ca33d13c51880b9ff191/packages/generated/openapi.json) · [Zod](https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/packages/contracts/src/digital-use-assessment-schemas.ts#L102-L169) · [启动前置](https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/apps/server/api/src/services/digital-use-assessment.ts#L479-L494)
- `recovery` 可承载 `missingRequirements` 与 `correctionTargetNodeCode`。已列出的恢复字段须与同案、当前版本和现场可达节点联验。后端 #97 已支持授权详情读取：当同案当前 `recovery.correctionTargetNodeCode` 指向已完成的 A1001，可尝试读取 A1001 详情，即使它没有出现在常规 `reachableNodes` 中。读到 200 只说明详情可读，仍须单独核实当前挂起恢复条件、获准内容及写入许可。当前合同未给通用的受众级冲突来源正文、草稿保存和通用纠正入口。节点状态、refs 或命令 200 均不足以证明已保存草稿、已完成评估或已有可读理解。 [恢复合同](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/packages/contracts/src/digital-use-assessment-schemas.ts#L60-L142) · [后端 #97](https://github.com/pyxm1618/xiaoshuyin/pull/97) · [授权详情读取](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/apps/server/api/src/services/digital-use-assessment.ts#L767-L810) · [补答写入守卫](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/apps/server/api/src/services/digital-use-node-response.ts#L145-L219)

- 已同步评估启动操作的错误结构包含 `SAFETY_HOLD_BLOCKED`。后端在同案现状为正式 SAFETY_HOLD 时触发该错误，映射 HTTP 409。此处凭当前有效且与本案绑定的正式错误或状态表达抢占，不能用任意 409 推定 Safety。迟到的优先事实通过 01003 的 BLOCKED 节点状态和 `01002_PRIORITY_ROUTE_STALE_AT_01003` 原因返回，是独立的分流恢复状态。 [启动判定](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/apps/server/api/src/services/digital-use-assessment.ts#L119-L133) · [错误结构](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/packages/contracts/src/digital-use-assessment-schemas.ts#L179-L190) · [状态映射](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/apps/server/api/src/plugins/error-handler.ts#L35-L47) · [迟到 F 的实际分流](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/apps/server/api/src/services/digital-use-node-semantics.ts#L522-L534)

[CONTRACT] GAP: T01 — Owner 职责及 W1/W2、R1 已关闭。FE-002 G02/G04/AC-17、J01、W3 合法陈述与 A1001 同源绑定、R2 正向入口/继续资格及可公开等待事实仍缺。不能以阶段、回执、代表节点推定资格。
[CONTRACT] GAP: T02 — A1001、01002、01003 的批准题面、选项、来源、适用范围、有效版本及逐节点提交/内容版本合同未齐。#164 OPEN，明确三题内容不可用；#185 亦未补齐。无内容或合法许可时保持不可用。
[CONTRACT] GAP: T03 — #97 限域 A1001 恢复已交付，不能重复要求；仍缺面向家长的获准缺项/冲突来源、适用纠正及当前写许可、真实回读/保存证明；#159、#179 仍 OPEN，按实际影响跟踪，不以通用孩子答复作为本家长范围必需能力。
[CONTRACT] GAP: T04 — 正常及优先分流按实际服务端事实，公开依据、真实可用支持与出口仍待对应能力。01004 冻结披露已存在，#185 尚未合入；是否将其正式决策写入与 A2003 后续采集纳入 FE-004 仍待范围裁决。01000 工具单独需专业批准；Safety 与优先分流分开。
[CONTRACT] GAP: T05 — FE-005 同案、正式 PRESENT 且当前受众获准交接的责任边界已确认；仍缺目标环境下真实可见 current、同源入口许可及隐私/来源/版本证据。#179 待合入及影响复核。确定性 PRESENT 不以 AI streaming 为前置；只在正式范围依赖流式生成时跟踪该合同。

见 [上游变更请求](upstream-request.md) 的逐操作证据与待决事项。 [后端 #159](https://github.com/pyxm1618/xiaoshuyin/pull/159) · [后端 #164](https://github.com/pyxm1618/xiaoshuyin/pull/164) · [后端 #179](https://github.com/pyxm1618/xiaoshuyin/pull/179) · [后端 #185](https://github.com/pyxm1618/xiaoshuyin/pull/185) · [FE-003 交接](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/33)

## Scope

| 编号 | 产品行为与追溯 |
| --- | --- |
| FR-01 进入与首次表达 | FE-003 只读，获准无案只交开始意图；已有主案只交最小获准定位；FE-004 重新核验身份/家庭/用途/主案/目标 Person/可操作事实。失败、不完整、歧义、无权、过期不是无案。获准 Pre-Case 接住已知数字使用困扰与尚不知道两种表达，不要求先诊断；仅有限澄清 V1 数字使用范围，未知保持未知，不自行分诊或开放泛心理咨询。采集须有真实用途和受众许可，未明确提交不落库，不默认持久化敏感文字。开页/返回/回访/刷新/重查零业务写。普通开始由家长明确操作，W1 START_PRIMARY 的 201 新建、200 承接；并发败方不自动搬运旧表达、不创建候选。W2 仅主动正式提交且绑定合法当前案、真实身份/家庭/来源/版本。W1/W2 不等于启动资格；W3 正式资格及目标明确且家长主动开始后才启动，首节点仅用服务器返回；已启动则重读同案和当前许可。详见下节。U05、总产品 §5、V1 §2.1、FE-IA §22.1、FE-SCREENS §6/7、M1。 |
| FR-02 逐步了解 | 一个当前主题，家长明白它要帮忙澄清什么。经授权且能追溯的既有表达可以先复述，请家长核对，减少重复提问。设备范围、用途、分用途时长、生活功能影响分别记录。用途分开看学习/查资料/作业、必要联系和娱乐/游戏/视频/社交；记录最近两周分用途平均每日时长。生活影响保留睡眠、学习或必要事务、现实活动挤占等获准维度。总时长和年龄适用的历史档位仅能辅助，6 岁没有统一入场门槛。按真实表述区分本人报告与家长转述，按获准字段区分已知、估计、不清楚及其它原始状态。01002 正式内容到位后最多两项，允许 A 同选另一项，暂时选到第三项时停止继续，由家长取消其中任一项；01003 为单选。只展示有正式来源和版本的内容及相应提交能力。V1-D01、产品 Integrated Triage §1、技术 §12.3B.1、M1。 |
| FR-03 动作与中断 | 清楚反馈服务端实际确认的记录；提交结果未知时先核实状态，重放同一业务命令沿用同一幂等键，版本改变则重读并请用户核对合法下一步。普通「回到进展」直接进入目的地，不附无关的提交提示。服务端确认已记录、本次从未提交、提交结果暂不能确认、内容不可用或权限不足分别呈现。只有确知本次未提交时才提示未提交内容的实际保存范围。提交结果暂不能确认时只给真实未知、重查和离开；回来先重读。重新进入先核实可见的上次情况及当前事实，由家长主动选择可用的继续、查看、等待或离开。无已证实进度时据实表达；无依据不得显示已保存草稿；本动作不写 Case PAUSE、WAIT、CLOSED 或主动退案。FE-INTERACTION §4、§20、M7。 |
| FR-04 信息不足 | 服务端 INSUFFICIENT 提供当前获准可见的缺失事实及实际可达补充/纠正路径。目标缺失或失效时可返回或重查。未知、缺失、未采集、拒答各保留其真实状态；A2001/A2002 只能是已经成立的结果，此处不能充当恢复页面。当前恢复目标为已完成 A1001 时按同案 recovery 读节点详情，不以是否列在常规 reachableNodes 作决定。具备题面和写入许可才展示直接补缺项的入口，家长只需核对该项。读到详情但仍无写入许可时，起点和目标均说明现时只可核对，提供重查或返回。V1-D02、技术 §12.3B.2、§12.5 Phase 2 D8、§28.11。 |
| FR-05 事实冲突 | 服务端因相互矛盾、不兼容等路由证据得出 BLOCKED 时保留获准可见的来源与各自的现有陈述。有正式纠正动作才提供核对。无法公开细节时使用中性反馈。区分证据冲突、普通写入版本冲突及暂时读取失败；不得自动选边、补值或合并。合法纠正后读取新的 authoritative snapshot 和真实分流，保留历史与来源。V1-D02、技术 §12.3A、§12.3B.2。 |
| FR-06 分流与安全 | 只呈现服务端已成立的 A2001、A2002、A2003 或 01005/01006，保留各自事实和合法出口。初始 A2001/A2002 后，只有当前服务端已开放该路径、家长明确想继续同一设备使用问题，且服务端接受该选择，才可以去 A2003。保留初始分流和后续用户选择各自的记录；无授权动作时只显示实际出口。后续用户选择不能用于 INSUFFICIENT 补答。初始 A2003 是当前使用影响的分流，A2003 另有家长期待、理由、试过的方法、效果和困难；若 Owner 决定该后续节点在本 Slice，须按真实内容和 phase 承接，A200401 仅作记录标记。01005/01006 是优先分流，服务端按当前有效 01002 F 优先，已有双 F 时保留两份证据且只走 01005。两条优先分流的「回到首页」、A2001/A2002 选择了解其他内容、A1000 的返回及 01004 的拒绝后返回，均进入「首页」的 Home / Now 当前投影。顶栏和页面动作去同一目的地。回首页是导航，不新增结案、等待、暂停、安全或撤回事件；其它场景必须有真实已批准入口才能打开。普通中断和「回到进展」另按其实际导航。若抵达 01003 后服务端返回 `01002_PRIORITY_ROUTE_STALE_AT_01003` 的 BLOCKED，独立呈现「这一次还不能确认下一步」，允许只读重查或返回。只在服务端重新给出合法路由后呈现相应下一步，不从这条 BLOCKED 直接跳到 01005，也不冒充可见双来源矛盾。仅当前正式 Safety Authority（例如经生成合同确认的同案 `SAFETY_HOLD_BLOCKED`）可抢占为 Safety Priority，移除普通继续与奖励，面向家长仅呈现可公开事实。未获准原因不披露，不制造热线、转介、已解除或恢复入口；严重分流用低刺激表达及可用出口，未有支持、转介或连接事实时保留缺口。A2002 进一步评估若可达，且 Owner 批准 01004 决策写入归属后，01004 使用正式披露，拒绝由正式流程结束该分支并回首页，无 01000 跳转或测评完成；01000 无批准工具时如实不可用。V1-D02–04、技术 §12.3A、§12.3B.5、§12.5A、FE-IA §18.1/18.3、FE-SCREENS §12。 |
| FR-07 完成与交接 | 提交回执、分流完成、当前问题理解可看、家长确认和现实改善分别呈现。服务端提供同案当前问题理解已就绪且明确允许本受众进入时给出「看看目前的理解」。交接只携带同一个 Case 的标识，FE-005 独立读取 `getCurrentProblemFormulation`。FE-005 只呈现同案、当前授权可见、非空的具体版本，并按当前状态与授权决定动作。200/null、读取失败、待核对、受众变化或无权各按真实结果及合法出口承接。U05/U06、技术 §28.11、FE-SCREENS §7。 |
| FR-08 体验返修 | 「一屏堆满题目」一票返修，包括用滚动列表持续堆叠多个当前主题；「得分、闯关催人答完」一票返修，包括分数、进度百分比、连胜、补做债务、倒计时式压力或带损失的离开。通过接住真实困扰、一段可观察的回应和可放下 App 的闭合来表达节奏与连续性。M1、M7、Assessment 交互约束、Step 1 §23、Step 3 §1A。 |

## Pre-Case 与正式开始合同（FR-01 / FR-03）

各独立业务意图用各自幂等键。恢复只复用同一原意图/原键/原 payload，当前身份、Family、Case/版本、授权及请求世代仍有效；不把历史回执当权限。这是验收事实而非客户端领域状态机。

| 事实/动作 | 可观察行为及约束 |
| --- | --- |
| 获准 Pre-Case | FE-003 只交主动开始 intent；FE-004 重读身份、家庭、完整获准 Case 列表。无案不传假 caseId/节点/targetPersonId；G02/G04 未满足时只呈现边界，不采集、不写。两类困扰均接住，未知不强制分流，允许离开。 |
| W1 普通开始 | 用户明确操作后 POST /api/v1/cases，严格 `{"mode":"START_PRIMARY"}`，必填 Idempotency-Key。201 是该意图创建主案；200 承接既有获准主案；旧空体保留显式候选，普通开始禁止使用。不同键竞争败方零新增候选/建案事件/建案业务审计。 |
| W1 未知/败方 | 超时先重读当前授权事实，原意图仍合法时原键原请求受控恢复，不因页面恢复自动写。同键主案变更 409 无案标识，重查；同键换模式冲突。只有服务端证明同账户/Family/Case 的 W1 201 才可延续建案前表达；200 或仍不能确认时重查真实案，由家长看到实际案并再次明确提交后才可 CASE_SCOPED。不自动转写旧表达。 |
| W2 首份陈述 | POST /api/v1/cases/{id}/messages 严格 `{mode:"INITIAL_PROBLEM_STATEMENT",content,expectedCaseVersion,source,submission}`，独立 W2 Idempotency-Key。source 为 SELF_STATEMENT 或 RELAYED_BY_SUBMITTER（真实提交者仍为家长）；submission 为 `{kind:"W1_CREATED",startIdempotencyKey}` 或 `{kind:"CASE_SCOPED"}`。服务器绑定真实 actor/Person、Family、OPEN/INTAKE 当前主案、Case 版本和 Case 管理用途；每案至多一份，201 仅确认 `{id,caseId,recordedAt}`。 |
| W2 未知/失败 | GET /api/v1/cases/{id}/messages/initial-statement-receipt 携原 W2 Idempotency-Key，只读返回 200，receipt 为 CaseMessageResponse 或 null。null 仅表示当前未确认匹配回执，不证明未写或无案；存储错误另处理。合法原意图/键/payload 与上下文仍有效且用户主动恢复才可重放，不换键盲发。INITIAL_STATEMENT_RECHECK_REQUIRED 重查；INITIAL_STATEMENT_START_NOT_CREATED 不自动降级；INITIAL_STATEMENT_ALREADY_RECORDED 不新增第二份；IDEMPOTENCY_PAYLOAD_MISMATCH 停止同键异内容。已建案但陈述未确认保留真实待核对状态，不重建或启动。 |
| W3 开始/继续 | startDigitalUseAssessment 需服务端认可合法陈述、当前目标 Person、Case 版本、权限/合规/Safety 及明确主动操作；W3 尚缺 W2 合法陈述与 A1001 同源绑定及正式错误/资格。返回 Scene 后只用服务端给出的获准首节点；已启动则只读核验。读到 200 或 W2 回执不等于写资格。R2 等待原因未公开时只陈述确知状态。 |
| 失效/离开 | 主体/会话/家庭/案/目标/版本/权限变化及迟到响应，清理旧受众投影与敏感临时输入，重读，不泄露旧案。无真实回读或保存证明只说不能确认；回访不自动重发 W1/W2/W3；导航不改变 Case、Safety 或 Consent。 |

来源：[Owner 两项决定](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/33#issuecomment-7267608570) · [W1/W2 正式交接](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/34#issuecomment-7272498311) · [生成类型](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/packages/generated/openapi.d.ts) · [当前 A1001 carrier](https://github.com/pyxm1618/xiaoshuyin/blob/d9c8e083c0bd4443af1297a48911551756b359f6/apps/server/api/src/services/digital-use-assessment.ts#L479-L494)。

## Non-goals

本候选包含获准 Pre-Case、普通主案承接/原子建案与首份陈述，不新增显式候选创建/主案切换界面，不接管 FE-002 的身份、家庭资料或 Consent 管理，也不接管 FE-003 首页/进展只读投影。范围不含合约、Goal、Intervention、Plan、正式退案命令、其它 Scene 上线、正式安全处理、转介服务、专业测评工具生产或 FE-005 的生成、纠正及确认。FE-004 如需纳入 A2003 的后续采集或 01004 的写入，由 Owner 确认其限界和依赖。家长端无客户端专业判断、先验路由或虚构批准。

## Bounded Step 4 Candidate

[首次困扰与主案候选](pre-case-candidate.html) 和 [评估后段候选](interaction-candidate.html) 均为 Phase A 离线评审稿。沿用暖白和低刺激绿色，以一次只处理一个当前主题的整页交互承接 FE-003 候选。评审切换器、预置条件和评审说明在家长画面之外。手机默认收起评审说明，家长可直接开始或离开。两稿只接受固定合成选项，任何展示都不保存、联网或写入。评估、分流、补答可写、确认回执与交接均由独立预置事实约束，未批准的专业题面保留抽象样例或不可用出口。

前置候选一开始让家长表达已知困扰或拿不准的线索。回应复述具体观察，并说明眼下要澄清什么。获准无案时，家长分别决定核对如何开始、开始处理和提交首份陈述；并发或承接时，先给实际获准案的最小定位，移除旧表达，再由家长核对、重新表达和主动提交。W1 未知先核对当前案，W2 未知可核对原回执或离开，回执为空或读取失败都保留未知。已确认陈述只给当前可用的出口。回访使用合成的获准只读结果区分上次、已知变化和此刻选择，撤权或切换后收起旧内容；未再次取得权限时不展示。未提交离开可提醒家长先留意具体发生的事，暂时放下原因。该提示属于情境观察，未把它设成任务、治疗建议或评估资格。

W3/R2 未确认时给进展和日后重查出口。未来 W3 主动开始与已启动后回读只可从独立评审场景进入，外层写明依赖正式合同、内容和许可，固定样例表现由服务端返回的获准首节点。W2 回执、Case 阶段、代表节点和读取结果无资格跳转链接。正向样例不证明 W3/R2、正式 A1001 题面或已启动的环境可用性。未模拟实时授权/专业判断、并发事务或同键合同的实际写入结果。

前置候选把 M1「你刚才提到」的回声卡和 M7「上次 / 变化 / 现在」的回访记录用暖绿色及来源标签联系起来，帮家长认出自己的话和回访时的变化。只有确知已记录才回应记录事实，撤权和 Safety 收起这条线索。候选用这组承接与回声表达 Signature Experience 的时间感，正式设计仍须观察家长是否能凭它认出连续性，并做适用的 Growth World 删除对照。此稿未展示独立成长世界、动效、声音或触觉方案，正式呈现由 Step 4 决定。

[前置关键画面](pre-case-screens.png) 来自当前前置 HTML（SHA-256 `50068c9ff222be7d987a4790e575125dee2c01ff8d17381310b5789d2e2ee05d`）。使用 Chrome 158.0.8127.37 实际操作离线页面，在 390 × 844 CSS px、2× 像素密度截取家长画面，合成 3 × 2 预览（2328 × 2440 px）。六屏为两类表达入口、拿不准后的回应、并发承接时核对当前案、首份陈述提交前核对、回执未证实及回访。疑问回应保留键盘焦点样式。PNG SHA-256 `dc962f3ef706aa3060f09a4b940a583349980af822d76f12fa51af66eebef9e7`。

[关键画面预览](key-screens.png) 取自本轮修改前的历史 HTML（提交 `70bb1e42d54a03dad03d6cd255d0f37e7d5e0e94`，SHA-256 `8ca5a04c4599bc0f04d7131fcc49f5b5cbc53d72c8f39f902d7e06ca484d6334`）。用桌面 Chrome 离线打开，在 390 × 844 CSS px、2× 像素密度下实际操作并截图家长界面，合成 3 × 2 预览（2332 × 2049 px）。六个画面为分用途时长选择、获准补答的缺项、来源冲突、情绪优先分流及同样时长的 A2001 / A2003 对照。PNG 原字节保留，只代表历史合成画面，不代表新入口、最新 HTML 的浏览器证据或正式视觉。正式视觉、体验和微信真机证据另按批准冻结稿取得。

评估后段候选的对应路径如下。

1. 进入和采集（FR-01/02）。页面先回应家长关于作息与数字使用的困扰，告诉家长现在准备了解哪个方面。用途概览介绍接下来分别核对的三类用途。每类用途提供固定估计、明确这两周没用设备做这件事，或不清楚。未选和不清楚分别保留，均不填成零。分用途用时与三项生活影响分别呈现。A1001 内部 Zod 为三类用途分别定义字段，接受明确报告的零值和 UNKNOWN。正式题面、来源投影及适用 N/A 以已获准内容和合同为准。情绪与家庭关系用抽象演示标记验证多选或单选。没有正式题面的停留画面独立可达。[后端 main 的 A1001 节点校验](https://github.com/pyxm1618/xiaoshuyin/blob/4962587eb481331d4efd5acac81eea7a01928656/apps/server/api/src/services/digital-use-node-semantics.ts#L80-L124)。
2. 完成及收束（FR-06/07）。可核实的一段确认为已记录，正式分流才有下一步。A2001/A2002/A2003 的小结依各自合法结果出现，允许结束本次使用。A2001/A2002 各有仅能按实际出口返回与可主动继续同一问题的评审样本。
3. 主动中断与恢复（FR-03）。「先到这里」后由家长在进展主动查看当前评估。同案和当前授权的预置回读分别呈现未发起提交且 A1001 当前可达、已确认记录、仍缺回执以及当前情况无法核实。明确没发起提交来自离开时已知事实。读不到回执仍保留未知。未提交样例须再次由家长主动选择，才到获准的设备范围，旧选择不恢复。最近读到的事实供本轮离开后再次回访，撤权、换主案或会话时收起旧记录和动作。
4. 信息不足（FR-04）。从同一「补充睡眠」动作重读当前目标。独立评审结果可进入该缺项的获准样例、仅核对、无权、版本失效或无可用目标。无权和无目标共用中性出口。版本失效时可重查当前情况或返回。已有答复无需重答，补答演示停在核对及当前状态重查。
5. 事实冲突（FR-05）。经授权的不同来源可供核对。没有可公开依据的 BLOCKED 单独呈现中性提示。普通写入版本 409 单独演示重读，依据原操作中的 Case 或节点版本拒绝。[后端 main 的版本核对](https://github.com/pyxm1618/xiaoshuyin/blob/4962587eb481331d4efd5acac81eea7a01928656/apps/server/api/src/services/digital-use-node-response.ts#L620-L655)。
6. 优先分流（FR-06）。只给真实可用的下步和退出，严肃页面降低视觉刺激。01005/01006 返回首页，按普通中断回进展可独立比较。正式安全暂停独立示范普通评估被抢占。另有迟到 F 的当前状态重查画面、01004 尚不可用和正式拒绝回执后的首页返回样本。
7. FE-005 交接（FR-07）。从获准同案交接主动打开，可分别查看 FE-005 读到具体当前版本、收到 200/null、读取失败、旧版本失效、当前授权或受众变化的预置。失败时可以对仍获准的同案重查或离开。失效时退回仍可见的小结或中性进展。小结使用回读后仍可见的事实，无旧入口。正向终点只标示 FE-005 边界，不展示真实理解正文或提交动作。[后端 main 的 current read](https://github.com/pyxm1618/xiaoshuyin/blob/4962587eb481331d4efd5acac81eea7a01928656/apps/server/api/src/routes/problem-formulations.ts#L119-L159)。

### 局部 Step 4 正式设计交接（本轮仅定义任务，未批准）

沿冻结 Step 1–3 的 Pre-Case supporting flow、Home/Progress 与 Full Focus Flow，不新增一级入口、领域状态或专业判断。可先用标注条件的合成状态交付可查看候选；缺正文或许可的变体只定义状态，不虚构专业题面或去向。正式设计负责人自主决定视觉、布局、动效、声音与交互手段；不强制沿用旧候选的外观。

| 设计任务 | 必须覆盖的状态、结果与追溯 |
| --- | --- |
| D01 首次困扰与 Pre-Case | 已知数字使用/未知两类表达，家长自然说出困扰，感知真实回应、理解正在澄清什么；V1 边界、权限未明/不可采集、未知/暂离，无假 Case/节点。M1；FR-01/08，AC-01/09。前置候选合成覆盖两类表达、核对边界和离开。正式开放、授权、范围判断和家长观察待验。 |
| D02 主案与首次陈述 | 既有/无案获准、W1 201/200、败方、W1 未知、主案变化；再次明确提交、W2 来源/版本、确认/未知/重复/撤权；W3 未就绪/合法开始/已启动重读。不自动搬运旧表达。FR-01/03，AC-09/10/11。前置候选合成覆盖 W1 200/201、并发与未知、W2 主动提交及原键回执分支、权限/版本变化和 W3 不可用。W3 两种正向画面为独立未来预置。实际并发、写入、同键原样恢复、资格及同源待真实环境取证。 |
| D03 渐进评估 | A1001 设备/用途/时长/影响，01002/01003 合法选择；单一当前主题，复用获准已有事实、估计/不确定/暂不答，家长理解为何提问，不做问卷堆叠。FR-02/08，AC-02/08。旧稿仅合成样本。 |
| D04 信息不足 | 真实缺项、定向可写补充/只可核对/目标失效，回读新服务端结果、不重答已知项。FR-04，AC-05。后段候选由原补答动作分别进入当前可补、只读、无权、过期与无可用目标的离线预置，只有获准样例显示补答。 |
| D05 事实冲突 | 获准多来源与中性不可公开状态，合法纠正、版本冲突、迟到优先事实分开，不选边、不伪造可写。FR-05/06，AC-05/06。后段候选分别提供两条可见来源、无可公开来源的 BLOCKED、普通版本 409 及迟到 F 的预置。 |
| D06 正常/优先分流 | A2001/2/3 真实小结和合法出口、01005/01006、同时间不同现实影响；只消费服务端事实，无支持如实表达，回首页/进展区分。01004、A2003 后续采集为待范围裁决变体。FR-06，AC-03/06。离线后段保留同一时长与不同影响的对照，以及首页和进展各自的出口。 |
| D07 中断/恢复 | 从未提交、已确认、未知、网络失败、等待原因未公开、旧上下文/撤权；M7 上次/变化/当前/下一步或无需继续，无自动写、任务债。FR-03/08，AC-04/08/10。前置和后段候选可从进展主动查看。后段分别展示未发起提交且可自主回到当前获准 A1001、已确认、仍未知、读取失败，以及撤权或换会话后丢弃迟到结果并停在中性进展。迟到结果和读取失败为离线交互预置。实际请求竞态和等待安排仍需真实证据。 |
| D08 内容/权限/Safety | 无权、防枚举、真实未知、内容未批准、正式 Safety 抢占与普通 409 区分；低刺激、隐私与权利中立，禁止庆祝、虚构支持/解除。FR-01/04/06，AC-01/05/06/11。前置候选覆盖未开、授权未知和无权。后段补答无权与无可用目标共用中性画面和出口。普通版本 409、迟到 F、正式 Safety 各有可点预置。实际防枚举、当前权限与正式 Safety 信号待联验。 |
| D09 结束与 FE-005 | 已记录不等于分流、理解可看不等于已确认或改善；真实 PRESENT 且当前许可才给同案入口，FE-005 重读；未形成/空/不可读/失效/撤权及合法返回。FR-07/08，AC-07/08。后段候选可从同案交接主动打开，依独立只读预置走到 FE-005 边界、空值、同案重查、仍获准的小结或中性进展。接口和权限联验尚待取证。[FE-005 同案接收合同](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/6221149489e49d1da5123d9b0027a14f3acd0c61/specs/005-fe-current-understanding/handoff.md#L13)。 |

**独立验收**：M1/M7 直接适用，FE-004 不代替 FE-005 的 M2 正式理解确认。观察家长能否用自己的话复述困扰、为什么问、已知/未知、合法下一步或可以放下 App、回访连续性。五维 Clarity / Continuity / Emotional Response / Distinctiveness / Reality Orientation 成组成立；堆题或积分/闯关催答一票返修。核心旅程保留 Signature Experience、真实正反馈、节奏/闭合/连续感；Growth World 在适用核心体验有实际贡献，删除测试只测时间、连续、闭合或情绪价值，不靠它承载业务或导航。Motion/Sound/Haptics 由设计决定，严重/隐私/Safety 低刺激。Correctness Gate 与 Experience Quality Gate 独立，任一失败不得 Overall PASS，不以文字正确或装饰替代体验。覆盖窄屏、触控、返回、真实限制及可访问性。

**交付**：在原 #34 回传可查看的设计候选、D01–D09 覆盖与未覆盖、Authority/内容/合同前置、两 Gate 各自评审证据及待决。Owner/上游正式批准后提供真实文件路径、Source Commit SHA、批准链接；按独立 Registry 准入、同步、影响评估导入。未获正式批准不称冻结，不因局部后端缺口停止可独立设计准备。

## Acceptance Scenarios

| 场景 | 可观察通过条件 |
| --- | --- |
| AC-01 → FR-01 | 未确认当前主案（区别已确认无案的获准 Pre-Case）、同意、目标或有效节点，过期、无权、已结束、等待、安全阻断或迟到响应时逐项验开页/返回/重查零业务写入；前端不恢复旧入口。只在当前已核验、家长主动且职责已批准后允许写入；空案缺正式陈述不得启动。 |
| AC-02 → FR-02/08 | 在真实内容批准后，让家长从困扰和「还拿不准」两种案例进入，用自己的话说出系统正想澄清什么，验证已有且可见的事实先被核对。按同一时段录入设备、各类用途、各用途时长和三项生活影响；服务端取证逐项字段和来源。用有数值估计、无可用值的 UNKNOWN、拒答、家长转述分别对照；检查空值不转成 0 或已知，家长转述不归为孩子本人报告。单验 01002 的 A+另一项、三项时暂停继续并允许家长取消任一项、保留刚点的第三项、01003 单选。 |
| AC-03 → FR-02/04/05/06 | 同一个观察窗口与相同用途分项时长，样本甲两项优先分流已排除、所有必需影响明确无且 clean 证据齐，应走服务端 A2001；样本乙只改变一项经认可的直接睡眠影响，应走 A2003。只有相同时长而无有效影响/优先证据应为 INSUFFICIENT。再验明确无影响且有非严重其它需求，或只剩获准语义下的其它需求未明，为 A2002；有独立正向影响并存非严重其它需求为 A2003，保留其它需求来源。改变总时长/档位本身不切换路线。对已成立的 A2001 与 A2002 分别验证可继续及不可继续：没有许可、没有家长明确选择或服务端拒绝时不进入 A2003；获准且接受后核对初始分流与新选择均保留。INSUFFICIENT 始终只走合法补答。取证为真实后端返回与所展示页面。 |
| AC-04 → FR-03/08 | 首次答复从未提交、已确认提交、超时结果未知和权限/内容不可用各按对应出口返回，检查普通返回进展和 A2001 的返回首页均不带「未提交」提示；模拟后台重开、切换家庭/身份、撤回、离线和另一会话修改。无离开写入；结果未知仅提示暂不能确认，允许重查和离开，重开先读当前状态；两次相同请求、响应迟到、并发或旧版本不可重复写或从旧状态跳转。回访家长能指出上次在哪里、能确定的变化和此刻可行操作，自主结束；无惩罚、债务或强迫原样继续。 |
| AC-05 → FR-04/05 | 将 route-driving 证据分别设为 missing/UNKNOWN 无值和已存在的相互矛盾事实。前者只进入 INSUFFICIENT，显示获准缺项与真实目标；后者只进入 BLOCKED，保留原来源且不自动选边。以已完成 A1001 缺席常规 reachableNodes、当前 recovery 明确指向 A1001 为例，核对有授权时详情可读；单凭 200 只给核对、重查或返回，核对起点与目标保持一致。实际确认可写且内容获准时，只补该项；其他既有答复不需重填。核对纠正不存在/无权/版本过期均不提供写入。若获准纠正，新的 server snapshot 决定结果；冲突证据与历史可追溯。另验同一影响维度有冲突且另一个独立维度有效有影响时，服务端仍可得 A2003；优先证据冲突依正式门禁阻断。 |
| AC-06 → FR-06 | 两条 priority 分别测试。有效的 01002 F 先于家庭冲突分流；两者同时有效时仅显示 01005 正当分流且保留 01003 数据；01002 明确非 F、有效 01003 F 时才显示 01006。注入 01003 上旧/迟到的 01002F，按实际 `01002_PRIORITY_ROUTE_STALE_AT_01003` 显示暂无法确认并允许只读重查或返回，确认不跳去 01005，且不显示另一状态才有的双来源记录。分别核对 01005/01006 顶栏、正文和页面按钮均指向首页。A2001/A2002 了解其他内容、获准 A1000 返回和已获准归属的 01004 正式拒绝后的返回也须到首页；若 01004 决策纳入本 Slice，验证拒绝结束分支且无 01000 跳转或测评结果；否则记录实际负责线及本 Slice 合法交接出口。验证首页导航无业务写入、无未经授权的其它场景，普通中断仍可独立回进展。分别注入生成合同支持的当前 `SAFETY_HOLD_BLOCKED` 与普通 409，只有已核实的正式安全事实抢占，检查普通继续、奖励、未获准原因、虚构热线、转介与解除操作均不可见。另验无正式连接、01004 未取得披露／授权及 01000 未批准工具，家长能说出真实可用的出口。 |
| AC-07 → FR-06/07 | 完成一段后复核实际回执；若理解尚无版本、不可读、旧版本或 Case/权限变化，无法进入 FE-005。只有同一当前主案、获准可读当前理解且存在正向入口许可时，家长可自主交接或离开。检查交接仅含同案标识，FE-005 重读时遇 200/null、失败、受众切换或版本失效均按真实结果停止旧展示。显示应能让家长说清「目前记录了什么」和「下一步是查看理解」。 |
| AC-08 → FR-02/03/08 | 窄屏和目标真机评审整个评估及返回。375×812 上正式设计候选的初始家长主操作须在首屏可见（历史 HTML 的首屏结果不作为本轮证据），状态选择可用键盘和触屏，逐题各次只出现当前主题；出现一屏堆满题目或得分、闯关催人答完任一项，Experience Quality Gate FAIL。分别记录 M1 被理解和 M7 连续性，覆盖适用五维、现实导向和严肃出口。任何一项明显失败单独阻断体验 PASS。 |
| AC-09 → FR-01/08 | FE-003 只交开始 intent 或最小同案定位；两类家长均能表达/离开，不被迫诊断。授权完整列表确认无案才显示无案；无权/超时/歧义不转为空，无案无假 ID。主动 W1 START_PRIMARY；不同键并发最多一主案、败方零候选/建案事件/建案业务审计/消息；200 不自动转入旧表达，201 服务器核验后才允许延续；旧显式候选回归保持。 |
| AC-10 → FR-01/03/08 | W1 结果丢失、同键重放/异模式、主案变化；W2 验 W1_CREATED 合法/伪造/200、CASE_SCOPED 再次明确提交，真实 actor/Family/Case/版本/用途、本人/转述。W2 201 仅确认陈述。超时 receipt 有值/null/错误、同键异 payload、重复首份、撤权/旧会话、版本冲突；零重复消息、不自动写到另一案/启动。原意图仍合法且用户主动才恢复原键；建案无陈述可真实停留/返回。 |
| AC-11 → FR-01/03/06 | 空案、非法/未知首陈述、目标未知/不适用、无权、合规/Safety、非主案、旧版本拒绝启动；W3 交付后验合法 W2 carrier 与 A1001 inputRefs 同源，主动启动一次，服务端返回首节点。开页/刷新/重查/已启动恢复零写；R2 只消费已授权等待事实。W1/W2 回执、phase、currentNode、可读节点不代替资格。 |

## Acceptance Evidence

在后段整改前，用桌面 Chrome 158.0.8127.37 离线走查当时两份 HTML，493 项断言全部通过。前置源 SHA-256 `50068c9ff222be7d987a4790e575125dee2c01ff8d17381310b5789d2e2ee05d`，后段源 SHA-256 `30177857687243e4d3b26650c2f06f0d56cd4f10f971ceb44debfb3a705658c7`。在 320 × 568、375 × 667、375 × 812、390 × 844、1250 × 900 CSS px 实测初始主要操作完整在首屏、触区 ≥44 CSS px、无横向页面溢出，前置两个表达选项均完整可点。用键盘及触屏操作关键家长路径，查到零外部请求、页面异常和前置浏览器存储。对同一版本前置稿另执行 832 项相邻动作与页面异常断言，全部通过。以实际坐标在上述五种尺寸及 430 × 932 验证鼠标同点双击，在五个手机尺寸验证连续同点触碰，在最窄和桌面尺寸验证连续按键。逐步验证两类表达、既有／并发承接、W1 未知、W2 回执成功／空／读取失败，以及未来 W3 开始和已启动回访。重复动作只完成第一次页面操作，新位置的独立点击或明确的新键盘操作才进入下一步。未来 W3 回访须先到准备页，由家长另行主动操作才显示首节点样例。W1/W2 失败样本只给重查或离开。评估后段另核对 A2002 两种样例回首页、11 个活跃采集与补答顶栏离开评估、演示结束回进展、01002 保留第三项并由家长决定取消一项、01003 单选、补答读写区分、Safety、迟到 F 重查及 FE-005 可用/不可用去向。

后段整改后，以 [后段交互候选](interaction-candidate.html) SHA-256 `91e6e903088fd05b834227d39fa05df9c83113ec0caf6dc16ece6e1598689a14` 在 Chrome 158.0.8127.37 通过 Playwright 离线执行 3,917 项断言。以 320 × 568、375 × 667、375 × 812、390 × 844、1250 × 900 CSS px 各走键盘与触点环境，首屏开始动作可见、关键触区不少于 44 CSS px、打开评审预置和浏览家长画面均无横向溢出。五个尺寸用实际坐标双击，四个手机尺寸同点连续触碰，键盘重复按键分别检查。一次激活不会越到相邻动作或选中下一题。此次离线操作观测到零后续网络请求、浏览器存储和页面异常。

离线复查可在「切换评审场景」选择起点，再从同一面板的三组「下次读取」独立选结果并回家长画面点击。回访检查未发起提交、已确认、结果未知、读失败及撤权或换会话的预置。此次还走查了从未知读到回执后，再次回访仍显示已确认的路径。补答由同一操作核对可写、只读、无权、失效和无目标，验证没有遗留选择。FE-005 逐项核对同案正向边界、200/null、读取失败后重查、旧版本及权限变化，返回后无旧入口。并验证分用途估计、明确未使用和未知，01002 与 01003 的选择约束，两种 01005/01006 的首页出口，A2001/2/3 对照、无公开来源的 BLOCKED、普通 409、迟到 F 及正式 Safety。此次使用的是离线预置，真实 API、授权和竞态仍需联验。

设计走查记录（合成浏览器画面及实际动作）

- **Clarity**。320 × 568 的首次页上，两种表达及离开入口都可触及。在拿不准样本看到「原因先留着」，此刻只需要从已观察到的情况说起。确认提交从 W1 开始动作分开。
- **Continuity**。实际操作「先到这里 → 进展 → 查看当前情况」，分别看到无未提交内容、已建立主案可重新核对、陈述结果未知可重查以及已记录的「上次 / 变化 / 现在」。并发及受众变化预置均撤下前一份表达。
- **Emotional Response**。已知与拿不准各自得到具体复述。退出不附失败、补做或计分，Safety／无权画面收起暖绿色回声卡。
- **Distinctiveness**。回声卡让家长先见到自己的原话，回访记录将已确认的变化放在同一线索中。实际走查确认两种画面可区分，正式的情绪感受和 Growth World 贡献仍需家长观察与删除对照。
- **Reality Orientation**。初次可以先留意具体发生了什么，不强求解释原因。回执不明可只读核对或放下，确认后也没有自动下一题、虚构等待时间或承诺改善。

合同、授权及真实读写以同版本隔离后端、合成家庭、批准内容和当前候选取证。附当次输入类别、请求结果、当前版本、实际节点、重复/并发/恢复及相关事件，禁止收集不必要的敏感答复。体验与视觉以正式冻结稿、家长的观察任务、目标真机录屏、截图和可达出口分别取证；必要时评估 Growth World 去除后真实体验价值，无需以装饰替代体验。Correctness Gate 与 Experience Quality Gate 独立判断。本 Phase A 未执行实际业务联调、家长观察、正式视觉或微信真机验收。

正式冻结前需落实 T01–T05 真正剩余的适用决定与合同或由 Owner 批准有据分期；不重开已关闭职责及 W1/W2/R1，由后端形成正式 Authority/合同并独立登记、同步及收敛影响。适用 Step 4 须先在上游批准。之后由 Plan AI 2 制定计划并提交 Audit 1，另有实际开发授权与限路径准入后才可实现；独立 Audit 2 审核当前精确候选。首次全链路依 FE-002 → FE-003 → FE-004 → FE-005 顺序验收。
