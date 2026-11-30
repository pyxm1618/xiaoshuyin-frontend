# Spec — FE-006 — 目标与解决方向

**Slice**: FE-006
**Kind**: BUSINESS
**Business Semantics**: CHANGED
**Phase**: Phase 4：执行闭环
**Step 4 Dependency**: REQUIRED — 局部设计待上游批准冻结和前端同步
**Status**: Specify / Clarify 候选，开发准入 BLOCKED

## Upstream Traceability

[AUTH:PRODUCT] 7. 核心服务模型：从“提出问题”一直走到“真正解决”
[AUTH:PRODUCT] 8. 持续跟踪与长期复盘：解决问题不是一次给答案
[AUTH:PRODUCT] 23. 家庭共同执行，而不是单向控制孩子

FR-003、FR-005、FR-008 承接问题理解后的一个优先目标、家庭真实责任及现实复盘。

[AUTH:ARCHITECTURE] 5. PostgreSQL：业务事实源
[AUTH:ARCHITECTURE] 6. Professional Scene Package：专业场景是第一等资产
[AUTH:ARCHITECTURE] 18. API 契约与前端提效边界

FR-001、FR-002、FR-004–FR-008 只读、提交和恢复正式业务事实，依现有 Scene Package 和唯一生成合同。

[AUTH:V1-PRODUCT] U07
[AUTH:V1-PRODUCT] 2.6 Goal 合同
[AUTH:V1-PRODUCT] V1-C05
[AUTH:V1-PRODUCT] V1-C22
[AUTH:V1-PRODUCT] V1-D08
[AUTH:V1-PRODUCT] V1-D06
[AUTH:V1-PRODUCT] V1-D07
[AUTH:V1-PRODUCT] G. Case Phase 与 Digital Use 两条并行主线

FR-001–FR-008 承接 U06 确认后的 U07。保留 Goal 合同、A2003–A2010 的内容与两条主线的独立性。

[AUTH:V1-TECHNICAL] Phase 4：执行闭环
[AUTH:V1-TECHNICAL] Phase 2：Digital Use Scene 忠实实现
[AUTH:V1-TECHNICAL] 7.3 Goal、Intervention、Plan 与执行
[AUTH:V1-TECHNICAL] 12.3B.6 Single Case Phase Authority / parallel lanes
[AUTH:V1-TECHNICAL] 12.5 Digital Use 原流程到技术对象映射
[AUTH:V1-TECHNICAL] 23. Domain Commands

FR-001–FR-008 约束版本化业务事实、Scene 产物、唯一阶段推进命令与恢复边界。

[AUTH:FE-DESIGN] 6. Freeze / Change Rules
[AUTH:FE-EXPERIENCE] 23.3 七个关键体验时刻：心理目标与验收切片
[AUTH:FE-IA] 8.3 Goal
[AUTH:FE-INTERACTION] 3A.6 M3 — Prioritized Change Contract
[AUTH:FE-INTERACTION] 3A.7 M7 — Positive Continuity Contract
[AUTH:FE-INTERACTION] 22.2 Goal
[AUTH:FE-SCREENS] 3.4 Current Focus 的边界
[AUTH:FE-SCREENS] 7.2 Focus Flow 的 stable surface model
[AUTH:FE-ENGINEERING] 请求、可靠性与隐私
[AUTH:FE-DELIVERY] 适用验收
[AUTH:FE-DELIVERY] 体验验收证据与独立判断
[AUTH:FE-INTEGRATION] Freshness 与准入

FR-001–FR-009、AC-01–AC-09 约束确认、跨状态访问和必要的体验、平台、设备及独立证据。

## Business Semantics Assessment

FE-006 面向具备相应授权的家庭成员交付 U07 用户旅程，新增可观察的目标准备、保存、精确确认和回访恢复。确认是 Common Core 正式业务动作；Scene、服务端 phase、有效目标、资格和安全事实仍由各自权威产生。实施范围依 Phase 4 Goal、Phase 2 Scene 及已确认的 U06。

## Backend and Contract Dependencies

