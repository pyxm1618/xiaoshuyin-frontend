# FE-004 当前主案本人首述

**Slice**: FE-004
**Kind**: BUSINESS
**Business Semantics**: CHANGED
**Phase**: Phase 2：Digital Use Scene 忠实实现

本轮 Plan AI 1 冻结原 FE-004 AC-10 的 W2 `CASE_SCOPED` 本人首述及原键收据查验。FE-003 保留当前主案读取及合法交接。 [Owner 职责裁决](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/33#issuecomment-7267608570)

## Scope

- 获准成人管理者从「当前问题 → 进展」明确打开所选主案的首述。FE-003 交接当前会话和最小 Case 定位。FE-004 核对该 Account、Person、当前 Family 与唯一 `OPEN/INTAKE` 的主案 ID 及版本，使用获准状态和本人输入。
- 本人确认后提交 `INITIAL_PROBLEM_STATEMENT`、`SELF_STATEMENT`、`CASE_SCOPED`、当前 `expectedCaseVersion` 及独立幂等键。获准且同案的 201 仅确认原话已记录。用户在当前会话可按原键检查此次收据。
- 家庭无当前案、场景不符或当前资格不能核实时停在当前入口。默认回访 `actions: UNKNOWN` 保留未知，可在确切本案及条件核实后由用户明确尝试，写入权威由服务端裁定。明确阻断或 Safety 抢占关闭普通提交。阅读、录入草稿和返回不产生业务写入。

- W1 由已核普通家庭管理者在明确无当前案时主动建首个主案。核对服务端 201 后重读当前案。合法的同次 W1 回执可接 `W1_CREATED` 首述；已有主案继续用 `CASE_SCOPED`；同会话操作回执仍只按原账号、案和原键核验。
- W3 当前版首述按 #414 从真实普通主案读取 `CURRENT_ASSESSMENT_TARGET_CHOICES`，包括本次刚写和重新登录，且适用于已切为当前主案的复发新案。`AVAILABLE` 才用同次所见 Case 版、`initialStatementId` 和家长明确选出的可辨孩子提交 `INITIAL_PROBLEM_STATEMENT`。#407 的旧首述路径先取得可选孩子，再用所选目标读当前获准动作及版本，由本人明确确认后用 `CONFIRMED_PRIOR_INITIAL_PROBLEM_STATEMENT` 启动。无可用对象或无法辨认时保留真实停点。保持命令原键，受权、版本或关键事实变化后先重读。
- 已启动后仅按现行服务端 Case、目标、Scene、活动 Node 和正式题面继续。A1001 进入与补充、A2001 可获准的首答及独立选项、已实现可达的 A2002–A2010 输入、选择、时间线、总结信号及中断恢复均承接当前合法事实和原动作。A2001 家长原话与节点选项分用消息和节点应答；A2010 需已确认的当下理解及已验证时间线证据。缺少专业内容、授权或者无法确认恢复位置时循实际停点。
- 在评估页已核实案仍为当前 `OPEN/PROBLEM_FORMULATION`，且服务端返回可供当前家长阅读的同案 `PRESENTED/CURRENT` 理解时，提供查看该理解的直接入口。本人点击后重核准确案与原版，再打开现有同案理解面板。保留该面板的资料披露、未确认状态和本人另行决定。现有评估题目、选择和恢复入口分别按其实际依据呈现。

## Non-goals

FE-003 持有共享入口只读与合法交接。跨会话可用的是发布的当前版首述引用或旧首述确认。原文及旧键查找按各自权限。复发创建和主案切换归 FE-014，监护同意操作归 FE-002/015，后续业务及未获准专业题面按各自范围。正式视觉循适用 Step 4。

## Upstream Traceability

[AUTH:V1-PRODUCT] U05
[AUTH:V1-PRODUCT] U06
[AUTH:V1-PRODUCT] V1-C02
[AUTH:V1-PRODUCT] V1-C20
[AUTH:V1-PRODUCT] V1-C21
[AUTH:V1-PRODUCT] V1-C28
[AUTH:V1-PRODUCT] V1-D01
[AUTH:V1-PRODUCT] V1-D02
[AUTH:V1-PRODUCT] V1-C04
[AUTH:V1-TECHNICAL] Phase 1：Common Core 地基
[AUTH:V1-TECHNICAL] Phase 2：Digital Use Scene 忠实实现
[AUTH:FE-IA] 8.2 Problem Formulation
[AUTH:FE-INTERACTION] 22.1 Problem Formulation

V1 技术 §28.11 的获准当前 Case 和事实采集。沿用原 FE-004 `a286604274bbe6f570188ff62f7ae34c76332dea` 所列 W1／W2／W3 分工。 [W2 已合入交接](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/33#issuecomment-7272497286)

## Business Semantics Assessment

T016 · U05（Plan AI 1 冻结）。普通成年家长在「我的」完成孩子建档，现有合法读取确认原问题仍为本人家庭唯一开放、待起评的主案时，可点「回到这次问题」直接看见最初记录与选人入口。点击后重新核对本人、家庭与原案。只读返回，不自动选刚建档的孩子，不披露原首述。按原有可辨对象和补称呼流程，由家长明选并单独确认后才可启动评估。换案、失权、身份变化不沿用旧目标或称呼。保留继续建档、返回家庭资料、邀请、本人确认和未知结果、写入中保护，不更改监护、隐私或暂停中的用途。

首述是同案家长当次所写。服务端确认记录后才展示成功。当前案、成功记录和评估资格各自保有来源。客户端按已授权事实及用户手势调用现有 W2。

评估后直接查看以同案当前理解的可披露版本提供实际返路。查看零写入，确认或其他响应仍由 FE-005 的现行操作处理。

## Backend and Contract Dependencies

T016 沿用下列正式操作。基线 bf10b19b 的 .specify/contract-source.json 锁定 db4c6570f97744f6470b7c321443456fa28fd14e，OpenAPI JSON / d.ts 的 Git blob 分别为 d44bc95ca3901f076becc5e023d8d2f577fbbe03、3fac59d521fd86148bbba83702c0a304f1aa4821。#414 的 CURRENT_ASSESSMENT_TARGET_CHOICES 仍是当前首述选人的来源。无可用响应时不推断，不新增合同或声称真实环境已验证。

[CONTRACT] POST /api/v1/cases
[CONTRACT] POST /api/v1/cases/{id}/assessments
[CONTRACT] GET /api/v1/cases/{id}/scene
[CONTRACT] GET /api/v1/cases/{id}/scene/nodes/{nodeCode}
[CONTRACT] PATCH /api/v1/families/{id}/members/{personId}
[CONTRACT] GET /api/v1/cases/{id}/problem-formulations/current
[CONTRACT] GET /api/v1/cases/{id}/goals/current
[CONTRACT] POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses
[CONTRACT] GET /api/v1/me
[CONTRACT] GET /api/v1/service-entry
[CONTRACT] GET /api/v1/families/current
[CONTRACT] GET /api/v1/cases
[CONTRACT] GET /api/v1/cases/{id}
[CONTRACT] GET /api/v1/cases/{id}/return-summary
[CONTRACT] POST /api/v1/cases/{id}/messages
[CONTRACT] POST /api/v1/data-requests
[CONTRACT] GET /api/v1/consents
[CONTRACT] POST /api/v1/consents/{id}/revoke
[CONTRACT] POST /api/v1/consents
[CONTRACT] GET /api/v1/cases/{id}/messages/initial-statement-receipt
<!-- #100 已同步 #442 的两题技术合同。原 wp2-core-assessment-release 的正式专业批准与实际发布仍是开放和验收条件，见下文。 -->
[CONTRACT] GAP: local:wp2-supplemental-release 01000 具体专业测评包、题面、答卷及结果合同未发布。仅阻断实际补充测评分支；如与普通主线共享路径无法证明分离，依现行治理保持受影响组的阻断，由 Plan AI 2 作有限分组评估；不得扩大至无关工作。

前端受控父 `f6500cc9489229e0eb95fbdc21cee6f03e9e9c2c`，后端发布源 `6df6aaa0c7cf4de73a21a51e1f2fb219841d8e48`。JSON blob `06d2a48c39c52d7c5363448a4d5b54d8cc565e7f`，TypeScript blob `b10c697392dc6d4bf236b9feba00c28765b4a9e6`。既有已获准主案可从列表、详情及正式默认回访读到。若用户还无主案，另经原 W1 明确开始取得并重新读回主案才可进入。W2 的 `CASE_SCOPED` 采用重新确定的实际主案，无需依赖 W1 首建 201。 [原 W1/W2 合同](https://github.com/pyxm1618/xiaoshuyin/pull/246) · [回访发布](https://github.com/pyxm1618/xiaoshuyin/pull/379)

公共技术父为 `362a42de4eda2fc16d920c867b27ad75c0332f04`，生成合同锁定已发布 #414。JSON blob `799f8bf9a63a3556fc2cc3bcf08d76845afb344b`，类型 blob `f35813e7a50fc61d78254dec87754a625f2f36c1`。 [正式生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/packages/generated/openapi.json)

T008 以现行前端 Main `57446008089462d37746b95e794f12e628e22501` 已锁定生成合同 `0936da22c0b6a08b42bef76d7ac9b20ae168c1b3` 为准。Case、默认回访和当前理解读取各保有当前会话与版本；现有目的地面板保持自身的获准读取。 [现行生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/packages/generated/openapi.json)

## Acceptance Scenarios

| 范围 | 实际可观察结果 |
| --- | --- |
| 定位与权限 | 当前有效成人及管理者、同一 Family、唯一准确版本的 OPEN/INTAKE 主案，并核默认回访和 Safety。空主案、非当前案、换家、失权及明确阻断为零写。 |
| 明确提交 | 空草稿保持未提交。校验用户输入和总长度后，仅本人确认发送一笔，绑定真实主案、来源、版本和所选模式。显示 201 的记录时间。已记录 409、版本冲突和失权分别按真实结果停步。 |
| 收据恢复 | 承接原账号、Person、家庭、Case、幂等键的只读收据核对。中断、空收据或无法确认的结果保持未知。原响应迟到、过期或换案不会恢复旧案内容、触发新 POST 或开始评估。 |
| 从正常首页开始 W1 | 已核允许且明确无主案才可以主动建。同键重试按服务端结果，201 后读回当前案。无手势、已有案、无法确认或失权时零自动建案。 |
| 新案或已有案首述 | 保留原 W2 定向断言。同次获准新案可进入 W1 模式，已有当前案沿 CASE_SCOPED。弱网与重读依据原键实际收据及当下权限。 |
| 当前首述和旧首述分别起评 | 验证普通新主案及复发切为主案，在当次写或换会话均能用 #414 选择已存在的孩子；旧首述使用 #407 两次读和明确确认。不可辨、无选项、案版本冲突、关案和撤权对应重读或停止。 |
| 实际可达评估节点 | 从 A1001 至当前可用的 A2001–A2010，验证家长原话首答与节点选择分别提交，动作与答复准确绑定，回退或不能继续时只读，核对实际时间线及总结依据。 |
| 从评估查看同案当前理解 | 在有获准当前版时可主动直接查看，再由原面板展示同一可披露版本。点击及面板首读均核对应的 Case 和理解。换案、失权、安全或版本变化时收起不再适用的内容、标题与动作，提示重新核对。草稿、遮蔽及无可读正文时无直接查看动作。保留正在进行的评估和恢复操作。 |

## Acceptance Evidence

现有本地整合和独立 HTTPS 回环证据支持此范围。实际候选按准确冻结版本重跑 T001–T003。目标家庭会话、真机和正式产品验收各自取证。


## 工作包二 · 普通新家庭核心闭环（Plan AI 1 Specify / Clarify Freeze）

日期：2026-12-12。总负责人已在本轮明确批准原 FR-01～07 增量范围、主要产品裁定和 01000 独立条件依赖。此为原 FE-004 规格的有界续期，不创建 FE-019，不覆盖前序已获审及已完成的业务。范围内的其他 Slice 各保有原归属。此次冻结仅为产品规格，不能代替 Plan AI 2 五工件复核、Audit 1、Owner 开发授权和规划 PR 合入。

### 基线及继承

- 前端 Main `e2c4949637b0f6b90619c376f20a5775ae23a459`，原 FE-004 spec blob `c81d9fb1b8c89cf1484c69467ef657b116dc592d`；#85～88 已合入。#88 的独立差额 Audit 2 [正式记录](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/88#issuecomment-7647654179)，[Main CI](https://github.com/pyxm1618/xiaoshuyin-frontend/actions/runs/48949490038) 六项通过；未找到单独签署的后验收回执，不代签。
- 后端 Main `ed7ab380d0c7c250c74fe91fa1daca3f93aceee8`，#436 已合并，由原工作线独立接续；#435/#438 保留原本地成果与各自等待条件。本包不开发这三条线，不新增持久拒签。
- 逐一核对前后端四份上位 Docs、Frontend README、冻结体验原则、信息架构、关键状态与体验模型、屏幕架构，九个 blob 9/9 一致。V1 产品 blob `139cbe39153fcc5303b46a9d0f2b77e37a547030`、技术 blob `6e4f449bffb4aa776479b9ffbd82b9bf493113a2`。锁定生成合同源仍为 `3b4564373447c38409d2451cf836546695d4d99c`；前端 JSON/TS blob `a32415578f16439136040674663954bf48c6c8cb` / `c908f327fa29dd1eaffd69395d1dd5b83d0145dd`；后端最新 JSON/TS blob `733ccaf25e73898a81c605211c9d21daa406f53e` / `57b30d4c171f94f50b21ddc26be92199ba636c6e`。对 scene GET、node GET、node responses POST、current formulation GET 的 operation JSON 与递归本地 $ref 闭包逐项比较一致（4/4），并非全量生成类型或 freshness 证明。规划及正式准入仍按仓库规则做真实同步/影响评估，不自行同步或绕过门禁。
- FE-002 T001–005 普通登录、建家、孩子建档及必要同意；FE-003 T001–003 正常当前案及进展；FE-004 T001–008 W1/W2/W3、A1001、已发布的 A2001–A2010 部分、现有恢复及理解直达；FE-005 T101–104 当前理解读、更正、异议、明确确认；FE-006 T101–106 含首次本人现况基线、首次 SAVE、独立 CONFIRM；FE-007 T001–005 干预选择、计划草稿、可行性、确认、任务/反馈及同案重登；FE-013/014 的已交付连续性及 #85 家长重登恢复，全部按实际适用范围继承。#86–88 保留各自已完成范围，不纳入本包新开发。原有限任务登记不得被理解为整个 Slice 全部专业/生产外部依赖已解除。
- FE-018 A–J 十个案例历史上已有本地行为证据；当前 Main 的正式治理回执仅证实 17 个 Slice，未取得 FE-018 原规格实际目录与原始证据索引。本包保留原 FE-018 验收义务，不虚构其已合入、不创建新编号；由原本地执行者交原目录/工件身份，Plan AI 2 决定在现有合法路径登记本次跨 Slice 验收。若原记录只在本地，须沿既有治理取得准入，而不是自设新生产 Owner。

### User Scenarios & Testing

US-1 (P1) 无历史业务资料的普通成人家长，从正常小程序入口接受必要说明、合法登录、建家、孩子最小建档及适用同意，真实 W1/W2/W3（主动建案、首述、选择孩子、起评）；A1001/01002/01003 以真实答复使后端得出合法继续数字使用路径；读取同案真实第一份问题理解，遵循原 A2003–A2010 准备及正式门禁，按现有明确确认、首次目标保存/独立确认、干预/计划可行性与生效以及首笔执行反馈完成旅程。不能把业务阶段值当作已生成的理解，也不能用 A2010 方案总结替代 Problem Formulation。

US-2 (P1) US-1 同一账户、家庭、孩子正常退出或结束会话后再次正常登录，按服务事实定位同一主案、生效方案、获准任务与原反馈；不重建、不自动写、不依赖旧页面内存或开发者注入。

US-3 (P1) 题面不可用、版本变化、信息不足、事实冲突、F 优先分流、Safety、失权与拒绝依正式合同如实处理。01000 仅在合法进入该条件分支、01004 当前真实同意及实际正式专业包可用时完成，未发布不得虚构完成。任何分流都不得强制走普通 A2003。

### 已冻结功能要求（FR-01～07；原批准范围）

| ID | 产品义务 | 实际归属及范围 |
|---|---|---|
| FR-01 | 01002 读当前正式题面和版本、合法多选、用户明确提交、读回实际结果及继续资格；无可用内容如实停步。 | FE-004；补实际答题能力，不重写 A1001 |
| FR-02 | 01003 读正式题面和版本、合法单选、明确提交、读回真实综合分流；不得在 01002 的优先条件未排除时强推进入。 | FE-004 |
| FR-03 | 01002/01003 依服务端当前可达、原因及资格进行补答/更正/恢复；保留缺项、冲突、未知与历史的区别；无正式更正授权不写。 | FE-004；保留已获审 A1001 correction |
| FR-04 | 01004 既有精确披露及本人选择后，01000 在正式包、可用题目/类别、当前同意和真实答卷/结果合同到位时支持真实测评；当前先保留真实 unavailable。 | FE-004；独立条件依赖；不阻断普通主线 |
| FR-05 | 真实评估提交经后端确定性路径产生第一份理解并衔接现有 FE-005。读实际准确 Case/理解 ID 与版本，继承现有更正、确认及后续准备；仅修复可复现接线缺陷。 | FE-004/005，既有入口及面板优先复用 |
| FR-06 | 在普通入口把已交付目标 SAVE/CONFIRM、干预/计划、首笔反馈及重登同案恢复连续连接；仅修实证直接断点，不预设新功能或变更其他 Slice 的产品职责。 | FE-002/003/005/006/007/013/014 各按原归属 |
| FR-07 | 由同一空白合成家庭从普通入口完成上述整条真实业务链并二次登录；记录实际动作、同案版本、回执与独立读回；仅补本次缺失的验收证据，继承有效旧回放。 | 原 FE-018 跨 Slice 业务验收责任；实际路径待原本地交接核实 |

### Clarifications（已批准；不重新询问）

1. 01002、01003 正式原文齐全，不是专业素材缺口。以 V1 产品需求第二层 [01002 L889–916](https://github.com/pyxm1618/xiaoshuyin/blob/ed7ab380d0c7c250c74fe91fa1daca3f93aceee8/Docs/V1产品需求.md#L889-L916) 与 [01003 L919–942](https://github.com/pyxm1618/xiaoshuyin/blob/ed7ab380d0c7c250c74fe91fa1daca3f93aceee8/Docs/V1产品需求.md#L919-L942) 为确切出处。原题干和各 A–F 选项逐字使用，不重新编写、不新增量表/临床解释、不把产品原文等同正式发布。专业原稿已有 Owner 来源确认，不另索作者姓名、机构或证照来质疑原稿。
2. 01002 已知答复选择 1–2 个不同 A–F；A 普通选项，可与任一其他项并选；不得静默丢弃超限项。01003 已知答复恰选一项。未知、未采集、拒答等仅在合法合同允许时保真。F 优先、先 01002 后 01003、已存在双 F 时 01005 优先且保留证据；具体分流、INSUFFICIENT/BLOCKED 及合法恢复由服务端裁决，不以时长或前端排除法定路。
3. [#339](https://github.com/pyxm1618/xiaoshuyin/pull/339) 已明确原题和选项已有、仍 UNAVAILABLE、须确切版本/用途真实发布及适用许可后另获有限交付授权。依 V1 产品需求文档使用规则第5条及 Professional Reviewer / Legal Authority blocking dependencies，已有原文不构成当前批准/生产发布。只要求提供对应已存在的批准或最小必要发布证据；有明确法律适用要求时才索相应当前许可；不虚构审查、阈值、批准人或第二套平台。
4. 01000 为条件依赖，普通主线不必完成，单列签收。01004 的正式知情同意不等于具体测评工具批准；不同意返回不生成答卷。无正式包时只验不可用，类别选择不能被标记为测评完成。
5. 第一份理解由后端已有确定性 Evidence→Problem Formulation owner 路径产生。[实际事务交接](https://github.com/pyxm1618/xiaoshuyin/blob/ed7ab380d0c7c250c74fe91fa1daca3f93aceee8/apps/server/api/src/services/digital-use-node-response.ts#L634) 与 [确定性 candidate](https://github.com/pyxm1618/xiaoshuyin/blob/ed7ab380d0c7c250c74fe91fa1daca3f93aceee8/apps/server/api/src/services/digital-use-problem-formulation.ts) 已存在。继承 FE-004 T008/FE-005；不新增生成按钮、模型服务或直接 phase 改写。现有理解及目标独立确认门禁不得提前。首个目标既有 SAVE/CONFIRM 不立项。
6. 可用合成家庭身份/输入在合法隔离真实服务中通过正常入口创建记录；禁止注入 Case、评估结果、理解、目标、计划、任务、反馈等中间业务对象；组件 fixture、历史页面回放只作其实际范围证据，不能拼接为连续真后端 PASS。首笔反馈及重登是本次终点，不要求完成两条 stream、孩子参与、复盘、持久拒签。Safety、授权、版本及身份一直有效。
7. 外部依赖按局部范围和真实路径隔离；能独立核验的入口、下游既有能力和验收准备可以推进，不以假题面、假成功或减断言解锁。正式开发须取得对应范围有效 Audit 1/Owner 授权；计划、路径、分组、合同同步与测试方案由 Plan AI 2 负责。

### 实际合同差距与外部责任（非重新定义 API）

后端现行 [内容注册表 L363–382](https://github.com/pyxm1618/xiaoshuyin/blob/ed7ab380d0c7c250c74fe91fa1daca3f93aceee8/packages/scenes/digital-use/digital-use-node-content.ts#L363-L382) 明确三节点 UNAVAILABLE、无批准内容版本，返回题面/来源 null。现行 [公共 schema](https://github.com/pyxm1618/xiaoshuyin/blob/ed7ab380d0c7c250c74fe91fa1daca3f93aceee8/packages/contracts/src/digital-use-assessment-schemas.ts) 的 content.question 已可表达 SINGLE/MULTI、选择数及值/标签，content.authorityKind 仅 PRODUCT_FROZEN/null，POST node responses 仍 generic record；现有 [内部语义 L87–117](https://github.com/pyxm1618/xiaoshuyin/blob/ed7ab380d0c7c250c74fe91fa1daca3f93aceee8/apps/server/api/src/services/digital-use-node-semantics.ts#L87-L117) 已处理 01002 KNOWN/selections、01003 KNOWN/selection、真实 unresolved 状态，不等于已经公开、版本绑定的正式答题合同。

当前 [前端 prompt](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/e2c4949637b0f6b90619c376f20a5775ae23a459/apps/miniprogram/pages/assessment-response/prompt.ts)、[command](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/e2c4949637b0f6b90619c376f20a5775ae23a459/apps/miniprogram/pages/assessment-response/command.ts) 尚无三节点答题/提交承载，[recovery reader](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/e2c4949637b0f6b90619c376f20a5775ae23a459/apps/miniprogram/pages/assessment-recovery/reader.ts) 已有 01002/01003 更正目标标签及不可用提示，但可打开的 correction prompt 目前只有 A1001；不得只改提示或开启写入冒充恢复。

| 责任方 | 缺口/实际解除条件 |
|---|---|
| 专业内容/发布责任方 | 针对原文两题提供精确题面出处、确切内容版本/hash、适用范围/用途、当前真实批准及发布、撤回/过期规则等既有 Authority 要求的记录。复用现有原文与批准，不要求重新提供原题。 |
| 后端 Slice 12 | 复用已有正式 GET/POST 端点与内部处理，确定正式可消费的题面、合法选项、内容版本/批准来源、答复结构、提交和版本/资格绑定、合法补答/更正及读回。当前性的后端校验和 stale/revoked 等实际失败必须有可验证合同。不得把内部 schema 或 generic 包络当作已开放生产答题。具体是否沿 #339 原版本发布模式或需补正式 schema，由后端 Owner 最小裁定，不预设新增 endpoint 或量表引擎。 |
| 01000 专业内容、Slice 12/D6 | [#268 原 intake](https://github.com/pyxm1618/xiaoshuyin/pull/268) 继续有效；实际情绪/亲子互动测评工具、版本、题目、合法使用、评分/阈值/解释（仅正式批准）、预计耗时、真实答卷/结果、当前授权与 Consent。现有 [handler L967–1043](https://github.com/pyxm1618/xiaoshuyin/blob/ed7ab380d0c7c250c74fe91fa1daca3f93aceee8/apps/server/api/src/services/digital-use-node-semantics.ts#L967-L1043) 仅 category→APPROVED_INSTRUMENT_UNAVAILABLE/HOLD，不完成测评；不从此推断必须另造系统。 |
| 干预/服务发布与环境负责人 | 复用真实可用的干预目录、适用资格、方案/任务/反馈服务、正常微信登录及获准隔离环境。未验证当前正式可用性；各自负责既有发布，不重新开发 FE-007。无真实可用干预或环境时不得声称普通主线全通。 |
| 前端原 Slice 责任方 | 对 FR-01–04 只消费正式可用合同；对 FR-05–06 先验证现有接线，只修实证断点；FR-07 实跑时按原验收和证据治理。其他线无需等待 01000。 |

### Acceptance Scenarios / Success Criteria

| AC | 可观察通过标准 |
|---|---|
| AC-01 | 一次真实普通登录→建家/建档/必要同意→首述/选人→评估→第一份问题理解→明确确认→首次目标 SAVE/CONFIRM→真实 ACTIVE 方案→首次反馈；同一合法身份、家庭、目标、主案的逐步真实服务回执及独立回读。 |
| AC-02 | 01002/01003 逐字正式题面、合法当前版本及选项；合法明确答复读回真实分流；超限、错误、陈旧、不适用或不可用时无虚假完成。 |
| AC-03 | 正式可达缺项补答、更正及恢复；不覆盖历史、不默认分流；F 优先、未知、冲突、失权、安全按实际服务行为；仅新增适用定向负例，不重新测试全部有效旧范围。 |
| AC-04 | 01004 同意/不同意与 01000 真实专业测评完成分开；仅有真实当前批准包才允许测评题面、提交、真实反馈，否则如实不可用且单列 EXTERNAL DEPENDENCY PENDING，不计实际测评 PASS。 |
| AC-05 | 第一份理解为真实后端产生、同案可读准确版本，沿原入口确认；无正文或版本/授权变化时真实停步，不新增生成。 |
| AC-06 | 同一账户正常退出再登录，恢复同一主案/方案/任务/反馈，无重复创建、确认、激活或反馈；换案、撤权与过期不复用旧内容。 |
| AC-07 | 精确候选、环境、真实业务动作/回执与独立读回可复核；保持原证据与冻结成果；合成资料允许，预种中间业务状态或 mock 成功不能证明整条旅程。 |

普通主线 AC-01/02/03（适用部分）/05/06/07 全部真实通过、适用独立 Audit 2/正式 CI、Owner 合并后 Main 验收才可签发普通主线完整交付。01000 AC-04 依发布情况单列；若只有这一外部依赖，不能因此扩展或阻断已真实通过的普通主线，也不能声称所有条件分支均完成。若 01002/01003 或实际可用干预等普通主线条件未满足，普通主线不得签 PASS。

### 本地材料有限补核（不阻断远端 Spec Freeze）

原执行者仅需从 `/Users/milushangdi/Documents/Codex/2026-12-10/new-chat/` 交以下原件的适用段、准确文件路径、时间/版本与对应回放来源，不重复整理全部工程：
- `outputs/视觉还原前功能清单.md`：U01–U09 对应完成/剩余项、A–J 案例及与本闭环有关的线框修正。
- `outputs/前端推进方案.md`：普通首登到反馈及重登实际入口、阶段交接、已有通过记录。
- `outputs/线框原型需求审核.md`：首次评估、理解、目标、方案、反馈、重登涉及的已批准产品裁定。
- `work/previsual-admission/前端预视觉准入执行交接.md`：FE-004/005/006/007/013/014 与 FE-018 既有审核、真实业务回放原始路径和适用范围。
- 由上一文件索引提供 FE-018 A–J 原目录、实际回放/验收文件路径、Git/head 或本机版本标识及证据类型；确认是否存在一条完整空白家庭真实服务回放，列实际停点；不能猜测尚未取得的文件名。原 `#435/#436/#438` 候选不在本包范围，无须移交实施。不存在影响本包的实质冲突就直接继承；只有新证据改变业务范围才回到 Plan AI 1 有限续期。

### Freeze and handoff

本次仅在原 FE-004 spec 追加已批准跨 Slice 工作包要求及两项局部合同缺口，不删除 T001–T008 或既有规格文字、Audit 1、实现、任务登记和历史证据；不改上游、生成合同、工程门禁、ownership 或产品代码。FR-05/06/07 仅为原 Slice 衔接与验收义务，不授予 FE-004 其他所有权。Plan AI 2 必须按原有 `specs/README.md` 同一规划 PR 补 Plan/Checklist/Tasks/Analyze、受影响路径/依赖、精确候选五工件 Audit 1，解决全量 freshness 和任务组共享路径约束；旧 Audit 1 仍是旧范围历史证据，不可充作本增量 PASS。Spec Freeze 不等于 Planning Freeze、MERGE SAFE、生产批准或开发授权。未能在当前环境执行本机 Spec Kit CLI；使用 GitHub 原有 feature 目录和仓库规范的远端冻结提交作为准确输入，Plan AI 2 按既有 Spec Kit 实际前置及门禁运行。无其他产品决策待重新询问，外部未决是发布事实和环境条件，不是需求未澄清。

### #100 后的适用范围（承接 #89）

以上发布状态及缺口为 #89 冻结时点记录。前端 #100 已绑定后端 #442 两题正式读写合同，解除 01002/01003 技术合同缺口。FR-01～03 仅准备用于实现及受控隔离验证。只有获准的合成家庭、当前有效资格、用途及批准租约、准确发布装配均满足时才可联调；不得绕过服务授权或本地补题。真实用户开放及普通主线终验仍须对应版本正式专业批准、适用许可、有效发布与撤回保障。缺少任一适用条件按不可用处理。FR-04 的 01000 缺口独立保留。

### U05 既有 A1001 补答澄清（#102 后）

当综合分诊资料不足，家长只可按当前服务明确开放的 A1001 补充事实。暂停本身不授予写入。已完成的原题仍可作为明确的补答目标，不要求它重新成为活动题。补答后以重新读取的实际停点继续，不猜测下一题，不自动提交。

## T014 A2001 本人首答的模型用途选择

有权的成年照护者可在本次 A2001 题下单独查看本人一条新首答的模型处理说明、决定和当前有效性。只覆盖本人有权决定的部分，不推定孩子、第三方或混合内容具备许可。首次无决定时保持未选。可退出、明确拒绝或明确授予，均不默认选择。与答题、监护同意、普通服务授权和补评选择分开。未选、拒绝、撤回、告知不可用或单独读取失败不额外阻断本来获准的保存；原有权限、安全及失效检查不放宽。

同一未答题位重登可重新读取。本人持有准确原授予引用时，答后仍可单独核对与撤回。撤回不删除原回答，不宣称撤销既往传输。本人选择本身不触发模型、建任务、入队或外发，不承诺 AI 回答。保存结果、原题选项和本条回答的删除申请维持原行为。已答后重登且无旧引用时，由 FE-014 T109 从本人案内明确选择一条决定，沿用本项精读和撤回，独立于当前题位。

## T015 正常版本暂停本人模型用途

原题、重登同题和答后回执均不提供 A2001 本人模型用途入口，不读写该用途，不显示已授权。此限制优先于 T014 的正常页面挂载要求。未开放不表示本人拒绝、已撤回或记录被删除。保留原决定及隔离演练中的本人查询、精读和明确撤回。不得自动转授、启动模型或外发。普通答题、监护、补评及其他资料权利保持原状。

## T017 · U05 本人仍想继续解决手机使用问题（Plan AI 1 冻结）

家长从原问题核对当前评估时，只在当前获准且题面有效的 A2001 上，若同次 explicitIntentSubmission 的 when 为 USER_EXPLICITLY_STATES_INTENT、field 为 choice、acceptedValues 含 CONTINUE_DIGITAL_USE，可主动选择「我还是想继续解决手机使用问题」。这是本人表达意愿的独立操作，允许 question.options 仅列一般建议。保留建议的原有资格与原标签，两者互斥、初始均未选。本人选定后另行确认，才按当前题位提交 choice。只按服务端回执和重新读取的可用结果核对后续题或理解。不得从文字或失败推断意愿、预设 A2003、宣称已生成理解，或提前展示 OTHER_CONTENT 和三项澄清。

家长也可以只写原话。快捷选项可填入空白输入框，仍可修改。原话非空且不同时须让本人明确保留或替换，默认保留。填入不提交、不代选。沿用首答挑战、本人提交、结果未知的原键重试、409 同题重核及换人清空。对话 201 且 persisted 为真时仅说明回答已记录、暂未获得对话结果。本人可从该回执点击核对原案当前评估，无需再次发送原话。保留原消息的删除申请与回执，确认中、提交中或结果不明时不得因新入口丢失状态。T015 的正常版本隔离继续生效。

普通「核对当前评估」的 A2001 题面也能直接触达上述本人原话。与「最初的记录」复用同一组件及合法重读，同一时刻只有一个输入和一份草稿。只在当次已核准的 firstAnswerChallenge 有效时可提交原话。缺少挑战不表示已答，不影响独立表达继续意愿。

## T018 · U05 家长查看已获准的手机使用建议（Plan AI 1 冻结）

家长明确选择了解建议后，只在现有同案、同目标、同版、可达且活动的 A1000 读取中，展示本次服务已经准予披露的完整正文。仅接受 AVAILABLE、PROFESSIONAL_PUBLISHED、非空正文、question 为 null、missing 为空，且内容版本非空并与来源一致。来源须与 Docs/V1产品需求.md 的 v3.9、Git Blob 41a04a12db3d3a6ce59141e136de968f8a4944ee 及「使用手机的建议」相符。原文含历史参考限定，原样展示。依据为 V1 产品 957–999、1889–1935、V1-D43 及 V1 技术 §7.5、§12.2A。

本次不可用或来源不符时不展示正文或旧内容，沿用缺项提示与当前仍合法的返回操作。撤权、身份或个案变化沿现有保护。保留原 RETURN_MAIN 明选、确认及读回，不由已完成节点推断可再次答题。其余节点规则不变。不得内嵌专业原文、推算年龄或时长结论、增设模型处理或替家长选择。未获准发布前仅做隔离验证。

## T019 · U05 从当前理解和方案总结回到进展及重登查看（Plan AI 1 冻结）

家长从评估直达当前理解，离开该面板时可明确回到同一问题的进展，确认后或先保存目标后仍可按当前获准节点继续准备。生成并核实 A2010 方案总结后，同样可回到该问题的进展。重新读取当前主案和最新案版，在原进展页保留理解与目标、家庭联盟、手机约定各自合法入口。即使 Scene.currentNode 指向 A3000 且 A3000、A4001 同时活动，也不把任一路当成下一道评估，不代选、不确认目标、不启动计划或提醒。只改上述返回的目的地，不更改表单、写入、重试或暂缓语义。其他评估和返回首页行为不变。

同一家长换会话后，沿原进展按需查看该案已生成的方案总结。仅以本次有效授权、同案同版 Scene 和当前已确认且有效的问题理解为准。由已完成 A2010 的输入、输出引用唯一关联 A2007 时间线和 A2010 总结，核对总结来源及所依据的时间线，复用原文档展示，不猜测最新一份。读取失败、失权、切案、引用不符或结果过期时不沿用旧展示，不拦截其他合法入口。不得本地重建、跨会话缓存、重复生成或写入。依据为 V1 产品原 A 2010、V1-D07/D08/D30/D31 和 V1 技术 §12.3B.6 及 A2007/A2010 产物约束。

## T020 · U05 了解其他内容后返回首页（Plan AI 1 冻结）

家长在 A2002 按正式题面明确选择“希望了解一些其他内容”并提交，沿原节点应答，待写入回执和重读均核实同案、同一评估对象、同一场景包及同一已完成修订的 A2002，分支与当前返回原因均为 USER_WANTS_OTHER_CONTENT，且没有活动后续或待补充要求时，显示已记录选择，用既有按钮回到首页。不能把已完成的 currentNode 当作下一道题。结果不能核实时不声称返回成功，不追加写入。愿意进一步评估和坚持继续当前问题仍按获准下一步进入 01004 或 A2003，不由前端决定分流。

家长换会话后，从同一问题核对当前评估，只有本次授权读取的同案同版 Scene 仍明确显示上述 A2002 完成事实及返回原因时，才沿既有只读提示说明选择已记录，可回首页。不重开已完成节点，不复用旧回执，不代替本人再次选择。失权、缺证据或已有其他活动和恢复要求时，保留原有核对与补充路径。依据为 V1 产品 A2002 三种选择和 V1 技术 §12.3A。

## T021 · 默认 Scene 契约兼容

用户原有路径不变。普通评估：按本人选择提交一次、无选择器读回同案，只有同目标与同修订获准的回复才显示下一步。本次只保留无 view 的既有语义；不请求额外身份、不启动新的评估或后台动作。

## T022 · U05 本人从查看建议返回后的明确新选择（有限规划）

当原照护者从一般使用建议的独立 RETURN_MAIN 返回主页面后，原当前主案仍开放且处于评估阶段。本人主动从原案详情核对是否可继续，且本次授权的 A2001_AFTER_ADVICE 明确 AVAILABLE 才显示未预选的继续选项。选择与另一次确认分离；只浏览、冷登入、返回、旧首答或旧回执不产生命令。正文暂不可用不等于本人已阅读，也不妨碍服务真实核准继续。只在原 Case、本人和目标以及原完成链的两节点修订与当前场景版均匹配时沿独立 CONTINUE_AFTER_ADVICE 命令完成本人本次 CONTINUE_DIGITAL_USE；原 A1000 只有 RETURN_MAIN，禁止从 A1000 直接推进、重新首答、猜测专业内容、重发报告/挑战或自动确认理解。仅在真实写回执与当次权威无 view 读回均核实同案同目标同场景、原 A2001 同访次完成修订恰加一、A1000 原修订、USER_CONTINUES_DIGITAL_USE、唯一 A2003 的 currentNode/activeNodes/nodes 一致并当前理解确为 PRESENTED 时才表示已核实。真实访次标识通过隔离库证据核验，不能凭页面臆造。

请求未核实不得猜测成败；有事实证明进入原派发路径的未知结果仅保同逻辑内存请求键和原精确载荷，由本人明确核回，同一逻辑不新键、不自动重发；无法区分派发前 guard 与派发后解码的 invalid 不授予重试资格。退出、换人、撤权、切案、当前版本变化和迟到回包均闭门，只有当前真实 401 回收当前会话，非 401 拒绝或服务故障不假称登出。有授权时按实际进展重新查询，不自动创建/重开/继续其它状态。保持原普通 Scene、T017/T018、原理解确认及全部既有权限和专业边界。
