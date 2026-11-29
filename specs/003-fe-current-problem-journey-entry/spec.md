# Spec — FE-003 当前问题入口与旅程重返

**Slice**: FE-003
**Kind**: BUSINESS
**Business Semantics**: CHANGED
**Status**: Draft · Phase A · 待澄清与冻结
**Step 4 Dependency**: REQUIRED — BOUNDED

候选前端基线为 `74c62e217420464d76284f121744236a712fb18c`。设计沿用已导入的冻结 Step 1–3，以及《FE-003-当前问题入口交互初稿.md》SHA-256 `6413d7d85ca3625760eb7d71a216b39586095272697bad9fddf4a6361ed536f6`。现行候选可供需求和设计审查。正式设计、业务准入、实现和验收均待各自条件成立。

## Upstream Traceability

[AUTH:PRODUCT] 5. 总入口与问题分诊
[AUTH:PRODUCT] 6. 一次只解决一个主要问题
[AUTH:PRODUCT] 9. 流程应严格，但交互不能机械
[AUTH:ARCHITECTURE] 3.3 Case 是长期问题对象，不是一次聊天
[AUTH:ARCHITECTURE] 18. API 契约与前端提效边界
[AUTH:ARCHITECTURE] 19A.1 Single Case Lifecycle Authority
[AUTH:V1-PRODUCT] U04
[AUTH:V1-PRODUCT] V1-C01
[AUTH:V1-PRODUCT] V1-C03
[AUTH:V1-PRODUCT] V1-C19
[AUTH:V1-PRODUCT] V1-C20
[AUTH:V1-PRODUCT] V1-C21
[AUTH:V1-PRODUCT] V1-C25
[AUTH:V1-PRODUCT] 1.3 V1 正式服务范围
[AUTH:V1-PRODUCT] 2.1 一个家庭当前只推进一个主要 Case
[AUTH:V1-TECHNICAL] 28.11 U01—U20 页面 / 任务验收合同
[AUTH:V1-TECHNICAL] Phase 1：Common Core 地基
[AUTH:V1-TECHNICAL] Phase 2：Digital Use Scene 忠实实现
[AUTH:V1-TECHNICAL] Phase 4：执行闭环
[AUTH:V1-TECHNICAL] Phase 5：长期资料、安全运营与权利
[AUTH:FE-DESIGN] 3. Non-Authority Boundary
[AUTH:FE-EXPERIENCE] 4. 整体体验人格
[AUTH:FE-EXPERIENCE] 6. Pre-Case Entry Principle
[AUTH:FE-EXPERIENCE] 7. 原则二：Current Focus，而不是每日任务
[AUTH:FE-EXPERIENCE] 15. 原则九：严肃场景边界
[AUTH:FE-EXPERIENCE] 16. Rights Neutrality Guard
[AUTH:FE-EXPERIENCE] 23. Step 1 Targeted Reconciliation
[AUTH:FE-IA] 5. Pre-Case / First Entry
[AUTH:FE-IA] 6. Parent Top-level IA
[AUTH:FE-IA] 7. Home / Now
[AUTH:FE-IA] 8. Progress / Journey
[AUTH:FE-IA] 18. Navigation / Flow Entry / Return
[AUTH:FE-INTERACTION] 3A.1 M1 — Initial Containment Contract
[AUTH:FE-INTERACTION] 3A.7 M7 — Positive Continuity Contract
[AUTH:FE-INTERACTION] 4. Recovery：四条正式规则
[AUTH:FE-INTERACTION] 10. Gameful Experience：嵌入，不独立成系统
[AUTH:FE-INTERACTION] 20. Return after interruption
[AUTH:FE-SCREENS] 1A. Step 3 Screen-level Experience Quality Gate
[AUTH:FE-SCREENS] 3. Home / Now
[AUTH:FE-SCREENS] 4. Progress / Journey
[AUTH:FE-SCREENS] 6. Pre-Case Entry
[AUTH:FE-SCREENS] 7.4 Meaningful Ending / Release Structural Requirement
[AUTH:FE-SCREENS] 13. WAIT / PAUSE / LOST_CONTACT / Maintenance / CLOSED
[AUTH:FE-SCREENS] 17. Anti-Ordinary-Product Red Lines
[AUTH:FE-DELIVERY] Slice 合同
[AUTH:FE-DELIVERY] 体验验收证据与独立判断
[AUTH:FE-INTEGRATION] U01–U20 后端依赖与合同缺口登记

