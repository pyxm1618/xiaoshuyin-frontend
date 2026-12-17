# FE-013 家庭整案回顾

**Slice**: FE-013
**Kind**: BUSINESS
**Business Semantics**: CHANGED

原 FE-013 双专题和联验记录见 `ca74f60` 的同一规格。该记录保留 A5001/A5002 的范围、独立对象、专业素材和历史。#370 已发布整案回顾，本轮冻结已可操作的 `CASE_OVERALL` 及两条正式可读的专题历史。

## Scope

- 在普通当前案的复盘入口独立查看两条已获准历史。A5001 保留原联盟选择修订和每个目标修订；A5002 保留原生效约定版本和修订。仅投影服务证实由当前 Account／Person 提交且可展示的历史完成记录。用户可回当下可用的精确联盟目标或实际生效约定。无可用目标时回进展原入口。

- 普通成人从「进展 → 照护计划 → 查看计划回顾」打开自己有权读的同案确切版。读来自本人已确认计划、其目标、原有执行反馈和保护条件。家长主动确认开始才发送 OPEN。同一版已有回顾只读。
- 本人从同一回顾的可披露反馈中明确选择本次依据，填写理由，另行确认继续、调整或重评。继续要按正式输入给下一次自行回访时间，保留证据和仍不确定项；调整在回顾完成并确认原版暂停后，沿 FE-007 的正式入口准备后继草稿；重评按正式 Case 状态回现行进展。实际结果以服务返回的同案、版次、状态和支持条件为准。
- 保存、断线、冲突、再次进入和退出时，按准确回执及该版回顾历史确认。历史只读可区分本次采用的反馈和其他获准观察。从确有前版关系的新草稿能打开原暂停版回顾，返回当前草稿。换案、失权、旧回包和安全暂停后不得保留可写状态。

- 当前普通家长在准确本人方案的 CASE_OVERALL 回顾中明确暂停，并可从同案重新登录后回看同一暂停。服务端提供准确可用的恢复目标后，家长填写并核对下一次回顾的日期、时间和时区，再明确提交一次恢复。准确回执与读回一致后恢复同一版本的原执行、反馈和随访入口。保持旧回顾和已取消随访历史；实际资格、保护及新排期由服务端裁定。
- 家长重登后，可从原问题的「查看照护计划」打开同案仍有效的本人原版。缺少本机会话中的版次时，服务端的同版 ACTIVE 投影须附可核的本人恢复历史，或提供当前可执行的 `PAUSE_PLAN` 目标。核对当前案及准确 Plan 后，接回原版执行、反馈、回顾和随访入口。该次导航为本人明确选择的读取。

## Non-goals

A5001/A5002 的正式专业内容与各自写入按原范围独立办理。可行性报告后的首份草案调整由 FE-007 持有。系统主动建议暂停、关案、维持、转介、安全解除、专业效果与真实通知依各自服务证据。

缺少本人恢复历史和当前暂停目标时的通用计划查找仍待正式来源。随访时间不作为计划版次来源。

## Upstream Traceability

[AUTH:V1-PRODUCT] V1-D27
[AUTH:V1-PRODUCT] V1-D28
[AUTH:V1-PRODUCT] V1-D29

[AUTH:V1-PRODUCT] U15
[AUTH:V1-PRODUCT] V1-C06
[AUTH:V1-PRODUCT] V1-C07
[AUTH:V1-PRODUCT] V1-C10
[AUTH:V1-PRODUCT] V1-C11
[AUTH:V1-TECHNICAL] Phase 4：执行闭环
[AUTH:FE-SCREENS] 4.6 Review Screen Coherence

## Business Semantics Assessment

A5001 与 A5002 的对象、受众、可达性、内容版本和历史结果各自独立。机械整案 CASE_OVERALL 仍使用自己的本人计划和服务端下一步。历史仅显示原记录，不能从可达、问卷草稿、计划、日期或另一条完成推导当前专业结果。

照护者以准确计划打开和完成本人整案回顾，系统保留具体依据、本人理由、未知和当前下一步，普通业务路径按服务端更新后重读。正式证据判断、可用分流、权限、计划和等待状态继续由服务端裁定。

## Backend and Contract Dependencies

当前公共技术父 `362a42de4eda2fc16d920c867b27ad75c0332f04` 已同步后端 `af60173aefcf3540dc4f3cf3181c141ac80b74c9`。历史版本保留原证据。 [当前正式生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/packages/generated/openapi.json)

