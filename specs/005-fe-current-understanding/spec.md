# FE-005 同案当前理解的阅读、更正和确认

**Slice**: FE-005
**Kind**: BUSINESS
**Business Semantics**: CHANGED
**Phase**: Phase 2：Digital Use Scene 忠实实现

Plan AI 1 冻结本轮获准的同案当前理解。原完整 FE-005 的 Audit 1 在 `a83fc5a26601b5cb1afd78578904ddcf626874e5` 为 BLOCKED，历史结论及未完成义务继续保留。

## Scope

- 普通家长可在本人、同家管理、当前同案 OPEN／PROBLEM_FORMULATION 且当前呈现版本适用时，明确提交该版异议。结构化更正只编辑已展示、可比较且合法的适用情况、替代解释、重评及退出条件中的所选一项，其余条目按原结构和已核来源保留。以成功回执与同案对应回读核本人、版本关系和真值。

- 家长在普通评估结束后或回访时，使用当前有效会话重读同案。服务端返回可披露的当前 PRESENTED 正文时，显示为“待核对的当前理解”，包括没有当次前台收尾回执的回访。按服务器字段区分推断、不确定或分歧，并如实呈现正文已提供的依据和材料类型。具体原话、本人反馈、专业批准或生成来源只在有相应证明时陈述。
- 已知 AI 生成或实质改写的可见内容须保留必要标识。同次 Digital Use 的已核确定性收尾可作为确切版来源事实。缺少某个可选来源说明时省略该说明，保留获准正文。已知须标识却缺少必要来源或标识的片段暂停展示，保留其他可读内容。家长对服务端允许阅读的核心当前版可暂不确认；在相应条件成立时可更正一项已显示的替代解释或明确确认。核心不可通读时暂停确认。
- 更正先定位所见字段，按现有结构化命令发送本人输入，保留该组其他条目。回读同案明确替换版本及本人更正后请家长再核对。确认针对实际读到、理解依据仍现行的同一版由本人主动提交。只有服务端回读本版确认和 Case 正式进入 GOALS 时才交接目标读取，目标是否存在由下一次正式读取确认。
- 用户离开、暂不确认、读取和重读不提交。主体、家庭、Case、授权或资料变化时清理旧结果。以现行服务端事实决定停步，当前为空或不可披露时统一说明暂无可显示的理解。

## Non-goals

本轮包含普通同案回访的当前版读取与明确的结构化更正。异议只保留当版明确提交及其可选说明。历史各版、独立自由文本补充、AI 生成与流恢复、已确认后重新判断所需的动作和专业发布继续按各自依据。当前进展入口归 FE-003，已有目标的读写与确认归 FE-006。

## Upstream Traceability

[AUTH:V1-PRODUCT] U06
[AUTH:V1-PRODUCT] V1-C20
[AUTH:V1-PRODUCT] V1-C38
[AUTH:V1-TECHNICAL] Phase 2：Digital Use Scene 忠实实现
[AUTH:FE-IA] 8.2 Problem Formulation
[AUTH:FE-INTERACTION] 22.1 Problem Formulation

V1 产品 §2.5、§19A.4 与 V1 技术 §§12.4、29.1 决定当前理解、授权、来源和确认。对内容可用性的判断保留已冻结的体验约束。

## Business Semantics Assessment

当次表述仅根据已核本人回执归因。同案 `CURRENT` 回读提供当版内容事实。缺可选来源说明可中性展示已获准内容，遇已知需源标识且无法证实的片段，沿用原披露保护。

用户可查看同案当前理解并对可核对的精确版本更正或确认。服务端保有呈现、受众、版本、用途、资格及进入目标阶段的权威。页面按可证的内容来源呈现归因，以正式命令结果确认写入，以目标 GET 决定是否已有目标。

## Backend and Contract Dependencies

当前公共技术父 `362a42de4eda2fc16d920c867b27ad75c0332f04` 已同步后端 `af60173aefcf3540dc4f3cf3181c141ac80b74c9`。历史版本保留原证据。 [当前正式生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/packages/generated/openapi.json)

