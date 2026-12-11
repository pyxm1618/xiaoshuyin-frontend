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
[AUTH:V1-TECHNICAL] Phase 1：Common Core 地基
[AUTH:V1-TECHNICAL] Phase 2：Digital Use Scene 忠实实现
[AUTH:FE-IA] 8.2 Problem Formulation
[AUTH:FE-INTERACTION] 22.1 Problem Formulation

V1 技术 §28.11 的获准当前 Case 和事实采集。沿用原 FE-004 `a286604274bbe6f570188ff62f7ae34c76332dea` 所列 W1／W2／W3 分工。 [W2 已合入交接](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/33#issuecomment-7272497286)

## Business Semantics Assessment

首述是同案家长当次所写。服务端确认记录后才展示成功。当前案、成功记录和评估资格各自保有来源。客户端按已授权事实及用户手势调用现有 W2。

评估后直接查看以同案当前理解的可披露版本提供实际返路。查看零写入，确认或其他响应仍由 FE-005 的现行操作处理。

## Backend and Contract Dependencies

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
[CONTRACT] GET /api/v1/cases/{id}/messages/initial-statement-receipt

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