[CONTRACT] GET /api/v1/cases/{id}
[CONTRACT] GET /api/v1/cases/{id}/problem-formulations/current
[CONTRACT] GET /api/v1/cases/{id}/scene
[CONTRACT] GET /api/v1/cases/{id}/scene/nodes/{nodeCode}
[CONTRACT] POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses
[CONTRACT] POST /api/v1/cases/{id}/goals
[CONTRACT] GAP: 缺少当前 Goal 精确版本的受众限定读取、历史确认与现需复核投影，阻断跨设备回访、真实确认依据复核及超时对账的独立读路径。
[CONTRACT] GAP: 核定已有读取能否给出齐备且受众获准的 Goal SAVE/CONFIRM 动作资格、正式依据引用和保护条件来源，以及全部适用 A2003–A2010 的交互、内容及产物投影。没有正式证据的分支暂停；典型业务写入或失败回执无法填补展示合同。

前端基线 `58673994553734e291df5c054510aa30ce2fd6c4`，初查后端固定 main `d9c8e083c0bd4443af1297a48911551756b359f6`。复核后端 main `384e7a44a18c18b7304f1bb92875608c33774220` 的六个变更文件均属于 sparsevec 测试、夹具或证据，未见本 Slice 的 Authority、Goal/Scene 实现或生成合同差异。前端生成合同来源 `41865a496bd2d1106392ca33d13c51880b9ff191`，OpenAPI JSON blob `aa0ace337f09691c3c1a473b283497011f420de7` 与初查及复核后端的 GitHub 树相同。四份上位 Authority 与前端使用的冻结 Step 1–3 源文件 blob 在两端匹配。OpenAPI 3.1.0，info 0.1.0-plan。实际部署、权限、内容与设备尚未验证。正式计划和实施各自重查两端相关 Authority、合同操作及其传递组件。