产品 §1.3、§2.1 与 U04 约束服务范围、单一主问题与当前 Case 读取。技术 §28.11 规定阶段、当前节点、阻断及非理想状态。冻结 Step 1–3 约束入口、回访、关注层级与体验验收。Phase 4 / 5 仅对应上游可能需要提供的 Plan / Review、Safety / Referral、历史及授权事实。各阶段的流程本身按其正式 Slice 交付。

## Business Semantics Assessment

家长在经服务端核实其身份、当前家庭、受众及适用权限后进入当前问题情境。家长能区分可以开始、可以继续、应等待，以及暂无法确认；适用时理解先前进展、期间变化和现在可做的事。本候选按只读投影和交接设计。打开、返回、重查或刷新页面均为只读。首次建案及首份表达若包含正式写入，由上游与相邻 Slice 冻结其归属、用户操作和正式授权。产品支持一次推进一个主要 Case。候选问题留存及受允许的并行事项沿用上游事实，前端承担呈现与验收。

## Backend and Contract Dependencies

当前合同来自后端 `cb77a57b5cba035db5706621d10f1ab8da88d766`。OpenAPI blob `be6a5f072de17c863b387e7364c31eb9f09a1ec5`，SHA-256 `d834b9ca188a58e2dcf6d1fd95ae5ab8eb99a8bda1349311f2a7f6d66c023d7d`；生成类型 blob `e626152321affc9ad012540af342ddb1fcfed9cc`，SHA-256 `f51fc114aa04f7b039dcea3a38da1a08c438719f02c5ab2017805e477658ff25`。上游当次 main `e6c24f6776b41f201a83e03c047bf88e8c5da8c5` 的两个生成文件与九份导入 Authority blob 均匹配前端来源记录。下列操作为 CONTRACT-LISTED。目标部署、真实试验受众、业务联调和端到端验收均尚未验证。

[CONTRACT] GET /api/v1/service-entry
[CONTRACT] GET /api/v1/me
[CONTRACT] GET /api/v1/families/current
[CONTRACT] GET /api/v1/cases
[CONTRACT] GET /api/v1/cases/{id}
[CONTRACT] GET /api/v1/cases/{id}/scene
[CONTRACT] GET /api/v1/cases/{id}/scene/nodes/{nodeCode}
[CONTRACT] GET /api/v1/cases/{id}/problem-formulations/current

已验证同一位获准家长、当前家庭和适用授权时，使用现有 `GET /api/v1/cases` 在该上下文成功返回的全量列表。按 `primary=true` 且 `status!=CLOSED` 读取现有事实。零项表示当前无主要 Case，包括确实空列表、只有候选或只有已结案记录。恰好一项使用该当前主案，多于一项属于异常，停止继续和开始并重查。列表不完整、读取失败或会话、家庭、权限变化时，不能沿用这次判断。明确的 `CASE_ACCESS_DENIED` 按允许公开的权限障碍呈现。详情或 Scene 的 `CASE_NOT_FOUND` 可能同时覆盖不可见、不存在等情况，统一显示无法确认或访问。