本地同步父 `01989610893a953884bb112c9c6f8300b4a92119`，后端 `af60173aefcf3540dc4f3cf3181c141ac80b74c9`。OpenAPI JSON blob `799f8bf9a63a3556fc2cc3bcf08d76845afb344b`，类型 blob `f35813e7a50fc61d78254dec87754a625f2f36c1`。整体回顾、方案调整和确认依据正式 #370。父级共用本人家庭和 Case 读层，FE-007 负责准确计划、已发布建议和后继草稿，FE-014 负责已排的自行回访。 [#370 实施说明](https://github.com/pyxm1618/xiaoshuyin/blob/0feb3d9cccf6197bcc3fa90ab3e6a4ef2db91c43/specs/phase4-caregiver-action-plan/implementation-review-complete.md)

[CONTRACT] GET /api/v1/me
[CONTRACT] GET /api/v1/families/current
[CONTRACT] GET /api/v1/cases
[CONTRACT] GET /api/v1/cases/{id}
[CONTRACT] GET /api/v1/cases/{id}/return-summary
[CONTRACT] GET /api/v1/plans/{id}
[CONTRACT] GET /api/v1/cases/{id}/reviews
[CONTRACT] POST /api/v1/cases/{id}/reviews
[CONTRACT] GET /api/v1/cases/{id}/followups
[CONTRACT] GET /api/v1/cases/{id}/tasks
[CONTRACT] GET /api/v1/cases/{id}/goals/current
[CONTRACT] GET /api/v1/cases/{id}/interventions
[CONTRACT] POST /api/v1/cases/{id}/plans/propose
[CONTRACT] GET /api/v1/cases/{id}/scene
[CONTRACT] GET /api/v1/cases/{id}/scene/nodes/{nodeCode}
[CONTRACT] GET /api/v1/cases/{id}/digital-use/contract/current/versions

正式 #420 已发布既有 reviews 读写入口的可选 `VOLUNTARY_PAUSE` 读分支和 `PAUSE_PLAN`、`RESUME_PLAN` 命令。前端 Main 已经 [#57](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/57) 同步后端正式合同 `d216e1274f7db7a58cced6a927a46360928c6ae6`。 [后端冻结与交付](https://github.com/pyxm1618/xiaoshuyin/pull/420)

