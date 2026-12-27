# FE-009 家庭联盟目标、行动与反馈

**Slice**: FE-009
**Kind**: BUSINESS
**Business Semantics**: CHANGED
**Phase**: 2
**Status**: Plan AI 1 本地冻结，待独立 Audit 1
**沿用原工件**: `1daa2e10b4afbed451ee7cfcdeb355fa294195e2`

## Scope

- 普通进展中直接读取所选联盟行动和本人反馈，原位使用真实 A3002 选择修订、已发布的所选目标定义/准备与对应操作，回读同一个目标。明确本人写入、幂等重试、已知反馈与仅状态匹配分别处理。

- A3002 正式十项目录呈现本轮已选、必要项及服务端理由。家长明确确认首次选择或改选。只有当前可核且准入时才开放，缺证据提供诚实停点。保存后按当前案、节点、选择修订、本人目标证据逐项读回。
- 家长对当前已选目标使用服务端给出的可达定义、可行性、进展。通用矩阵与情绪调节的正式 payload 分别映射，继续核 Case、Scene、目标、节点和选择版本。保留 A3081 历史，A3082 按正式可达条件接入。对正式可用帮助显示获准正文，以已有命令记录明确阅览。
- A3112 允许本人在同一选择修订的情绪调节 2 目标上记录下一次观察。保留服务端当前完整日志和原顺序，追加当次本人所写的一条。提交及回读核对准确 Case、选择、目标和节点修订。达到合同允许的上限时可查看既有日志。
- 用 FE-007 交接的准确计划版本读该照护者材料化 Task 和本人近期反馈。可执行时由本人明确提交 Checkin；已提交后按返回标识、原提交内容和同版任务读回。保留执行程度、困难和未知，处理同键重试与权限、版本失效。
- 同一 Frontend 进展父容器负责把 FE-007 计划、FE-008 准备和 FE-009 联盟动作连成普通家长路径，并把计划中的执行反馈装到 FE-007 原有主面板。各子件仍按对应服务端来源决定可用项。

## Non-goals

- 专业帮助缺正式发布时停在该帮助按钮。待获准的完整历史、隐私作者历史、计划或专题 Review、随访及提醒不随本组写入。执行/自述不生成计划变更、专业结果或孩子同意。A3081 无新的可行性写。

## Upstream Traceability

[AUTH:V1-PRODUCT] U10
[AUTH:V1-PRODUCT] U13
[AUTH:V1-PRODUCT] A3002
[AUTH:V1-PRODUCT] V1-D11
[AUTH:V1-PRODUCT] V1-D12
[AUTH:V1-PRODUCT] V1-D13
[AUTH:V1-PRODUCT] V1-D31
[AUTH:V1-PRODUCT] V1-D34
[AUTH:V1-TECHNICAL] Phase 2：Digital Use Scene 忠实实现
[AUTH:V1-TECHNICAL] Phase 4：执行闭环
[AUTH:FE-SCREENS] 4.4 Active Paths
[AUTH:FE-INTERACTION] M5 — Truth-responsive Feedback Contract

## Business Semantics Assessment

选择、定义、支持内容、本人任务反馈及回读分别以各自的目标和版本为准。更改同案或授权时取消旧请求；内容缺失时仅保留已有获准能力。

A3002 以正式选择修订为准。每个目标保留所属 Case、本次选择和目标节点/版本。家庭联盟进展、照护计划任务反馈和复盘分别呈现原来源。两个反馈域使用对应正式数据形状，前端不从记录、日历、未知或自述推断完成、效果、授予权限或下一节点。

A3112 日志的时间与四项观察继续沿 V1 产品需求《任务进度（情绪调节2）日志》。既有时间和观察内容保持原样。当次确认提交一条，服务端原命令保存确切目标新修订并裁定成功。

## Backend and Contract Dependencies

当前公共技术父 `362a42de4eda2fc16d920c867b27ad75c0332f04` 已同步后端 `af60173aefcf3540dc4f3cf3181c141ac80b74c9`。历史版本保留原证据。 [当前正式生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/packages/generated/openapi.json)