[CONTRACT] GET /api/v1/me
[CONTRACT] GET /api/v1/families/current
[CONTRACT] GET /api/v1/cases
[CONTRACT] GET /api/v1/cases/{id}/problem-formulations/current
[CONTRACT] POST /api/v1/cases/{id}/problem-formulations/{version}/corrections
[CONTRACT] POST /api/v1/cases/{id}/problem-formulations/{version}/confirm
[CONTRACT] POST /api/v1/cases/{id}/problem-formulations/{version}/dispute
[CONTRACT] GET /api/v1/cases/{id}/goals/current

前端受控父 `5e365745d67bb8ebc4ec5cfec70fda16ab7baee8`，后端正式源 `5eb7c00eacd5a48bea148bab38d31c4025956317`。JSON blob `71b9a0ea7bb31abff3d4f45c3ca3a0c61b16f54d`，TypeScript blob `ca11eb736da5c750aa53029e855253aa522bb7b2`。该历史受控基线有六项。当前组合另外登记同版异议及交接的正式 Goal GET。若原流程已有确切版来源证明，可供正文归因。 [生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/5eb7c00eacd5a48bea148bab38d31c4025956317/packages/generated/openapi.json)

异议及结构化更正沿正式 U06 命令、当版 Case If-Match 与服务端角色核验。 [正式路由](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/apps/server/api/src/routes/problem-formulations.ts#L213-L304)

## Acceptance Scenarios

| 场景 | 可观察结果 |
| --- | --- |
| 查看 | 普通评估结束或回访，用同一有效会话重读。服务器返回同案可披露 PRESENTED 正文即供核对，回访没有收尾回执也可读。缺失的可选来源说明省略，实际须标识的片段按现有证明显示或暂停。失权、撤回、过期、空或读取失败各按实际事实处理。 |
| 更正 | 当前所见且可比较的一项替代解释由本人明确改写。读回与同案新版本及提交对应才表述已记录此更正。出现新旧分歧须重新核对。|
| 确认 | 当前核心可通读且可用的准确版本在本人手势后交服务端重验。以确切回执、确认和当前 GOALS 回读判断本次结果，再交接读取目标。目标内容和是否存在按真实 Goal GET 决定。结果不明只报告已核实事实。暂不确认、离开和迟到均不会补发写入。 |
| 提出当版异议 | 本人选择异议、可写可不写说明，明确提交前重读。必须经回执和同案本人的 DISPUTE 独立核实才报告已记。取消、遮蔽、版本变更和撤权零写。 |

## Acceptance Evidence

复用原生源码与测试来源 `53d76f2a3cb0bc5acb9a6b737d19325f45de0af7`。按原路径重跑，并核对合法普通入口与有意动作、版本变化、拒绝及撤场。待独立 Audit 1 与候选交付核验。

现成面板和历史隔离验证按真实来源引用。当前冻结的技术候选需重新绑定测试与权限证据。真实目标环境、接线、微信、正式视觉和完整 FE-005 审计另行核验。

## T105 冻结增量 · 在原处重新读取当前理解

Plan AI 1 本轮冻结 U06。普通家长核对当前理解，或评估已呈现理解后首次打开面板，若读取因网络中断、超时或合同可辨的服务端 5xx 失败，家长可在原处主动重新读取。失败不说明资料不足。每次点击至多启动一轮同案授权读取，不自动轮询，不生成理解、不写入、不请求目标。

重读须核对原会话、本人、家庭、同案及案版。已有确切呈现引用时还须匹配原理解 ID、版本和当前呈现资格。无可展示版、权限撤回、版本变化或会话切换均撤去旧内容和操作。成功沿用当前来源、AI 标识、未知、异议、更正、暂缓和确认规则。提交结果核对及其他业务流程不在本次增量内。

技术基线为前端 da5a5236361b43b293fabe94689bfe73767030b8，引用其已同步的 db4c6570f97744f6470b7c321443456fa28fd14e 生成件和上列四个只读操作。前文旧来源保留为历史证据。