T105 以当前前端 Main `57446008089462d37746b95e794f12e628e22501` 锁定的后端 `0936da22c0b6a08b42bef76d7ac9b20ae168c1b3` 为准。发现读取不带 `planVersionId`，服务端在本人当前案内定位已有计划。随后读明确定版的 Plan，并复核当前同案。复用准确 Plan 的现有任务读取和其他入口。 [正式定位实现](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/apps/server/api/src/services/caregiver-action-plan.ts#L2426-L2464)

## Acceptance Scenarios

| 场景 | 可观察结果 |
| --- | --- |
| 既有普通入口 | 准确已确认本人计划可另行开始，重复进入只读。同案非当前版本、他人回顾、错引用、只读或安全停点不给写入。 |
| 整案完成 | 同一版按服务已披露证据明确提交，继续可读自行回访，调整可以接准确前版的新草稿，重评按服务端已确认状态返回进展。只采用已核反馈。 |
| 历史与不明结果 | 先按当前授权和准确版本读回。原暂停版的完整回顾可以从新草稿返回阅读，再返回同一草稿。退出、未授权、错版和迟到均不采用。 |
| 两条专题历史 | 分别打开 A5001/A5002，各读原始目标或约定事实。返回真实当前目标，专业内容未开或不可达显示适用停点，安全无历史泄露。 |
| 本人暂停与重登回看 | 同案同版可明确暂停。重新登录时按以 Case 为范围的正式可选分支读获准暂停记录，读取不恢复执行，失权或无可披露结果时保留原入口的适用空态。 |
| 显式恢复 | 仅对服务返回的准确原版和恢复目标提交；确认回执与读回一致后回到原版反馈、回顾和随访。换案、Safety、只读、冲突或依据不足时保留服务端事实，不在本地创建新的排期。 |
| 重登后打开仍生效的原版 | 从原问题主动查看后，以同案、当前本人、准确 Plan 和 ACTIVE 投影接回原版。当前暂停目标可独立提供发现依据。无投影、版本不符、失权、安全或迟到时不挂旧计划。整个查看操作零业务写，不把历史恢复当成本次操作回执。 |

## Acceptance Evidence

复用原生源码与测试来源 `53d76f2a3cb0bc5acb9a6b737d19325f45de0af7`。按原路径重跑，并核对合法普通入口与有意动作、版本变化、拒绝及撤场。待独立 Audit 1 与候选交付核验。

`8f81a05` 的本地独立复演覆盖继续、调整、原版与后继草案往返及重评，专业版本与正式联调仍按各自证据。详见 [Analyze](analyze.md)。

## #425

从本人当前已约回访定位到同案确切计划，先看获准的原整案复盘。仅在本人另行明确确认且提交前重读仍给同一预约、同一计划和当前 ETag 时发原 OPEN。已开则读实际记录；同版不可用时无开启动作；核实失败给重试机会，真实换约和失权按实际状态显示。后端裁定触发来源。 [正式规格](https://github.com/pyxm1618/xiaoshuyin/blob/f0b21072a33db21baa50d35cdd034a1c9d20dd04/specs/phase4-caregiver-action-plan/spec-confirmed-return-review-entry.md)

## #436 本人补报观察后恢复原复盘

沿原 CASE_OVERALL 的 GET/POST reviews。本人在 OPEN／REVIEW 内从准确原版已有本人任务和部分执行或完成反馈中选一项已约定观察，填写等待原因并明确确认。无可核对目标时按服务实际状态展示。重登后在同一当前案可读本人原等待、观察方式与报告状态。补报明确区分实际变化、没有变化、暂无法判断、未观察和未提交，有获准原文才显示。补报保留 WAITING；只有本人确认、准确恢复回执与读回一致时才回同一 v1。原 COMPLETE 仍需独立确认和一次结算，实际获准的补报可作本人依据。

按同次服务 ETag、准确身份、当前案、方案与复盘核验。失权、Safety、非本流程 WAITING、错案错版与迟到响应不提供可写入口。旧任务和已取消预约保持服务事实。与 #425 已交付入口共存，进入已约回访仍须按原要求明确 OPEN；已恢复并核实当前复盘时结束消耗过的原预约定位。保留原本人暂停／恢复和已有三个结算动作。

沿用正式后端 [#436](https://github.com/pyxm1618/xiaoshuyin/pull/436) 的 `ed7ab380d0c7c250c74fe91fa1daca3f93aceee8` 及同源生成合同。新增 `WAIT_FOR_OWN_OBSERVATION` 读投影和 `WAIT`、`REPORT_WAIT_OBSERVATION`、`RESUME_AFTER_INFORMATION` 三个显式命令分支。冻结需求和业务边界来自 [上游正式规格](https://github.com/pyxm1618/xiaoshuyin/blob/9a758172e8410adb732f85be07b1c95e7a8a848f/specs/phase4-caregiver-action-plan/spec-review-wait-for-own-observation.md) 与 [Audit 1](https://github.com/pyxm1618/xiaoshuyin/pull/429#issuecomment-7639560181)。

## #461 本人重新登录查看已进入的维持阶段

家长次日重新登录，无需本机计划回执，从首页本人当前唯一 OPEN 主案的 MAINTENANCE 阶段查看服务已保存的稳定条件、保留做法、观察时间、复发信号和再次求助条件。按本地时间显示观察时点。只读本人已获准的记录，无需再次提交回顾。

若服务仅给同一回顾的已授权原记录和依据到期的完成记录，显示已完成与观察已过期，保留原历史，不再显示当前做法、观察安排或回顾待办。读取中途失权、切案、版本变化或第二读 404 时收起旧内容，允许重新查看，不自行推断依据到期。保留继续、调整、重评及暂停、等待、恢复的原操作。

T108 仅消费 [#461](https://github.com/pyxm1618/xiaoshuyin/pull/461) 的已进入记录。首次进入维持由 T109 沿 [#475](https://github.com/pyxm1618/xiaoshuyin/pull/475) 的保护观察办理。个人打卡及补报陈述不得替代这些观察。

## T109 本人回顾时记录保护条件并选择进入维持

家长从首页当前问题的「回顾」查看自己未结的整案回顾。重新登录只需当前案，未在本机打开过计划或没有打卡也能查看服务允许披露的条件、观察方法与本人记录。记录与选择分开。可只查看、补记或退出，保留其他回顾选择。按条件选择本人仍获准且可以辨别的实际记录，可选较早一条，不预选。确认前逐项展示所选内容，只有本人另行明确确认才请求进入维持。实际结果由服务决定。

本项承接 T108 未开放的首次进入。成功后刷新同案，沿 T108 查看已保存的维持记录。缺少条件、选择不可用、失权或安全暂停时不推断已满足条件，不用普通反馈或等待补报替代保护观察。不新增专业判断、监护授权、提醒或通用计划查找。

## T110 首页重新核实已完成的回顾

沿 U15 和 T108 的本人维持入口，家长换会话且没有本机方案回执时，也能区分「这次回顾已完成」与「当前能否查看维持做法」。只使用 [#461](https://github.com/pyxm1618/xiaoshuyin/pull/461) 已发布的两种读取。T109 的选择、确认和写入保持原样。

首读已核准本人同案同计划、同一回顾的 v1 和完整 v2，随后指定该计划读取 MAINTENANCE 返回 404 时，即使案版和 ETag 未变也立即撤下原建议及观察安排。404 本身不表明完成、观察到期或目标发生变化。仅在重新核实原会话、本人、家庭与当前唯一 OPEN 维持主案后，允许按原案再读一次 FULL_HISTORY。沿用首读的核验要求，并核对原案版本与强 ETag、根 planVersionId、同一 review.id、v1 和 v2 各自的版本及案版。展示前再次确认授权与当前案未变。

- 新读仍明确返回唯一匹配的完整 v2（nextAction 为 MAINTENANCE、completionBasis 为空值）及已获准的配对 v1 时，只显示新读的 completedAt 和回顾已完成的事实。不把它列为待办，不展示当前做法或观察安排。
- 只有服务明确返回严格四字段 COMPLETED_BASIS_EXPIRED 与同一获准 v1 配对时，才沿 T108 展示完成和观察过期。首读已明确到期时仍止于原单读。
- 不沿用先前响应填补缺失。失权、拒绝、换人、换案、换版、配对不唯一、离页或晚到均不得留下旧内容。其他精读失败保持原不可查状态。此次刷新止于历史复核，不循环精读，不触发业务写入。家长仍可自行刷新。

验收从实际首页无回执进入，覆盖首次查看和已有建议后同版刷新，分别核实重新获准的完成事实、明确到期、失权及错配清空和请求次数。保留原可查看路径与其他回顾操作。合成响应只验证前端行为，目标更正后服务是否拒绝过时建议需依实际后端版本另验。

## T111 范围与验收

仅覆盖原整案回顾的展示与选择差量，继承 T101–T110 既有能力与测试，不改动既有写入语义。
1. 选准本人反馈：勾选区补齐实际困难，并保留时间、状态、变化和担忧。仅当反馈 `taskId` 非空且在同版快照 `executionSnapshot.items` 中按 ID 唯一匹配到本人任务时，附加原行动文字辅助区分；无唯一匹配或 `taskId` 为空时省略任务文字并保留计划级反馈。继续按原 `checkin.id` 勾选并沿用原有明确确认手势，不靠列表位置、相似文字、时间、默认勾选或自动合并，不增额外确认。
2. 依据与历史对照：仅对获准完整 `CASE_OVERALL` 历史快照（沿用既有语义排除依据过期与维持分离行），以简短可展开区块补齐当时关注的问题（`formulationSnapshot.primaryProblem.text`）、原本准备怎样做（仅用同次获准 `goalParentActions`，不从 `planSnapshot.tasks` 补填）、按同次快照可披露依据类型与 ID 精确匹配 `sourceIndex` 的去重来源归属（不堆全量 `sourceIndex`，无法核实停在缺项，不将来源种类当确认状态，不合并转述或冲突）、未知四态（未采集、未知、不愿回答、不适用）及分歧主题。复用既有目标、保护条件、反馈与完成理由，正负观察并列可见且不判“有效”。
3. 验收场景：旧新同输入复现同分钟、同状态、无变化担忧仅困难不同的双反馈，选第二条明确确认提交后，命令 `sourceRefs` 的 `CHECKIN` 子集仅含第二条且不混第一条；与补报并存时同时保留各自独立的补报引用。另覆盖顺序变化、仅一条、无关联任务、无可选反馈、他人过滤、暂不提交、取消重入、`409 REVIEW_EVIDENCE_UNVERIFIED` 保持未完成且无新安排、原问题后续变更仍读快照、v1 未评估、v2 已完成、过期与维持原路径、历史只读、错版、换人、切案、失权撤下与晚到拒收；展开/收起零额外请求与零写入。