[后端 #411 已发布生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/5eb7c00eacd5a48bea148bab38d31c4025956317/packages/generated/openapi.json) 的生成 JSON 与类型由独立受控同步导入。正常入口使用 FE-002 普通会话和 FE-003 当前案进展、已有 FE-001 Transport。

[CONTRACT] GET /api/v1/me
[CONTRACT] GET /api/v1/families/current
[CONTRACT] GET /api/v1/cases
[CONTRACT] GET /api/v1/cases/{id}
[CONTRACT] GET /api/v1/cases/{id}/return-summary
[CONTRACT] GET /api/v1/cases/{id}/goals/current
[CONTRACT] GET /api/v1/cases/{id}/interventions
[CONTRACT] GET /api/v1/cases/{id}/plans/current-draft
[CONTRACT] POST /api/v1/cases/{id}/interventions/{code}/select
[CONTRACT] POST /api/v1/cases/{id}/plans/propose
[CONTRACT] GET /api/v1/plans/{id}
[CONTRACT] POST /api/v1/plans/{id}/feasibility
[CONTRACT] POST /api/v1/plans/{id}/confirm
[CONTRACT] GET /api/v1/cases/{id}/scene
[CONTRACT] GET /api/v1/cases/{id}/scene/nodes/{nodeCode}
[CONTRACT] POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses
[CONTRACT] GET /api/v1/cases/{id}/tasks
[CONTRACT] POST /api/v1/cases/{id}/checkins
[CONTRACT] GET /api/v1/cases/{id}/reviews
[CONTRACT] POST /api/v1/cases/{id}/reviews
[CONTRACT] GET /api/v1/cases/{id}/followups

已发布 Scene union、节点可达关系及 `GET .../tasks`、`POST .../checkins` 可用，尊重当前服务端应用的准入。形状和组件为现行生成闭包。给到存在正式专业正文的帮助才呈现。父容器包含 FE-007 和 FE-008 的可触发请求，准入列明二者操作闭包。

T007 采用当前前端 Main `57446008089462d37746b95e794f12e628e22501` 锁定的后端 `0936da22c0b6a08b42bef76d7ac9b20ae168c1b3`。沿既有 A3112 节点读写，服务端只允许当前家庭创建人按家庭管理用途读和写。正式 `EMOTION_REGULATION_2_LOG.entries` 接收 1 至 64 条。节点响应中的目标版本行可以产生新 ID，读回使用本次匹配回执中的准确版本行。 [授权判定](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/packages/authorization/src/authorize.ts#L590-L600) · [日志结构](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/packages/contracts/src/family-alliance-schemas.ts#L141-L150)

## Acceptance Scenarios

| 场景 | 家长操作 | 可核验结果 |
| --- | --- | --- |
| AC01–AC03 | 首次或改选 A3002，再重读 | 仅获准目标留在最新选择，旧版写被拒。 |
| AC04–AC07 | 打开一个仍已选的目标并记录某一阶段，之后再次读取 | 显示该目标真实版本进展。不可达或未正式发布的帮助留在可说明状态。 |
| AC08 | 普通家长在当前进展看该版照护任务、报告部分执行或障碍，再读本人反馈 | 服务端确认匹配的提交内容才显示已记录。无法核对时可重读或用同键重试。 |
| 当前联盟与回程 | A3002 当前选择修订、所选目标与版本必须匹配。证据待核时保持可读态。回本人所选行动及原反馈，明确写入和单纯状态匹配各有提示。 |
| A3112 连续日志 | 从普通进展再次进入同一目标，明确保存第二次观察 | 读回原有和新增条目，保留顺序与原有内容。新的目标版本行按服务回执核实。冲突、失权及满 64 项时不覆盖原有日志。 |

## Acceptance Evidence

复用原生源码与测试来源 `53d76f2a3cb0bc5acb9a6b737d19325f45de0af7`。按原路径重跑，并核对合法普通入口与有意动作、版本变化、拒绝及撤场。待独立 Audit 1 与候选交付核验。

以本地审阅父 `8bd9ece4b68edcdda42ee38b6990ae6200857316` 的真实普通宿主，以及整合源码 `d08da4c44632421ed11db295093bd09921d463bd` 为技术续接。原十二月工件与隔离证据仍可由 `1daa2e10b4afbed451ee7cfcdeb355fa294195e2` 读取。当前候选在真实注册小程序组件上重跑冻结的定向测试和标准项目门。获准非生产部署与真机取证按实际许可和范围记录。

## T008 · 默认 Scene 契约兼容

用户原有路径不变。家庭行动：读回同案已选目标与已获准的本人反馈；不能因服务出现新投影，把非行动数据渲染为目标或反馈。本次只保留无 view 的既有语义；不请求额外身份、不启动新的评估或后台动作。

## T009 · 区分查看已存计划与主动拟定（相邻宿主夹具）

家长从当前案进展查看计划、进入家庭联盟章节，最后遇 Safety 或退出。查看当前草稿只读原案。有效的 UNAVAILABLE 只表示本次不能核实，不是不存在，也不授予拟定或新建。退回计划入口，经原资格核实后由本人另行选择「主动拟定」才读取目标、目录；不触发写入。保留旧准备、目标选择及普通进展的同案接线，全场请求均须 GET；安全暂停后各面板隐藏，退出后维持原不可用态。此为已批准 FE007/T006 行为在本组既有测试中的衔接，不更动产品功能。

## T010 · 离开家庭联盟准备面板时只收起本题提示

家长在 A3000 查看某一题的已发布提示后返回家庭联盟菜单，或者由准备面板转到其他联盟子面板，当前解释立即收起，在途解释不再采用。重新进入同案未完成的自评保留全部六项草稿、题号和原自评状态，不自动展开、刷新或提交；须重新主动查看，才由 FE-008 核实当前来源。原题、咨询师正文、评分、后端、视觉和权限不变。

## T011 · 目标清单原用途与原选择方法

家长从原已授权当前案进入家庭联盟的共同选目标，先看到服务端正式发布的 A3002 原「目标清单的作用」，再看既有完整的原选择方法与原10个目标。仅补原最高产品需求 L1227–1230 / L2363–2367 已有作用段；不新增心理内容、不改变任何目标含义、必选判定、数量、用户确认或现有选择。原版本、缺失或不可核证的新用途不显示，不代填、不代表不能选；未授权继续原不可读，阅读不触发业务写入。