`mutateGoal` 为唯一目标写入口。SAVE 对 exact current formulation 保存，从 201 读取 Goal ID/version、caseVersion、GOALS 与 UNCONFIRMED。在已获准的同一合成旅程，A2010 前 SAVE，回访仍为未确认，A2010 完成并重读后再确认同一已存版本。此跨会话读取依赖待补的正式投影。CONFIRM 携带已存的 goalId/goalVersion，从 200 读取服务端确认事实与 PLANNING。两者使用各自 `If-Match`、`Idempotency-Key`，由正式合同处理认证、401、404、409、422、500 与返回版本。端侧不自行为 404 区分缺失或无权；409 基于可公开信息处理，通用冲突只提示刷新核对。Scene node response 仅在正式授权、当前节点和响应 schema 齐备时提交；各节点不同，不按一套任造表单处理。 [两个后端版本的差异](https://github.com/pyxm1618/xiaoshuyin/compare/d9c8e083c0bd4443af1297a48911551756b359f6...384e7a44a18c18b7304f1bb92875608c33774220) · [后端 Goal service](https://github.com/pyxm1618/xiaoshuyin/blob/d9c8e083c0bd4443af1297a48911551756b359f6/apps/server/api/src/services/goals.ts) · [生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/d9c8e083c0bd4443af1297a48911551756b359f6/packages/generated/openapi.json)

## Scope

- FE-005 → FE-006 只交同案获准引用与已有有效会话或入口上下文；进入和回访重读。FE-005 继续负责当前理解的呈现、纠正及确认。
- FE-006 负责 Goal 与解决方向，按服务端当前允许的 A2003–A2010 动作续接，保留用户输入、必要产物和场景推进事实。
- FE-007 负责 Intervention 与 Plan。FE-006 只交经服务端重新核实的同案当前确认 Goal 与版本依据，支持打开服务端实际允许的下一动作。A3000/A4001 可用性由各自条件决定，在 A2010 与当前已确认理解满足时可分别由服务端开放，不能等待另一条主线或一概绑到 Goal 确认。交接组织者须在联调前确认入口能力归属。
- 本轮交付合成离线原型与局部设计候选。用户已授权在正式准入后开发 FE-006。开展应用实现前仍须取得适用上游批准、局部 Step 4 冻结与独立同步、冻结规划及正式 Audit 1、登记的允许路径与所有权，以及适用的真实合同及依赖证据。任一前置未满足时停止其依赖的实现。

## Functional Requirements

- **FR-001** — 入口和恢复重读同一 Case 的 caseVersion、当前 Problem Formulation ID/version、CONFIRMED 与 CURRENT 事实、可见范围和动作许可，并确认 Scene 最新进度。历史、待复核、不可见、过期、撤回或读取未知时只显示该受众已获准读取的内容和恢复路径。前端缓存和 phase 只能供上下文，不能作为资格依据。私密原文、被撤回来源及可反推私密的字段不得迁入 Goal。
- **FR-002** — 按服务端合法进度呈现 A2003 家长期待/尝试/困难、A2004 参与决定、A2005/A2006 内在动机与分支、A2007 时间线、A2008 家庭联盟、A2009 潜在关系问题、A2010 方案总结及随访依据。当前不可用的专业内容和动作依正式事实显示等待或退出。获准回看 A2007 时呈现已保存的时间安排，A2010 正式方案总结按服务端实际产物及可见性独立呈现。A2010 未完成时只显示获准的准备动作，可用的独立 SAVE 依据正式服务器资格；A2010 完成后继续核对其余 CONFIRM 门槛。
- **FR-003** — 家庭成员能够用自己的话说出这次先改什么、为什么、目前怎样、希望的可观察变化、观察方法和时段、保护条件、家长能承担的动作以及复盘节点。保持一个主要目标；保留其他问题可追溯的上下文。已获准披露的孩子观察与孩子对本次目标的立场可以并存。尚未对本次目标表态时明确显示；孩子的责任须有经确认的本人真实依据，缺必要依据时按服务端阻断。方案方向使用家长可以控制的具体动作；界面采用自然语言而非评分表、奖励、幼态称谓或替孩子承诺。
- **FR-004** — 已获准 SAVE 时，用与用户正在审阅的准确当前 formulation 对应的 baseline refs、依赖和当前 Case 版本保存完整草案。当前草案保留用户可读的修改入口。仅在 201 后显示已保存草案，同时展示这个版本的真实状态；编辑后须显式保存新的准确版本再确认。
- **FR-005** — 只允许用户显式 CONFIRM 当前已持久化的精确 Goal 版本。显示本次确认对象，独立核对 A2010、当前 primary/advancement authority、Goal 合同、当前依赖、授权/同意/Safety/Compliance 与服务器认可的继续资格；缺任一条件或未知时保持等待/复核。只有服务端成功回复后展示本次确认；不生效 Plan、不登记 Outcome、不因另一路改变可进入性。
- **FR-006** — 设备版本冲突、上游实质更正、授权撤回或其他失效信号触发重读并暂停过期操作。保留正式可见的历史确认与当前复核事实，同时注明当前可执行依据；用户须另审最新版，再主动决定后续操作。遮蔽不再获准的内容和历史细节。
- **FR-007** — 提交超时、退后台或回包丢失后分别核对原命令回执和当前业务事实。只有与原请求关联的正式回执可证明该次写入的结果；即使授权读取显示同一 Goal ID/version 已确认，仍须同时说明「当前目标已确认」与「刚才这次提交尚无法核实」，不得归因于本次提交或自动重试。重放须经正式合同允许且由用户发起，重新核对同案、原动作与当前会话仍有原操作资格，完整保持原幂等键、If-Match、精确对象版本、请求内容和语义。回执证明原命令结果，当前事实另行读取；读不到时保持相应未知，用户可离开。
- **FR-008** — 回访呈现可核实的上次位置、其后变动和当前动作。能读到时给出当前合法 Goal 与精确版本、允许的历史事实和复核状态；未知时提供重新读取与安全离开。服务端重新核对 Goal 当前且已确认后才用作 FE-007 的依赖交接，继续动作也须由对应能力独立允许；可就此结束本次查看。
- **FR-009** — 支持目标微信视口与放大文本、清晰触控和焦点、文字状态及返回/恢复。正常状态采用轻量文字节奏，Safety/Serious 优先，保留合法暂停退出；完成反馈表达已确认选择、家长的现实下一步和回看条件。M3 联合体验在 FE-007 进入范围后再联合验证，当前仅交 FE-006 边界的可验收行为。

## Acceptance Scenarios

| 验收 | 输入和行为 | 可观察结果 |
| --- | --- | --- |
| AC-01 · FR-001 | U06 合法进入；改为历史、已撤回、不可见、读取失败或同案引用已变。 | 正向逐项重读后才呈现；其余只出现合法恢复路径，私密引用与保存/确认动作不可达。 |
| AC-02 · FR-002 | 依次验证获准节点、分支、A2010 未完成及完成、内容不可用。 | 未完成时续接服务端当前允许的行动；时间线、方案与产物按受众显示；A2010 完成但权限或其他条件不足，仍无法确认。 |
| AC-03 · FR-003 | 合成家庭梳理睡前摩擦，孩子已获准分享睡眠观察，尚未对本次目标表态。 | 家长说得出一个优先改变、理由、全部 Goal 要素和回看点；能区分获准的睡眠观察与尚未表达的目标立场；正式版本不含冒名责任、评分阈值或复制私密文字。 |
| AC-04 · FR-004 | 在同一授权依据保存；收到 201 后更改内容，比较旧草案和新版本。 | 旧回执可核对；SAVE 不推进 phase，不记录确认；新内容须持久化为确切版本，保存不等价于确认。 |
| AC-05 · FR-005 | 用同一已保存版本，逐个缺省 A2010、当前主案、本人许可、必要依据或 Safety 等条件；再齐备并显式确认。 | 否定路径无有效确认。正向只提交精确版本及正式并发/幂等参数，服务端推进一次；两条 Scene 主线及 Plan 生效保持各自权限。 |
| AC-06 · FR-006 | 另一设备推进源版本；再复现实质更正与适用授权撤回。 | 旧请求不得被用于新版本；版本冲突后重读未知时保持未知。适用且获准读取时呈现历史确认和当前复核，限制对新内容的操作。撤回后旧缓存立即退出当前可见范围。 |
| AC-07 · FR-007 | 分别复现原请求已收到与未收到的提交超时、退后台恢复，以及同一账号设备 B 以另一请求确认设备 A 正等待核对的同一 Goal ID/version。 | A 只从获准读取看到当前已确认时，同时呈现当前事实和本次提交未核实，无自动重试或本次成功提示。关联原请求的正式回执证明该次命令的结果；当前事实另读。正式允许的用户主动重放保持原 Case、动作、会话资格、幂等键、If-Match、精确版本及语义，不重复推进。 |
| AC-08 · FR-008 | 回访读到当前精确 Goal 与授权历史，再复现读取未知、变更需复核、合法离开；联合验证 FE-007 接收。 | 能区分上次与现在，历史确认不充当现行依据；未知维持未知，交接只用可核实的当前确认版本。 |
| AC-09 · FR-009 | 在指定部署的真实微信设备执行适用的正向与失败旅程，核对局部 Step 4 与当前版本。 | 真实权限、合同和请求结果可核实。按各自门禁独立检查正确性、冻版视觉、五个质量维度及适用 M3/M7；Reality First、合法退出、Growth World 适用范围/删除测试按冻结规则留证。 |

## Non-goals

- 不产出 Intervention、Plan、Action Plan、邀请或通知业务实现，不替代 A3000/A4001 所属链路；不创建客户端领域状态机、授权判断、Goal GET、专业节点或服务端规则。

## Acceptance Evidence

- [局部 Step 4 设计候选](design-candidate.md) 待上游批准冻结。合同缺口待确定正式源和适用 scope；FE-005 与 FE-007 的真实衔接、隔离部署、动作权限、回访读取和真机证据待补。当前仅有合同列出能力与候选离线设计，联调和目标批准状态均未验证。实施后的验收依工程规范，提交绑定当前候选、设计版本、授权部署和设备的适用测试及真实观察。
