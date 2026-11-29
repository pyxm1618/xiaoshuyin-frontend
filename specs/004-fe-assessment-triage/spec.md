# Spec — FE-004 评估与分流

**Slice**: FE-004
**Kind**: BUSINESS
**Business Semantics**: CHANGED
**Status**: Draft · Phase A · 待澄清与冻结
**Step 4 Dependency**: REQUIRED — BOUNDED

从 FE-003 的当前问题进入获准的评估。让家长逐步说清设备使用及其现实影响，能停下来，回来时知道哪些情况已记录、现在可以做什么。评估向家长说明本次已能得出的分流和仍不确定的事项。团队须先确认正式入口、内容来源、恢复方式和体验稿，才能验收相应分支。

本候选基于前端 main `74c62e217420464d76284f121744236a712fb18c`。延续《V1前端交互与屏幕状态设计.draft.md》§5.2、§5.10 及 §6（SHA-256 `7bf903ebb402f85d77e0fb82469a3965d71b8c44c3e22436ccdf8850a2a86913`）中的渐进提问、估计和不清楚、回访连续性与真实回应。原稿的「从上次的位置继续，已答内容可改」由正式读取、当次授权和可达的纠正合同约束。FE-003 上游仍是 Draft，当前正向交接仍依赖 J01–J03。本次核对使用候选 `0acee359fbfb07b703da035060582838cf98ff7d`。 [FE-003 Draft #33](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/33) · [交接 FR-07](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/0acee359fbfb07b703da035060582838cf98ff7d/specs/003-fe-current-problem-journey-entry/spec.md#L108)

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

FE-004 交付 U05 的家长端评估、真实状态和分流呈现，以及向 U06 的受权交接。评估、分流、安全、授权和 Case 转换均由服务端负责。已生成的 API、服务端源码和已批准内容各证明各自范围。FE-004 向 FE-005 只传当前合法 viewer/session 世代下的同一个 Case 标识，受众和上下文改变后旧交接失效。若完整 U05 无法达成，由 Owner 明确批准分期、阻断分支及界面出口。U06 的理解、纠正、补充、异议和确认由 FE-005 验收。

## Backend and Contract Dependencies

前端基线的九份正式 Authority 文件与后端 main `dd1e3b8203903f485f7c6362e59d9736026d1f91` 对应 blob 一致。相比前次核对的 `e6c24f6776b41f201a83e03c047bf88e8c5da8c5`，本次相关的 11 份导入 Authority 与生成合同均无漂移。生成 OpenAPI 来自后端 `cb77a57b5cba035db5706621d10f1ab8da88d766`，JSON blob `be6a5f072de17c863b387e7364c31eb9f09a1ec5`，类型 blob `e626152321affc9ad012540af342ddb1fcfed9cc`，均与核对时后端 main 相同。下列是 CONTRACT-LISTED，业务集成与目标批准待验证。 [来源清单](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/.specify/contract-source.json) · [生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/cb77a57b5cba035db5706621d10f1ab8da88d766/packages/generated/openapi.json)

[CONTRACT] GET /api/v1/cases/{id}
[CONTRACT] POST /api/v1/cases/{id}/assessments
[CONTRACT] GET /api/v1/cases/{id}/scene
[CONTRACT] GET /api/v1/cases/{id}/scene/nodes/{nodeCode}
[CONTRACT] POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses
[CONTRACT] GET /api/v1/cases/{id}/problem-formulations/current

- `startDigitalUseAssessment` 要目标 Person、当前 Case 版本与幂等键。A1001 启动需正式可追溯的问题陈述。何时收集、写入归谁、可展示给谁仍随 J03 决定。GET 复核现有 Scene 或节点，不探测写资格。`currentNode` 是代表节点，须结合当前受众、权限、Case、目标、Scene、服务端可达事实及当次操作条件。`completeDigitalUseSceneNode` 还需节点 revision，生成合同的 `response` 为开放对象，确认可提交的结构须追到实际节点校验。 [生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/cb77a57b5cba035db5706621d10f1ab8da88d766/packages/generated/openapi.json) · [Zod](https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/packages/contracts/src/digital-use-assessment-schemas.ts#L102-L169) · [启动前置](https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/apps/server/api/src/services/digital-use-assessment.ts#L479-L494)
- `recovery` 可承载 `missingRequirements` 与 `correctionTargetNodeCode`。已列出的恢复字段须与同案、当前版本和现场可达节点联验。后端 #97 已支持授权详情读取：当同案当前 `recovery.correctionTargetNodeCode` 指向已完成的 A1001，可尝试读取 A1001 详情，即使它没有出现在常规 `reachableNodes` 中。读到 200 只说明详情可读，仍须单独核实当前挂起恢复条件、获准内容及写入许可。当前合同未给通用的受众级冲突来源正文、草稿保存和通用纠正入口。节点状态、refs 或命令 200 均不足以证明已保存草稿、已完成评估或已有可读理解。 [恢复合同](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/packages/contracts/src/digital-use-assessment-schemas.ts#L60-L142) · [后端 #97](https://github.com/pyxm1618/xiaoshuyin/pull/97) · [授权详情读取](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/apps/server/api/src/services/digital-use-assessment.ts#L767-L810) · [补答写入守卫](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/apps/server/api/src/services/digital-use-node-response.ts#L145-L219)

- 已同步评估启动操作的错误结构包含 `SAFETY_HOLD_BLOCKED`。后端在同案现状为正式 SAFETY_HOLD 时触发该错误，映射 HTTP 409。此处凭当前有效且与本案绑定的正式错误或状态表达抢占，不能用任意 409 推定 Safety。迟到的优先事实通过 01003 的 BLOCKED 节点状态和 `01002_PRIORITY_ROUTE_STALE_AT_01003` 原因返回，是独立的分流恢复状态。 [启动判定](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/apps/server/api/src/services/digital-use-assessment.ts#L119-L133) · [错误结构](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/packages/contracts/src/digital-use-assessment-schemas.ts#L179-L190) · [状态映射](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/apps/server/api/src/plugins/error-handler.ts#L35-L47) · [迟到 F 的实际分流](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/apps/server/api/src/services/digital-use-node-semantics.ts#L522-L534)

[CONTRACT] GAP: T01 — FE-003 J01–J03 和 FE-002 G02/G04 阻断正向入场。请确认服务开放、一般授权目的、适用主体、当前主案和目标 Person、开始或继续的资格及首份陈述责任；读取失败时保持边界。
[CONTRACT] GAP: T02 — 当前生成节点 GET 缺正式题面、选项、来源和版本。后端 #164 尚未合入，候选中的 A1001、01002、01003 也仍待专业批准及版本。缺任一权限或内容事实即停在可返回的不可用界面。
[CONTRACT] GAP: T03 — 确认同案可继续和矛盾更正的可见字段、合法操作、失效条件及保存范围。当前已列 INSUFFICIENT 恢复只消费实际返回的目标；BLOCKED 缺少面向当前查看者的普遍纠正保证。无草稿或无读取证明时，不显示「已保存」或精确原位置。后端 #159、#179 尚待正式合入和按需同步。
[CONTRACT] GAP: T04 — A1000 建议及优先分流/退出所需的支持信息和目标真实能力须由上游决定；未提供正式 Safety、Referral 或退出合同的部分保持受阻。01004 产品冻结披露已存在，当前节点 GET 无该 exact 正文、来源与版本的正式投影（候选 #185）；01000 具体工具须另有专业批准，适用法律与授权另验。
[CONTRACT] GAP: T05 — FE-005 交接需正式当前实例、获准可见版本与入口许可，并验证证据来源与适用目标和可见性。初始 A2003、phase、`downstream.available` 或局部 reason 均不能独自放行。列出的理解 GET 由 FE-005 用于重新核验，FE-004 不读取用于转发理解内容。只在正式范围要求 AI 生成时再依赖尚缺的流式合同，现有确定性服务端交接不以 AI 为前置。

见 [上游变更请求](upstream-request.md) 的逐操作证据与待决事项。 [后端 #159](https://github.com/pyxm1618/xiaoshuyin/pull/159) · [后端 #164](https://github.com/pyxm1618/xiaoshuyin/pull/164) · [后端 #179](https://github.com/pyxm1618/xiaoshuyin/pull/179) · [后端 #185](https://github.com/pyxm1618/xiaoshuyin/pull/185) · [FE-003 交接](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/33)

## Scope

| 编号 | 产品行为与追溯 |
| --- | --- |
| FR-01 进入 | 「首页」从 FE-003 当前主案打开；「进展」承接 Assessment/Triage 的全流程辅助界面。对已有主案只接受最小获准定位，重读确认当前身份、家庭、Case、目标、适用授权和可进入的步骤。进入、读取、返回和重查均无业务写入。尚未启动时，只有现行资格和职责明确、家长主动选择获准开始后才调用启动命令；成功后从服务端收到首个获准节点。已启动时，按服务端重新核实交接的节点定位和当前入口。无主案的 Pre-Case 开始意图不携带 Case 或节点假标识；若 Owner 将前置写入交给 FE-004，须另定获准范围，取得真实主案前停在 Pre-Case。公开权限错误按实际事实呈现。U05、FE-IA §22.1、FE-SCREENS §7。 |
| FR-02 逐步了解 | 一个当前主题，家长明白它要帮忙澄清什么。经授权且能追溯的既有表达可以先复述，请家长核对，减少重复提问。设备范围、用途、分用途时长、生活功能影响分别记录。用途分开看学习/查资料/作业、必要联系和娱乐/游戏/视频/社交；记录最近两周分用途平均每日时长。生活影响保留睡眠、学习或必要事务、现实活动挤占等获准维度。总时长和年龄适用的历史档位仅能辅助，6 岁没有统一入场门槛。按真实表述区分本人报告与家长转述，按获准字段区分已知、估计、不清楚及其它原始状态。01002 正式内容到位后最多两项，允许 A 同选另一项，暂时选到第三项时停止继续，由家长取消其中任一项；01003 为单选。只展示有正式来源和版本的内容及相应提交能力。V1-D01、产品 Integrated Triage §1、技术 §12.3B.1、M1。 |
| FR-03 动作与中断 | 清楚反馈服务端实际确认的记录；提交结果未知时先核实状态，重放同一业务命令沿用同一幂等键，版本改变则重读并请用户核对合法下一步。普通「回到进展」直接进入目的地，不附无关的提交提示。服务端确认已记录、本次从未提交、提交结果暂不能确认、内容不可用或权限不足分别呈现。只有确知本次未提交时才提示未提交内容的实际保存范围。提交结果暂不能确认时只给真实未知、重查和离开；回来先重读。重新进入先核实可见的上次情况及当前事实，由家长主动选择可用的继续、查看、等待或离开。无已证实进度时据实表达；无依据不得显示已保存草稿；本动作不写 Case PAUSE、WAIT、CLOSED 或主动退案。FE-INTERACTION §4、§20、M7。 |
| FR-04 信息不足 | 服务端 INSUFFICIENT 提供当前获准可见的缺失事实及实际可达补充/纠正路径。目标缺失或失效时可返回或重查。未知、缺失、未采集、拒答各保留其真实状态；A2001/A2002 只能是已经成立的结果，此处不能充当恢复页面。当前恢复目标为已完成 A1001 时按同案 recovery 读节点详情，不以是否列在常规 reachableNodes 作决定。具备题面和写入许可才展示直接补缺项的入口，家长只需核对该项。读到详情但仍无写入许可时，起点和目标均说明现时只可核对，提供重查或返回。V1-D02、技术 §12.3B.2、§12.5 Phase 2 D8、§28.11。 |
| FR-05 事实冲突 | 服务端因相互矛盾、不兼容等路由证据得出 BLOCKED 时保留获准可见的来源与各自的现有陈述。有正式纠正动作才提供核对。无法公开细节时使用中性反馈。区分证据冲突、普通写入版本冲突及暂时读取失败；不得自动选边、补值或合并。合法纠正后读取新的 authoritative snapshot 和真实分流，保留历史与来源。V1-D02、技术 §12.3A、§12.3B.2。 |
| FR-06 分流与安全 | 只呈现服务端已成立的 A2001、A2002、A2003 或 01005/01006，保留各自事实和合法出口。初始 A2001/A2002 后，只有当前服务端已开放该路径、家长明确想继续同一设备使用问题，且服务端接受该选择，才可以去 A2003。保留初始分流和后续用户选择各自的记录；无授权动作时只显示实际出口。后续用户选择不能用于 INSUFFICIENT 补答。初始 A2003 是当前使用影响的分流，A2003 另有家长期待、理由、试过的方法、效果和困难；若 Owner 决定该后续节点在本 Slice，须按真实内容和 phase 承接，A200401 仅作记录标记。01005/01006 是优先分流，服务端按当前有效 01002 F 优先，已有双 F 时保留两份证据且只走 01005。两条优先分流的「回到首页」、A2001/A2002 选择了解其他内容、A1000 的返回及 01004 的拒绝后返回，均进入「首页」的 Home / Now 当前投影。顶栏和页面动作去同一目的地。回首页是导航，不新增结案、等待、暂停、安全或撤回事件；其它场景必须有真实已批准入口才能打开。普通中断和「回到进展」另按其实际导航。若抵达 01003 后服务端返回 `01002_PRIORITY_ROUTE_STALE_AT_01003` 的 BLOCKED，独立呈现「这一次还不能确认下一步」，允许只读重查或返回。只在服务端重新给出合法路由后呈现相应下一步，不从这条 BLOCKED 直接跳到 01005，也不冒充可见双来源矛盾。仅当前正式 Safety Authority（例如经生成合同确认的同案 `SAFETY_HOLD_BLOCKED`）可抢占为 Safety Priority，移除普通继续与奖励，面向家长仅呈现可公开事实。未获准原因不披露，不制造热线、转介、已解除或恢复入口；严重分流用低刺激表达及可用出口，未有支持、转介或连接事实时保留缺口。A2002 进一步评估若可达，01004 使用正式披露，拒绝由正式流程结束该分支并回首页，无 01000 跳转或测评完成；01000 无批准工具时如实不可用。V1-D02–04、技术 §12.3A、§12.3B.5、§12.5A、FE-IA §18.1/18.3、FE-SCREENS §12。 |
| FR-07 完成与交接 | 提交回执、分流完成、当前问题理解可看、家长确认和现实改善分别呈现。服务端提供同案当前问题理解已就绪且明确允许本受众进入时给出「看看目前的理解」。交接只携带同一个 Case 的标识，FE-005 独立读取 `getCurrentProblemFormulation`。FE-005 只呈现同案、当前授权可见、非空的具体版本，并按当前状态与授权决定动作。200/null、读取失败、待核对、受众变化或无权各按真实结果及合法出口承接。U05/U06、技术 §28.11、FE-SCREENS §7。 |
| FR-08 体验返修 | 「一屏堆满题目」一票返修，包括用滚动列表持续堆叠多个当前主题；「得分、闯关催人答完」一票返修，包括分数、进度百分比、连胜、补做债务、倒计时式压力或带损失的离开。通过接住真实困扰、一段可观察的回应和可放下 App 的闭合来表达节奏与连续性。M1、M7、Assessment 交互约束、Step 1 §23、Step 3 §1A。 |

## Non-goals

本候选承接已获准的当前案，首次建案和第一份陈述写入职责由上游另行决定。范围不含合约、Goal、Intervention、Plan、正式退案命令、其它 Scene 上线、正式安全处理、转介服务、专业测评工具生产或 FE-005 的生成、纠正及确认。FE-004 如需纳入 A2003 的后续采集或 01004 的写入，由 Owner 确认其限界和依赖。家长端无客户端专业判断、先验路由或虚构批准。

## Bounded Step 4 Candidate

[交互评审稿](interaction-candidate.html) 可离线查看。构图、文案、切换和合成显示供上游审批讨论。采用与 FE-003 候选相接的暖白和低刺激绿色，保留「进展」的来源感，使用一段一个当前主题的整页辅助流程。评审切换器独立于家长画面。移动端评审切换器为默认收起的原生展开控件，初始家长主操作在首屏可见。逐项演示只接收固定合成控件选择，选择在当前页面临时显示；没有真实答复输入、持久化或发送。所有分流均是独立预设状态，逐题演示没有业务提交。有关完成、补充、纠正和交接的正向画面以外层评审条件明确标记。

[关键画面预览](key-screens.png) 取自上述 HTML（SHA-256 `8ca5a04c4599bc0f04d7131fcc49f5b5cbc53d72c8f39f902d7e06ca484d6334`）。用桌面 Chrome 离线打开，在 390 × 844 CSS px、2× 像素密度下实际操作并截图家长界面，合成 3 × 2 预览（2332 × 2049 px）。六个画面为分用途时长选择、获准补答的缺项、来源冲突、情绪优先分流及同样时长的 A2001 / A2003 对照。此图用于复核候选画面，正式视觉、体验和微信真机证据另按冻结稿取得。

1. 进入和采集（FR-01/02）。页面先回应家长关于作息与数字使用的困扰，告诉家长现在准备了解哪个方面。设备、用途、时长和现实影响在画面中有各自位置；分用途时长各演示固定估计与未知，生活影响逐个主题呈现；情绪与家庭关系仅用抽象演示标记验证多选或单选方式。没有正式题面的停留画面独立可达。
2. 完成及收束（FR-06/07）。可核实的一段确认为已记录，正式分流才有下一步。A2001/A2002/A2003 的小结依各自合法结果出现，允许结束本次使用。A2001/A2002 各有仅能按实际出口返回与可主动继续同一问题的评审样本。
3. 主动中断与恢复（FR-03）。保留「先到这里」；回访说明上次已记录什么、已经核实的变化、现在可选的动作。独立样本对照已确认提交、从未提交、提交结果暂不能确认、权限或内容不可用，以及无额外断言的普通返回。
4. 信息不足（FR-04）。可写时直接补充睡眠这一缺项，既有其他答复无需重答；只能读取时从起点说明只可核对，目标提供重查或返回。未有正式题面另有实际不可用的状态。
5. 事实冲突（FR-05）。经授权的不同来源可供核对；单靠现有状态码时用中性提示及实际出口。
6. 优先分流（FR-06）。只给真实可用的下步和退出，严肃页面降低视觉刺激。01005/01006 返回首页，按普通中断回进展可独立比较。正式安全暂停独立示范普通评估被抢占。另有迟到 F 的当前状态重查画面、01004 尚不可用和正式拒绝回执后的首页返回样本。
7. FE-005 交接（FR-07）。在同案当前版本及资格已核验的评审场景中演示可去查看当前理解；理解尚未就绪也有实际出口。

## Acceptance Scenarios

| 场景 | 可观察通过条件 |
| --- | --- |
| AC-01 → FR-01 | 缺当前主案、同意、目标或有效节点，过期、无权、已结束、等待、安全阻断或迟到响应时逐项验开页/返回/重查零业务写入；前端不恢复旧入口。只在当前已核验、家长主动且职责已批准后允许写入；空案缺正式陈述不得启动。 |
| AC-02 → FR-02/08 | 在真实内容批准后，让家长从困扰和「还拿不准」两种案例进入，用自己的话说出系统正想澄清什么，验证已有且可见的事实先被核对。按同一时段录入设备、各类用途、各用途时长和三项生活影响；服务端取证逐项字段和来源。用有数值估计、无可用值的 UNKNOWN、拒答、家长转述分别对照；检查空值不转成 0 或已知，家长转述不归为孩子本人报告。单验 01002 的 A+另一项、三项时暂停继续并允许家长取消任一项、保留刚点的第三项、01003 单选。 |
| AC-03 → FR-02/04/05/06 | 同一个观察窗口与相同用途分项时长，样本甲两项优先分流已排除、所有必需影响明确无且 clean 证据齐，应走服务端 A2001；样本乙只改变一项经认可的直接睡眠影响，应走 A2003。只有相同时长而无有效影响/优先证据应为 INSUFFICIENT。再验明确无影响且有非严重其它需求，或只剩获准语义下的其它需求未明，为 A2002；有独立正向影响并存非严重其它需求为 A2003，保留其它需求来源。改变总时长/档位本身不切换路线。对已成立的 A2001 与 A2002 分别验证可继续及不可继续：没有许可、没有家长明确选择或服务端拒绝时不进入 A2003；获准且接受后核对初始分流与新选择均保留。INSUFFICIENT 始终只走合法补答。取证为真实后端返回与所展示页面。 |
| AC-04 → FR-03/08 | 首次答复从未提交、已确认提交、超时结果未知和权限/内容不可用各按对应出口返回，检查普通返回进展和 A2001 的返回首页均不带「未提交」提示；模拟后台重开、切换家庭/身份、撤回、离线和另一会话修改。无离开写入；结果未知仅提示暂不能确认，允许重查和离开，重开先读当前状态；两次相同请求、响应迟到、并发或旧版本不可重复写或从旧状态跳转。回访家长能指出上次在哪里、能确定的变化和此刻可行操作，自主结束；无惩罚、债务或强迫原样继续。 |
| AC-05 → FR-04/05 | 将 route-driving 证据分别设为 missing/UNKNOWN 无值和已存在的相互矛盾事实。前者只进入 INSUFFICIENT，显示获准缺项与真实目标；后者只进入 BLOCKED，保留原来源且不自动选边。以已完成 A1001 缺席常规 reachableNodes、当前 recovery 明确指向 A1001 为例，核对有授权时详情可读；单凭 200 只给核对、重查或返回，核对起点与目标保持一致。实际确认可写且内容获准时，只补该项；其他既有答复不需重填。核对纠正不存在/无权/版本过期均不提供写入。若获准纠正，新的 server snapshot 决定结果；冲突证据与历史可追溯。另验同一影响维度有冲突且另一个独立维度有效有影响时，服务端仍可得 A2003；优先证据冲突依正式门禁阻断。 |
| AC-06 → FR-06 | 两条 priority 分别测试。有效的 01002 F 先于家庭冲突分流；两者同时有效时仅显示 01005 正当分流且保留 01003 数据；01002 明确非 F、有效 01003 F 时才显示 01006。注入 01003 上旧/迟到的 01002F，按实际 `01002_PRIORITY_ROUTE_STALE_AT_01003` 显示暂无法确认并允许只读重查或返回，确认不跳去 01005，且不显示另一状态才有的双来源记录。分别核对 01005/01006 顶栏、正文和页面按钮均指向首页。A2001/A2002 了解其他内容、获准 A1000 返回和 01004 正式拒绝后的返回也须到首页；01004 拒绝结束分支且无 01000 跳转或测评结果。验证首页导航无业务写入、无未经授权的其它场景，普通中断仍可独立回进展。分别注入生成合同支持的当前 `SAFETY_HOLD_BLOCKED` 与普通 409，只有已核实的正式安全事实抢占，检查普通继续、奖励、未获准原因、虚构热线、转介与解除操作均不可见。另验无正式连接、01004 未取得披露／授权及 01000 未批准工具，家长能说出真实可用的出口。 |
| AC-07 → FR-06/07 | 完成一段后复核实际回执；若理解尚无版本、不可读、旧版本或 Case/权限变化，无法进入 FE-005。只有同一当前主案、获准可读当前理解且存在正向入口许可时，家长可自主交接或离开。检查交接仅含同案标识，FE-005 重读时遇 200/null、失败、受众切换或版本失效均按真实结果停止旧展示。显示应能让家长说清「目前记录了什么」和「下一步是查看理解」。 |
| AC-08 → FR-02/03/08 | 窄屏和目标真机评审整个评估及返回。375×812 上静态稿初始家长主操作在首屏可见，状态选择可用键盘和触屏，逐题各次只出现当前主题；出现一屏堆满题目或得分、闯关催人答完任一项，Experience Quality Gate FAIL。分别记录 M1 被理解和 M7 连续性，覆盖适用五维、现实导向和严肃出口。任何一项明显失败单独阻断体验 PASS。 |

## Acceptance Evidence

合同、授权及真实读写以同版本隔离后端、合成家庭、批准内容和当前候选取证。附当次输入类别、请求结果、当前版本、实际节点、重复/并发/恢复及相关事件，禁止收集不必要的敏感答复。体验与视觉以正式冻结稿、家长的观察任务、目标真机录屏、截图和可达出口分别取证；必要时评估 Growth World 去除后真实体验价值，无需以装饰替代体验。Correctness Gate 与 Experience Quality Gate 独立判断。本 Phase A 未执行实际业务联调、家长观察、正式视觉或微信真机验收。

正式冻结前需 Owner 解决 T01–T05 的适用决定或批准明确分期，由后端形成正式 Authority/合同并独立登记、同步及收敛影响。适用 Step 4 须先在上游批准。之后由 Plan AI 2 制定计划并提交 Audit 1，另有实际开发授权与限路径准入后才可实现；独立 Audit 2 审核当前精确候选。首次全链路依 FE-002 → FE-003 → FE-004 → FE-005 顺序验收。