Case 目前含 id、status、phase、primary、version 和时间，缺少正式问题名称。`updatedAt` 本身不足以说明上次进展、期间变化或家长做了什么。已有 `getCurrentProblemFormulation` 仅在同一个已确认主案、当前家长获准读取及呈现、Case 版本 `caseVersion` 和当前问题理解版本仍有效时，可复用服务端提供且获准显示的内容，呈现含来源、不确定性与真实状态的当前理解，例如 `PRESENTED`、`DISPUTED` 或 `NEEDS_REVIEW`。读取和显示限于获准的入口用途。任何候选表述均不自动成为主案名称或已确认事实。结果为空、过期、权限未知或版本无法对齐时，就不呈现该内容，也不据此判断主案为空。Scene 提供其范围内的节点、恢复及后续局部事实。现有创建命令不承载问题表达，服务端可在已有主案时创建候选案。当前只读范围不依赖创建或切换命令。[FE-002 FR-12](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/9a268c455e5df2985518a9624b514e11dd530ea0/specs/002-fe-first-entry-identity-family/spec.md#L176) · [FE-002 AC-17](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/9a268c455e5df2985518a9624b514e11dd530ea0/specs/002-fe-first-entry-identity-family/spec.md#L204) · [U04—U06 工程登记](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/c707f952ed8d4a5bfcec562d414c23145ec66bdd/Docs/frontend/engineering/前后端合同与集成规范.md#L38-L51) · [生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/cb77a57b5cba035db5706621d10f1ab8da88d766/packages/generated/openapi.json)

[CONTRACT] GAP: J01 — FE-002 正向交接依赖 G02/G04。当前服务开放与一般入口授权均为 UNAVAILABLE；最小 Family/Person、当前受众、适用用途和授权，以及 FE-003 接收资格的正式事实未齐。产品入口不可据此前移至开放或采集分支。
[CONTRACT] GAP: J02 — 需要补齐可识别且获准显示的当前问题语境、界面可公开的阻断和安全事实，以及回访所需的可见前次事实和变化。局部 Case、Scene 和问题理解字段只用于它们能证明的内容。当前主案存在与否继续以已授权全量列表判定，回访内容缺口保持阻断。
[CONTRACT] GAP: J03 — 正式开案资格与入口职责、首份问题表达的用途和获准去向，以及允许继续或等待的条件需明确。仅当上游和 Owner 明确分派写入时，新增受控的写入范围及冲突恢复验收。有效 Scene 节点也须具备当前 viewer、节点及相应阻断事实。禁止先造案再补资格或根据 phase / 节点自行选择下一业务动作；正向开始及继续分支阻断。

Owner 需确认目标环境、受众和授权，促成上游提供可核实的当前主案投影及后续准入，决定已知数字设备困扰与尚不知道两类情境的支持范围，并确认首次表达、建案和 FE-004 之间的明确归属。参阅 [J01–J03 的上游合同证据与决定请求](upstream-request.md)。

上游决定和生成合同须经独立同步与影响评估。相关 Step 4 的批准冻结、Registry 准入和导入独立完成。正式冻结前由 Owner 明确本期是否完整覆盖 U04，或另行批准有据的分期和范围。完整 U04 的受阻事实据实保留。

## Scope

| 编号 | 产品行为 | 初稿对应 |
| --- | --- | --- |
| FR-01 | 进入、重开、重新认证或切换家庭时，以实时可核实的授权和归属判断入口。身份、家庭、开放、适用授权或交接未确认时，由 FE-002 承接公开原因及其实际可用的返回或重查。上下文改变后清理失效显示，旧响应不得恢复资料、资格或导航。 | 9、17 行 |
| FR-02 | 初次或任一次确认无当前主要问题时，家长先看清本期只支持数字设备使用，并能识别大致知道困扰与尚不知道的适用入口。服务明确允许时提供一个自主开始入口，明确此时正在帮助澄清什么。保留未知及事实边界。页面打开、返回、浏览和读取重试，FE-003 客户端均不发业务写请求、不创建 Case。家长主动点击已获准入口时交接给正式负责流程。 | 7 行 |
| FR-03 | 已有获准查看的当前问题时，在「首页」用服务端明确提供且获准显示的现实问题表述、可见阶段和一个主焦点帮助家长重新进入。以正式当前事实说明先前到哪里、其后发生什么和现在怎样；可确认的继续、等待、重新决定及无需新动作如实呈现。有正式事实支持一条主要操作时，将其作为主操作，其他合法入口仍可达。多条路径均合法且没有足够事实判断应优先哪条时，以当前真实信息作为主焦点，保留所有已授权入口；由家长自行选择已授权路径或重新核实，前端不选定业务路由。 | 3、8 行 |
| FR-04 | 一家最多推进一个当前主要 Case。其他候选依服务端记录保留；既有合法的并行步骤、帮助、纠正或查看进展可以在适当位置仍可达。当前首页采用一个主要焦点，当前 Journey 可在「进展」理解，不把多个候选问题变成待办、漏签债务、完成率或升级关卡。 | 3、8 行 |
| FR-05 | 分开呈现加载、已确认无当前 Case、明确权限不足、读取错误、版本冲突及暂不能确认下一步。详情或 Scene 用于防枚举的找不到结果不说明记录是否存在，也不触发开始。可以合法公开且当前仍有效的问题事实可继续显示；其余保留未知。按服务端真实状态区别 WAITING / WAIT、PAUSE、LOST_CONTACT、Safety、Referral、Maintenance、CLOSED，具有高优先级的授权和 Safety 等事实依法抢占普通入口。关闭原因与真实改善分别处理。 | 9、10 行 |
| FR-06 | 读取或开始受阻时，显示已知原因及此刻可执行的返回、重查或相应服务端许可路径。重新读取前不自动复用旧焦点，不索取补签，不制造失败标签或强迫继续。明确的开始入口只走已批准的交接。用户回到首页时重新确认当前主要 Case，并保留未明结果。 | 7–10 行 |
| FR-07 | FE-003 仅在当前 Case 与评估步骤均获准时交给 FE-004，仅在同一当前 Case 的真实当前 Problem Formulation 版本可见且已确认入口许可时交给 FE-005。已知阶段、空结果或 AI 推测不足以交接。FE-005 自行验收版本绑定及查看、纠正、补充、表达异议、主动确认或暂不确认。纠正返回新版时，家长可以核对新版及决定是否确认。 | 12–17 行 |
| FR-08 | 文案与反馈温和、清楚、坚定、克制。在本页观察家长是否知道服务范围、接下来会澄清什么、能否现在继续或离开。家长实际表达后的接纳、对澄清目标的理解和合适下一步，在获准承担表达的流程和跨 Slice 验收中核对 M1。回访适用 M7，保持真实连续性。正式及适用的关键体验依据 Step 1 五维与 Step 3 双门禁验收。严重情况优先表达事实和合法下一步，避免奖励、游戏循环、内容消费或情绪诱导。 | 3、7–10 行的体验补足 |

## Non-goals

本 Slice 不承接建案、首次表达的写入、FE-002 的登录、家庭资料和授权处理，FE-004 的题目、节点选择、答复、Assessment 或 Triage，或 FE-005 的 Problem Formulation 生成、版本写入、纠正及确认。主要 Case 切换、主动退案、复发、其他场景上线、实际提醒和专业支持服务、Goal/Plan 执行、详尽历史及完整「进展」「我的」模块依各自正式范围。跳转或返回不写业务状态。客户端不实施专业规则、资格判断、Case 生命周期、Safety 决策或 Scene Routing。

## Bounded Step 4 Candidate

以下构图和文案用于审查。可[下载静态交互候选](interaction-candidate.html)后在本机浏览器打开。画面使用合成示例，供上游评审。经上游设计批准后，以实际批准稿为验收来源。一级入口沿用「首页｜进展｜我的」。「旅程」指当前问题的连续体验，首页负责重新进入，进展负责阅读。首次空态可用 Pre-Case 支持流程承接。模块次序、确切文案、视觉、尺寸与反馈方式由正式稿决定。

| 设计情境 | 内容层级与示例文案 | 用于观察的任务 |
| --- | --- | --- |
| 已确认无当前问题，可进入问题入口 | 先说明范围「这里先帮家长理清孩子使用手机等数字设备时遇到的困扰」。保留初稿提问「这次最想解决什么？」；在有正式入口时试用一个主操作「说说最近的情况」，并让拿不准的家长知道可以先描述。示例文案不代表已获准采集。 | 家长用自己的话说出服务范围，分别从大致知道与尚不知道两种情境说明下一步；观察打开页面时无写入。 |
| 当前问题可继续 | 示例问题语境「想先弄清晚上用手机和睡觉的关系」。呈现获准显示的先前和当前信息，以及可确认变化；主操作按真实动作命名，如「继续补充情况」。保留弱化的「查看进展」。 | 模拟一次中断后让家长找到来处、辨认一项真实变化并指出现在可做的动作；复核其未被带回失效入口。 |
| 当前可以等待、暂不需行动或下一步未知 | 若服务器确认等待，示例「现在不用做新的事情」，按真实事实说明等什么、何时回来。仅下一步读取失败时保留已核实的问题，提示「当前问题还在。这次暂时无法确认下一步」及可用的重查。 | 让家长分别复述为什么可以离开、为什么现时无法确认下一步，观察是否仍误以为需要开启新问题或补做。 |
| 权限、归属、阻断或错误 | 只用当前受众可见的事实解释，提供实际可用操作。网络读取失败示例「这次没能加载当前问题。你可以重试，也可以稍后回来」。严肃和 Safety 用低刺激表达和实际可用的支持；无可公开原因时使用中性反馈。 | 分别切换账号、家庭、脱网、撤回授权及恢复，核对内容和操作与实际归属匹配；区分普通错误与正式授权/安全限制。 |

主路径和严肃情境分别评审反馈强度。明确状态、真实回应和恰当结束共同承载推进感与连续感。局部正式设计标明 Growth World 的适用核心时刻及其体验贡献。适用时只消费当前受众可见事实，独立核对删除后的时间感、连续感、阶段闭合或情绪连续性损失。功能、信息、权限和导航均可独立理解。

## Acceptance Scenarios

| 场景 | 可观察的通过条件 |
| --- | --- |
| AC-01 → FR-01 | 逐项把当前有效主体、受众、家庭与适用 Person、服务开放、适用授权、交接资格设为缺失、未知、失效或无权；页面停在对应边界，只显示允许公开的信息和真实可用操作，Case 写入次数为零。 |
| AC-02 → FR-02/08 | 在当前家庭与受众获准、正式确认无当前主要问题且允许开始时，分别观察“知道是数字使用困扰”与“还不知道”的家长。两者可说出本期服务范围和此刻可做的事；明确操作仅交给已获准负责流程；FE-003 发起写入次数为零。若上游只批准其中一类，记录另一类仍受阻及其真实出口。 |
| AC-03 → FR-03/08 | 回到当前问题，在授权事实尚未重新确认期间不暴露旧内容或按钮。确认后，家长能指出先前到哪里、已确认的变化或尚无法确认变化、当前阶段及合法下一步。分别验证正式事实能选出主操作和无法选出主操作的情形。对多条合法路径，次级入口仍可达。旧动作失效时不恢复旧按钮。 |
| AC-04 → FR-04 | 家庭有一个主 Case、多个其他候选和可用的次级路径时，只有一个主要关注点；合法次级入口仍可达，其他候选不以并列执行或待办出现，无虚构进度或欠项。 |
| AC-05 → FR-02/05/06 | 同一已验证家长和家庭的成功全量列表中，分别用真空列表、只有候选、只有已结案、恰好一项和多于一项匹配 U04 主案条件验证。前三种为已确认无当前主案，另验仅在入口获准时提供开始。恰好一项显示该案；多于一项暂停开始和继续并可重查。再分别操作加载、列表不完整、明确无权、详情或 Scene 不可区分的找不到、请求失败、版本冲突、当前主案已知但下一步未知，以及会话、家庭或权限变化。依事实停留，找不到不得透露存在性，未经许可不得开始或继续。 |
| AC-06 → FR-03/05/06 | 按正式事实分别验 WAITING / WAIT、PAUSE、LOST_CONTACT、Safety、Referral、Maintenance、CLOSED。观察家长能说出现在要做什么、等什么或无需做新事；普通焦点在需抢占时淡出或替换。结案不被显示成已改善，一次未回复不被显示成失联。只验证真实合同所承载的分支，缺任一适用合同则对应验收阻断。 |
| AC-07 → FR-01/05/06 | 从已知问题发起读取，切换家庭或账号、模拟授权失效，再让旧读取返回。旧受众资料与操作均不可见；只有重新核实的当前上下文能够恢复对应入口。 |
| AC-08 → FR-02/04/06 | 在获准开始的交接中，模拟双击或中断，以及另一会话先开案后返回。核对 FE-003 的主动入口及重查均未发出业务写请求、未创建 Case。当前家长重新进入时读取最新主案；已知另一会话产生候选案时，不能以其冒充当前主案。负责写入的 Slice 须另依正式合同验证双击、超时、并发和冲突。 |
| AC-09 → FR-03/06/08 | 从一次中断、必要暂停或真实等待中回来，家长可在不补签、不被催促和不丢失合法历史的情况下决定继续、等待或离开。核对返回首页时 FE-003 客户端未发业务写请求、未创建 Case。 |
| AC-10 → FR-07 | 验证缺 Case 或节点业务许可时不进入 FE-004。验证 FE-005 入口所用的当前授权、同一主案和可见理解版本。授权、Case 或版本变更后旧路失效。真实理解为空时保留主案现状，不用旧理解或推测补充案名。FE-003 仅验交接与停留，纠正、异议及用户决定是否确认由 FE-005 验收。 |
| AC-11 → FR-08 | 本页观察家长是否说得清服务范围、下一步拟澄清的事和当下可做的选择。实际表达的承接在获准负责流程中单独验证，并在跨 Slice 路径以困扰、拿不准或冲突样本核对 M1。回访在本 Slice 验 M7。严肃情境的合法出口清楚、反馈低刺激。独立记录两项门禁及各适用时刻结果。 |

## Acceptance Evidence

- **产品与体验**按实际批准的 Step 4 稿验证对应状态、文案、导航和角色可见性。记录观察者如何从界面理解问题、变化、现实下一步和合法出口；按 Clarity、Continuity、Emotional Response、Distinctiveness、Reality Orientation 分别取证。适用的 Core Moment 有独立否决权。正常体验核对真实承接、闭合、继续或结束，严肃体验核对优先级和出口。
- **合同与集成**用真实目标隔离部署、生成合同、受控合成家庭及授权逐项验证。记录主体、家庭、环境与后端提交、请求顺序、实际响应、读写结果、并发与失败恢复。错误、空态和未知结论分别取证。截取资料之前核对可见范围。
- **视觉与真机**在准确候选和冻结设计上核对微信小程序目标尺寸、关键状态、平台返回、后台重开与断网恢复，按实际适用性保留截图、录屏和操作记录。缺失正式证据的分支保持 BLOCKED 或 DEFERRED。
- **阶段准入**Phase A 可用合成样本审查此候选、明确依赖并画受限分支。当前正向行为等待 J01–J03 和适用 Step 4；FE-004/005 可从独立候选展开批准内容与真相边界的设计，正式实现各自依真实合同、Frozen Spec 与 Audit 1。完整联调按 FE-002 → FE-003 → FE-004 → FE-005 验证。实际开发仍需 Owner 授权、限路径准入和独立 Audit 1，最终需要准确候选的独立 Audit 2。
