# FE-006 上游变更请求候选

致 Owner、后端集成负责人、Common Core Goal 与 Digital Use Scene 负责人

FE-006 需要用户能够回看当前要改变什么、为何先做这件事、本人要做什么，完成获准的 A2003–A2010 准备后对已保存的精确 Goal 版本正式确认。换设备或更正来源后，用户需要看见服务端当前事实与仍能执行的动作。主线已具备 Goal 写入及局部 Case、问题理解、Scene 读取。请求安排下列最小补充并回传精确 Source Commit、正式生成件和隔离验收证据。本文为候选，待 Owner 裁决、分派和批准。

[现有合同、源码和候选 PR 清单](./contract.md) · [前后端合同与集成规范](../../Docs/frontend/engineering/前后端合同与集成规范.md)

## G1/G2 请 Common Core Goal Owner 裁决

**建议新增一个受当前会话授权约束的 Goal 只读接口**，候选 `GET /api/v1/cases/{id}/goals/current`。由 `common-core-goal-confirmgoal-runtime` 负责，在现有 Goal 领域与授权入口复用读取和门禁规则。由 Case、Formulation 与 Scene owner 各自提供权威事实，Goal 服务在一次一致的授权快照内汇总。保留现有 `mutateGoal` 写入口和 SAVE/CONFIRM 的入参、幂等、冲突及最终提交校验。候选路径、字段形状、原因和适用受众须由上游裁决后正式生成。[Common Core Goal #78](https://github.com/pyxm1618/xiaoshuyin/pull/78) · [后端路径归属](https://github.com/pyxm1618/xiaoshuyin/blob/4962587eb481331d4efd5acac81eea7a01928656/.specify/implementation-ownership.json) · [现有 Goal 写入](https://github.com/pyxm1618/xiaoshuyin/blob/4962587eb481331d4efd5acac81eea7a01928656/apps/server/api/src/routes/goals.ts#L148-L245)

**接口取舍。** 扩展 `getCase` 可以节省从进展进入的一个请求，并集中管理通用 Case 回访。它会让共享 Case 读取承担 Goal 的正文受众、依赖复核和逐动作资格，对已有 Case 消费方及其响应合同产生影响。独立 Goal 读让 U07 一次取得同案回访所需快照，保持共享 Case DTO 简洁，只需为 Goal 读明确权限和窄投影。若 Case owner 已有正式且可复用的同快照、逐用途授权投影，可回传该方案及对现有调用方的影响，沿用下表的验收语义。[现有 Case 读取](https://github.com/pyxm1618/xiaoshuyin/blob/4962587eb481331d4efd5acac81eea7a01928656/apps/server/api/src/routes/cases.ts#L448-L526)

| 提议的最小读取 | 语义与去向 |
| --- | --- |
| **同案当前依据** | 返回当前 `caseId/caseVersion` 及适用 Case 状态。提供该受众可见的当前 Formulation ID/version、确认与复核状态。Goal 所绑定的 Formulation 如已过时，仍按可见范围标识其原绑定，与当前理解区分。进页、跨设备或 409 后重读；若版本已变，显示新事实，让人重新选择。只有复验确认同案、同受众、编辑内容仍合法且适用依据仍有效，并且批准的设计允许时，才可在原页面会话内存中保留临时稿，供用户主动处理。相关依据变化、授权撤回或切案时清除失效临时稿，之后不恢复旧稿。重读和恢复均不自动提交，旧键、旧版本和旧确认动作不迁到新目标。[Step 4 D4](design-candidate.md#d4--微信返回和前后台) · [Spec FR-001/006/007](spec.md#L87-L93) |
| **200 有记录、明确空或未知** | 获准读且有记录时返回精确 Goal ID/version、获准正文及其已有 lifecycle、confirmation、review/validity。正文涵盖理解当前目标及本人行动所需的目标、基线说明、观察窗口与方法、保护条件、复核点和获准行动。仅在已查明无当前 Goal 且可向该受众披露时返回明确为空；从服务器给出的 SAVE 资格决定是否可开始。不能证明部分事实时明确未知，保留同一快照中仍可公开的已知事实。服务暂不可用或读失败时显示未核实，允许获准重读或返回。 |
| **未获准与复核** | 复用现有身份、家庭和 Case 授权并由 Goal owner 明确正文/依据的用途权限。整案或资源不可见沿用防枚举边界（无有效会话 401；资源不存在与不可见用同形 404）。有权读但无权写的用户只收到可见事实与可公开的动作状态。已确认且待复核/失效时，若仍获准可见，保留原版本及历史确认；确认人和时间按受众裁切。给出当前不能继续使用的事实与已有获准去向（如查看当前理解、等待复核或安全返回）。保留源历史，相关历史能否回看按既有获准入口办理。 |
| **SAVE、CONFIRM 与 A2010** | 分别给出每个动作当前可尝试、明确受阻或未知，以及可公开的原因和已有去向。SAVE 资格绑定 exact 当前理解，表示可以按正式合同提交表单，提交时仍核对内容和依赖。CONFIRM 资格绑定 exact 已持久化 Goal/version；同案当前绑定 Scene 中 A2010 是否完成由服务器判定，证据只返回获准的节点/版本事实。当 A2010 未完成时，允许的 SAVE 和准备步骤可各自继续；未知只阻止依赖它的动作。A2010 完成后仍分别核对当前理解、目标、本人行动依据及 Authorization/Consent/Safety/Compliance。 |
| **依据披露与超时** | 只传可用于本次用途且可向该受众披露的 baseline/dependency/participant-action 引用及必要说明；不得传递私密原文、可反推来源的引用、数量或理由。若现有 SAVE 必须回传不可公开依赖，由原服务用权威上下文核验并提出获批的兼容路径；此路径未就绪时公开 SAVE 资格应保持受阻或未知。GET 只核实现状。设备 B 可能用另一键确认同一版本，A 的原命令需合法回执或可唯一确定该命令的服务端记录；无法归因时显示本次结果未核实，GET 与恢复均不自动重放。 |

请 Owner 回传三个裁决：是否采用独立 Goal GET、哪些可见状态/原因与依据可公开、哪些现有恢复入口可返回。只读接口复用原有权限来源和领域判定，禁止写入或推进生命周期；写操作继续执行权威校验。最短接手线是 [#78](https://github.com/pyxm1618/xiaoshuyin/pull/78) 所属 Common Core Goal/ConfirmGoal 原工作线，由其协调 Authorization、Case/Formulation 和 Scene。#179 已在正式主线补齐总结生成及部分修复能力。#184 已交付本人行动依据校验。G1/G2 的现行及历史读取须另行裁决。#221 的 049 已合入，只完成 G5 中「已确认 Goal 依赖更正后的约束与历史保留」。G1 的可见当前读、G2 的动作资格与用途获准依据仍需交付。[权威依据](./contract.md#来源与交接) · [#184 工作线回执](https://github.com/pyxm1618/xiaoshuyin/pull/184#issuecomment-7275129635) · [#179 集成与范围](https://github.com/pyxm1618/xiaoshuyin/pull/179#issuecomment-7275095369) · [#221 合入回执](https://github.com/pyxm1618/xiaoshuyin/pull/221#issuecomment-7275242404)

## 其他缺口与负责工作线

| 缺口及受影响权威 | 建议的最小服务端变更 | 建议责任线及眼下阻断 |
| --- | --- | --- |
| **G3 A2003–A2010 公共内容与方案来源** · 现有 `getDigitalUseSceneNode` / `completeDigitalUseSceneNode`，V1 产品需求 A2003–A2010、V1-D04–D07，技术 §12.3B、§12.5、§24 | 保持现有节点和路由 owner；导出适用题目、必填条件、合法选项/语义载荷、正文、版本和批准/来源；补齐 A2003 的拒答/停止追问及恢复分支；保全已合法保存的同案信息，仅在获准继续时恢复，显式表达缺项与当前状态，继续由服务端决定 A200401 及下个节点。现行 A2003 在五项结构完整提交后才写五项证据和 A200401。#179 已交付 A2004/A2005 的犹豫和拒答处理、A2007 时间校验、A2010 正文和部分历史修复。请明确生成合同中的获准字段、当前/A2007 来源及版本、当前与历史可用性、修复许可和公开原因。使用已有的同案绑定及可读正文。[现行依据与修复](https://github.com/pyxm1618/xiaoshuyin/blob/ff98983e711cf317c486c10cc388880e38e03984/apps/server/api/src/services/digital-use-case-lifecycle.ts#L183-L239)专业解释无批准时公开可显示的不可用理由。#164 已正式提供 R07 的有类型节点内容和目标目录，前端 #44 已同步。A2003–A2010 仍缺获批内容注册和适用的契约字段。公开合同及逐受众读取职责待 Slice 12 与 Authorization 准确登记。需要说明 A2009 → 01004 何时能独立验收。 | `012-digital-use-assessment-runtime` 与 [#179](https://github.com/pyxm1618/xiaoshuyin/pull/179) 原修复 workline、[#164](https://github.com/pyxm1618/xiaoshuyin/pull/164) R07 负责人和专业内容审批者。若本期承接 A2009 → 01004，联系 [#185](https://github.com/pyxm1618/xiaoshuyin/pull/185) workline 对齐告知/同意。实现与跨设备回看验收仍待公开字段、适用内容和目标部署。 |
| **G4 成员仅承担本人行动** · `mutateGoal`，总产品需求的参与与用途边界，V1 技术设计 §23 | 使用 [#184](https://github.com/pyxm1618/xiaoshuyin/pull/184) 已合入的 SAVE/CONFIRM 与 044。当前只接受操作者本人的同案 ACTIVE 参与及其准确行动消息，允许空成员责任。请在获准目标部署核验 044 和该保证。涉及另一成员行动的适用场景须另给授权写入路径、本人来源、具体行动和用途/受众证明。孩子未答或仅有家长转述时，保留符合条件的家长行动和空成员责任。[044 作用范围](https://github.com/pyxm1618/xiaoshuyin/blob/679fc5e9215ac07fbee71dc317dc800a2905720e/db/migrations/044_goal_responsibility_evidence.sql#L18-L80) | Common Core Goal 原负责人，协调 Slice 004 参与回复负责人。[#159](https://github.com/pyxm1618/xiaoshuyin/pull/159) 已合入并同步共享合同。涉及他人行动的场景仍待正式授权与证据合同。现有合成后端集成已验证家长仅承担本人行动的 SAVE，获准部署可先复验该写入口。 |
| **G5 Correction 保历史且阻止继续使用** · V1 技术设计 §29.6、架构 §5.1，当前及 exact Goal 读 | 使用 [#221](https://github.com/pyxm1618/xiaoshuyin/pull/221) 已合入的 049 迁移。对 #221 的 A3000 Assertion 更正样例，复验原确认、旧源及后继，并核对该样例的 Case phase 与 Goal lifecycle 保持，实际受影响 Goal 进入 `NEEDS_REVIEW` 且只有一次匹配审计。另由 FE-005 与 Common Core Formulation owner 核查实质更正。按中央 Case owner 的适用回退，要求只对旧版真实依赖标记待复核或阻断；旧确认保留为历史。G1/G2 呈现当前状态及获准继续或复核动作。若正式复核动作归后续 Slice，本期交付获准的复核事实与服务器指定的下一步。 | Common Core Goal #221 原 workline 与 Evidence/Correction、Common Core Formulation 负责人；#219 已合并。上游已交付 48→49 项的增量记录（仅执行迁移 049）、零重放和独立有界 Audit 2。仍须核对适用部署和 G1/G2 的读与资格。[增量证据](https://github.com/pyxm1618/xiaoshuyin/pull/221#issuecomment-7274968290) |
| **G6 两个独立下游入口** · `getDigitalUseScene` / `getDigitalUseSceneNode`，V1 产品需求双主线、技术 §12.3B，冻结 IA §9 | 由现有 Scene/Eligibility owner 明确返回 A3000 与 A4001 的当前、逐入口、当前受众资格及各自不能进入的原因；沿用当前问题理解、A2010 前置及各自门禁。历史物化节点不得静默适用。对当前用户是否有合法入口无法证明时，返回获准显示的未知/阻断事实。 | Slice 12 Scene + Slice 13 联盟/合约及其授权交叉处，协调 FE-007 负责人。FE-006 仅用于当下入口表达；U08 干预/计划进入后另由 FE-007 验证。 |

如需使用当前快照中用户不可见的依赖，优先由既有服务在事务内处理，并说明依赖与同案、用途、授权的校验位置。请 Owner 和 Authorization 负责人确认是否存在真实开放的孩子本人材料用途/受众决策；未明确获准的材料维持不可消费。G1–G6 的投影选择和理由名为待决，不构成正式路径、字段或枚举。

G4 的参与回复写合同随 #159 合入，并随前端 #44 同步。Owner 允许获准成人及儿童各自提交本人的回复。Goal 依然要核对当前同案、成员本人、具体行动及当前用途。只批准用于理解的睡眠观察可以保留在理解里。参与者未就具体 Goal 表态、未明确承诺或无可用授权时，家长仍可提交自己获准的行动，成员责任可为空。后端 #265 暂为 O1 规划草稿，涉及 14–17 岁成员自我确认能力。[Owner 裁决](https://github.com/pyxm1618/xiaoshuyin/pull/159#issuecomment-7276452434) · [#184](https://github.com/pyxm1618/xiaoshuyin/pull/184) · [O1 草稿 #265](https://github.com/pyxm1618/xiaoshuyin/pull/265) · [前端同步 #44](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/44)

## 请回传的隔离验收样例

使用合成家庭和获准隔离环境的正式路由，以合成身份发出真实读写并核对持久化。接口取证绑定实际部署与生成件，家长正常入口、视觉和微信真机验收再绑定前端构建。

| 样例 | 输入与可观察的结果 |
| --- | --- |
| **U07-01 · A2010 未完成** | 管理家长 P 打开 Case C，重读最新 Case vN、问题理解 F@1=`CONFIRMED/CURRENT`、获准 Scene 已到 A2007 或 A2010 待生成。给定合法基线、依赖、观察与保护条件，P 仅填写本人行动并 SAVE；201 返回 G@1 `GOALS/UNCONFIRMED`。用 SAVE 返回的 Case 版本和新键直接尝试 CONFIRM G@1，现有合同应返回 409 `CASE_PHASE_CONFLICT`；未来资格反馈明确 A2010 未完成。Case 保持 GOALS、G@1 无确认人/时间、无 GOALS→PLANNING 事件。另以已获准但 A2010 尚无稀疏节点、网络失败、无权限读取各自复现；分别核对 A2010、SAVE 与 CONFIRM 的既知/未知范围，禁止从缺行或 `downstream.available` 判定。 |
| **U07-02 · A2010 已完成，随后才确认** | P 在同案提交具有真实时间含义的 A2007，经获准端点生成 A2010 正文。重读观察同包 A2010 COMPLETED、与获准 A2007 对应的持久化正文及身份、时间和来源。此时 Goal 仍无正式确认。分别读 A3000/A4001 的服务端资格；正常分支同时具备两条入口时 Case 仍可为 GOALS。用最新 Case version、新键及 exact G@1 另发 CONFIRM，核对 200 返回 G@1 `PLANNING/CONFIRMED` 及服务器确认主体、时间。核对同一原子事务中仅一次正式 phase 推进。另设 F 不再 CURRENT、Goal 版本错误或 Safety/Consent 失效；即便 A2010 已完成也不可确认。<br>另设 A2010 保留历史完成但时间或总结绑定失效的同案。确认失败并保持原草案与旧记录，已物化的两条下游入口依服务端暂停。用获准原作者按实际修正入口和版本完成 A2010 重整、A2007 补时、A2010 重新生成，并对照未获准修正的受众。重读后分别核对历史、当前方案和独立的 Goal 确认权限。用同一个恢复完成的方案分别验证其他条件仍不足以及全部条件满足，两者均重读获准新总结和原草案，后者另经用户明确确认。[旧链修复](https://github.com/pyxm1618/xiaoshuyin/blob/ff98983e711cf317c486c10cc388880e38e03984/tests/integration/digital-use-canonical-no-model.test.ts#L539-L688) · [确认依据](https://github.com/pyxm1618/xiaoshuyin/blob/ff98983e711cf317c486c10cc388880e38e03984/apps/server/api/src/services/goals.ts#L432-L453) |
| **U07-03 · 普通节点与拒答** | 同一快照读取 A2003–A2010 的合法题型/动作、来源和版本。分别提供初始分流落在 A2003、U06 确认后开放采集、以及此前已合法完成采集的证据。首次采集后核对同案 A200401 与合法下一节点。已完成的同案复访按当前获准去向续接，核对 A2003/记录标记未重复写入。正文可见性单独核对。受众无权查正文但有下一步许可时，仍可继续该步。补齐 G3 后用已合法保存的部分资料测试拒答和重入，核对真实停留/返回、已存信息及来源保全，恢复仅限获准内容，禁止补造答案或 A200401 完成。另按 #179 已合入范围覆盖 A2004/A2005 犹豫与拒答、A2006 的下一步、A2007 缺有效时间与修复、A2008/A2009 的同意和返回、A2010 正文版本与重入。A2009 获准到 01004 时单独检查披露/同意。选择退出只产生正式 Scene 返回事实。拒绝非法选项、不可达节点、旧 Case version 或 node revision。已记录旧 artifact 仍可在适用范围内追溯，无可用正文时显示正式不可用状态。[D02 验收](acceptance.md#业务与真实设备验收矩阵) |
| **U07-04 · 跨设备与历史回执** | A 登录 SAVE G@1 后退出，B 以同一获准身份在无缓存下重新读取，见同一版本、正文与未确认。B 另存 G@2，A 对 G@1 的旧 Case version 请求返回 409；A 重读后，明确选择新版本，服务器拒绝旧/已被替换版本。B 正式确认 G@2 后，A 使用新会话读取到相同确认状态、主体/时间和当前资格。另独立复现 A 原命令已提交但回包丢失、未写，以及 A 超时期间同账号 B 以不同键确认同一版本三种情况。第三种当前 GET 显示已确认；即便确认人相同，A 的本次结果仍未核实。只有合法的原请求回执或能确定原命令的服务端记录可证明本次结果。全部时序先只读；不自动重放。在当前授权、原命令和键仍适用且用户明确继续时，以原键/If-Match/载荷重放，只得一个写入/推进。同键改 payload/版本返回 409 mismatch。展示现状始终以当前 GET 为准。 |
| **U07-05 · Correction 仍保历史** | **A · #221 A3000 Assertion 更正。** 确认后从获准的 A3000 reassessment 更正 Goal 实际依赖的 Assertion。部署 049 后验收更正成功、可追溯旧源和其后继及原确认人/时间/版本，核对该样例中原 Goal lifecycle 和 Case phase 保持，受影响 Goal 进入 `NEEDS_REVIEW` 并只记录一次匹配的 `GOAL_REVIEW_STATE_CHANGED`。无关更正不触发 Goal 复核。引用 #221 已绑定合入版本的增量证据（48→49 仅增 049、行及校验和保留、零新增重放），并核对正式联调部署已包含 049。<br>**B · FE-005 实质 Formulation 更正。** 准备绑定旧确认理解 F@1 的 Goal，按实际允许的 Case phase 分别测试。FE-005 正式实质更正生成后继版本；Common Core Case owner 执行适用的回退，例如 GOALS → PROBLEM_FORMULATION，必要时 PROBLEM_FORMULATION → ASSESSMENT。核对依赖 F@1 的 Goal/下游待复核或阻断，旧理解和 Goal 已有的历史确认保留。获准的新设备回访见最新 Case phase、理解及 Goal 复核真相，旧依据不能继续用于确认或执行。[中央回退权威](../../Docs/V1技术设计.md#L2125) · [FE-005 接收回执](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/6221149489e49d1da5123d9b0027a14f3acd0c61/specs/005-fe-current-understanding/handoff.md#L16-L20) |
| **U07-06 · 当前受众、动作证据及失败** | 独立使用管理家长 P、孩子本人、同家庭其他成员和另一家庭。比较获准查询且明确无当前 Goal、获准查询且事实未知、以及资源不可见三种结果。授权只读但未获准执行时，主流程不显示可执行 CONFIRM。P 给孩子添加同案家长代述、孩子无关回复、未授权的私密回复、跨 Case 证据或已撤回/被更正的证据，各例均拒绝其成员行动；适用的本人家长行动在合法前置下可 SAVE、CONFIRM。获得本人且与行动一致的当前公开/按用途明确授权证据后，正例可以保存、确认；对 SAVE 与 CONFIRM 之间撤回及旧保存版均复核。越权目标的读取、写入和幂等重放不泄露标识、正文、存在或门禁细节；校验 401/404/409/422 约定、网络/5xx 未核实和 stale 重读无自动写。 |
| **U07-07 · 分别处理 A3000/A4001** | A2010 完成后以当前理解和不同授权条件，至少覆盖两条均可、其中一条受阻、以及更正或撤回后从另一设备重新进入。核对每条资格、原因和获准恢复动作来自独立服务端结果。点击获准入口及晚到历史 Scene 回包均不追加 Goal 确认，也不创建干预、计划或提醒。 |

## 请求的回执与准入

前次共享合同阻断已关闭。后端 #262 修正空数组表达，前端 #42 与 #44 已完成独立同步。现有合同可以用于已获准的 U07 接口取证。[当前合同及精确生成件](contract.md#共享生成合同)

- **Common Core Goal/ConfirmGoal 负责人** · 请接收 G1/G2。交付受当前会话约束的 Goal 读取和独立 SAVE/CONFIRM 资格。核对无当前 Goal、已存未确认、已确认并待复核、受众无权或事实未知各自可观察。只读复用服务端授权及现行规则，照现有写接口的版本和幂等边界保留最终校验。请回传接手人、选定 DTO/错误、审批依据、PR 与准确提交。验收可复用 U07-04/05/06。
- **后端部署负责人和 Owner** · 请提供一个获准执行 U07 合成场景的隔离环境、部署 SHA、044/049 施用和正式合同记录。通过获准渠道交接测试身份和 Case 范围，至少包含有权操作的管理家长、无写权限或无 Case 权限的受众、精确 `CONFIRMED/CURRENT` 理解，以及 A2010 未完成、具备全部条件和成功准备后仍缺另一门槛的同案场景。明确可用的测试入口、写入范围和脱敏观测来源。可先按 U07-01/02 复验现有接口的 SAVE、精确 CONFIRM、阶段、旧版本及拒绝。若预置 A2010，执行记录注明预置来源，节点准备本身另取证。回访 Goal 等待 G1，当前资格对应 G2。
- **Digital Use Scene / 内容负责人** · 请回传 A2003–A2010 已批准内容、正式节点投影及生成合同，包含公开的 A2007/A2010 时间、总结与合法修复。复用已合入的 #164 内容机制，按 U07-03 核对来源、当前受众和批准的返回路径。

前端同步流程绑定正式生成件的 blob、内容摘要和影响范围。联调留证包含用例 ID、准确后端部署 SHA、脱敏请求与响应、可核对的持久化事实及环境批准。正式页面和设备验收继续等待 Step 4、Slice ownership、实现准入和正常家长入口。现有接口可在获准后先行验证。
